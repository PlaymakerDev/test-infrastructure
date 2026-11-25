"use client"
import React, { useSyncExternalStore } from 'react'
import { TbHistory, TbRadar2 } from 'react-icons/tb'
import { ICWS_ROLE_LABEL, icwsPhaseColor } from '../../../data/phase'
import type { TwinLeg } from '../../../data/twin/geometry'
import { TWIN_LIVE_INITIAL, type TwinLiveStore } from '../../../data/twin/liveStore'
import type { TwinEvent, TwinFeedStatus } from '../../../data/twin/types'

interface Props {
  store: TwinLiveStore
  legs: TwinLeg[]
  /** เรดาร์ที่ heartbeat รายงาน fault (API `/quality`) — ข้อมูลจำลองไม่มี */
  radarFaults?: ReadonlySet<string>
}

const RED = '#E94C4C'
const ORANGE = '#FF7B00'
const TEAL = '#05F2DB'
const BLUE = '#66AEFF'
const GRAY = '#A2A2A2'
const MUTED = '#9aa7b8'

const EVENT_COLOR: Record<TwinEvent['kind'], string> = { warn: ORANGE, ok: TEAL, info: BLUE }

// การ์ดในแถบขวาใช้พื้นแบบเดียวกับการ์ด Phase Timing ของหน้า Traffic Signal
const CARD_STYLE: React.CSSProperties = { background: '#191919CC', border: '1px solid #1f2d3d' }

const getServerSnapshot = () => TWIN_LIVE_INITIAL

const formatTime = (ts: number) => new Date(ts).toLocaleTimeString('th-TH', { hour12: false })

/** แผงสถานะสดข้างแผนที่ — ค่าทุกตัวมาจาก frame เดียวกับที่แผนที่กำลังวาด (หน่วงเท่ากัน)
 *  จึงตรงกับรถที่เห็นบนแผนที่เสมอ
 *
 *  user 2026-11-20: สถานะการแจ้งเตือนย้ายไปการ์ดแถวบนตาม Figma, รถรอที่ทางรอง กับ
 *  ความเร็วเฉลี่ยขณะนี้ เอาออกก่อน — เหตุการณ์ล่าสุดได้ความสูงที่เหลือทั้งหมด */
const EMPTY_EVENTS_TEXT: Record<TwinFeedStatus, string> = {
  connecting: 'รอเหตุการณ์จากเรดาร์…',
  receiving: 'รอเหตุการณ์จากเรดาร์…',
  'no-data': 'ไม่มีข้อมูลจากเรดาร์ใน 1 นาทีล่าสุด',
  error: 'เชื่อมต่อแหล่งข้อมูลเรดาร์ไม่ได้ — จะลองใหม่อัตโนมัติ',
}

const LiveStatusPanel: React.FC<Props> = ({ store, legs, radarFaults }) => {
  const live = useSyncExternalStore(store.subscribe, store.get, getServerSnapshot)

  return (
    <>
      {/* ── เรดาร์รายขา ── */}
      <div className='rounded-2xl p-3 shrink-0' style={CARD_STYLE}>
        <div className='flex items-center gap-2 mb-2'>
          <TbRadar2 size={20} color={BLUE} />
          <p className='fs-14 m-0 text-(--default-blue)'>สถานะเรดาร์</p>
        </div>
        <ul className='m-0 p-0 list-none flex flex-col gap-1.5'>
          {legs.map((leg) => {
            const radar = live.radars[leg.radarId]
            const detected = radar?.detected ?? false
            const fault = radarFaults?.has(leg.radarId) ?? false
            const activeColor = leg.role === 'main' ? ORANGE : BLUE
            const color = fault ? RED : detected ? activeColor : GRAY
            return (
              <li key={leg.radarId} className='flex items-center gap-2 min-w-0'>
                <span
                  className='inline-block w-2.5 h-2.5 rounded-full shrink-0'
                  style={{ background: icwsPhaseColor(leg.phase) }}
                />
                <span className='fs-12 text-white whitespace-nowrap'>
                  P{leg.phase} · {leg.radarId}
                </span>
                <span className='fs-12 truncate' style={{ color: MUTED }}>{ICWS_ROLE_LABEL[leg.role]}</span>
                <span className='ml-auto flex items-center gap-2 shrink-0'>
                  {/* ยอดนับสะสมตั้งแต่เปิดหน้า — ไม่ใช่จำนวนรถในโซนขณะนี้ (อันนั้นดูที่ป้ายสถานะด้านขวา) */}
                  <span className='fs-12 tabular-nums' style={{ color: MUTED }}>
                    สะสม {(radar?.count ?? 0).toLocaleString()} คัน
                  </span>
                  <span
                    className='inline-flex justify-center rounded-full px-2 fs-12 min-w-16'
                    style={{ color, border: `1px solid ${color}`, background: detected || fault ? `${color}1A` : 'transparent' }}
                  >
                    {fault ? 'ขัดข้อง' : detected ? 'ตรวจพบ' : 'ว่าง'}
                  </span>
                </span>
              </li>
            )
          })}
        </ul>
      </div>

      {/* ── เหตุการณ์ล่าสุด ── */}
      <div className='rounded-2xl p-3 flex flex-col xl:flex-1 xl:min-h-0' style={CARD_STYLE}>
        <div className='flex items-center gap-2 mb-2 shrink-0'>
          <TbHistory size={20} color={BLUE} />
          <p className='fs-14 m-0 text-(--default-blue)'>เหตุการณ์ล่าสุด</p>
        </div>
        {live.events.length === 0 ? (
          <p className='fs-12 m-0' style={{ color: MUTED }}>{EMPTY_EVENTS_TEXT[live.feed]}</p>
        ) : (
          <ul className='m-0 p-0 list-none flex flex-col gap-1.5 overflow-y-auto max-h-64 xl:max-h-none xl:min-h-0'>
            {live.events.map((event, i) => (
              <li key={`${event.ts}-${i}`} className='flex items-start gap-2'>
                <span className='fs-12 tabular-nums shrink-0' style={{ color: MUTED }}>{formatTime(event.ts)}</span>
                <span
                  className='inline-block w-2 h-2 rounded-full shrink-0 mt-1.5'
                  style={{ background: EVENT_COLOR[event.kind] }}
                />
                <span className='fs-12 text-white/85 min-w-0'>{event.msg}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}

export default React.memo<Props>(LiveStatusPanel)
