import React from 'react'
import { YourSpeedRadarCount } from '@/types/your-speed'
import { fmtNumber } from '@/utils/formatNumber'

interface Props {
  radars: YourSpeedRadarCount[]
}

const SHADES: string[] = ['#0058C0', '#0070F0', '#318EF7', '#4C9EFB', '#66AEFF']
const BAR_TEXT = { share: '#FFFFFF', count: '#212121', density: '#FCD116' } as const
const SHADE_PICK: Record<number, number[]> = {
  1: [1],
  2: [1, 4],
  3: [1, 2, 4],
  4: [0, 1, 2, 4],
  5: [0, 1, 2, 3, 4],
}

const shadeFor = (index: number, total: number): string => {
  const pick = SHADE_PICK[Math.min(Math.max(total, 1), 5)]
  return SHADES[pick[Math.min(index, pick.length - 1)]]
}

const RadarShareBar: React.FC<Props> = (props) => {
  const { radars } = props
  const compact = radars.length > 3

  if (!radars.length) {
    return (
      <div className='flex flex-col gap-2'>
        <h4 className='m-0'>ปริมาณยานพาหนะที่ตรวจจับ</h4>
        <div
          className='flex items-center justify-center rounded-xl min-h-10 bg-(--dark-black)'
          style={{
            border: '1px dashed var(--light-gray-2)'
          }}
        >
          <p className='fs-12 text-[#979797]'>-</p>
        </div>
      </div>
    )
  }

  return (
    <div className='flex flex-col gap-2'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h4 className='m-0 min-w-0'>ปริมาณยานพาหนะที่ตรวจจับ</h4>
        {!compact && (
          <div className='flex items-center gap-2 shrink-0'>
            {radars.map((r, i) => (
              <span
                key={r.radarId}
                className='inline-flex items-center gap-1 fs-11 leading-none whitespace-nowrap text-[#979797]'
              >
                <span
                  className='inline-block w-1.5 h-1.5 rounded-full shrink-0'
                  style={{
                    background: shadeFor(i, radars.length)
                  }}
                />
                {r.radarId}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className='flex w-full gap-0.5 rounded-xl overflow-hidden'>
        {radars.map((r, i) => {
          const shade = shadeFor(i, radars.length)
          return (
            <div
              key={r.radarId}
              title={`${r.radarId} (Phase ${r.phase}) · ${fmtNumber(r.count)} คัน · Dens ${r.density.toFixed(1)}`}
              className='flex flex-col items-center justify-center text-center min-w-0 px-1 leading-tight'
              style={{
                flex: `${Math.max(r.share, 1)} 1 0`,
                minWidth: compact ? 50 : 78,
                minHeight: compact ? 40 : 76,
                background: shade,
              }}
            >
              <p
                className='fs-12 font-bold tabular-nums'
                style={{ color: BAR_TEXT.share }}
              >
                {r.share.toFixed(1)}%
              </p>
              {!compact && (
                <>
                  <p
                    className='fs-12 tabular-nums whitespace-nowrap'
                    style={{ color: BAR_TEXT.count }}
                  >
                    {fmtNumber(r.count)} คัน
                  </p>
                  <p
                    className='fs-12 tabular-nums whitespace-nowrap'
                    style={{ color: BAR_TEXT.density }}
                  >
                    Dens {r.density.toFixed(1)}
                  </p>
                </>
              )}
            </div>
          )
        })}
      </div>

      {compact && (
        <ul className='m-0 p-0 list-none flex flex-col gap-1'>
          {radars.map((r, i) => (
            <li
              key={r.radarId}
              className='flex items-center justify-between gap-2 fs-12'
            >
              <span className='inline-flex items-center gap-1.5 min-w-0 text-white'>
                <span
                  className='inline-block w-2 h-2 rounded-full shrink-0'
                  style={{
                    background: shadeFor(i, radars.length)
                  }}
                />
                <p className='whitespace-nowrap'>{r.radarId}</p>
              </span>
              <p className='tabular-nums whitespace-nowrap text-[#797979]'>
                {fmtNumber(r.count)} คัน · Dens {r.density.toFixed(1)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default React.memo<Props>(RadarShareBar)
