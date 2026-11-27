"use client"
import React, { useMemo } from 'react'
import { TbGauge, TbMoonStars, TbSun } from 'react-icons/tb'
import LineChart, { type LineChartDataPoint, type LineConfig } from '@/components/chart/LineChart'
import { fmtNumber } from '@/utils/formatNumber'
import type { YourSpeedTrafficHour } from '@/types/your-speed'
import {
  hourLabel,
  hourRange,
  TRAFFIC_COLOR,
  type PeakResult,
  type SpeedPeriodResult,
} from '../../../data/traffic'

interface Props {
  hours: YourSpeedTrafficHour[]
  dateLabel: string
  avgSpeed: number | null
  p85: number | null
  periods: SpeedPeriodResult[]
  peaks: PeakResult[]
}

const { blue, orange, grey, chipGrey } = TRAFFIC_COLOR

const LINES: LineConfig[] = [
  { dataKey: 'avgSpeed', color: grey, label: 'ความเร็วเฉลี่ย', unit: 'กม./ชม.' },
  { dataKey: 'p85', color: orange, label: '85th Percentile', unit: 'กม./ชม.' },
]

const PEAK_ICON = { morning: TbSun, evening: TbMoonStars } as const

/** แถวที่ 3 ของแท็บ: กราฟความเร็วรายชั่วโมง + ความเร็ว 3 ช่วงเวลา (ในการ์ดเดียวกัน)
 *  และการ์ดชั่วโมงเร่งด่วนเช้า / เย็น */
const SpeedPeakYourSpeed: React.FC<Props> = ({ hours, dateLabel, avgSpeed, p85, periods, peaks }) => {
  const data = useMemo<LineChartDataPoint[]>(() => {
    const byHour = new Map(hours.map((h) => [h.hour, h]))
    return Array.from({ length: 24 }, (_, hour) => {
      const h = byHour.get(hour)
      return { label: hourLabel(hour), avgSpeed: h ? h.avgSpeed : null, p85: h ? h.p85 : null }
    })
  }, [hours])

  return (
    <div className='grid grid-cols-1 xl:grid-cols-[1060fr_681fr] gap-5'>
      {/* การ์ดเดียวกับการ์ดกราฟกลาง แต่แบ่งเป็นกราฟ + การ์ดช่วงเวลา; แคบกว่า 880px
          การ์ดช่วงเวลาลงไปเรียงใต้กราฟ */}
      <div
        className='@container rounded-2xl w-full min-w-0 overflow-hidden'
        style={{ background: '#00000080', border: '1px solid #1f2d3d' }}
      >
        <div className='flex flex-col @min-[880px]:flex-row @min-[880px]:items-stretch'>
          <div className='flex-1 min-w-0'>
            <LineChart
              className='relative pt-5 px-5 pb-4 w-full h-full'
              cardBackground='transparent'
              cardBorderColor='transparent'
              accentColor={blue}
              iconCircle={false}
              showGlow={false}
              height={250}
              title='ความเร็วรายชั่วโมง'
              subtitle='ความเร็วเฉลี่ยและความเร็วเปอร์เซ็นไทล์ที่ 85 ของรถผ่านทางแยก'
              icon={<TbGauge size={30} />}
              data={data}
              lines={LINES}
              stats={[
                { value: avgSpeed === null ? '-' : avgSpeed.toFixed(1), label: 'ความเร็วเฉลี่ย (กม./ชม.)', color: grey },
                { value: p85 === null ? '-' : p85.toFixed(1), label: '85th Percentile (กม./ชม.)', color: orange },
              ]}
              tooltipDate={dateLabel}
              tooltipValueDecimals={1}
              preserveNullValues
              xAxisLabelEvery={2}
            />
          </div>
          <div className='grid grid-cols-1 sm:grid-cols-3 @min-[880px]:grid-cols-1 gap-3 px-5 pb-5 @min-[880px]:pt-5 @min-[880px]:pl-0 @min-[880px]:w-[310px] shrink-0'>
            {periods.map((p) => (
              <div key={p.key} className='rounded-2xl px-4 py-3 flex flex-col gap-1 justify-center' style={{ background: '#202020' }}>
                <p className='fs-14 m-0 leading-snug' style={{ color: grey }}>
                  {p.title} ({hourLabel(p.from)} - {hourLabel(p.to)} น.)
                </p>
                <p className='m-0 flex flex-wrap items-baseline gap-x-1.5 leading-tight'>
                  <span className='fs-22 font-bold text-white tabular-nums'>{p.speed === null ? '-' : p.speed.toFixed(1)}</span>
                  <span className='fs-14 text-white'>กม./ชม.</span>
                </p>
                <p className='fs-14 m-0 leading-snug' style={{ color: p.color }}>
                  {p.note}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className='grid grid-cols-1 md:grid-cols-2 xl:grid-cols-1 gap-5'>
        {peaks.map((peak) => {
          const Icon = PEAK_ICON[peak.key]
          return (
            <div
              key={peak.key}
              className='min-w-0 rounded-2xl px-5 pt-4 pb-5 flex flex-col justify-between gap-3'
              style={{ background: '#2B2B2B', borderBottom: `4px solid ${peak.accent}` }}
            >
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <span className='inline-flex items-center gap-2 min-w-0'>
                  <Icon size={22} className='shrink-0' style={{ color: chipGrey }} aria-hidden />
                  <span className='fs-14' style={{ color: grey }}>
                    {peak.title}
                  </span>
                </span>
                {peak.los && (
                  <span
                    className='fs-12 rounded px-2 py-0.5 whitespace-nowrap'
                    style={{ background: `${peak.los.color}33`, color: peak.los.color }}
                  >
                    LOS : {peak.los.grade} ({peak.los.label})
                  </span>
                )}
              </div>
              <p className='fs-32 font-bold text-white m-0 leading-tight tabular-nums'>
                {peak.peak ? hourRange(peak.peak.hour, peak.peak.hour + 1) : '-'}
              </p>
              {peak.peak ? (
                <div className='flex flex-wrap gap-2'>
                  <span className='fs-12 rounded px-2 py-1' style={{ background: `${peak.accent}1A`, color: peak.accent }}>
                    ปริมาณจราจรสะสมสูงสุด <b className='fs-14'>{fmtNumber(peak.peak.total)}</b> คัน/ชั่วโมง
                  </span>
                  <span className='fs-12 rounded px-2 py-1' style={{ background: 'rgba(255,255,255,0.1)', color: chipGrey }}>
                    ความหน่วงเวลาเฉลี่ย: <b className='fs-14'>{peak.peak.delay.toFixed(1)}</b> วินาที
                  </span>
                </div>
              ) : (
                <span className='fs-12' style={{ color: grey }}>
                  ยังไม่ถึงช่วง {hourLabel(peak.from)} - {hourLabel(peak.to)} น.
                </span>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default React.memo<Props>(SpeedPeakYourSpeed)
