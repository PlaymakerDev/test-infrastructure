"use client"
import React from 'react'
import { TbAlertCircle, TbBox, TbCircleArrowRightFilled, TbLayoutGrid } from 'react-icons/tb'
import { DEVICE_COLOR, type DeviceSummary } from '../../../data/device'
import { RadarSightIcon } from '../overall/StatCardsYourSpeed'

interface Props {
  summary: DeviceSummary
  onOpenAlerts: () => void
}

const { blue, yellow, grey } = DEVICE_COLOR

const Card: React.FC<{
  color: string
  icon: React.ReactNode
  title: string
  action?: React.ReactNode
  children: React.ReactNode
}> = ({ color, icon, title, action, children }) => (
  <div
    className='min-w-0 rounded-2xl px-6 py-5 flex flex-col gap-2'
    style={{ background: '#282F38', border: `2px solid ${color}` }}
  >
    <div className='flex items-center justify-between gap-3'>
      <span className='inline-flex items-center gap-3 min-w-0' style={{ color }}>
        <span className='inline-flex shrink-0'>{icon}</span>
        <span className='fs-14 font-bold leading-snug'>{title}</span>
      </span>
      {action}
    </div>
    <p className='m-0 flex flex-wrap items-baseline gap-x-1.5 leading-tight'>{children}</p>
  </div>
)

const Count: React.FC<{ value: number; total?: number; unit: string; color: string }> = ({ value, total, unit, color }) => (
  <>
    <span className='fs-22 font-bold tabular-nums' style={{ color }}>
      {value}
    </span>
    {total !== undefined && <span className='fs-22 font-bold text-white tabular-nums'>/ {total}</span>}
    <span className='fs-12' style={{ color: grey }}>
      {unit}
    </span>
  </>
)

/** การ์ด 4 ใบเหนือแท็บย่อย: โมดูล LED ที่ทำงาน, เรดาร์ออนไลน์, ตู้ควบคุมออนไลน์ และ
 *  แจ้งเตือนทั้งหมด (ลูกศรเปิดหน้าต่างการแจ้งเตือน) — ตัวเลขฟ้าเสมอตาม Figma (106 / 108) */
const DeviceSummaryCardsYourSpeed: React.FC<Props> = ({ summary, onOpenAlerts }) => {
  const { leds, radars, cabinets, alerts } = summary
  return (
    <div className='grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 2xl:max-w-[1260px]'>
      <Card color={blue} icon={<TbLayoutGrid size={24} />} title='โมดูล LED'>
        <Count value={leds.ok} total={leds.total} unit='โมดูล' color={blue} />
      </Card>
      <Card color={blue} icon={<RadarSightIcon />} title='เรดาร์ตรวจจับ'>
        <Count value={radars.online} total={radars.total} unit='ตัว' color={blue} />
      </Card>
      <Card color={blue} icon={<TbBox size={24} />} title='ตู้ควบคุมหลัก Your Speed'>
        <Count value={cabinets.online} total={cabinets.total} unit='ตู้' color={blue} />
      </Card>
      <Card
        color={yellow}
        icon={<TbAlertCircle size={24} />}
        title='แจ้งเตือนทั้งหมด'
        action={
          <button
            type='button'
            onClick={onOpenAlerts}
            className='inline-flex shrink-0 cursor-pointer rounded-full bg-transparent border-0 p-0 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2'
            style={{ color: yellow, outlineColor: yellow }}
            aria-label='ดูการแจ้งเตือนทั้งหมด'
            title='ดูการแจ้งเตือนทั้งหมด'
          >
            <TbCircleArrowRightFilled size={30} />
          </button>
        }
      >
        <Count value={alerts.count} unit={`รายการ (${alerts.days} วันล่าสุด)`} color={yellow} />
      </Card>
    </div>
  )
}

export default React.memo<Props>(DeviceSummaryCardsYourSpeed)
