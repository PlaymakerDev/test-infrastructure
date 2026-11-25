"use client"
import React, { createElement, useMemo } from 'react'
import type { IconType } from 'react-icons'
import { SYSTEMS, type SystemType } from '@/features/admin/dashboard/data/systems'
import { BUREAU_BY_STCH } from '@/features/admin/dashboard/data/bureaus'
import { SYSTEM_ICONS } from '../hooks/useDeviceIcon'
import { useDashboardPosition } from '@/hooks/queries/dashboard'
import { useDepartments } from '@/hooks/queries/manage'
import { useDeptId } from '@/hooks/useDeptId'
import { useBureauFeatures, isPointInBureau, findBureauAt } from '../hooks/useBureauFeatures'
import { useMap } from '../hooks/useMap'
import { useZoomTierVisible } from '../hooks/useZoomTierVisible'
import { useChunkedReveal } from '../hooks/useChunkedReveal'
import HTMLMarker from '../primitives/HTMLMarker'

// Same aggregation ladder cutoffs as the dashboard (ReactMap): สทช. bubbles
// below 6.5 → ขทช. bubbles 6.5–9 → the menu's own device pins above 9 (the
// pin layer gets `minZoom={REGION_DEVICE_MIN_ZOOM}` so the tiers swap cleanly).
const STCH_HIDE_ZOOM = 6.5
const DEPT_HIDE_ZOOM = 9
export const REGION_DEVICE_MIN_ZOOM = DEPT_HIDE_ZOOM

// solution_type_id in /manage/solution/{dept}/position — keyed by the FE
// SystemType (matches SOLUTION_TYPE in types/manage/solution-api.ts). LPR is
// absent from /position; its map passes its own overview points via the
// `points` prop instead.
const SOLUTION_TYPE_ID: Partial<Record<SystemType, number>> = {
  CCTV: 1,
  Counting: 2,
  Analytic: 3,
  Traffic: 4,
  CrossWalk: 5,
  Lighting: 6,
  VMS: 7,
  Tunnel: 8,
  WIM: 9,
  BridgeLighting: 10,
}

const stchShortLabel = (stch: number): string => {
  const b = BUREAU_BY_STCH[stch]
  if (b) return b.name
  if (stch === 0) return 'ทช.ส่วนกลาง'
  return `สทช.${stch}`
}

type Summary = { count: number; centroid: [number, number] }
/** Stable identities so the chunked reveal doesn't restart every render. */
const EMPTY_STCH: [string, Summary][] = []
const EMPTY_DEPT: [string, Summary][] = []

interface Acc {
  count: number
  sumLng: number
  sumLat: number
  tCount: number
  tSumLng: number
  tSumLat: number
}

const addTo = (m: Record<number, Acc>, key: number, lng: number, lat: number, trusted: boolean) => {
  const a = m[key] ?? (m[key] = { count: 0, sumLng: 0, sumLat: 0, tCount: 0, tSumLng: 0, tSumLat: 0 })
  a.count++
  a.sumLng += lng
  a.sumLat += lat
  if (trusted) {
    a.tCount++
    a.tSumLng += lng
    a.tSumLat += lat
  }
}

// Trusted mean first (device sits inside its own สทช.'s polygon); plain mean
// only when the whole bucket is untrusted. Same rule as the dashboard — keeps
// placeholder coords (e.g. the [1,1] batch found 2026-08-03) from dragging a
// bubble out of its region.
const centroidOf = (a: Acc): [number, number] =>
  a.tCount > 0 ? [a.tSumLng / a.tCount, a.tSumLat / a.tCount] : [a.sumLng / a.count, a.sumLat / a.count]

export interface RegionSummaryPoint {
  lng: number
  lat: number
  /** Owning ขทช. id. Optional — omit when the caller's payload doesn't carry it. */
  deptId?: number
  /** Owning สทช. Optional — without it the point's สทช. comes from the bureau
   *  polygon it sits in (as before); with it the bubbles group even when those
   *  polygons fail to load. */
  stch?: number
}

/** Caller-supplied points — replace the type's default /position source so
 *  the bubbles count exactly what the caller's own pin layer plots. Required
 *  for LPR (no /position solution type). `[]` (still loading) renders nothing
 *  rather than falling back to /position. When NO point carries a `deptId`
 *  the ขทช. tier is skipped — สทช. bubbles stay up to the pin zoom instead of
 *  lumping everything under "ส่วนกลาง". */
