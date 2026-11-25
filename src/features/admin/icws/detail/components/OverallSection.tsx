"use client"
import React from 'react'
import { useIcwsTwin, type IcwsTwinSource } from '../data/twin/useIcwsTwin'
import type { IcwsOverviewSummary, IcwsTwinPoint } from '../data/view'
import StatCardsIcws from './sections/overall/StatCardsIcws'
import TwinSectionIcws from './sections/overall/TwinSectionIcws'

interface Props {
  point: IcwsTwinPoint
  summary: IcwsOverviewSummary
  /** แหล่งข้อมูลของ digital twin — ตัวจำลอง หรือ frames จริงของ API */
  source: IcwsTwinSource
  /** เปลี่ยนเมื่อทางแยก/ข้อมูลหลักเปลี่ยน — สร้างแผนที่และตัวรับข้อมูลใหม่ทั้งชุด */
  twinKey: string
  radarFaults?: ReadonlySet<string>
}

type LiveProps = Omit<Props, 'twinKey'>

/** การ์ดแถวบน + แผนที่ทางแยก ใช้ digital twin ชุดเดียวกัน — การ์ดสถานะการแจ้งเตือน
 *  และเรดาร์สายหลักอ่านค่าสดจาก frame เดียวกับที่แผนที่วาด */
const OverviewLive: React.FC<LiveProps> = ({ point, summary, source, radarFaults }) => {
  const twin = useIcwsTwin(point, source)
  return (
    <>
      <StatCardsIcws approaches={point.approaches} summary={summary} store={twin.store} />
      <TwinSectionIcws {...twin} radarFaults={radarFaults} />
    </>
  )
}

/** แท็บ "ภาพรวม" ของหน้า detail ICWS: การ์ดสรุป 6 ใบตาม Figma → แผนที่ทางแยก
 *  (digital twin) + แผงสถานะสด
 *
 *  user 2026-11-22: เอากราฟ 4 การ์ดใต้แผนที่ออก (ปริมาณรายชั่วโมงแยก Phase, ความถี่การ
 *  เปิดใช้งานระบบแจ้งเตือน, ความเร็วเฉลี่ยและ P85, การกระจายความเร็ว) */
const OverallSection: React.FC<Props> = ({ twinKey, ...rest }) => (
  <div className='flex flex-col gap-6'>
    <OverviewLive key={twinKey} {...rest} />
  </div>
)

export default React.memo<Props>(OverallSection)
