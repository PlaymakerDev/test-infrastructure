"use client"
import React, { useEffect, useState } from 'react'
import { Popover } from 'antd'
import { DEVICE_COLOR } from '../../../data/device'

/** ข้อมูลใน tooltip ของกล่องตู้ควบคุมบนแผนผัง (Figma: ชี้เมาส์ที่กล่อง → "ข้อมูลตู้ควบคุม…") */
export interface DeviceTipContent {
  title: string
  sub?: React.ReactNode
  rows: { label: string; value: React.ReactNode }[]
}

/** ขอบเรืองฟ้าตอนชี้/โฟกัส — ใส่เฉพาะกล่องที่มี tooltip (ตู้ควบคุม) กล่องอื่นจะได้ไม่ดูเหมือนชี้ได้ */
export const TIP_HOVER =
  'cursor-default transition-[border-color,box-shadow] duration-150 hover:border-[#66AEFF] focus-visible:border-[#66AEFF] focus-visible:outline-none'

const { blue, grey } = DEVICE_COLOR

/** ตัวเลข/รหัสสีฟ้าตามด้วยหน่วยสีขาว — "2 ช่องจราจร/ตัว", "65 °C", "IP66" (Figma) */
export const TipNum: React.FC<{ value: React.ReactNode; unit?: string }> = ({ value, unit }) => (
  <>
    <span style={{ color: blue }}>{value}</span>
    {unit ? ` ${unit}` : null}
  </>
)

const TipPanel: React.FC<{ tip: DeviceTipContent }> = ({ tip }) => (
  <div className='flex flex-col'>
    <p className='fs-16 font-bold text-white m-0 pl-3 leading-snug' style={{ borderLeft: `3px solid ${blue}` }}>
      {tip.title}
    </p>
    {tip.sub && (
      <p className='fs-12 m-0 mt-2 leading-snug' style={{ color: grey }}>
        {tip.sub}
      </p>
    )}
    <dl className='m-0 mt-3'>
      {tip.rows.map((row) => (
        <div key={row.label} className='flex items-baseline justify-between gap-x-6 gap-y-1 py-2.5 border-t border-[#303030]'>
          <dt className='fs-14 shrink-0 max-w-[55%]' style={{ color: grey }}>
            {row.label}
          </dt>
          <dd className='fs-14 m-0 text-white text-right font-medium'>{row.value}</dd>
        </div>
      ))}
    </dl>
  </div>
)

/** จอสัมผัสไม่มี hover — แตะกล่องเพื่อเปิด/ปิด tooltip แทน */
const useCanHover = () => {
  const [canHover, setCanHover] = useState(true)
  useEffect(() => {
    const query = window.matchMedia('(hover: hover)')
    const update = () => setCanHover(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return canHover
}

/** ห่อกล่องอุปกรณ์ด้วย tooltip ข้อมูลอุปกรณ์ — ชี้เมาส์/โฟกัสด้วยคีย์บอร์ด (แตะบนจอสัมผัส)
 *  ลูกต้องเป็น element ที่รับ ref ได้ (div ของกล่องในแผนผัง) */
const DeviceTip: React.FC<{ tip: DeviceTipContent; children: React.ReactElement }> = ({ tip, children }) => {
  const canHover = useCanHover()
  return (
    <Popover
      content={<TipPanel tip={tip} />}
      trigger={canHover ? ['hover', 'focus'] : ['click']}
      placement='bottom'
      arrow={false}
      mouseEnterDelay={0.08}
      destroyOnHidden
      styles={{
        container: {
          background: '#262626',
          border: '1.5px solid #4B739F',
          borderRadius: 16,
          padding: '18px 24px 8px',
          width: 'min(600px, calc(100vw - 24px))',
          boxShadow: '0 0 18px rgba(102,174,255,0.18), 0 16px 32px rgba(0,0,0,0.5)',
        },
      }}
    >
      {children}
    </Popover>
  )
}

export default DeviceTip
