"use client"
import React, { useMemo } from 'react'
import { TbSignRight, TbTrendingDown } from 'react-icons/tb'
import BarChart, { type BarChartDataPoint, type BarConfig } from '@/components/chart/Barchart'
import { fmtNumber } from '@/utils/formatNumber'
import type { YourSpeedTrafficHour } from '@/types/your-speed'
import { hourLabel, TRAFFIC_COLOR, warningPeakOf } from '../../../data/traffic'

interface Props {
  hours: YourSpeedTrafficHour[]
  dateLabel: string
  totalWarnings: number
  speedReduction: number
}

const { blue, yellow } = TRAFFIC_COLOR

const BARS: BarConfig[] = [{ dataKey: 'warnings', color: blue, label: 'ป้ายเตือนทำงาน' }]

/** แถวที่ 4 ของแท็บ: ป้ายเตือนทำงานกี่ครั้งในแต่ละชั่วโมง — ชั่วโมงที่เตือนมากที่สุดมี
 *  จำนวนครั้งกำกับ (Figma วางใต้แกน แต่แกนเว้นป้ายทุก 2 ชม. ชั่วโมงคี่จะหายไป จึงวาง
 *  เหนือแท่งแทน เห็นได้ทุกชั่วโมงและทุกขนาดจอ) */
const WarningPerformanceYourSpeed: React.FC<Props> = ({ hours, dateLabel, totalWarnings, speedReduction }) => {
  const data = useMemo<BarChartDataPoint[]>(() => {
    const byHour = new Map(hours.map((h) => [h.hour, h]))
    const peak = warningPeakOf(hours)
    return Array.from({ length: 24 }, (_, hour) => {
      const h = byHour.get(hour)
      const label = hourLabel(hour)
      return {
        label,
        tooltipLabel: `${dateLabel} ${label} น.`,
        // '-' = ชั่วโมงที่ยังไม่ถึงของวันนี้ (ไม่วาดแท่ง)
        warnings: !h ? '-' : peak?.hour === hour ? { value: h.warnings, label: `${fmtNumber(h.warnings)} ครั้ง` } : h.warnings,
      }
    })
  }, [hours, dateLabel])

  const chips = (
    <div className='flex flex-wrap gap-3'>
      {[
        { key: 'speed', icon: <TbTrendingDown size={16} />, text: `ความเร็วเฉลี่ยลดลง ${speedReduction.toFixed(1)} กม./ชม.` },
        { key: 'sign', icon: <TbSignRight size={16} />, text: `ป้ายกระพริบเตือนสายรองรวม ${fmtNumber(totalWarnings)} ครั้ง` },
      ].map((chip) => (
        <span
          key={chip.key}
          className='inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 fs-12'
          style={{ background: `${yellow}1A`, color: blue }}
        >
          <span className='inline-flex shrink-0'>{chip.icon}</span>
          {chip.text}
        </span>
      ))}
    </div>
  )

  return (
    <BarChart
      accentColor={blue}
      iconCircle={false}
      showGlow={false}
      height={260}
      title='สถิติการทำงานของระบบแจ้งเตือน (Your Speed Performance)'
      subtitle='ความถี่การแจ้งเตือนรายชั่วโมงและประสิทธิภาพการชะลอความเร็วของรถผู้ใช้ทาง'
      headerExtra={chips}
      data={data}
      bars={BARS}
      tooltipUnit='ครั้ง'
      xAxisContainLabel
      cardBorderColor='transparent'
    />
  )
}

export default React.memo<Props>(WarningPerformanceYourSpeed)
