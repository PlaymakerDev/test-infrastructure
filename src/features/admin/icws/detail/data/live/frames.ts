import type { IcwsLegRole } from '@/types/icws'
import type { IcwsFrame, IcwsFrameObject } from '@/types/icws/api'
import { alongLeg, STOP_LINE_D, type TwinGeometry } from '../twin/geometry'
import type { TwinEvent, TwinFrame, TwinRadarState, TwinVehicle, TwinVehicleState } from '../twin/types'
import type { IcwsLiveLegs } from './legs'

// frames ของ API (`/icws/v1/intersections/{id}/frames` — รถเป็นพิกัด lat/lng ทุก 1 วินาที) →
// TwinFrame ที่ตัวเล่นย้อนหลังและแผนที่ใช้อยู่แล้ว (รถเป็น "ระยะตามเส้นทาง" จากขาเข้าไปขาออก)
//
// เรดาร์เห็นรถเฉพาะบนขาของตัวเอง ช่วงที่รถข้ามกลางทางแยกจึงไม่มีใครเห็น — ถ้าเห็นคันเดิมอีกครั้ง
// ภายใน MAX_BRIDGE_MS จะลากต่อผ่านกลางแยกตามเส้นโค้งเลี้ยวของแผนที่ (ไม่หายแล้วโผล่)
//
// ⚠ API ไม่มีสถานะป้ายเตือนจริง: ที่นี่ถือว่าป้ายทำงานเมื่อเรดาร์สายหลักเห็นรถกำลังเข้าทางแยก
// (กติกาเดียวกับตัวจำลอง) — ตัวควบคุมจริงอาจหน่วง/คิดเวลาถึงทางแยก ต้องให้ BE ส่งสถานะป้ายมา

/** ช่องว่างสูงสุดระหว่างสองครั้งที่เห็นรถคันเดิมที่ยังลากต่อเป็นการเคลื่อนที่เดียว (ค่าเดียวกับ
 *  DEFAULT_INTERPOLATE ใน commit 98f7d7a6 ของคุณอาม) */
export const MAX_BRIDGE_MS = 8000
/** frame ห่างกันเกินนี้ = ช่วงที่อุปกรณ์ไม่ได้ส่ง → เติม frame ว่างทุก 1 วินาที ไม่อย่างนั้นตัวเล่น
 *  จะเดารถคันสุดท้ายวิ่งต่อไปตลอดช่วงที่ขาด */
const GAP_FILL_MS = 1500
const FILL_STEP_MS = 1000
/** รถสายรองที่ช้ากว่านี้ในระยะใกล้เส้นหยุด = จอดรอ */
const WAITING_KMH = 5
const WAITING_WITHIN_M = STOP_LINE_D + 25

interface Sighting {
  t: number
  approaching: boolean
  phase: number
  /** ระยะตามขาจากกลางทางแยก (เมตร) */
  d: number
  speed: number
}

interface Track {
  id: string
  sightings: Sighting[]
  /** ขาเข้า (เห็นตอนกำลังเข้า) / ขาออก (เห็นตอนกำลังออก) / ต้นทางที่ API บอกตอนขาออก */
  from?: number
  to?: number
  origin?: number
}

interface Seen {
  track: string
  s: Sighting
  state: TwinVehicleState
}

/** สถานะที่ต้องจำข้ามรอบการดึง (แต่ละรอบดึงซ้ำทั้งหน้าต่างเวลา) */
export interface LiveTrackState {
  /** track_id → id ตัวเลขของ TwinVehicle — คงที่ตลอดอายุหน้า */
  ids: Map<string, number>
  nextId: number
  /** รหัสเรดาร์ → (track_id → เวลาที่เห็นขาเข้าครั้งแรก) สำหรับยอดสะสม */
  firstSeen: Map<string, Map<string, number>>
  /** frame ล่าสุดที่สร้างเหตุการณ์ไปแล้ว — เหตุการณ์ออกครั้งเดียวแม้ frame ถูกสร้างใหม่ทุกรอบ */
  eventWatermark: number
  prevWarning: boolean | null
  /** track_id → รหัสเรดาร์ ของรถสายรองที่จอดรอใน frame ก่อนหน้า */
  prevWaiting: Map<string, string>
}

