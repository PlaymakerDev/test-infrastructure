"use client"
import React from 'react'
import type { ThemeConfig } from 'antd'
import { DEVICE_COLOR } from '../../../data/device'

/** ตารางหัวฟ้าเส้นคั่นฟ้าของแท็บสถานะอุปกรณ์ (Figma) — แบบตารางหัวฟ้าเดิมของระบบ
 *  (CaseDeviceTable / OutOfWarrantyModal) */
export const BLUE_TABLE_THEME: ThemeConfig = {
  components: {
    Table: {
      headerBg: DEVICE_COLOR.blue,
      headerColor: '#1A1A1A',
      headerSplitColor: 'transparent',
      colorBgContainer: DEVICE_COLOR.card,
      colorText: '#FFFFFF',
      borderColor: 'rgba(102,174,255,0.7)',
      rowHoverBg: 'rgba(255,255,255,0.04)',
    },
  },
}

/** หัวข้อสีเหลืองของแต่ละแท็บย่อย + แถบคำอธิบายสีเทา */
export const DeviceHeading: React.FC<{ title: string; note: React.ReactNode }> = ({ title, note }) => (
  <div className='flex flex-col items-start gap-2'>
    <h2 className='fs-18 m-0 leading-snug' style={{ color: DEVICE_COLOR.yellow, fontWeight: 400 }}>
      {title}
    </h2>
    <p className='fs-12 m-0 px-2 py-1 rounded-sm leading-snug' style={{ background: '#2D2D2D', color: DEVICE_COLOR.grey }}>
      {note}
    </p>
  </div>
)

/** การ์ดค่าอ่านของแผงโซลาร์/แบตเตอรี่: ชื่อเทา ตัวเลขใหญ่ หน่วยฟ้า เส้นใต้ฟ้า */
export const ReadingCard: React.FC<{ label: string; value: string; unit: string }> = ({ label, value, unit }) => (
  <div
    className='min-w-0 rounded-2xl px-4 pt-4 pb-4 flex flex-col gap-3'
    style={{ background: DEVICE_COLOR.card, borderBottom: `4px solid ${DEVICE_COLOR.blue}` }}
  >
    <p className='fs-14 m-0 leading-snug' style={{ color: DEVICE_COLOR.grey }}>
      {label}
    </p>
    <p className='m-0 flex flex-wrap items-baseline gap-x-1.5 leading-none'>
      <span className='fs-32 font-bold text-white tabular-nums'>{value}</span>
      <span className='fs-14' style={{ color: DEVICE_COLOR.lightBlue }}>
        {unit}
      </span>
    </p>
  </div>
)

/** การ์ด KPI ของแท็บโครงข่าย/LED: ค่าใหญ่ → ชื่อ → คำอธิบาย */
export const KpiCard: React.FC<{ value: React.ReactNode; label: string; sub: string }> = ({ value, label, sub }) => (
  <div
    className='min-w-0 rounded-2xl px-5 py-4 flex flex-col gap-3'
    style={{ background: DEVICE_COLOR.node, border: '1px solid #3F3F3F' }}
  >
    <div className='leading-none'>{value}</div>
    <div className='flex flex-col gap-0.5'>
      <p className='fs-14 m-0 text-white leading-snug'>{label}</p>
      <p className='fs-12 m-0 leading-snug' style={{ color: DEVICE_COLOR.grey }}>
        {sub}
      </p>
    </div>
  </div>
)

/** ป้ายสถานะขอบมน — โปร่ง เส้นและตัวอักษรเป็นสีสถานะ */
export const StatusPill: React.FC<{ color: string; icon?: React.ReactNode; children: React.ReactNode; tint?: boolean }> = ({
  color,
  icon,
  children,
  tint = false,
}) => (
  <span
    className='inline-flex items-center justify-center gap-1.5 min-w-18 rounded-full px-3 py-0.5 whitespace-nowrap leading-snug'
    style={{ border: `1px solid ${color}`, color, background: tint ? `${color}1F` : undefined }}
  >
    {icon && <span className='inline-flex shrink-0'>{icon}</span>}
    {children}
  </span>
)

/** หัวข้อย่อยสีเทา + ไอคอน (เช่น "ข้อมูลแผงเซลล์แสงอาทิตย์") พร้อมป้ายสถานะด้านขวา */
export const GroupHeading: React.FC<{ icon: React.ReactNode; title: string; badge?: React.ReactNode }> = ({ icon, title, badge }) => (
  <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2'>
    <span className='inline-flex items-center gap-2 min-w-0' style={{ color: DEVICE_COLOR.grey }}>
      <span className='inline-flex shrink-0'>{icon}</span>
      <span className='fs-14'>{title}</span>
    </span>
    {badge}
  </div>
)

/** ป้ายสถานะแบบพื้นทึบจาง (เช่น "สถานะการผลิต: ผลิตปกติ") */
export const StateChip: React.FC<{ color: string; icon?: React.ReactNode; children: React.ReactNode }> = ({ color, icon, children }) => (
  <span className='inline-flex items-center gap-1.5 rounded px-2.5 py-1 fs-12 leading-snug' style={{ background: `${color}1F`, color }}>
    {icon && <span className='inline-flex shrink-0'>{icon}</span>}
    {children}
  </span>
)
