import { getIcwsFramesAPI } from '@/services/routes/ICWSService'
import type { IcwsFrame } from '@/types/icws/api'
import type { TwinGeometry } from '../twin/geometry'
import type { TwinPlaybackOptions } from '../twin/playback'
import type { TwinFeed } from '../twin/types'
import { buildTwinFrames, createLiveTrackState } from './frames'
import type { IcwsLiveLegs } from './legs'
import { expectFrames } from './validate'

// แหล่งข้อมูลจริงของ digital twin — ดึง `/icws/v1/intersections/{id}/frames` ซ้ำทั้งหน้าต่างเวลา
// ทุกรอบ (แบบเดียวกับ commit คุณอาม) แล้วให้ตัวเล่นย้อนหลังแทนที่ทั้งช่วง
//
// อุปกรณ์เก็บ 1 frame/วินาที แต่ส่งเป็นชุดทุก 10–30 วินาที (สเปก §4) — frame ใหม่สุดจึงมักช้าไป
// ครึ่งนาที ตัวเล่นต้องหน่วงมากกว่ารอบการส่ง + รอบการดึง ไม่อย่างนั้นรถจะหยุดรอชุดถัดไปเป็นพัก ๆ

/** หน้าต่างเวลาที่ดึงแต่ละรอบ (API รับได้ไม่เกิน 5 นาที) */
export const LIVE_WINDOW_MS = 60_000
export const LIVE_POLL_MS = 5_000
/** หน่วงการแสดงผล = รอบส่งของอุปกรณ์สูงสุด 30 วิ + รอบดึง 5 วิ + เผื่อเครือข่าย */
export const LIVE_DELAY_MS = 40_000

export const LIVE_PLAYBACK: TwinPlaybackOptions = {
  delayMs: LIVE_DELAY_MS,
  keepMs: LIVE_WINDOW_MS + 10_000,
  // เลย frame สุดท้าย 3 วิ = ข้อมูลขาด (อุปกรณ์ส่ง frame ทุกวินาทีขณะมีรถ)
  staleAfterMs: 3_000,
}

export type FetchIcwsFrames = (intersectionId: string, window: { from: string; to: string }) => Promise<IcwsFrame[]>

const fetchFrames: FetchIcwsFrames = (id, window) => getIcwsFramesAPI(id, window).then((r) => expectFrames(r.data))

export interface IcwsLiveFeedOptions {
  intersectionId: string
  geom: TwinGeometry
  legs: IcwsLiveLegs
  /** แทนที่ตัวดึงได้ (ทดสอบ) */
  fetch?: FetchIcwsFrames
  pollMs?: number
  windowMs?: number
  delayMs?: number
}

export const createIcwsLiveFeed = ({
  intersectionId,
  geom,
  legs,
  fetch = fetchFrames,
  pollMs = LIVE_POLL_MS,
  windowMs = LIVE_WINDOW_MS,
  delayMs = LIVE_DELAY_MS,
}: IcwsLiveFeedOptions): TwinFeed => ({
  start: (onFrame, onEvent, onBatch, onStatus) => {
    const state = createLiveTrackState()
    let stopped = false
    let first = true
    let timer: ReturnType<typeof setTimeout> | undefined

    const poll = async () => {
      const to = new Date()
      const from = new Date(to.getTime() - windowMs)
      try {
        const raw = await fetch(intersectionId, { from: from.toISOString(), to: to.toISOString() })
        if (stopped) return
        const newest = raw.reduce((max, f) => Math.max(max, Date.parse(f.ts) || -Infinity), -Infinity)
        const { frames, events } = buildTwinFrames(raw, geom, legs, state, {
          eventsFrom: first ? newest - delayMs : -Infinity,
        })
        if (frames.length === 0) {
          onStatus?.('no-data')
        } else {
          first = false
          if (onBatch) onBatch(frames)
          else frames.forEach(onFrame)
          events.forEach(onEvent)
          onStatus?.('receiving')
        }
      } catch {
        if (!stopped) onStatus?.('error')
      } finally {
        if (!stopped) timer = setTimeout(poll, pollMs)
      }
    }

    void poll()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  },
})
