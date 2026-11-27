import { CAR_L, MIN_GAP, STOP_LINE_D, TURN_R, pointAt, type TwinGeometry, type TwinLeg } from './geometry'
import type { TwinEvent, TwinFeed, TwinFrame, TwinRadarState, TwinVehicleState } from './types'

// แหล่งข้อมูลจำลองของ digital twin — ใช้ระหว่างที่ยังไม่มี API เรดาร์จริง
//
// จำลองรถบนทางแยกแล้วส่งออกเป็น `TwinFrame` ทุก 200 ms พร้อมความหน่วงเครือข่าย
// แบบสุ่ม เหมือนที่ BE จะส่งมา ตรรกะของระบบ Your Speed ที่จำลอง:
//   • เรดาร์สายหลักตรวจพบรถในลำคลื่น → ป้ายเตือนฝั่งทางรองกระพริบ และค้างไว้จน
//     รถคันนั้นพ้นทางแยก
//   • รถทางรองหยุดรอที่เส้นหยุดขณะป้ายเตือนทำงาน ออกตัวเมื่อสายหลักว่าง
//   • เรดาร์ทางรองใช้นับรถอย่างเดียว ไม่ได้สั่งป้าย

const TICK_MS = 200
const LATENCY_MS = 150
const LATENCY_JITTER_MS = 60
const PREWARM_S = 25

/** ระยะตามเส้นทางของรถที่จอดชิดเส้นหยุด (กึ่งกลางรถ) */
const STOP_S = -(STOP_LINE_D + CAR_L / 2 + 0.5)
/** ความเร็วขณะเลี้ยวในทางแยก (ม./วินาที) */
const TURN_SPEED = 6.5
const ACCEL = 2.4
const BRAKE = 3
const HARD_BRAKE = 7
/** ป้ายเตือนดับแล้วต้องว่างต่อเนื่องเท่านี้ (วินาที) รถทางรองจึงออกตัว */
const CLEAR_HOLD_S = 0.8
/** สายหลักยังถือว่า "มีรถ" จนรถพ้นกลางทางแยกไปเท่านี้ (เมตร) */
const MAIN_CLEAR_S = 10
const MAX_CARS = 40
const MAX_QUEUE = 4

const MAIN_SPAWN_MEAN_S = 12
const MAIN_SPAWN_MIN_S = 2.5
const MINOR_SPAWN_MEAN_S = 17
const MINOR_SPAWN_MIN_S = 4

interface SimCar {
  id: number
  from: TwinLeg
  to: TwinLeg
  s: number
  /** ม./วินาที */
  v: number
  cruise: number
  exitCruise: number
  /** ไม่ได้วิ่งตรงผ่านสายหลัก → ต้องชะลอในทางแยก */
  turning: boolean
  /** (รถทางรอง) ตัดสินใจเข้าทางแยกแล้ว ไม่หยุดที่เส้นหยุดอีก */
  committed: boolean
  waited: boolean
  counted: boolean
  state: TwinVehicleState
}

const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo)
const expo = (mean: number, min: number) => min - Math.log(1 - Math.random()) * (mean - min)
const kmh = (ms: number) => ms * 3.6

/** มุมของขา (เรเดียน) มองจากกลางทางแยกออกไป */
const legAngle = (leg: TwinLeg) => {
  const p = pointAt(leg, Math.min(40, leg.length))
  return Math.atan2(p.x, p.y)
}
const angleGap = (a: number, b: number) => {
  const d = Math.abs(a - b) % (Math.PI * 2)
  return d > Math.PI ? Math.PI * 2 - d : d
}

