import { fmtNumber } from '@/utils/formatNumber'
import React from 'react'

interface Props {
  title: string
  volume: number | null
  maxSpeed: number | null
  color: string
  align?: 'left' | 'right' | 'center'
}

const dash = (v: number | null, digits = 0) => (v === null ? '-' : fmtNumber(v, digits))

const VolumeCard: React.FC<Props> = (props) => {
  const { title, volume, maxSpeed, color, align = 'right' } = props
  const kmPerHr = maxSpeed === null ? '-' : `${fmtNumber(maxSpeed)}`

  return (
    <div
      className='min-w-0 rounded-xl px-2.5 py-2.5 flex flex-col bg-(--dark-black)'
      style={{
        border: `1px solid ${color}`
      }}
    >
      <p className={`m-0 leading-none whitespace-nowrap sm:text-${align}`}>
        <span className='fs-22 font-bold tabular-nums'>{dash(volume)}</span>
        {volume !== null &&
          <span className='fs-12 ml-1 text-[#979797]'>คัน</span>
        }
      </p>
      <p
        className={`fs-12 font-bold m-0 mt-2 leading-snug sm:text-${align}`}
        style={{ color }}
      >
        {title}
      </p>
      <p className={`fs-12 m-0 mt-0.5 leading-snug text-[#979797] sm:text-${align}`}>
        ความเร็วสูงสุด : {kmPerHr} กิโลเมตร/ชั่วโมง
      </p>
    </div>
  )
}

export default React.memo<Props>(VolumeCard)
