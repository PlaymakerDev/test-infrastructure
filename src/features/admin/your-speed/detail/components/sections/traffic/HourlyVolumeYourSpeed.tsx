"use client"
import React, { useMemo } from 'react'
import dayjs from 'dayjs'
import { TbCar } from 'react-icons/tb'
import HeatmapChart, { type HeatmapDataPoint } from '@/components/chart/HeatmapChart'
import type { YourSpeedVolumeDay } from '@/types/your-speed'
import { THAI_MONTHS, thaiDateBE } from '@/utils/thaiDate'
import { hourLabel, hourRange, TRAFFIC_COLOR } from '../../../data/traffic'

interface Props {
  /** เรียงวันเก่า → ใหม่ วันสุดท้ายคือวันที่เลือก */
  days: YourSpeedVolumeDay[]
}

const HOUR_LABELS = Array.from({ length: 24 }, (_, hour) => hourLabel(hour))
const WEEKDAYS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'] as const
/** ไล่สีโทนร้อน รถน้อย → มาก: เหลือง → ส้ม → แดง — module-level ให้ reference คงที่
 *  กราฟจึงไม่คำนวณใหม่ทุก render */
const WARM_RAMP = [TRAFFIC_COLOR.yellow, TRAFFIC_COLOR.orange, TRAFFIC_COLOR.red]

/** "ศ. 4 ธ.ค." */
const dayLabel = (date: string) => {
  const d = dayjs(date)
  return `${WEEKDAYS[d.day()]} ${d.date()} ${THAI_MONTHS[d.month()]}`
}

/** แถวที่ 1 ของแท็บ: ปริมาณจราจรรายชั่วโมง — heatmap วัน × ชั่วโมง (รถรวมทุกสาย) */
const HourlyVolumeYourSpeed: React.FC<Props> = ({ days }) => {
  const dayLabels = useMemo(() => days.map((day) => dayLabel(day.date)), [days])

  // ชั่วโมงที่ยังไม่ถึงของวันนี้ไม่มีข้อมูล ช่องจึงเว้นว่าง
  const data = useMemo<HeatmapDataPoint[]>(
    () => days.flatMap((day) =>
      day.hours.map(({ hour, total }) => ({
        x: hourLabel(hour),
        y: dayLabel(day.date),
        value: total,
        tooltipLabel: `${thaiDateBE(day.date)} · ${hourRange(hour, hour + 1)}`,
      })),
    ),
    [days],
  )

  return (
    <HeatmapChart
      cardClassName='h-full'
      cardBorderColor='transparent'
      accentColor={TRAFFIC_COLOR.blue}
      iconCircle={false}
      title='ปริมาณจราจรรายชั่วโมง'
      subtitle='ปริมาณรถผ่านทางแยกแต่ละชั่วโมง ย้อนหลัง 7 วันถึงวันที่เลือก'
      icon={<TbCar className='fs-24' />}
      xLabels={HOUR_LABELS}
      yLabels={dayLabels}
      data={data}
      colors={WARM_RAMP}
      tooltipUnit='คัน'
    />
  )
}

export default React.memo<Props>(HourlyVolumeYourSpeed)
