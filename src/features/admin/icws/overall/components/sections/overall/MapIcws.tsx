"use client"
import React, { useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Button, ConfigProvider } from 'antd'
import BaseMap from '@/components/map/BaseMap'
import ThailandMaskLayer from '@/components/map/markers/ThailandMaskLayer'
import RegionSummaryLayer, { REGION_DEVICE_MIN_ZOOM, type RegionSummaryPoint } from '@/components/map/markers/RegionSummaryLayer'
import MarkerLayer from '@/components/map/primitives/MarkerLayer'
import FitBoundsEffect from '@/components/map/primitives/FitBoundsEffect'
import { useMapIcon } from '@/components/map/hooks/useDeviceIcon'
import IconICWS from '@/components/icon/IconICWS'
import { theme } from '@/configs/antd/themeConfig'
import { ICWS_SYSTEM } from '@/features/admin/dashboard/data/systems'
import type { IcwsMapPoint } from '../../../data/view'

interface Props {
  points: IcwsMapPoint[]
  isLoading: boolean
  /** ข้อความ error (null = ปกติ) */
  error: string | null
  onRetry: () => void
  /** ลิงก์ "ดูเพิ่มเติม" — โหมด API ต่อ `?dept_id=` แบบเมนูอื่น */
  detailHref: (id: number) => string
}

const FALLBACK_CENTER: [number, number] = [100.5, 14.0]

type IcwsFeatureCollection = GeoJSON.FeatureCollection<GeoJSON.Point, Record<string, unknown>>

// ค่าคงที่ระดับโมดูล — เป็น dependency ของ effect ที่สร้าง source + layer ใน
// MarkerLayer; ถ้าสร้างใหม่ทุก render หมุดจะถูกถอดแล้วใส่ใหม่ทุกครั้ง
const POPUP_OPTIONS = { offset: 10, closeButton: false }

const toGeoJSON = (points: IcwsMapPoint[]): IcwsFeatureCollection => ({
  type: 'FeatureCollection',
  features: points.map((p) => ({
    type: 'Feature',
    properties: {
      id: p.id,
      road_code: p.roadCode,
      install_point: p.installPoint,
      phase_count: p.phaseCount,
      radar_count: p.radarCount,
      // เก็บเป็น 1/0 — expression สีด้านบนเทียบกับตัวเลข · solar -1 = ไม่มีข้อมูล
      is_online: p.connection === 'online' ? 1 : 0,
      solar_ok: p.solar === null ? -1 : p.solar === 'connected' ? 1 : 0,
    },
    geometry: { type: 'Point', coordinates: p.coord },
  })),
})

const IcwsPopup: React.FC<{ feature: GeoJSON.Feature; onNavigate: (path: string) => void; detailHref: (id: number) => string }> = ({
  feature,
  onNavigate,
  detailHref,
}) => {
  const p = (feature.properties ?? {}) as Record<string, unknown>
  const isOnline = Number(p.is_online) === 1
  return (
    <div
      className={`min-w-50 rounded-lg border px-3 py-2.5 bg-[rgba(5,13,26,0.96)] ${isOnline ? 'border-cyan-400' : 'border-red-500'}`}
    >
      <p className={`fs-12 font-bold tracking-wide ${isOnline ? 'text-cyan-400' : 'text-red-400'}`}>
        ICWS · {String(p.road_code ?? '-')}
      </p>
      <p className='fs-14 font-semibold text-white leading-snug mt-0.5'>{String(p.install_point ?? '-')}</p>
      <p className={`fs-12 font-semibold mt-1.5 ${isOnline ? 'text-emerald-400' : 'text-red-400'}`}>
        ● {isOnline ? 'ออนไลน์' : 'ออฟไลน์'}
      </p>
      <p className='fs-12 text-slate-500 mt-0.5'>
        {Number(p.phase_count) > 0 ? String(p.phase_count) : '-'} Phase · เรดาร์ {Number(p.radar_count) > 0 ? String(p.radar_count) : '-'} ตัว · Solar{' '}
        {Number(p.solar_ok) === 1 ? 'เชื่อมต่อ' : Number(p.solar_ok) === 0 ? 'ไม่เชื่อมต่อ' : '-'}
      </p>
      <section className='mt-2'>
        <ConfigProvider theme={{ ...theme.theme }}>
          <Button
            htmlType='button'
            type='primary'
            size='small'
            shape='round'
            block
            onClick={() => onNavigate(detailHref(Number(p.id)))}
          >
            <p className='fs-12 m-0'>ดูเพิ่มเติม</p>
          </Button>
        </ConfigProvider>
      </section>
    </div>
  )
}

