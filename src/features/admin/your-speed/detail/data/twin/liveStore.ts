import type { TwinEvent, TwinFeedStatus, TwinRadarState } from './types'

// ที่เก็บ "สถานะสด" ของ digital twin สำหรับส่วนที่เป็น React (แผงสถานะ, ป้ายเรดาร์)
//
// ใช้ external store + `useSyncExternalStore` แทน state ของ section เพราะค่าเปลี่ยน
// หลายครั้งต่อวินาที — ถ้าเก็บเป็น state ของ section แผนที่กับกราฟจะ render ตามไปด้วย
// แบบนี้ component ที่ subscribe เท่านั้นที่ render ใหม่

export interface TwinLive {
  /** ได้ข้อมูลชุดแรกแล้ว */
  ready: boolean
  /** สถานะการรับข้อมูลจากแหล่งข้อมูล (ตัวจำลองไม่รายงาน — ค้าง 'connecting' ซึ่งไม่มีผลเมื่อ ready) */
  feed: TwinFeedStatus
  /** เวลาที่กำลังแสดงเลย frame สุดท้ายแล้ว (ข้อมูลขาด) — ไม่ถือว่า "ปลอดภัย" */
  stale: boolean
  warning: boolean
  queue: number
  avgSpeed: number
  radars: Record<string, TwinRadarState>
  /** เวลาที่เรดาร์สายหลักตรวจพบรถครั้งล่าสุด (epoch ms ของ frame ที่แผนที่วาด) —
   *  null จนกว่าจะเจอคันแรก */
  lastDetectedAt: number | null
  /** เหตุการณ์ล่าสุด ใหม่สุดอยู่บน */
  events: TwinEvent[]
}

export const TWIN_LIVE_INITIAL: TwinLive = {
  ready: false,
  feed: 'connecting',
  stale: false,
  warning: false,
  queue: 0,
  avgSpeed: 0,
  radars: {},
  lastDetectedAt: null,
  events: [],
}

// พอให้การ์ดเหตุการณ์ล่าสุดเต็มความสูงของแผงบนจอ xl (เคย 8 ตอนแผงยังมีการ์ดอื่นอีก 3 ใบ)
export const TWIN_MAX_EVENTS = 20

export interface TwinLiveStore {
  get: () => TwinLive
  set: (next: TwinLive) => void
  subscribe: (listener: () => void) => () => void
}

export const createTwinLiveStore = (): TwinLiveStore => {
  let state = TWIN_LIVE_INITIAL
  const listeners = new Set<() => void>()
  return {
    get: () => state,
    set: (next) => {
      state = next
      for (const listener of listeners) listener()
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

const sameRadars = (a: Record<string, TwinRadarState>, b: Record<string, TwinRadarState>) => {
  const keys = Object.keys(a)
  if (keys.length !== Object.keys(b).length) return false
  return keys.every((k) => b[k] !== undefined && a[k].detected === b[k].detected && a[k].count === b[k].count)
}

/** คืน object เดิมถ้าไม่มีอะไรเปลี่ยน — ผู้เรียกใช้เทียบ reference เพื่อข้ามการแจ้ง subscriber */
export const mergeTwinLive = (
  prev: TwinLive,
  sample: Pick<TwinLive, 'warning' | 'queue' | 'avgSpeed' | 'radars' | 'lastDetectedAt'> & { stale?: boolean },
  newEvents: TwinEvent[],
): TwinLive => {
  const avgSpeed = Math.round(sample.avgSpeed)
  const stale = sample.stale === true
  const unchanged =
    prev.ready &&
    newEvents.length === 0 &&
    prev.stale === stale &&
    prev.warning === sample.warning &&
    prev.queue === sample.queue &&
    prev.avgSpeed === avgSpeed &&
    prev.lastDetectedAt === sample.lastDetectedAt &&
    sameRadars(prev.radars, sample.radars)
  if (unchanged) return prev
  return {
    ready: true,
    feed: prev.feed,
    stale,
    warning: sample.warning,
    queue: sample.queue,
    avgSpeed,
    radars: sameRadars(prev.radars, sample.radars) ? prev.radars : sample.radars,
    lastDetectedAt: sample.lastDetectedAt,
    events:
      newEvents.length > 0
        ? [...newEvents].reverse().concat(prev.events).slice(0, TWIN_MAX_EVENTS)
        : prev.events,
  }
}
