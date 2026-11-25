"use client"
import React from 'react'
import MapFocusGrid from '@/components/section/MapFocusGrid'
import MapOverlayPanel from '@/components/section/MapOverlayPanel'
import useIsMobile from '@/utils/hooks/useIsMobile'
import { useIcwsOverallData } from '../../../data/useIcwsOverallData'
import LeftPanelIcws from './LeftPanelIcws'
import MapIcws from './MapIcws'
import InfoCardIcws from './InfoCardIcws'

/** แถวบนของหน้า overall: rail ซ้าย (สรุปตู้ที่ยกมาแสดง) · แผนที่ · rail ขวา (การ์ดสรุป)
 *
 *  โครง grid ยกมาจาก `LocationTrafficLighting` และใช้ `lg:min-h-[75dvh]` (ไม่ใช่
 *  ความสูงตายตัว) เพราะ rail ซ้ายสูงกว่า 75dvh บนจอเตี้ย
 *
 *  โหมดเน้นแผนที่หดคอลัมน์ข้างเป็น 0px ทันที (MapFocusGrid ตั้งใจไม่ทำ animation)
 *  แล้วค่อยเลื่อน rail ออก 0.42 วิ — ถ้า rail ล็อกความกว้างตัวเอง (`lg:w-90`) rail ซ้าย
 *  จะค้างทับแผนที่ตลอดช่วงเลื่อนออก (user 2026-11-19: ฝั่งซ้ายกระพริบ; ฝั่งขวาไม่เป็น
 *  เพราะล้นออกนอกขอบขวาที่ grid ตัดไว้). จึงให้ตัว rail หดตามคอลัมน์ + ตัดส่วนล้น
 *  (`lg:min-w-0 lg:overflow-hidden`) แล้วย้ายความกว้างตายตัวไปที่กล่องข้างใน —
 *  เนื้อหาไม่ถูกบีบ และหายทันทีที่คอลัมน์เป็น 0
 *
 *  rail ซ้าย 440px ตั้งแต่จอ 1180 (user 2026-11-19: ขยายอีกหน่อย + ขนาดตัวอักษร
 *  ตาม Figma — การ์ดสถานะ 2 ใบคู่กันต้องการเนื้อที่ ≥ 392px ไม่งั้น "สถานะ Solar Power"
 *  16px ขึ้น 2 บรรทัด) แผนที่ยังกว้าง ≥ 280px; ต่ำกว่า 1180 ใช้ 360px (การ์ดสถานะ
 *  เรียงซ้อนเอง ดู LeftPanelIcws) — `desktopCols` กับ `w-90` / `w-110` ของกล่องข้างใน
 *  ต้องสลับที่ 1180 เท่ากัน
 *
 *  ใช้ข้อมูลชุดเดียวกับตารางด้านล่าง (`useIcwsOverallData`) — TanStack รวมคำขอซ้ำเป็นคำขอเดียว
 *  แหล่งข้อมูล: ข้อมูลจำลอง หรือ API แพทเทิร์นเมนูอื่น (หมุด = `/overview`, การ์ด = totals) */
const LocationIcws: React.FC = () => {
  const { mapPoints, summary, featured, isLoading, mapLoading, mapError, refetch, detailHref } = useIcwsOverallData()
  const narrowRail = useIsMobile(1179)

  return (
    <MapFocusGrid
      className='grid grid-cols-1 gap-4 lg:min-h-[75dvh] lg:overflow-hidden'
      desktopCols={`${narrowRail ? 360 : 440}px minmax(0, 1fr) 280px`}
    >
      <MapOverlayPanel
        position='left'
        className='row-start-2 lg:row-start-1 lg:col-start-1 lg:min-w-0 lg:overflow-hidden lg:h-full'
      >
        {/* Two ranges that never overlap: `lg:w-90` beside `min-[1180px]:w-110` lost on
            stylesheet order (the 440px column held a 360px rail). */}
        <div className='lg:max-[1180px]:w-90 min-[1180px]:w-110 lg:h-full flex flex-col gap-4'>
          <LeftPanelIcws point={featured} isLoading={isLoading} detailHref={detailHref} />
        </div>
      </MapOverlayPanel>

      <div className='row-start-1 lg:col-start-2 relative rounded-lg overflow-hidden h-[50dvh] lg:h-full'>
        <MapIcws points={mapPoints} isLoading={mapLoading} error={mapError} onRetry={refetch} detailHref={detailHref} />
      </div>

      <MapOverlayPanel
        position='right'
        className='row-start-3 lg:row-start-1 lg:col-start-3 lg:min-w-0 lg:overflow-hidden lg:h-full'
      >
        <div className='lg:w-70 lg:h-full flex flex-col gap-4'>
          <InfoCardIcws summary={summary} />
        </div>
      </MapOverlayPanel>
    </MapFocusGrid>
  )
}

export default React.memo(LocationIcws)