type Props =
  | {
      /** Menu system — picks data slice, bubble color, and glyph. */
      type: SystemType
      points?: RegionSummaryPoint[]
      color?: undefined
      icon?: undefined
    }
  | {
      /** A menu not (yet) in the dashboard's SYSTEMS — ICWS: its own points,
       *  bubble color and glyph. */
      type?: undefined
      points: RegionSummaryPoint[]
      color: string
      icon: IconType
    }

/**
 * Two-tier org-aggregation bubbles for the menu overall maps: one bubble per
 * สทช. at country zoom, one per ขทช. at region zoom, then the menu's own pin
 * layer takes over (give it `minZoom={REGION_DEVICE_MIN_ZOOM}`). Bubbles wear
 * the menu's own color + glyph (NOT the dashboard's yellow) with the org name
 * pinned underneath — per 2026-08-05 request. Counts come from the same
 * /position endpoint the dashboard aggregates (or the caller's own `points`,
 * e.g. LPR's overview), so the grouping matches the dashboard's and
 * scope=all vs own is handled by the shared hooks. Must render inside a
 * `BaseMap`.
 */
const RegionSummaryLayer: React.FC<Props> = (props) => {
  const { type, points: pointsProp } = props
  const { map } = useMap()
  const deptId = useDeptId()
  // Cache-shared with the dashboard; disabled when the caller supplies points.
  const { data: position } = useDashboardPosition(pointsProp ? null : deptId)
  const { data: departments } = useDepartments()
  const bureauFeatures = useBureauFeatures()

  const deptLabels = useMemo(() => {
    const m = new Map<number, string>()
    for (const d of departments ?? []) m.set(d.id, d.department_short_name)
    return m
  }, [departments])

  const { stchSummaries, deptSummaries } = useMemo(() => {
    const typeId = type ? SOLUTION_TYPE_ID[type] : undefined
    const points: { lng: number; lat: number; stch: number; deptId: number }[] = pointsProp
      ? pointsProp.map((p) => ({ lng: p.lng, lat: p.lat, stch: p.stch ?? 0, deptId: p.deptId ?? 0 }))
      : (position?.locations ?? [])
        .filter((l) => l.solution.solution_type_id === typeId)
        .filter((l) => Array.isArray(l.geometry_point) && l.geometry_point.length === 2)
        .map((l) => ({
          lng: l.geometry_point![0],
          lat: l.geometry_point![1],
          stch: l.road.stch ?? 0,
          deptId: l.road.department_id ?? 0,
        }))

    // Same test as before, now via the shared memo — ReactMap asks this for
    // the same device set, so whichever runs first warms the other's cache.
    const inBureau = (lng: number, lat: number, stch: number): boolean | null =>
      isPointInBureau(bureauFeatures, stch, lng, lat)

    const stchAcc: Record<number, Acc> = {}
    const deptAcc: Record<number, Acc> = {}
    for (const p of points) {
      // Reclassify orphan stch (0/20/21 — บทช., กรมทางหลวง, ด่านชั่ง) by
      // spatial containment, mirroring the dashboard's bucketing. A point
      // whose claimed stch has a polygon is trusted only when it sits inside.
      let bucket = p.stch
      let trusted = true
      const inOwn = inBureau(p.lng, p.lat, p.stch)
      if (inOwn === false) trusted = false
      if (!BUREAU_BY_STCH[bucket] && bureauFeatures) {
        const hit = findBureauAt(bureauFeatures, p.lng, p.lat)
        bucket = hit ? hit.stch : 0
        // Bucket chosen FROM the coordinate — by construction trustworthy.
        trusted = hit ? true : trusted
      }
      addTo(stchAcc, bucket, p.lng, p.lat, trusted)
      addTo(deptAcc, p.deptId, p.lng, p.lat, trusted)
    }

    const stch: Record<number, { count: number; centroid: [number, number] }> = {}
    for (const [k, a] of Object.entries(stchAcc)) stch[Number(k)] = { count: a.count, centroid: centroidOf(a) }
    const dept: Record<number, { count: number; centroid: [number, number] }> = {}
    for (const [k, a] of Object.entries(deptAcc)) dept[Number(k)] = { count: a.count, centroid: centroidOf(a) }
    return { stchSummaries: stch, deptSummaries: dept }
  }, [type, pointsProp, position, bureauFeatures])

  // Caller-supplied points without any deptId can't be grouped by ขทช. — the
  // ขทช. tier would be one mislabelled "ส่วนกลาง" bubble. Keep สทช. up instead.
  const hasDeptInfo = !pointsProp || pointsProp.some((p) => p.deptId != null)

  // Which tier shows — same ladder as the dashboard, and like it the swap waits
  // for the camera to stop so a fly-to doesn't mount a tier mid-flight. With no
  // ขทช. info the สทช. tier stretches up to the pin zoom (`hasDeptInfo` is the
  // hook's `dep` so the moved cutoff re-evaluates).
  const stchCutoff = hasDeptInfo ? STCH_HIDE_ZOOM : DEPT_HIDE_ZOOM
  const showStch = useZoomTierVisible((z) => z < stchCutoff, true, stchCutoff)
  const deptInZoom = useZoomTierVisible((z) => z >= STCH_HIDE_ZOOM && z < DEPT_HIDE_ZOOM)
  const showDept = hasDeptInfo && deptInZoom

  // Mount a chunk per frame rather than a whole tier in one commit.
  const stchEntries = useMemo(
    () => Object.entries(stchSummaries).filter(([, i]) => i && i.count > 0),
    [stchSummaries],
  )
  const deptEntries = useMemo(
    () => Object.entries(deptSummaries).filter(([, i]) => i && i.count > 0),
    [deptSummaries],
  )
  const shownStch = useChunkedReveal(showStch ? stchEntries : EMPTY_STCH)
  const shownDept = useChunkedReveal(showDept ? deptEntries : EMPTY_DEPT)

  const color = props.type ? SYSTEMS[props.type].color : props.color
  const Icon = props.type ? SYSTEM_ICONS[props.type] : props.icon

  const bubble = (count: number, label: string, size: number) => (
    <div className='map-marker-in' style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      {/* Same visual language as the menu's cluster circles (menu color fill,
          white ring, glyph over count) — just aggregated per org tier. */}
      <div
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          background: color,
          color: '#fff',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 1,
          border: '2px solid #fff',
          boxShadow: '0 0 10px rgba(0,0,0,0.55)',
          fontWeight: 700,
          fontSize: 'var(--fs-12)',
          lineHeight: 1,
        }}
      >
        {createElement(Icon, { size: 15 })}
        <span>{count}</span>
      </div>
      <div
        style={{
          padding: '2px 8px',
          borderRadius: 999,
          background: 'rgba(5,13,26,0.88)',
          border: '1px solid rgba(255,255,255,0.28)',
          color: '#fff',
          fontSize: 'var(--fs-12)',
          fontWeight: 600,
          lineHeight: 1.2,
          whiteSpace: 'nowrap',
          boxShadow: '0 2px 6px rgba(0,0,0,0.5)',
        }}
      >
        {label}
      </div>
    </div>
  )

  return (
    <>
      {/* Only the active tier is mounted. A hidden marker is still attached to
          the map, and mapbox re-projects + rewrites the transform of EVERY
          attached marker on every move frame no matter its CSS — so the
          off-tier bubbles were pure per-frame cost. */}
      {shownStch.map(([k, info]) => {
        const stch = Number(k)
        return (
          <HTMLMarker
            key={`stch-${stch}`}
            lngLat={info.centroid}
            // Without a ขทช. tier there is no bubble to land on at 7.5 — go
            // straight to the pin zoom.
            onClick={() => map?.flyTo({ center: info.centroid, zoom: hasDeptInfo ? 7.5 : REGION_DEVICE_MIN_ZOOM + 0.5, duration: 1200 })}
          >
            {bubble(info.count, stchShortLabel(stch), 48)}
          </HTMLMarker>
        )
      })}
      {shownDept.map(([k, info]) => {
        const id = Number(k)
        const label = deptLabels.get(id) ?? (id === 0 ? 'ส่วนกลาง' : `ขทช. #${id}`)
        return (
          <HTMLMarker
            key={`dept-${id}`}
            lngLat={info.centroid}
            onClick={() => map?.flyTo({ center: info.centroid, zoom: 10, duration: 1200 })}
          >
            {bubble(info.count, label, 40)}
          </HTMLMarker>
        )
      })}
    </>
  )
}

export default React.memo(RegionSummaryLayer)
