import React from 'react'
import { DENSITY_LEVELS } from '../../../data/traffic'

interface Props {

}

const Legend: React.FC<Props> = (props) => {
  const { } = props

  return (
    <ul className='m-0 p-0 list-none flex flex-wrap gap-x-6 gap-y-2 mb-4'>
      {DENSITY_LEVELS.map((level) => (
        <li key={level.key} className='inline-flex items-center gap-2'>
          {/* สีมาจากข้อมูล จึงต้องใช้ style — Tailwind สร้าง class ที่ต่อสตริงตอนรันไม่ได้ */}
          <span className='w-3 h-3 rounded-full shrink-0' style={{ background: level.color }} />
          <p className='fs-12' style={{ color: level.color }}>
            {level.label}
          </p>
        </li>
      ))}
    </ul>
  )
}

export default React.memo<Props>(Legend)