export const createMockTwinFeed = (geom: TwinGeometry): TwinFeed => ({
  start: (onFrame, onEvent) => {
    const legs = geom.legs
    const mains = legs.filter((l) => l.role === 'main')
    const minors = legs.filter((l) => l.role === 'minor')
    if (legs.length < 2) return () => {}

    const angles = new Map(legs.map((l) => [l.phase, legAngle(l)]))
    /** ขาที่ "ตรงไป" ของแต่ละขา = ขาสายหลักอีกขาที่ทำมุมใกล้ 180° ที่สุด */
    const straight = new Map<number, TwinLeg>()
    for (const leg of mains) {
      const others = mains.filter((l) => l !== leg)
      const pool = others.length > 0 ? others : legs.filter((l) => l !== leg)
      const a = angles.get(leg.phase) ?? 0
      straight.set(
        leg.phase,
        pool.reduce((best, l) => (angleGap(angles.get(l.phase) ?? 0, a) > angleGap(angles.get(best.phase) ?? 0, a) ? l : best)),
      )
    }

    let cars: SimCar[] = []
    let nextId = 1
    let warning = false
    let clearFor = 99
    const counts: Record<string, number> = Object.fromEntries(legs.map((l) => [l.radarId, 0]))
    const spawnIn = new Map<number, number>(
      legs.map((l) => [
        l.phase,
        l.role === 'main' ? rand(0, MAIN_SPAWN_MEAN_S * 0.6) : rand(0, MINOR_SPAWN_MEAN_S * 0.6),
      ]),
    )
    let events: TwinEvent[] = []
    const emit = (kind: TwinEvent['kind'], msg: string, ts: number) => events.push({ ts, kind, msg })

    const pickRoute = (from: TwinLeg): TwinLeg => {
      if (from.role === 'main') {
        const through = straight.get(from.phase) ?? legs.find((l) => l !== from)!
        return minors.length > 0 && Math.random() < 0.1 ? minors[Math.floor(Math.random() * minors.length)] : through
      }
      const otherMinors = minors.filter((l) => l !== from)
      if (mains.length === 0 || (otherMinors.length > 0 && Math.random() < 0.3)) {
        const pool = otherMinors.length > 0 ? otherMinors : legs.filter((l) => l !== from)
        return pool[Math.floor(Math.random() * pool.length)]
      }
      return mains[Math.floor(Math.random() * mains.length)]
    }

    const trySpawn = (leg: TwinLeg) => {
      if (cars.length >= MAX_CARS) return false
      const entryBusy = cars.some((c) => c.from === leg && c.s < -leg.length + MIN_GAP * 2.5)
      if (entryBusy) return false
      if (leg.role === 'minor') {
        const queued = cars.filter((c) => c.from === leg && !c.committed && c.v < 1).length
        if (queued >= MAX_QUEUE) return false
      }
      const to = pickRoute(leg)
      const isMain = leg.role === 'main'
      const cruise = isMain ? rand(50, 95) / 3.6 : rand(30, 45) / 3.6
      cars.push({
        id: nextId++,
        from: leg,
        to,
        s: -leg.length,
        v: cruise,
        cruise,
        exitCruise: to.role === 'main' ? Math.max(cruise, rand(50, 70) / 3.6) : Math.min(cruise, rand(30, 45) / 3.6),
        turning: !(isMain && to === straight.get(leg.phase)),
        // รถสายหลักมีสิทธิ์ไปก่อนเสมอ
        committed: isMain,
        waited: false,
        counted: false,
        state: 'moving',
      })
      return true
    }

    /** ระยะถึงคันหน้าบนเส้นทางเดียวกัน (Infinity = ไม่มี) */
    const gapAhead = (car: SimCar): number => {
      let gap = Infinity
      for (const o of cars) {
        if (o === car || o.s <= car.s) continue
        const sameLane = o.s < 0 ? o.from === car.from : o.to === car.to
        if (sameLane) gap = Math.min(gap, o.s - car.s)
      }
      return gap
    }

    const step = (dt: number, ts: number, live: boolean) => {
      // 1) รถใหม่
      for (const leg of legs) {
        const left = (spawnIn.get(leg.phase) ?? 0) - dt
        if (left > 0) {
          spawnIn.set(leg.phase, left)
          continue
        }
        const ok = trySpawn(leg)
        spawnIn.set(
          leg.phase,
          ok
            ? leg.role === 'main'
              ? expo(MAIN_SPAWN_MEAN_S, MAIN_SPAWN_MIN_S)
              : expo(MINOR_SPAWN_MEAN_S, MINOR_SPAWN_MIN_S)
            : 1,
        )
      }

      // 2) สถานะป้ายเตือนจากตำแหน่งรถสายหลัก ณ ต้นรอบ
      const trigger = cars.find(
        (c) => c.from.role === 'main' && c.s >= -c.from.zone[1] && c.s <= MAIN_CLEAR_S,
      )
      const nowWarning = trigger !== undefined
      if (live && nowWarning && !warning && trigger) {
        emit(
          'warn',
          `${trigger.from.radarId} ตรวจพบรถสายหลัก ${Math.round(kmh(trigger.v))} กม./ชม. — ป้ายเตือนกระพริบ`,
          ts,
        )
      }
      if (live && !nowWarning && warning) emit('ok', 'สายหลักว่าง — ป้ายเตือนดับ', ts)
      warning = nowWarning
      clearFor = warning ? 0 : clearFor + dt

      // 3) เคลื่อนรถ — เรียงจากคันที่อยู่หน้าสุดก่อน เพื่อให้คันหลังเห็นตำแหน่งใหม่ของคันหน้า
      cars.sort((a, b) => b.s - a.s)
      for (const car of cars) {
        let allowed = car.s > TURN_R + 6 ? car.exitCruise : car.cruise

        // ชะลอเข้าทางแยกเมื่อต้องเลี้ยว
        if (car.turning && car.s <= TURN_R + 6) {
          const dist = -TURN_R - 5 - car.s
          allowed = Math.min(allowed, dist > 0 ? Math.sqrt(TURN_SPEED ** 2 + 2 * 2.2 * dist) : TURN_SPEED)
        }

        // รถทางรอง: ต้องหยุดที่เส้นหยุดถ้าป้ายเตือนทำงาน / มีรถอยู่ในทางแยก
        let mustStop = false
        if (!car.committed) {
          const busy = cars.some(
            (o) => o !== car && o.from !== car.from && o.committed && o.s > STOP_S - 4 && o.s < TURN_R + 4,
          )
          mustStop = warning || clearFor < CLEAR_HOLD_S || busy
          const toLine = STOP_S - car.s
          if (!mustStop && toLine <= (car.v * car.v) / (2 * BRAKE) + 2) {
            car.committed = true
            if (live && car.waited) emit('info', `รถทางรอง (${car.from.radarId}) ออกตัวเข้าทางแยก`, ts)
          } else if (mustStop) {
            allowed = Math.min(allowed, toLine > 0.05 ? Math.sqrt(2 * BRAKE * toLine) : 0)
          }
        }

        // รถสายหลัก: ผ่อนความเร็วถ้ารถทางรองยังข้ามทางแยกไม่พ้น (กันรถซ้อนกันกลางแยก)
        if (car.from.role === 'main' && car.s < STOP_S) {
          const crossing = cars.some(
            (o) => o.from.role === 'minor' && o.committed && o.to !== car.to && o.s > STOP_S - 1 && o.s < TURN_R + 4,
          )
          if (crossing) allowed = Math.min(allowed, Math.sqrt(2 * BRAKE * (STOP_S - car.s)))
        }

        // ตามคันหน้า
        const gap = gapAhead(car)
        if (gap !== Infinity) allowed = Math.min(allowed, Math.max(0, (gap - MIN_GAP) / 1.1))

        car.v = allowed >= car.v ? Math.min(allowed, car.v + ACCEL * dt) : Math.max(allowed, car.v - HARD_BRAKE * dt)
        car.s += car.v * dt
        if (!car.committed && mustStop && car.s > STOP_S) {
          car.s = STOP_S
          car.v = 0
        }

        // เรดาร์ของขาที่รถเข้ามา นับรถเมื่อเข้าลำคลื่นครั้งแรก
        if (!car.counted && car.s >= -car.from.zone[1]) {
          car.counted = true
          counts[car.from.radarId] += 1
        }

        const inbound = car.s < 0
        if (car.from.role === 'main') {
          car.state = car.s >= -car.from.zone[1] && car.s <= MAIN_CLEAR_S ? 'detected' : 'moving'
        } else if (!car.committed && car.v < 0.5 && inbound) {
          car.state = 'waiting'
          if (!car.waited) {
            car.waited = true
            if (live && car.s >= STOP_S - 1) emit('info', `${car.from.radarId} รถทางรองหยุดรอที่เส้นหยุด`, ts)
          }
        } else {
          car.state = 'moving'
        }
      }
      cars = cars.filter((c) => c.s <= c.to.length)
    }

    const snapshot = (ts: number): TwinFrame => {
      const radars: Record<string, TwinRadarState> = {}
      for (const leg of legs) {
        const detected = cars.some((c) => c.from === leg && -c.s >= leg.zone[0] && -c.s <= leg.zone[1])
        radars[leg.radarId] = { detected, count: counts[leg.radarId] }
      }
      const mainMoving = cars.filter((c) => c.from.role === 'main' && c.v > 1)
      return {
        ts,
        vehicles: cars.map((c) => ({
          id: c.id,
          from: c.from.phase,
          to: c.to.phase,
          s: Math.round(c.s * 100) / 100,
          speed: Math.round(kmh(c.v) * 10) / 10,
          state: c.state,
        })),
        radars,
        warning,
        queue: cars.filter((c) => c.state === 'waiting').length,
        avgSpeed:
          mainMoving.length > 0
            ? Math.round((mainMoving.reduce((sum, c) => sum + kmh(c.v), 0) / mainMoving.length) * 10) / 10
            : 0,
      }
    }

    // เดินตัวจำลองล่วงหน้า ให้ทางแยกมีรถอยู่แล้วตั้งแต่ frame แรก (ไม่ส่งเหตุการณ์/ไม่นับรถ)
    for (let t = 0; t < PREWARM_S; t += TICK_MS / 1000) step(TICK_MS / 1000, 0, false)
    for (const key of Object.keys(counts)) counts[key] = 0
    // รถที่อยู่ในลำคลื่นอยู่แล้วตอนเริ่ม นับเป็นคันแรกของเรดาร์ตัวนั้น —
    // ไม่งั้นแผงสถานะจะขึ้น "ตรวจพบ" คู่กับยอดสะสม 0 คัน
    for (const car of cars) {
      const dist = -car.s
      if (dist >= car.from.zone[0] && dist <= car.from.zone[1]) counts[car.from.radarId] += 1
    }
    // เหตุการณ์ชุดแรก ให้แผง "เหตุการณ์ล่าสุด" บอกสถานะตั้งต้นได้ทันที ไม่ต้องรอการเปลี่ยนสถานะครั้งถัดไป
    const startTs = Date.now()
    emit('info', `เชื่อมต่อเรดาร์ ${legs.length} ตัว — เริ่มรับข้อมูล`, startTs)
    if (warning) emit('warn', 'มีรถสายหลักอยู่ในโซนเรดาร์ — ป้ายเตือนกระพริบ', startTs)

    const pending = new Set<ReturnType<typeof setTimeout>>()
    let last = Date.now()

    const tick = () => {
      const now = Date.now()
      // แท็บถูกพักไว้ (interval ถูกหน่วง) → ไม่ให้รถกระโดดข้ามทางแยก
      const dt = Math.min((now - last) / 1000, 0.5)
      last = now
      step(dt, now, true)

      const frame = snapshot(now)
      const out = events
      events = []
      const latency = LATENCY_MS + (Math.random() * 2 - 1) * LATENCY_JITTER_MS
      const handle = setTimeout(() => {
        pending.delete(handle)
        onFrame(frame)
        for (const e of out) onEvent(e)
      }, latency)
      pending.add(handle)
    }

    const interval = setInterval(tick, TICK_MS)
    return () => {
      clearInterval(interval)
      for (const handle of pending) clearTimeout(handle)
      pending.clear()
    }
  },
})
