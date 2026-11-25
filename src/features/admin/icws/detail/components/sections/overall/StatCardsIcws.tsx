"use client"
import React, { useSyncExternalStore } from 'react'
import { TbAlertCircle, TbArrowNarrowRight, TbCar, TbGauge } from 'react-icons/tb'
import { fmtNumber } from '@/utils/formatNumber'
import type { IcwsApproach } from '@/types/icws'
import { icwsTravelDirection } from '../../../data/phase'
import { TWIN_LIVE_INITIAL, type TwinLive, type TwinLiveStore } from '../../../data/twin/liveStore'
import type { IcwsOverviewSummary } from '../../../data/view'

interface Props {
  approaches: IcwsApproach[]
  /** Volumes, speeds and warnings — null where the source has none (the live API has no speeds or
   *  warning log yet): the card shows '-'. */
  summary: IcwsOverviewSummary
  /** The twin's live store — the alert and main-radar cards read the frame the map draws. */
  store: TwinLiveStore
}

// Figma (user 2026-11-20): every card in a colour of its own — a 2px border, the
// colour at 10% for the fill, icon and title in it; values white, a state to
// heed red.
const WHITE = '#FFFFFF'
const LIME = '#B2FF00'
const TEAL = '#05F2DB'
const SKY = '#00BFFF'
const PURPLE = '#CA66FF'
const RED = '#E94C4C'
const YELLOW = '#FCD116'
const SUB = '#979797'

const getServerSnapshot = () => TWIN_LIVE_INITIAL

const formatTime = (ts: number) => new Date(ts).toLocaleTimeString('th-TH', { hour12: false })

/** "07:00" → "08:00" (the hour a row of `hourly` ends). */
const hourAfter = (label: string) => `${String(Number(label.slice(0, 2)) + 1).padStart(2, '0')}:00`

/** The warning sign's lamp — a filled disc with a glint (the design's icon; not in Tabler). */
const BeaconIcon: React.FC = () => (
  <svg width={24} height={24} viewBox='0 0 24 24' aria-hidden>
    <circle cx='12' cy='12' r='10' fill='currentColor' />
    <path d='M17.2 13.4a5.6 5.6 0 0 1-4.2 4.1' fill='none' stroke='#191919' strokeOpacity={0.75} strokeWidth={2} strokeLinecap='round' />
  </svg>
)

/** A radar's sight — four corners, a ring and its ticks (the design's icon; not in Tabler). */
export const RadarSightIcon: React.FC = () => (
  <svg width={24} height={24} viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth={2} strokeLinecap='round' strokeLinejoin='round' aria-hidden>
    <path d='M4 8V6a2 2 0 0 1 2-2h2' />
    <path d='M4 16v2a2 2 0 0 0 2 2h2' />
    <path d='M16 4h2a2 2 0 0 1 2 2v2' />
    <path d='M16 20h2a2 2 0 0 0 2-2v-2' />
    <circle cx='12' cy='12' r='2.5' />
    <path d='M12 4v2.5M12 17.5V20M4 12h2.5M17.5 12H20' />
  </svg>
)

const StatCard: React.FC<{ color: string; icon: React.ReactNode; title: string; sub: React.ReactNode; children: React.ReactNode }> = ({
  color,
  icon,
  title,
  sub,
  children,
}) => (
  <div className='min-w-0 rounded-2xl px-5 py-4 flex flex-col gap-1.5' style={{ border: `2px solid ${color}`, background: `${color}1A` }}>
    <div className='flex items-center gap-2 min-w-0' style={{ color }}>
      <span className='inline-flex shrink-0'>{icon}</span>
      <p className='fs-14 font-bold m-0 leading-tight min-w-0' style={{ color }}>{title}</p>
    </div>
    <p className='m-0 flex flex-wrap items-baseline gap-x-1.5 leading-tight'>{children}</p>
    <p className='fs-12 m-0 leading-snug' style={{ color: SUB }}>{sub}</p>
  </div>
)

const Value: React.FC<{ value: string; unit?: string; color?: string }> = ({ value, unit, color = WHITE }) => (
  <>
    <span className='fs-24 font-bold tabular-nums' style={{ color }}>{value}</span>
    {unit && <span className='fs-12 whitespace-nowrap' style={{ color: SUB }}>{unit}</span>}
  </>
)

/** A number or '-' (grey, no unit) when the source has no value. */
const NumberValue: React.FC<{ value: number | null; unit: string; format: (v: number) => string }> = ({ value, unit, format }) =>
  value === null ? <Value value='-' color={SUB} /> : <Value value={format(value)} unit={unit} />

const fmtSpeed = (v: number | null) => (v === null ? '-' : v.toFixed(1))

