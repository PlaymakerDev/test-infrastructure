"use client"
import React, { useMemo } from 'react'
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

interface Card {
  key: string
  label: string
  value: string
  unit: string
  unitColor: string
  borderColor: string
  hasChip: boolean
  chipColor: string
  chipIcon?: React.ReactNode
  chipText: string
}

// กำหนดคลาสสำหรับไอคอนและสีต่าง ๆ
const _iconClassName = 'fs-14'
const { blue, lightBlue, red, orange, amber, teal, grey, chipGrey } = TRAFFIC_COLOR
const BORDER_IDLE = grey

const TrafficStatCardsYourSpeed: React.FC<Props> = (props) => {
  const { summary: s, speedLimit } = props
  // คำนวณสถานะต่าง ๆ ของการจราจร เช่น การเปลี่ยนแปลงรายสัปดาห์, ค่า PHF, ความเร็วสูงสุด, P85
  const up = s.weekDeltaPct !== null && s.weekDeltaPct >= 0
  const phfOk = s.phf >= PHF_RANGE[0] && s.phf <= PHF_RANGE[1]
  const maxOver = s.maxSpeed !== null && s.maxSpeed > speedLimit
  const p85Over = s.p85 !== null && s.p85 > speedLimit
  const hoursText = s.hours === 24 ? '24 ชม.' : `${s.hours} ชม.`

  const cards: Card[] = useMemo(() => {
    return [
      {
        key: 'volume',
        label: 'ปริมาณจราจรรายวัน',
        value: fmtNumber(s.volume),
        unit: 'คัน',
        unitColor: lightBlue,
        borderColor: BORDER_IDLE,
        hasChip: true,
        chipColor: up ? teal : chipGrey,
        chipIcon: s.weekDeltaPct === null ? undefined : up ? <TbTrendingUp className={_iconClassName} /> : <TbTrendingDown className={_iconClassName} />,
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
        hasChip: true,
        chipColor: phfOk ? blue : chipGrey,
        chipIcon: phfOk ? <TbCircleCheck className={_iconClassName} /> : <TbInfoCircle className={_iconClassName} />,
        chipText: `เกณฑ์ความจุ ${fmtNumber(PHF_RANGE[0], 2)}-${fmtNumber(PHF_RANGE[1], 2)}`,
      },
      {
        key: 'avg',
        label: 'ความเร็วเฉลี่ย',
        value: fmtNumber(Number(s.avgSpeed), 1),
        unit: 'กม./ชม.',
        unitColor: lightBlue,
        borderColor: BORDER_IDLE,
        hasChip: false,
        chipColor: chipGrey,
        chipIcon: <TbArrowsSplit2 className={_iconClassName} />,
        chipText: `หลัก ${fmtNumber(Number(s.avgMain), 1)} / รอง ${fmtNumber(Number(s.avgMinor), 1)}`,
      },
      {
        key: 'max',
        label: 'ความเร็วสูงสุดที่ตรวจจับ',
        value: fmtNumber(Number(s.maxSpeed), 1),
        unit: 'กม./ชม.',
        unitColor: maxOver ? red : lightBlue,
        borderColor: maxOver ? red : BORDER_IDLE,
        hasChip: false,
        chipColor: maxOver ? red : chipGrey,
        chipIcon: maxOver ? <TbAlertTriangle className={_iconClassName} /> : <TbClock className={_iconClassName} />,
        chipText: s.maxSpeedAt ? `${s.maxSpeedAt} น. (สายหลัก)` : '-',
      },
      {
        key: 'p85',
        label: 'เปอร์เซ็นไทล์ 85 (P85)',
        value: fmtNumber(Number(s.p85), 1),
        unit: 'กม./ชม.',
        unitColor: blue,
        borderColor: p85Over ? orange : BORDER_IDLE,
        hasChip: true,
        chipColor: p85Over ? orange : teal,
        chipIcon: p85Over ? <TbAlertTriangle className={_iconClassName} /> : <TbCircleCheck className={_iconClassName} />,
        chipText: `${p85Over ? 'เกินเกณฑ์จำกัด' : 'อยู่ในเกณฑ์จำกัด'} (${fmtNumber(speedLimit)})`,
      },
      {
        key: 'warn',
        label: 'ความถี่แจ้งเตือน Your Speed',
        value: fmtNumber(Number(s.warningsPerHour), 1),
        unit: 'ครั้ง/ชม.',
        unitColor: blue,
        borderColor: amber,
        hasChip: true,
        chipColor: amber,
        chipIcon: <TbAlertTriangle className={_iconClassName} />,
        chipText: `ลดขัดแย้ง ${fmtNumber(s.conflictsAvoided)} ครั้ง / ${hoursText}`,
      },
    ]
  }, [hoursText, maxOver, phfOk, p85Over, s, speedLimit, up])

  const renderChipCard = useMemo(() => {
    if (!cards.length) return
    return cards.map((c) => (
      <div
        key={c.key}
        className='bg-[#2B2B2B] min-w-0 rounded-2xl px-4 pt-4 pb-4 flex flex-col gap-3'
        style={{ borderBottom: `3px solid ${c.borderColor}` }}
      >
        <p className={`m-0 leading-snug text-[${grey}]`}>{c.label}</p>

        <div className='m-0 flex flex-wrap items-baseline gap-x-1.5 leading-none'>
          <h1 className='tabular-nums'>{c.value}</h1>
          <p className={`whitespace-nowrap text-[${c.unitColor}]`}>{c.unit}</p>
        </div>

        {c.hasChip && (
          <div
            className='inline-flex items-center gap-1.5 self-start max-w-full rounded-md px-2 py-1 fs-12 leading-snug mt-auto'
            style={{
              background: `${c.chipColor}1A`,
              color: c.chipColor
            }}
          >
            {c.chipIcon &&
              <span className='inline-flex shrink-0'>
                {c.chipIcon}
              </span>
            }
            <p className='fs-12 min-w-0'>{c.chipText}</p>
          </div>
        )}
      </div>
    ))
  }, [cards])

  return (
    <div className='grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6 gap-4'>
      {renderChipCard}
    </div>
  )
}

export default React.memo<Props>(TrafficStatCardsYourSpeed)
