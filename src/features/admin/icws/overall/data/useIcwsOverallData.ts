"use client"
import { useCallback, useMemo } from 'react'
import { useIcwsCentralList, useIcwsCentralTotals, useIcwsDeptOverview, useIcwsOverview } from '@/hooks/queries/icws'
import { useDeptId } from '@/hooks/useDeptId'
import { ICWS_FEATURED_POINT_ID } from '@/mock/icws'
import { scopeQuerySuffix } from '@/services/routes/scopeParam'
import type { IcwsSummary } from '@/types/icws'
import { ICWS_DEFAULT_SOURCE, useIcwsDataSource, type IcwsDataSource } from '../../detail/data/live/source'
import { icwsErrorMessage } from '../../detail/data/live/validate'
import {
  featuredFromPoint,
  featuredFromRow,
  mapPointFromPoint,
  mapPointsFromOverview,
  rowFromPoint,
  rowsFromCentralList,
  summaryFromApi,
  type IcwsFeaturedView,
  type IcwsMapPoint,
  type IcwsOverallRow,
} from './view'

/** ตัวนับชิปตัวกรองจาก BE (คีย์เดียวกับ ICWS_FILTERS) */
export interface IcwsFilterTotals {
  all: number
  online: number
  offline: number
  'in-warranty': number
  expired: number
}

export interface IcwsOverallData {
  source: IcwsDataSource
  rows: IcwsOverallRow[]
  mapPoints: IcwsMapPoint[]
  summary: IcwsSummary | undefined
  /** ยอดจาก BE ใช้กับชิปตอนไม่มีคำค้น (แบบ Traffic Signal) — null = นับจากแถวเอง */
  filterTotals: IcwsFilterTotals | null
  featured: IcwsFeaturedView | null
  isLoading: boolean
  /** ข้อความ error ของตาราง (null = ปกติ) */
  error: string | null
  mapLoading: boolean
  mapError: string | null
  refetch: () => void
  detailHref: (id: number) => string
}

const EMPTY_ROWS: IcwsOverallRow[] = []

/** ข้อมูลทั้งหน้า overall ตามแหล่งข้อมูล (`?source=` / ICWS_DEFAULT_SOURCE)
 *  - mock: ข้อมูลจำลองชุดเดิม
 *  - api : `/icws/departments/{dept}/overview…` แพทเทิร์นเดียวกับเมนูอื่น (dept จาก `?dept_id=`,
 *          `scope=all` ตาม URL) — ตารางจาก central list, ตัวนับจาก totals, หมุดจาก overview */
export const useIcwsOverallData = (): IcwsOverallData => {
  const source = useIcwsDataSource()
  const deptId = useDeptId()
  const api = source === 'api'

  const mock = useIcwsOverview(!api)
  const list = useIcwsCentralList(deptId, {}, api)
  const totals = useIcwsCentralTotals(deptId, {}, api)
  const overview = useIcwsDeptOverview(deptId, {}, api)

  const rows = useMemo(
    () => (api ? rowsFromCentralList(list.data ?? []) : (mock.data?.points.map(rowFromPoint) ?? EMPTY_ROWS)),
    [api, list.data, mock.data],
  )

  const mapPoints = useMemo(
    () => (api ? mapPointsFromOverview(overview.data) : (mock.data?.points.map(mapPointFromPoint) ?? [])),
    [api, overview.data, mock.data],
  )

  const summary = useMemo(
    () => (api ? (list.data || totals.data ? summaryFromApi(totals.data, rows) : undefined) : mock.data?.summary),
    [api, list.data, totals.data, rows, mock.data],
  )

  const filterTotals = useMemo<IcwsFilterTotals | null>(() => {
    const t = api ? totals.data : undefined
    return t
      ? { all: t.solution.total, online: t.solution.online, offline: t.solution.offline, 'in-warranty': t.warranty.active, expired: t.warranty.expired }
      : null
  }, [api, totals.data])

  // ตู้ที่ยกมาแสดงทาง rail ซ้าย: ข้อมูลจำลองใช้จุดตัวอย่างตามแบบ, API ใช้จุดออนไลน์แรกของตาราง
  const featured = useMemo<IcwsFeaturedView | null>(() => {
    if (api) {
      const row = rows.find((r) => r.connection === 'online') ?? rows[0]
      return row ? featuredFromRow(row) : null
    }
    const points = mock.data?.points ?? []
    const point =
      points.find((p) => p.id === ICWS_FEATURED_POINT_ID) ?? points.find((p) => p.connection === 'online') ?? points[0]
    return point ? featuredFromPoint(point) : null
  }, [api, rows, mock.data])

  const { refetch: refetchMock } = mock
  const { refetch: refetchList } = list
  const { refetch: refetchTotals } = totals
  const { refetch: refetchOverview } = overview
  const refetch = useCallback(() => {
    if (!api) {
      void refetchMock()
      return
    }
    void refetchList()
    void refetchTotals()
    void refetchOverview()
  }, [api, refetchMock, refetchList, refetchTotals, refetchOverview])

  // ลิงก์ detail แบบเมนูอื่น (`?dept_id=` + scope) — ส่ง source ต่อเฉพาะตอนบังคับผ่าน URL
  const detailHref = useCallback(
    (id: number) => {
      if (!api) return `/admin/icws/detail/${id}`
      const forced = source !== ICWS_DEFAULT_SOURCE ? `&source=${source}` : ''
      return `/admin/icws/detail/${id}?dept_id=${deptId}${scopeQuerySuffix()}${forced}`
    },
    [api, source, deptId],
  )

  return {
    source,
    rows,
    mapPoints,
    summary,
    filterTotals,
    featured,
    isLoading: api ? list.isLoading : mock.isLoading,
    error: api ? (list.error ? icwsErrorMessage(list.error) : null) : mock.isError ? 'ไม่สามารถโหลดข้อมูล ICWS ได้' : null,
    mapLoading: api ? overview.isLoading : mock.isLoading,
    mapError: api ? (overview.error ? icwsErrorMessage(overview.error) : null) : mock.isError ? 'ไม่สามารถโหลดข้อมูลแผนที่ได้' : null,
    refetch,
    detailHref,
  }
}
