"use client"
import React from 'react'

interface Props {
  title: string
  subtitle?: React.ReactNode
  icon?: React.ReactNode
  /** สีหัวข้อ + ไอคอน */
  accent: string
  /** ต่อท้าย class ของการ์ด (เช่น 'h-full') */
  className?: string
  /** พื้นการ์ด — default เหมือนการ์ดกราฟกลาง (`#00000080`) */
  background?: string
  /** ขอบการ์ด — default เหมือนการ์ดกราฟกลาง (`#1f2d3d`) */
  borderColor?: string
  /** ปุ่ม/ป้ายชิดขวาของแถวหัวข้อ */
  action?: React.ReactNode
  children: React.ReactNode
}

/** การ์ดของส่วนที่ไม่ใช่กราฟในแท็บสถิติการจราจร (ทิศทาง, เมทริกซ์, การกระจายความเร็ว,
 *  ตาราง) — กรอบ ระยะ และหัวข้อแบบเดียวกับการ์ดของ `LineChart` / `BarChart` กลาง
 *  ให้ทุกการ์ดในแท็บหน้าตาเดียวกัน */
const PanelCardYourSpeed: React.FC<Props> = ({
  title,
  subtitle,
  icon,
  accent,
  className = '',
  background = '#00000080',
  borderColor = '#1f2d3d',
  action,
  children,
}) => (
  <div
    className={`relative rounded-2xl pt-5 px-5 pb-4 w-full min-w-0 overflow-hidden flex flex-col ${className}`.trim()}
    style={{ background, border: `1px solid ${borderColor}` }}
  >
    <div className='relative flex items-center gap-3 mb-4'>
      {icon && (
        <div className='shrink-0' style={{ color: accent }}>
          {icon}
        </div>
      )}
      <div className='min-w-0 flex-1'>
        <h2 className='fs-14 leading-tight m-0' style={{ color: accent, fontWeight: 400 }}>
          {title}
        </h2>
        {subtitle && (
          <p className='fs-12 m-0' style={{ color: '#8a9ab5' }}>
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className='shrink-0'>{action}</div>}
    </div>
    {children}
  </div>
)

export default React.memo<Props>(PanelCardYourSpeed)
