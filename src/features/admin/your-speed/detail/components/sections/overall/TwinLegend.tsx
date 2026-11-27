import React from 'react'
import { VEHICLE_COLOR } from '../../../data/twin/geometry'

interface Props {
  /** บรรทัดท้าย: แหล่งข้อมูล + ค่าหน่วง (จาก useYourSpeedTwin) */
  note: string
  className?: string
}

const BLUE = '#66AEFF'
const ORANGE = '#FF7B00'

const LegendChip: React.FC<{ color: string; label: string }> = ({ color, label }) => (
  <span className='inline-flex items-center gap-1.5 whitespace-nowrap'>
    <span className='inline-block w-4 h-1.5 rounded-full' style={{ background: color }} />
    <span className='fs-12 text-white/85'>{label}</span>
  </span>
)

/** คำอธิบายสัญลักษณ์ของแผนที่ digital twin — ผู้เรียกกำหนดตำแหน่งผ่าน `className`
 *  (จอใหญ่ลอยทับมุมแผนที่ · จอเล็กวางใต้แผนที่ จะได้ไม่บังทางแยก) */
const TwinLegend: React.FC<Props> = ({ note, className = '' }) => (
  <div
    className={`rounded-lg px-3 py-2 pointer-events-none ${className}`}
    style={{ background: 'rgba(0,0,0,0.65)', border: '1px solid rgba(255,255,255,0.15)', backdropFilter: 'blur(4px)' }}
  >
    <p className='fs-12 text-white/60 m-0 mb-1'>สัญลักษณ์</p>
    <div className='flex flex-wrap items-center gap-x-3 gap-y-1 xl:max-w-90'>
      <LegendChip color={VEHICLE_COLOR.moving} label='รถทั่วไป' />
      <LegendChip color={VEHICLE_COLOR.detected} label='รถสายหลักในโซนเรดาร์' />
      <LegendChip color={VEHICLE_COLOR.waiting} label='รถรอที่ทางรอง' />
      <LegendChip color={BLUE} label='โซนเรดาร์' />
      <LegendChip color={ORANGE} label='กำลังเตือน' />
    </div>
    <p className='fs-12 text-white/50 m-0 mt-1'>{note}</p>
  </div>
)

export default React.memo<Props>(TwinLegend)
