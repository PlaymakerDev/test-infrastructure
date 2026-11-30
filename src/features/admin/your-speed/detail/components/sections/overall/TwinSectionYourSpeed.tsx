"use client"
import React from 'react'
import MapOverlayPanel from '@/components/section/MapOverlayPanel'
import type { MapEdgeFadeProps } from '@/components/map/BaseMap'
import type { YourSpeedTwin } from '../../../data/twin/useYourSpeedTwin'
import LiveStatusPanel from './LiveStatusPanel'
import MapDetailYourSpeed from './MapDetailYourSpeed'
import TwinLegend from './TwinLegend'

type Props = YourSpeedTwin

// module-level — BaseMap รับ object นี้เป็น prop, สร้างใหม่ทุก render ไม่ได้
// const EDGE_FADE: MapEdgeFadeProps = { left: 10, right: 10, top: 10, bottom: 10 }
const EDGE_FADE: MapEdgeFadeProps = { all: 10 }

/** ส่วน digital twin ของแท็บภาพรวม: แผนที่ทางแยก + แผงสถานะสดด้านขวา
 *
 *  ตัว twin (เรขาคณิต, ตัวเล่นย้อนหลัง, live store, แหล่งข้อมูลเรดาร์) สร้างที่
 *  `useYourSpeedTwin` ใน OverallSection — การ์ดแถวบนอ่าน store เดียวกัน (user 2026-11-20:
 *  การ์ดสถานะการแจ้งเตือนย้ายขึ้นไปแถวบนตาม Figma) */
const TwinSectionYourSpeed: React.FC<Props> = ({ geom, playback, store, note }) => (
  <section className='flex flex-col gap-4 xl:block xl:relative'>
    <div className='relative rounded-lg overflow-hidden h-[50dvh] xl:h-180'>
      <MapDetailYourSpeed
        geom={geom}
        playback={playback}
        store={store}
        edgeFade={EDGE_FADE}
      />
    </div>
    {/* จอ xl ลอยทับมุมบนซ้ายของแผนที่ · จอเล็กกว่าวางใต้แผนที่ — แผนที่บนมือถือเตี้ย
        ถ้าลอยทับจะบังทางแยกไปราวหนึ่งในสาม */}
    <TwinLegend
      note={note}
      className='xl:absolute xl:left-4 xl:top-4 xl:z-10'
    />
    <MapOverlayPanel
      position='right'
      className='flex flex-col gap-3 xl:absolute xl:top-4 xl:right-4 xl:bottom-3 xl:z-10 xl:w-90'
    >
      <LiveStatusPanel
        store={store}
        legs={geom.legs}
      />
    </MapOverlayPanel>
  </section>
)

export default React.memo<Props>(TwinSectionYourSpeed)
