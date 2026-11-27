"use client"
import React from 'react'
import { useYourSpeedTwin } from '../data/twin/useYourSpeedTwin'
import type { YourSpeedOverviewSummary, YourSpeedTwinPoint } from '../data/view'
import StatCardsYourSpeed from './sections/overall/StatCardsYourSpeed'
import TwinSectionYourSpeed from './sections/overall/TwinSectionYourSpeed'

interface Props {
  point: YourSpeedTwinPoint
  summary: YourSpeedOverviewSummary
  /** เปลี่ยนเมื่อจุดติดตั้งเปลี่ยน — สร้างแผนที่และตัวรับข้อมูลใหม่ทั้งชุด */
  twinKey: string
}

type LiveProps = Omit<Props, 'twinKey'>

/** การ์ดแถวบน + แผนที่ทางแยก ใช้ digital twin ชุดเดียวกัน — การ์ดสถานะการแจ้งเตือน
 *  และเรดาร์สายหลักอ่านค่าสดจาก frame เดียวกับที่แผนที่วาด */
const OverviewLive: React.FC<LiveProps> = ({ point, summary }) => {
  const twin = useYourSpeedTwin(point)
  return (
    <>
      <StatCardsYourSpeed approaches={point.approaches} summary={summary} store={twin.store} />
      <TwinSectionYourSpeed {...twin} />
    </>
  )
}

/** แท็บ "ภาพรวม" ของหน้า detail Your Speed: การ์ดสรุป 6 ใบตาม Figma → แผนที่ทางแยก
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
