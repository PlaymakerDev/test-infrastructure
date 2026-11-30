"use client"
import React, { useSyncExternalStore } from 'react'
import { TbHistory, TbRadar2 } from 'react-icons/tb'
import { YOUR_SPEED_ROLE_LABEL, yourSpeedPhaseColor } from '../../../data/phase'
import type { TwinLeg } from '../../../data/twin/geometry'
import type { TwinLiveStore } from '../../../data/twin/liveStore'
import { formatTime, getServerSnapshot } from '../../../helpers/speedHelper'
import { BLUE, EMPTY_EVENTS_TEXT, EVENT_COLOR, GRAY, MUTED, ORANGE } from '../../constants'

interface Props {
  store: TwinLiveStore
  legs: TwinLeg[]
}

const CARD_STYLE: React.CSSProperties = { background: '#191919CC', border: '1px solid #1f2d3d' }

const LiveStatusPanel: React.FC<Props> = ({ store, legs }) => {
  const live = useSyncExternalStore(store.subscribe, store.get, getServerSnapshot)
  return (
    <>
      {/* ── เรดาร์รายขา ── */}
      <div className='rounded-2xl p-3 shrink-0' style={CARD_STYLE}>
        <div className='flex items-center gap-2 mb-2'>
          <TbRadar2 className={`fs-18 text-[${BLUE}]`} />
          <p className='m-0 text-(--default-blue)'>สถานะเรดาร์</p>
        </div>
        <ul className='m-0 p-0 list-none flex flex-col gap-1.5'>
          {legs.map((leg) => {
            const radar = live.radars[leg.radarId]
            const detected = radar?.detected ?? false
            const activeColor = leg.role === 'main' ? ORANGE : BLUE
            const color = detected ? activeColor : GRAY
            return (
              <li key={leg.radarId} className='flex items-center gap-2 min-w-0'>
                <span
                  className='inline-block w-2.5 h-2.5 rounded-full shrink-0'
                  style={{ background: yourSpeedPhaseColor(leg.phase) }}
                />
                <p className='fs-12 text-white whitespace-nowrap'>
                  P{leg.phase} · {leg.radarId}
                </p>
                <p className='fs-12 truncate' style={{ color: MUTED }}>{YOUR_SPEED_ROLE_LABEL[leg.role]}</p>
                <span className='ml-auto flex items-center gap-2 shrink-0'>
                  {/* ยอดนับสะสมตั้งแต่เปิดหน้า — ไม่ใช่จำนวนรถในโซนขณะนี้ (อันนั้นดูที่ป้ายสถานะด้านขวา) */}
                  <p className='fs-12 tabular-nums' style={{ color: MUTED }}>
                    สะสม {(radar?.count ?? 0).toLocaleString()} คัน
                  </p>
                  <p
                    className='inline-flex justify-center rounded-full px-2 fs-12 min-w-16'
                    style={{ color, border: `1px solid ${color}`, background: detected ? `${color}1A` : 'transparent' }}
                  >
                    {detected ? 'ตรวจพบ' : 'ว่าง'}
                  </p>
                </span>
              </li>
            )
          })}
        </ul>
      </div>

      {/* ── เหตุการณ์ล่าสุด ── */}
      <div className='rounded-2xl p-3 flex flex-col xl:flex-1 xl:min-h-0' style={CARD_STYLE}>
        <div className='flex items-center gap-2 mb-2 shrink-0'>
          <TbHistory className={`fs-18 text-[${BLUE}]`} />
          <p className='m-0 text-(--default-blue)'>เหตุการณ์ล่าสุด</p>
        </div>
        {live.events.length === 0 ? (
          <p className='fs-12 m-0' style={{ color: MUTED }}>{EMPTY_EVENTS_TEXT[live.feed]}</p>
        ) : (
          <ul className='m-0 p-0 list-none flex flex-col gap-1.5 overflow-y-auto max-h-64 xl:max-h-none xl:min-h-0'>
            {live.events.map((event, i) => (
              <li key={`${event.ts}-${i}`} className='flex items-start gap-2'>
                <p className='fs-12 tabular-nums shrink-0' style={{ color: MUTED }}>{formatTime(event.ts)}</p>
                <span
                  className='inline-block w-2 h-2 rounded-full shrink-0 mt-1.5'
                  style={{ background: EVENT_COLOR[event.kind] }}
                />
                <p className='fs-12 text-white/85 min-w-0'>{event.msg}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}

export default React.memo<Props>(LiveStatusPanel)