export const createLiveTrackState = (): LiveTrackState => ({
  ids: new Map(),
  nextId: 1,
  firstSeen: new Map(),
  eventWatermark: -Infinity,
  prevWarning: null,
  prevWaiting: new Map(),
})

export interface BuildTwinFramesOptions {
  /** เหตุการณ์ของ frame ก่อนเวลานี้ไม่ส่ง (สถานะยังคำนวณต่อเนื่อง) — รอบแรกใช้ "frame ใหม่สุด − ค่าหน่วง"
   *  ไม่อย่างนั้นเหตุการณ์ทั้งหน้าต่างย้อนหลังจะเทลงแผงพร้อมกันตอนเปิดหน้า */
  eventsFrom?: number
}

const round1 = (v: number) => Math.round(v * 10) / 10
const round2 = (v: number) => Math.round(v * 100) / 100

/** จำนวนค่าใน `sorted` ที่ ≤ `t` */
const countUpTo = (sorted: number[], t: number) => {
  let lo = 0
  let hi = sorted.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (sorted[mid] <= t) lo = mid + 1
    else hi = mid
  }
  return lo
}

export const buildTwinFrames = (
  raw: IcwsFrame[],
  geom: TwinGeometry,
  legs: IcwsLiveLegs,
  state: LiveTrackState,
  { eventsFrom = -Infinity }: BuildTwinFramesOptions = {},
): { frames: TwinFrame[]; events: TwinEvent[] } => {
  const roleOfPhase = new Map<number, IcwsLegRole>(geom.legs.map((l) => [l.phase, l.role]))
  const radarOfPhase = new Map<number, string>(geom.legs.map((l) => [l.phase, l.radarId]))

  // 1) รวม frame เวลาเดียวกัน (อุปกรณ์หลายตัวส่งเวลาเดียวกันได้) — รถคันเดิมนับครั้งเดียว
  const byTs = new Map<number, Map<string, IcwsFrameObject>>()
  for (const frame of raw) {
    const t = Date.parse(frame.ts)
    if (!Number.isFinite(t)) continue
    let objects = byTs.get(t)
    if (!objects) byTs.set(t, (objects = new Map()))
    for (const o of frame.objects ?? []) {
      if (o?.track_id && !objects.has(o.track_id)) objects.set(o.track_id, o)
    }
  }
  const realTimes = [...byTs.keys()].sort((a, b) => a - b)
  if (realTimes.length === 0) return { frames: [], events: [] }

  // 2) เวลาของ frame ที่จะส่ง = frame จริง + frame ว่างในช่วงที่ขาด
  const times: number[] = []
  for (let i = 0; i < realTimes.length; i++) {
    const t = realTimes[i]
    const next = realTimes[i + 1]
    times.push(t)
    if (next !== undefined && next - t > GAP_FILL_MS) {
      for (let f = t + FILL_STEP_MS; f < next - FILL_STEP_MS / 2; f += FILL_STEP_MS) times.push(f)
    }
  }

  // 3) จุดที่เห็นรถแต่ละคัน (ระยะตามขาจากกลางแยก)
  const tracks = new Map<string, Track>()
  for (const t of realTimes) {
    for (const o of byTs.get(t)!.values()) {
      const phase = legs.phaseOf.get(o.approach_id)
      if (phase === undefined) continue
      const leg = geom.legByPhase.get(phase)
      if (!leg || !Number.isFinite(o.lat) || !Number.isFinite(o.lng)) continue
      const p = geom.toLocal([o.lng, o.lat])
      const approaching = o.direction !== 'leaving'
      let track = tracks.get(o.track_id)
      if (!track) tracks.set(o.track_id, (track = { id: o.track_id, sightings: [] }))
      track.sightings.push({
        t,
        approaching,
        phase,
        d: alongLeg(leg, p.x, p.y),
        speed: Number.isFinite(o.speed_kmh) ? o.speed_kmh : 0,
      })
      if (approaching) {
        track.from ??= phase
      } else {
        track.to ??= phase
        const origin = o.origin_approach_id ? legs.phaseOf.get(o.origin_approach_id) : undefined
        if (origin !== undefined) track.origin ??= origin
      }
    }
  }

  const stateOf = (s: Sighting): TwinVehicleState => {
    if (!s.approaching) return 'moving'
    if (roleOfPhase.get(s.phase) === 'main') return 'detected'
    return s.speed < WAITING_KMH && s.d <= WAITING_WITHIN_M ? 'waiting' : 'moving'
  }

  // 4) วางรถลงทุก frame + ลากต่อช่วงที่ไม่มีเรดาร์เห็น
  const vehiclesAt = new Map<number, TwinVehicle[]>(times.map((t) => [t, []]))
  const seenAt = new Map<number, Seen[]>(realTimes.map((t) => [t, []]))
  const indexOf = new Map<number, number>(times.map((t, i) => [t, i]))

  for (const track of tracks.values()) {
    const from = track.from ?? track.origin ?? (track.to !== undefined ? legs.entryOf.get(track.to) : undefined)
    const to = track.to ?? (from !== undefined ? legs.exitOf.get(from) : undefined)
    if (from === undefined || to === undefined) continue
    // เส้นทางเดียวต่อคัน: ขาเข้าต้องอยู่บน from ขาออกต้องอยู่บน to (จุดหลงขาจากสัญญาณรบกวนทิ้ง)
    const list = track.sightings.filter((s) => (s.approaching ? s.phase === from : s.phase === to))
    if (list.length === 0) continue
    let id = state.ids.get(track.id)
    if (id === undefined) {
      id = state.nextId++
      state.ids.set(track.id, id)
    }
    for (let i = 0; i < list.length; i++) {
      const a = list[i]
      const sa = a.approaching ? -a.d : a.d
      const vState = stateOf(a)
      vehiclesAt.get(a.t)!.push({ id, from, to, s: round2(sa), speed: round1(a.speed), state: vState })
      seenAt.get(a.t)!.push({ track: track.id, s: a, state: vState })

      const b = list[i + 1]
      if (!b || b.t - a.t > MAX_BRIDGE_MS) continue
      const sb = b.approaching ? -b.d : b.d
      // หลุดลำคลื่นชั่วครู่บนขาเดิม → สถานะเดิม · ข้ามกลางแยก → รถทั่วไป
      const bridgeState = a.approaching && b.approaching ? vState : 'moving'
      for (let k = indexOf.get(a.t)! + 1; k < times.length && times[k] < b.t; k++) {
        const r = (times[k] - a.t) / (b.t - a.t)
        vehiclesAt.get(times[k])!.push({
          id,
          from,
          to,
          s: round2(sa + (sb - sa) * r),
          speed: round1(a.speed + (b.speed - a.speed) * r),
          state: bridgeState,
        })
      }
    }
  }

  // 5) ยอดสะสมของเรดาร์ = รถแต่ละคันนับครั้งเดียว ณ เวลาที่เห็นขาเข้าบนขาของเรดาร์นั้นครั้งแรก
  for (const [t, seen] of seenAt) {
    for (const { track, s } of seen) {
      if (!s.approaching) continue
      const radarId = radarOfPhase.get(s.phase)!
      let byTrack = state.firstSeen.get(radarId)
      if (!byTrack) state.firstSeen.set(radarId, (byTrack = new Map()))
      const prev = byTrack.get(track)
      if (prev === undefined || t < prev) byTrack.set(track, t)
    }
  }
  const firstTimes = new Map<string, number[]>(
    [...state.firstSeen].map(([radarId, byTrack]) => [radarId, [...byTrack.values()].sort((a, b) => a - b)]),
  )

  // 6) ประกอบ frame — สถานะเรดาร์/ป้ายเตือนตัดสินจากจุดที่เรดาร์เห็นจริงเท่านั้น
  const frames: TwinFrame[] = times.map((t) => {
    const seen = seenAt.get(t) ?? []
    const radars: Record<string, TwinRadarState> = {}
    for (const leg of geom.legs) {
      radars[leg.radarId] = {
        detected: seen.some(({ s }) => s.approaching && s.phase === leg.phase),
        count: countUpTo(firstTimes.get(leg.radarId) ?? [], t),
      }
    }
    const mainMoving = seen.filter(({ s }) => roleOfPhase.get(s.phase) === 'main' && s.speed > 1)
    return {
      ts: t,
      vehicles: vehiclesAt.get(t) ?? [],
      radars,
      warning: seen.some(({ state: vState }) => vState === 'detected'),
      queue: seen.filter(({ state: vState }) => vState === 'waiting').length,
      avgSpeed:
        mainMoving.length > 0 ? round1(mainMoving.reduce((sum, e) => sum + e.s.speed, 0) / mainMoving.length) : 0,
    }
  })

  // 7) เหตุการณ์ — คำเดียวกับตัวจำลอง (mockFeed.ts)
  const events: TwinEvent[] = []
  for (const frame of frames) {
    if (frame.ts <= state.eventWatermark) continue
    const seen = seenAt.get(frame.ts) ?? []
    const waiting = new Map(
      seen.filter((e) => e.state === 'waiting').map((e) => [e.track, radarOfPhase.get(e.s.phase)!] as const),
    )
    const emit = frame.ts >= eventsFrom
    if (state.prevWarning === null || !emit) {
      if (emit) {
        events.push({ ts: frame.ts, kind: 'info', msg: `เชื่อมต่อเรดาร์ ${geom.legs.length} ตัว — เริ่มรับข้อมูล` })
        if (frame.warning) {
          events.push({ ts: frame.ts, kind: 'warn', msg: 'มีรถสายหลักอยู่ในโซนเรดาร์ — ป้ายเตือนกระพริบ' })
        }
      }
    } else {
      if (frame.warning && !state.prevWarning) {
        const trigger = seen.find((e) => e.state === 'detected')!
        events.push({
          ts: frame.ts,
          kind: 'warn',
          msg: `${radarOfPhase.get(trigger.s.phase)} ตรวจพบรถสายหลัก ${Math.round(trigger.s.speed)} กม./ชม. — ป้ายเตือนกระพริบ`,
        })
      }
      if (!frame.warning && state.prevWarning) {
        events.push({ ts: frame.ts, kind: 'ok', msg: 'สายหลักว่าง — ป้ายเตือนดับ' })
      }
      for (const [track, radarId] of waiting) {
        if (!state.prevWaiting.has(track)) {
          events.push({ ts: frame.ts, kind: 'info', msg: `${radarId} รถทางรองหยุดรอที่เส้นหยุด` })
        }
      }
      for (const [track, radarId] of state.prevWaiting) {
        if (!waiting.has(track)) events.push({ ts: frame.ts, kind: 'info', msg: `รถทางรอง (${radarId}) ออกตัวเข้าทางแยก` })
      }
    }
    // ช่วงก่อน eventsFrom: เดินสถานะไปเงียบ ๆ แต่ยังไม่นับว่า "เริ่มแล้ว" (prevWarning คง null)
    if (emit) state.prevWarning = frame.warning
    state.prevWaiting = waiting
    state.eventWatermark = frame.ts
  }

  return { frames, events }
}
