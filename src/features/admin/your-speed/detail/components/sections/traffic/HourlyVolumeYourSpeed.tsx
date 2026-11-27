"use client"
import React, { useMemo } from 'react'
import { TbArrowsRightLeft, TbArrowUp, TbCar, TbCornerUpLeft, TbCornerUpRight } from 'react-icons/tb'
import LineChart, { type LineChartDataPoint, type LineConfig } from '@/components/chart/LineChart'
import { fmtNumber } from '@/utils/formatNumber'
import type { YourSpeedTrafficHour } from '@/types/your-speed'
import { hourLabel, TRAFFIC_COLOR, type Movement } from '../../../data/traffic'
import PanelCardYourSpeed from './PanelCardYourSpeed'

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
    <div className='grid grid-cols-1 xl:grid-cols-[1060fr_681fr] gap-5'>
      <LineChart
        {...CARD_PROPS}
        className={LINE_CARD}
        title='ปริมาณจราจรรายชั่วโมง'
        subtitle='เปรียบเทียบปริมาณรถผ่านทางแยกระหว่างสายหลักและสายรอง'
        icon={<TbCar size={30} />}
        data={data}
        lines={LINES}
        stats={[
          { value: fmtNumber(mainTotal), label: 'สายหลัก (คัน)', color: blue },
          { value: fmtNumber(minorTotal), label: 'สายรอง (คัน)', color: yellow },
        ]}
        tooltipDate={dateLabel}
        preserveNullValues
        xAxisLabelEvery={2}
      />
      <PanelCardYourSpeed
        className='h-full'
        accent={yellow}
        icon={<TbArrowsRightLeft size={30} />}
        title='ปริมาณแยกตามทิศทาง'
        subtitle={rangeNote}
      >
        <ul className='m-0 p-0 list-none flex-1 flex flex-col justify-evenly gap-5'>
          {movements.map((m) => (
            <li key={m.key} className='flex flex-col gap-2'>
              <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-1'>
                <span className='inline-flex items-center gap-2 min-w-0'>
                  <span className='inline-flex shrink-0' style={{ color: m.color }}>
                    <MovementIcon movement={m} />
                  </span>
                  <span className='fs-12 text-white'>{m.label}</span>
                </span>
                <span className='fs-12 tabular-nums whitespace-nowrap' style={{ color: m.color }}>
                  {fmtNumber(m.count)} คัน ({m.share.toFixed(1)}%)
                </span>
              </div>
              <div
                className='h-3 rounded-full overflow-hidden'
                style={{ background: '#202020' }}
                role='meter'
                aria-label={m.label}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(m.share * 10) / 10}
              >
                <div className='h-full rounded-full' style={{ width: `${Math.min(100, m.share)}%`, background: m.color }} />
              </div>
            </li>
          ))}
        </ul>
      </PanelCardYourSpeed>
    </div>
  )
}

export default React.memo<Props>(HourlyVolumeYourSpeed)
