"use client"
import React, { useMemo, useRef, useState } from 'react'
import dayjs, { type Dayjs } from 'dayjs'
import ExportFileModal from '@/components/export/ExportFileModal'
import { useYourSpeedTrafficDay } from '@/hooks/queries/your-speed'
import type { YourSpeedDetail } from '@/types/your-speed'
import { thaiDateBE } from '@/utils/thaiDate'
import {
  densityMatrixOf,
  hourLabel,
  mainDirectionsOf,
  movementsOf,
  peaksOf,
  speedBandsOf,
  speedPeriodsOf,
  summariseTraffic,
} from '../data/traffic'
import DensitySpeedYourSpeed from './sections/traffic/DensitySpeedYourSpeed'
import { exportTrafficExcel, exportTrafficPdf, type TrafficExportInput } from './sections/traffic/exportTrafficYourSpeed'
import FormSearchTrafficYourSpeed from './sections/traffic/FormSearchTrafficYourSpeed'
import HourlyVolumeYourSpeed from './sections/traffic/HourlyVolumeYourSpeed'
import SpeedPeakYourSpeed from './sections/traffic/SpeedPeakYourSpeed'
import TrafficStatCardsYourSpeed from './sections/traffic/TrafficStatCardsYourSpeed'
import TrafficTableYourSpeed from './sections/traffic/TrafficTableYourSpeed'
import WarningPerformanceYourSpeed from './sections/traffic/WarningPerformanceYourSpeed'

interface Props {
  detail: YourSpeedDetail
}

/** แท็บ "สถิติการจราจร" ของหน้า detail Your Speed (Figma): เลือกวันที่ → การ์ดสรุป 6 ใบ →
 *  ปริมาณรายชั่วโมง / แยกตามทิศทาง → เมทริกซ์ความหนาแน่น / การกระจายความเร็ว →
 *  ความเร็วรายชั่วโมง / ชั่วโมงเร่งด่วน → การทำงานของป้ายเตือน → ตารางรายชั่วโมง.
 *  ทุกส่วนคำนวณจากข้อมูลรายชั่วโมงของวันที่เลือกชุดเดียวกัน */
const TrafficSection: React.FC<Props> = (props) => {
  const { detail } = props
  const { point } = detail
  const [date, setDate] = useState<Dayjs>(() => dayjs())
  const [exportOpen, setExportOpen] = useState(false)
  // กราฟ ECharts ทั้งหมดของแท็บ — PDF จับภาพตามลำดับ DOM
  const chartsRef = useRef<HTMLDivElement | null>(null)

  const dateStr = date.format('YYYY-MM-DD')
  const { data: day, isLoading } = useYourSpeedTrafficDay(point.id, dateStr)

  const directions = useMemo(() => mainDirectionsOf(point.approaches), [point.approaches])

  const view = useMemo(() => {
    if (!day) return null
    const { bands, overCount, overShare } = speedBandsOf(day)
    return {
      // หัว tooltip / คอลัมน์วันที่ ใช้วันที่ของข้อมูลที่แสดงอยู่ (ระหว่างโหลดวันใหม่ยังเป็นวันเดิม)
      dateLabel: thaiDateBE(day.date),
      summary: summariseTraffic(day),
      movements: movementsOf(day.hours, directions),
      matrix: densityMatrixOf(day.hours),
      bands,
      overCount,
      overShare,
      periods: speedPeriodsOf(day.hours, day.speedLimit),
      peaks: peaksOf(day.hours),
    }
  }, [day, directions])

  if (!day || !view) {
    return (
      <div className='flex flex-col gap-6'>
        <FormSearchTrafficYourSpeed value={date} onChange={setDate} onExport={() => setExportOpen(true)} exportDisabled />
        <div className='flex items-center justify-center py-24'>
          {isLoading ? (
            <div className='flex flex-col items-center gap-3'>
              <div className='w-10 h-10 border-2 border-(--yellow) border-t-transparent rounded-full animate-spin' />
              <p className='text-white/70'>กำลังโหลด...</p>
            </div>
          ) : (
            <p className='text-white/70'>ไม่พบข้อมูลสถิติการจราจรของจุดติดตั้งนี้</p>
          )}
        </div>
      </div>
    )
  }

  const { hours } = day
  const last = hours[hours.length - 1]
  const fullDay = hours.length === 24
  const rangeNote = fullDay
    ? 'สัดส่วนและปริมาณรถสะสมรอบ 24 ชั่วโมง'
    : last
      ? `สัดส่วนและปริมาณรถสะสมวันนี้ (00:00 - ${hourLabel(last.hour + 1)} น.)`
      : 'ยังไม่มีข้อมูลของวันนี้'

  const exportInput: TrafficExportInput = {
    dateLabel: view.dateLabel,
    installPoint: point.installPoint,
    hours,
    directions,
    speedLimit: day.speedLimit,
    summary: view.summary,
    movements: view.movements,
    matrix: view.matrix,
    bands: view.bands,
    overCount: view.overCount,
    overShare: view.overShare,
    periods: view.periods,
    peaks: view.peaks,
    speedReduction: day.speedReduction,
  }

  return (
    <div className='flex flex-col gap-6'>
      <FormSearchTrafficYourSpeed
        value={date}
        onChange={setDate}
        onExport={() => setExportOpen(true)}
        exportDisabled={hours.length === 0}
      />

      <TrafficStatCardsYourSpeed
        summary={view.summary}
        speedLimit={day.speedLimit}
      />

      <div
        ref={chartsRef}
        className='flex flex-col gap-6'
      >
        <HourlyVolumeYourSpeed
          hours={hours}
          movements={view.movements}
          dateLabel={view.dateLabel}
          rangeNote={rangeNote}
          mainTotal={view.summary.main}
          minorTotal={view.summary.minor}
        />
        <DensitySpeedYourSpeed
          movements={view.movements}
          matrix={view.matrix}
          bands={view.bands}
          overCount={view.overCount}
          overShare={view.overShare}
          speedLimit={day.speedLimit}
        />
        <SpeedPeakYourSpeed
          hours={hours}
          dateLabel={view.dateLabel}
          avgSpeed={view.summary.avgSpeed}
          p85={view.summary.p85}
          periods={view.periods}
          peaks={view.peaks}
        />
        <WarningPerformanceYourSpeed
          hours={hours}
          dateLabel={view.dateLabel}
          totalWarnings={view.summary.warnings}
          speedReduction={day.speedReduction}
        />
      </div>

      <TrafficTableYourSpeed
        hours={hours}
        directions={directions}
        dateLabel={view.dateLabel}
        speedLimit={day.speedLimit}
      />

      <ExportFileModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        count={hours.length}
        onExportPdf={() => exportTrafficPdf(exportInput, chartsRef.current)}
        onExportExcel={() => exportTrafficExcel(exportInput)}
      />
    </div>
  )
}

export default React.memo<Props>(TrafficSection)