/** Live data that cannot be trusted right now: no frames (a quiet device), the call failing, or
 *  the playhead past the last frame. Its "ปลอดภัย" would be a guess. */
const noLiveData = (live: TwinLive) => live.feed === 'no-data' || live.feed === 'error' || live.stale

const alertState = (live: TwinLive): { text: string; color: string } => {
  if (live.feed === 'error') return { text: 'เชื่อมต่อไม่ได้', color: SUB }
  if (noLiveData(live)) return { text: 'ไม่มีข้อมูล', color: SUB }
  if (!live.ready) return { text: 'กำลังเชื่อมต่อ', color: SUB }
  return live.warning ? { text: 'กำลังเตือน', color: RED } : { text: 'ปลอดภัย', color: WHITE }
}

/** The six cards over the overview, as Figma lays them (user 2026-11-20): สถานะ
 *  การแจ้งเตือน (moved up from the panel beside the map), the main road's
 *  volume, the junction's speed, how often the sign warned, and the two
 *  main-road radars. One column on a phone, 2 on a tablet, 3 on a laptop, 6 from
 *  1536px — Figma's cards carry more words than the old ones: two to a phone's
 *  row broke "กำลังเตือน" and the titles over several lines. */
const StatCardsIcws: React.FC<Props> = ({ approaches, summary, store }) => {
  const live = useSyncExternalStore(store.subscribe, store.get, getServerSnapshot)
  const { peak } = summary

  const alert = alertState(live)
  const radarsKnown = live.ready && !noLiveData(live)
  // The radars that set the sign off, in phase order.
  const mainRadars = approaches
    .filter((leg) => leg.role === 'main')
    .sort((a, b) => a.phase - b.phase)
    .slice(0, 2)

  return (
    <div className='grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6 gap-3'>
      <StatCard
        color={WHITE}
        icon={<TbAlertCircle size={24} />}
        title='สถานะการแจ้งเตือน'
        sub={`ตรวจพบยานพาหนะล่าสุด : ${live.lastDetectedAt ? `${formatTime(live.lastDetectedAt)} น.` : '-'}`}
      >
        <Value value={alert.text} color={alert.color} />
      </StatCard>
      <StatCard
        color={LIME}
        icon={<TbCar size={24} />}
        title='ปริมาณจราจรสายหลัก'
        sub={`ปริมาณจราจรสายรอง : ${summary.minorVolume === null ? '-' : `${fmtNumber(summary.minorVolume)} คัน`}`}
      >
        <NumberValue value={summary.mainVolume} unit='คัน' format={fmtNumber} />
      </StatCard>
      <StatCard
        color={TEAL}
        icon={<TbGauge size={24} />}
        title='ความเร็วเฉลี่ยทั้งทางแยก'
        sub={
          <>
            ความเร็วเฉลี่ย สายหลัก : <span style={{ color: TEAL }}>{fmtSpeed(summary.avgMain)}</span> / สายรอง{' '}
            <span style={{ color: YELLOW }}>{fmtSpeed(summary.avgMinor)}</span>
          </>
        }
      >
        <NumberValue value={summary.avgSpeed} unit='กม./ชม.' format={(v) => v.toFixed(1)} />
      </StatCard>
      <StatCard
        color={SKY}
        icon={<BeaconIcon />}
        title='ความถี่ป้ายเตือนทำงาน'
        sub={peak ? `แจ้งเตือนมากที่สุด : ${fmtNumber(peak.warnings)} ครั้ง (${peak.label}-${hourAfter(peak.label)} น.)` : 'แจ้งเตือนมากที่สุด : -'}
      >
        <NumberValue value={summary.warnings24h} unit='ครั้ง' format={fmtNumber} />
      </StatCard>
      {mainRadars.map((leg, i) => {
        const detected = live.radars[leg.radarId]?.detected ?? false
        const { from, to } = icwsTravelDirection(leg, approaches)
        return (
          <StatCard
            key={leg.radarId}
            color={PURPLE}
            icon={<RadarSightIcon />}
            title={`เรดาร์สายหลักตัวที่ ${i + 1}`}
            sub={
              <span className='inline-flex flex-wrap items-center gap-x-1.5'>
                {from}
                <TbArrowNarrowRight size={18} className='shrink-0' aria-label='ไป' />
                {to}
              </span>
            }
          >
            {radarsKnown ? (
              <Value value={detected ? 'ตรวจพบ' : 'ตรวจไม่พบ'} color={detected ? RED : WHITE} />
            ) : (
              <Value value='-' color={SUB} />
            )}
          </StatCard>
        )
      })}
    </div>
  )
}

export default React.memo<Props>(StatCardsIcws)
