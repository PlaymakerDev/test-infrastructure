"use client"
import React from 'react'
import {
  TbAlertTriangle,
  TbArrowsSplit2,
  TbCircleCheck,
  TbClock,
  TbInfoCircle,
  TbTrendingDown,
  TbTrendingUp,
} from 'react-icons/tb'
import { fmtNumber } from '@/utils/formatNumber'
import { PHF_RANGE, TRAFFIC_COLOR, type TrafficSummary } from '../../../data/traffic'

interface Props {
  summary: TrafficSummary
  speedLimit: number
}

const { blue, lightBlue, red, orange, amber, teal, grey, chipGrey } = TRAFFIC_COLOR
const BORDER_IDLE = grey

interface Card {
  key: string
  label: string
  value: string
  unit: string
  unitColor: string
  borderColor: string
  chipColor: string
  chipIcon?: React.ReactNode
  chipText: string
}

const ICON = 16
const fixed1 = (n: number | null) => (n === null ? '-' : n.toFixed(1))

/** การ์ดสรุป 6 ใบของแท็บสถิติการจราจร (Figma): พื้นเทา เส้นใต้การ์ดเป็นสีสถานะ
 *  ตัวเลขใหญ่ + หน่วย และป้ายบอกความหมายของตัวเลข */
const TrafficStatCardsYourSpeed: React.FC<Props> = ({ summary: s, speedLimit }) => {
  const up = s.weekDeltaPct !== null && s.weekDeltaPct >= 0
  const phfOk = s.phf >= PHF_RANGE[0] && s.phf <= PHF_RANGE[1]
  const maxOver = s.maxSpeed !== null && s.maxSpeed > speedLimit
  const p85Over = s.p85 !== null && s.p85 > speedLimit
  const hoursText = s.hours === 24 ? '24 ชม.' : `${s.hours} ชม.`

  const cards: Card[] = [
    {
      key: 'volume',
      label: 'ปริมาณจราจรรายวัน',
      value: fmtNumber(s.volume),
      unit: 'คัน',
      unitColor: lightBlue,
      borderColor: BORDER_IDLE,
      chipColor: up ? teal : chipGrey,
      chipIcon: s.weekDeltaPct === null ? undefined : up ? <TbTrendingUp size={ICON} /> : <TbTrendingDown size={ICON} />,
      chipText:
        s.weekDeltaPct === null
          ? 'ไม่มีข้อมูลสัปดาห์ที่ผ่านมา'
          : `${up ? '+' : ''}${s.weekDeltaPct.toFixed(1)}% จากสัปดาห์ที่ผ่านมา`,
    },
    {
      key: 'phf',
      label: 'อัตราส่วนชั่วโมงเร่งด่วน',
      value: s.phf.toFixed(2),
      unit: 'PHF',
      unitColor: lightBlue,
      borderColor: BORDER_IDLE,
      chipColor: phfOk ? blue : chipGrey,
      chipIcon: phfOk ? <TbCircleCheck size={ICON} /> : <TbInfoCircle size={ICON} />,
      chipText: `เกณฑ์ความจุ ${PHF_RANGE[0].toFixed(2)}-${PHF_RANGE[1].toFixed(2)}`,
    },
    {
      key: 'avg',
      label: 'ความเร็วเฉลี่ยทั้งทางแยก',
      value: fixed1(s.avgSpeed),
      unit: 'กม./ชม.',
      unitColor: lightBlue,
      borderColor: BORDER_IDLE,
      chipColor: chipGrey,
      chipIcon: <TbArrowsSplit2 size={ICON} />,
      chipText: `หลัก ${fixed1(s.avgMain)} / รอง ${fixed1(s.avgMinor)}`,
    },
    {
      key: 'max',
      label: 'ความเร็วสูงสุดที่ตรวจจับ',
      value: fixed1(s.maxSpeed),
      unit: 'กม./ชม.',
      unitColor: maxOver ? red : lightBlue,
      borderColor: maxOver ? red : BORDER_IDLE,
      chipColor: maxOver ? red : chipGrey,
      chipIcon: maxOver ? <TbAlertTriangle size={ICON} /> : <TbClock size={ICON} />,
      chipText: s.maxSpeedAt ? `${s.maxSpeedAt} น. (สายหลัก)` : '-',
    },
    {
      key: 'p85',
      label: 'เปอร์เซ็นไทล์ 85 (P85)',
      value: fixed1(s.p85),
      unit: 'กม./ชม.',
      unitColor: blue,
      borderColor: p85Over ? orange : BORDER_IDLE,
      chipColor: p85Over ? orange : teal,
      chipIcon: p85Over ? <TbAlertTriangle size={ICON} /> : <TbCircleCheck size={ICON} />,
      chipText: `${p85Over ? 'เกินเกณฑ์จำกัด' : 'อยู่ในเกณฑ์จำกัด'} (${fmtNumber(speedLimit)})`,
    },
    {
      key: 'warn',
      label: 'ความถี่แจ้งเตือน Your Speed',
      value: s.warningsPerHour.toFixed(1),
      unit: 'ครั้ง/ชม.',
      unitColor: blue,
      borderColor: amber,
      chipColor: amber,
      chipIcon: <TbAlertTriangle size={ICON} />,
      chipText: `ลดขัดแย้ง ${fmtNumber(s.conflictsAvoided)} ครั้ง / ${hoursText}`,
    },
  ]

  return (
    <div className='grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6 gap-4'>
      {cards.map((c) => (
        <div
          key={c.key}
          className='min-w-0 rounded-2xl px-4 pt-4 pb-4 flex flex-col gap-3'
          style={{ background: '#2B2B2B', borderBottom: `3px solid ${c.borderColor}` }}
        >
          <p className='fs-14 m-0 leading-snug' style={{ color: grey }}>
            {c.label}
          </p>
          <p className='m-0 flex flex-wrap items-baseline gap-x-1.5 leading-none'>
            <span className='fs-32 font-bold text-white tabular-nums'>{c.value}</span>
            <span className='fs-14 whitespace-nowrap' style={{ color: c.unitColor }}>
              {c.unit}
            </span>
          </p>
          <span
            className='inline-flex items-center gap-1.5 self-start max-w-full rounded-md px-2 py-1 fs-12 leading-snug mt-auto'
            style={{ background: `${c.chipColor}1A`, color: c.chipColor }}
          >
            {c.chipIcon && <span className='inline-flex shrink-0'>{c.chipIcon}</span>}
            <span className='min-w-0'>{c.chipText}</span>
          </span>
        </div>
      ))}
    </div>
  )
}

export default React.memo<Props>(TrafficStatCardsYourSpeed)
