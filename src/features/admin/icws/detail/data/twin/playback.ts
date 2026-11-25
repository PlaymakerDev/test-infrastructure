import type { TwinEvent, TwinFrame, TwinVehicle } from './types'

// ตัวเล่นย้อนหลังของ digital twin
//
// ข้อมูลเรดาร์มาถึงเป็นช่วง ๆ (ทุก ~200 ms) และมาช้าไม่เท่ากัน ถ้าวาดรถตาม frame
// ล่าสุดทันที รถจะกระตุก วิธีที่ใช้คือ "เล่นย้อนหลัง": เก็บ frame ไว้ในคิว แล้ววาด
// สภาพ ณ เวลา (ปัจจุบัน − หน่วง) โดยประมาณค่าระหว่างสอง frame ที่คร่อมเวลานั้น
// รถบนแผนที่จึงตรงกับที่เรดาร์วัดจริงทุกคัน เพียงแต่ช้ากว่าความจริงเท่ากับค่าหน่วง
//
// นาฬิกาของต้นทางกับเบราว์เซอร์อาจไม่ตรงกัน จึงไม่เทียบ `frame.ts` กับ `Date.now()`
// ตรง ๆ แต่ประมาณส่วนต่างจาก frame ที่มาถึงเร็วที่สุด (`offset`)

/** หน่วงการแสดงผล — ต้องมากกว่า (ช่วงห่างของ frame + ความหน่วงเครือข่ายที่แกว่ง) */
export const PLAYBACK_DELAY_MS = 900
/** เก็บ frame ย้อนหลังไว้เท่านี้ */
const KEEP_MS = 6000
/** ข้อมูลขาดช่วง: เดารถต่อไปตามความเร็วเดิมได้ไม่เกินเท่านี้ แล้วหยุดนิ่ง */
const MAX_EXTRAPOLATE_MS = 500

export interface TwinPlaybackOptions {
  delayMs?: number
  /** เก็บ frame ย้อนหลังนับจาก frame ใหม่สุด — ต้องมากกว่า `delayMs` */
  keepMs?: number
  /** เลย frame สุดท้ายเกินเท่านี้ = ข้อมูลขาด: ล้างรถ/ป้ายเตือนแทนการค้างภาพสุดท้าย
   *  (ตัวจำลองส่งต่อเนื่องเสมอ จึงไม่ใช้) */
  staleAfterMs?: number
}

export interface TwinSample extends Omit<TwinFrame, 'ts'> {
  /** เวลาของต้นทางที่กำลังแสดงอยู่ */
  ts: number
  /** ไม่มีข้อมูลที่เวลานี้ (เลย frame สุดท้ายเกิน `staleAfterMs`) */
  stale?: boolean
}

export interface TwinPlayback {
  push: (frame: TwinFrame, receivedAt?: number) => void
  /** แทนที่ frame ทั้งช่วงเวลาของชุดนี้ (ใช้กับแหล่งข้อมูลที่ดึงซ้ำทั้งหน้าต่างทุกรอบ) */
  replace: (frames: TwinFrame[], receivedAt?: number) => void
  pushEvent: (event: TwinEvent) => void
  /** สภาพทางแยกที่ควรแสดง ณ เวลา `now` — null ระหว่างรอข้อมูลชุดแรก */
  sample: (now: number) => TwinSample | null
  /** เหตุการณ์ที่ถึงเวลาแสดงแล้ว (ตรงจังหวะกับรถบนแผนที่) */
  drainEvents: (now: number) => TwinEvent[]
}

export const createTwinPlayback = ({
  delayMs = PLAYBACK_DELAY_MS,
  keepMs = KEEP_MS,
  staleAfterMs = Infinity,
}: TwinPlaybackOptions = {}): TwinPlayback => {
  let frames: TwinFrame[] = []
  let events: TwinEvent[] = []
  let offset = Infinity

  const playhead = (now: number) => now - offset - delayMs
  const prune = () => {
    const cutoff = frames[frames.length - 1].ts - keepMs
    if (frames[0].ts < cutoff) frames = frames.filter((f) => f.ts >= cutoff)
  }

  return {
    push: (frame, receivedAt = Date.now()) => {
      offset = Math.min(offset, receivedAt - frame.ts)
      // ปกติมาตามลำดับ — แทรกให้ถูกที่เผื่อ frame มาสลับกัน
      let i = frames.length
      while (i > 0 && frames[i - 1].ts > frame.ts) i--
      frames.splice(i, 0, frame)
      prune()
    },

    replace: (batch, receivedAt = Date.now()) => {
      if (batch.length === 0) return
      const sorted = [...batch].sort((x, y) => x.ts - y.ts)
      const first = sorted[0].ts
      const last = sorted[sorted.length - 1].ts
      offset = Math.min(offset, receivedAt - last)
      frames = [...frames.filter((f) => f.ts < first), ...sorted, ...frames.filter((f) => f.ts > last)]
      prune()
    },

    pushEvent: (event) => {
      events.push(event)
    },

    sample: (now) => {
      if (frames.length === 0 || offset === Infinity) return null
      const t = playhead(now)
      if (t < frames[0].ts) return null

      let i = frames.length - 1
      while (i > 0 && frames[i].ts > t) i--
      const a = frames[i]
      const b = frames[i + 1]

      if (!b && t - a.ts > staleAfterMs) {
        // ข้อมูลขาด — ไม่ค้างรถคันสุดท้ายไว้บนแผนที่ และไม่ถือว่าเรดาร์ยังตรวจพบอยู่ (ยอดสะสมคงไว้)
        const radars = Object.fromEntries(Object.entries(a.radars).map(([id, r]) => [id, { ...r, detected: false }]))
        return { ts: t, vehicles: [], radars, warning: false, queue: 0, avgSpeed: 0, stale: true }
      }

      let vehicles: TwinVehicle[]
      if (b) {
        const span = b.ts - a.ts || 1
        const k = (t - a.ts) / span
        const next = new Map(b.vehicles.map((v) => [v.id, v]))
        vehicles = a.vehicles.map((v) => {
          const n = next.get(v.id)
          // รถที่หายไปใน frame ถัดไป (วิ่งพ้นขอบแล้ว) → เดาต่อจากความเร็วเดิม
          if (!n) return { ...v, s: v.s + (v.speed / 3.6) * ((t - a.ts) / 1000) }
          return { ...v, s: v.s + (n.s - v.s) * k, speed: v.speed + (n.speed - v.speed) * k }
        })
      } else {
        const ahead = Math.min(t - a.ts, MAX_EXTRAPOLATE_MS) / 1000
        vehicles = a.vehicles.map((v) => ({ ...v, s: v.s + (v.speed / 3.6) * ahead }))
      }

      return { ts: t, vehicles, radars: a.radars, warning: a.warning, queue: a.queue, avgSpeed: a.avgSpeed }
    },

    drainEvents: (now) => {
      if (events.length === 0 || offset === Infinity) return []
      const t = playhead(now)
      const due = events.filter((e) => e.ts <= t)
      if (due.length > 0) events = events.filter((e) => e.ts > t)
      return due
    },
  }
}
