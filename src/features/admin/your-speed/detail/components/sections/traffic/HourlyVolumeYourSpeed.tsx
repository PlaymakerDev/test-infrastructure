"use client"
import React, { useMemo } from 'react'
import { TbArrowUp, TbCar, TbCornerUpLeft, TbCornerUpRight } from 'react-icons/tb'
import LineChart, { type LineChartDataPoint, type LineConfig } from '@/components/chart/LineChart'
import { fmtNumber } from '@/utils/formatNumber'
import type { YourSpeedTrafficHour } from '@/types/your-speed'
import { hourLabel, TRAFFIC_COLOR, type Movement } from '../../../data/traffic'

interface Props {
  hours: YourSpeedTrafficHour[]
  movements: Movement[]
  /** "20 เม.ย. 2569" — หัว tooltip ของกราฟ */
  dateLabel: string
  /** คำอธิบายช่วงข้อมูลใต้หัวข้อแผงทิศทาง */
  rangeNote: string
  mainTotal: number
  minorTotal: number
}

const { blue, yellow } = TRAFFIC_COLOR

const LINES: LineConfig[] = [
  { dataKey: 'main', color: blue, label: 'สายหลัก (คัน)' },
  { dataKey: 'minor', color: yellow, label: 'สายรอง (คัน)' },
]

// หน้าตาเดียวกับกราฟหน้า detail ของ Traffic Signal — การ์ดกราฟกลาง ไม่มีวงไอคอน ไม่มีแสง
const CARD_PROPS = { accentColor: blue, iconCircle: false, showGlow: false, height: 250 } as const
const LINE_CARD = 'relative rounded-2xl pt-5 px-5 pb-4 w-full h-full overflow-hidden'

const MovementIcon: React.FC<{ movement: Movement }> = ({ movement }) => {
  if (movement.heading !== null) {
    // ลูกศรชี้ไปทางที่รถวิ่ง (ขึ้น = ทิศเหนือ)
    return <TbArrowUp size={20} style={{ transform: `rotate(${movement.heading}deg)` }} aria-hidden />
  }
  return movement.key === 'left' ? <TbCornerUpLeft size={20} aria-hidden /> : <TbCornerUpRight size={20} aria-hidden />
}

/** แถวที่ 1 ของแท็บ: ปริมาณจราจรรายชั่วโมง (สายหลัก / สายรอง) + ปริมาณแยกตามทิศทาง */
const HourlyVolumeYourSpeed: React.FC<Props> = ({ hours, movements, dateLabel, rangeNote, mainTotal, minorTotal }) => {
  // ครบ 24 ช่องเสมอ — ชั่วโมงที่ยังไม่ถึงของวันนี้เป็นช่องว่าง เส้นจึงหยุดที่ชั่วโมงล่าสุด
  const data = useMemo<LineChartDataPoint[]>(() => {
    const byHour = new Map(hours.map((h) => [h.hour, h]))
    return Array.from({ length: 24 }, (_, hour) => {
      const h = byHour.get(hour)
      return { label: hourLabel(hour), main: h ? h.main : null, minor: h ? h.minor : null }
    })
  }, [hours])

  return (
    <LineChart
      {...CARD_PROPS}
      className={LINE_CARD}
      title='ปริมาณจราจรรายชั่วโมง'
      subtitle='เปรียบเทียบปริมาณรถผ่านทางแยกระหว่างสายหลักและสายรอง'
      icon={<TbCar size={30} />}
      data={data}
      lines={LINES}
      tooltipDate={dateLabel}
      preserveNullValues
      xAxisLabelEvery={2}
      cardBorderColor='transparent'
    />
  )
}

export default React.memo<Props>(HourlyVolumeYourSpeed)