/** The pins and region bubbles of every overall menu (user 2026-11-20): the
 *  menu-coloured circle, white ring and glyph — RegionSummaryLayer's สทช.
 *  bubbles when zoomed out, then MarkerLayer's pins (a cluster counts its
 *  install points), as Traffic Signal's DeviceMarkerLayer draws them. ICWS
 *  isn't in the dashboard's SYSTEMS yet, so its colour (ICWS_SYSTEM) and the
 *  radar glyph of the design's marker (IconICWS) are passed in. */
const IcwsMarkers: React.FC<{ points: IcwsMapPoint[]; detailHref: (id: number) => string }> = ({ points, detailHref }) => {
  const router = useRouter()
  const data = useMemo(() => toGeoJSON(points), [points])
  const coords = useMemo<[number, number][]>(() => points.map((p) => p.coord), [points])
  // The same points by สทช. — the mock carries no ขทช. ids, so the สทช. tier
  // stays up to the pin zoom. The API's locations carry no สทช. (as Traffic
  // Signal's): RegionSummaryLayer files those by the bureau polygon they sit in.
  const regionPoints = useMemo<RegionSummaryPoint[]>(
    () => points.map((p) => ({ lng: p.coord[0], lat: p.coord[1], stch: p.stch })),
    [points],
  )
  const iconImage = useMapIcon('device-icon-ICWS', IconICWS)

  if (points.length === 0) return null

  return (
    <>
      <FitBoundsEffect coords={coords} padding={56} maxZoom={13} />
      <RegionSummaryLayer points={regionPoints} color={ICWS_SYSTEM.color} icon={IconICWS} />
      <MarkerLayer
        id='icws'
        data={data}
        cluster
        size={18}
        color={ICWS_SYSTEM.color}
        iconImage={iconImage}
        tooltipProperty='install_point'
        minZoom={REGION_DEVICE_MIN_ZOOM}
        popup={(f) => <IcwsPopup feature={f} onNavigate={router.push} detailHref={detailHref} />}
        popupOptions={POPUP_OPTIONS}
      />
    </>
  )
}

/** แผนที่หน้า overall — วงสรุปราย สทช. เมื่อซูมออก, หมุดรายจุดติดตั้งเมื่อซูมเข้า
 *  (สีและไอคอนของเมนูแบบเมนูอื่น สถานะออนไลน์/ออฟไลน์อยู่ใน popup)
 *  คลิกหมุดเพื่อเปิด popup → "ดูเพิ่มเติม" */
const MapIcws: React.FC<Props> = ({ points, isLoading, error, onRetry, detailHref }) => (
  <div className='relative w-full h-full bg-[#050d1a]'>
    <BaseMap initialCenter={FALLBACK_CENTER} initialZoom={5.2} edgeFade={{ all: 20 }}>
      <ThailandMaskLayer maskColor='#212121' maskOpacity={1} />
      <IcwsMarkers points={points} detailHref={detailHref} />
    </BaseMap>

    {isLoading && (
      <div className='absolute inset-0 flex items-center justify-center bg-black/40 z-10 rounded-lg'>
        <div className='flex flex-col items-center gap-2'>
          <div className='w-8 h-8 border-2 border-yellow-400 border-t-transparent rounded-full animate-spin' />
          <span className='text-yellow-400 fs-12'>กำลังโหลด...</span>
        </div>
      </div>
    )}
    {error && (
      <div className='absolute inset-0 flex items-center justify-center bg-black/60 z-10 rounded-lg'>
        <div className='flex flex-col items-center gap-3 text-center px-6'>
          <span className='text-red-300 fs-12'>{error}</span>
          <Button size='small' onClick={onRetry}>ลองใหม่</Button>
        </div>
      </div>
    )}
  </div>
)

export default React.memo(MapIcws)
