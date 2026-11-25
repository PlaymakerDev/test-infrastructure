import { describe, expect, it } from 'vitest'
import type { APIResponseIcwsIntersection, APIResponseIcwsMaster, IcwsFrame, IcwsFrameObject } from '@/types/icws/api'
import { buildTwinGeometry } from '../twin/geometry'
import { createTwinPlayback } from '../twin/playback'
import type { TwinFrame } from '../twin/types'
import { headerFromLive, passageVolumes } from '../view'
import { buildTwinFrames, createLiveTrackState } from './frames'
import { buildLiveLegs } from './legs'
import { expectFrames, expectIntersections, IcwsApiError } from './validate'

// ทางแยก 3 ขาแบบเทมเพลตใน commit คุณอาม: ขา 1 เหนือ (หลัก) · 2 ตะวันออก (รอง) · 3 ใต้ (หลัก)
// centerline จาก 150 ม. เข้ามาถึง 12 ม. ก่อนกลางแยก, เรดาร์หนึ่งตัวต่อขา
const CENTER: [number, number] = [100.5, 13.75]
const kx = 111_320 * Math.cos((CENTER[1] * Math.PI) / 180)
const ky = 110_540
const at = (bearing: number, d: number): [number, number] => {
  const r = (bearing * Math.PI) / 180
  return [CENTER[0] + (Math.sin(r) * d) / kx, CENTER[1] + (Math.cos(r) * d) / ky]
}

const approach = (id: string, role: 'major' | 'minor', bearing: number) => ({
  approach_id: id,
  role,
  road_name: role === 'major' ? 'ทางหลวง 3020' : 'ซอยทดสอบ',
  lanes_in: 1,
  lanes_out: 1,
  lane_width_m: 3.5,
  centerline: { type: 'LineString' as const, coordinates: [at(bearing, 150), at(bearing, 12)] },
})

const MASTER: APIResponseIcwsMaster = {
  intersection_id: 'abc',
  name: 'แยกทดสอบ',
  center: { lng: CENTER[0], lat: CENTER[1] },
  master_version: 3,
  approaches: [approach('1', 'major', 0), approach('2', 'minor', 90), approach('3', 'major', 180)],
  radars: [
    { radar_id: 'R1', crossing_index: 'c1', approach_id: '1', lat: 0, lng: 0, facing: 'outward' },
    { radar_id: 'R2', crossing_index: 'c2', approach_id: '2', lat: 0, lng: 0, facing: 'outward' },
    { radar_id: 'R3', crossing_index: 'c3', approach_id: '3', lat: 0, lng: 0, facing: 'outward' },
  ],
  turns: [
    { from: '1', to: '3', turn: 'through' },
    { from: '3', to: '1', turn: 'through' },
    { from: '2', to: '1', turn: 'left' },
  ],
}

const BEARING: Record<string, number> = { '1': 0, '2': 90, '3': 180 }
const ROLE: Record<string, 'major' | 'minor'> = { '1': 'major', '2': 'minor', '3': 'major' }

const obj = (
  track: string,
  approachId: string,
  d: number,
  direction: 'approaching' | 'leaving',
  speed: number,
  origin = approachId,
): IcwsFrameObject => {
  const [lng, lat] = at(BEARING[approachId], d)
  return {
    track_id: track,
    lat,
    lng,
    heading_deg: 0,
    speed_kmh: speed,
    direction,
    lane: 1,
    approach_id: approachId,
    role: ROLE[approachId],
    origin_approach_id: origin,
  }
}

const T0 = Date.parse('2026-11-22T05:00:00.000Z')
const frame = (sec: number, objects: IcwsFrameObject[]): IcwsFrame => ({
  ts: new Date(T0 + sec * 1000).toISOString(),
  objects,
})

describe('buildLiveLegs', () => {
  it('maps approaches to phases, reverses the centerline and keeps the radar per leg', () => {
    const legs = buildLiveLegs(MASTER)!
    expect(legs.approaches.map((a) => [a.phase, a.role, a.radarId])).toEqual([
      [1, 'main', 'R1'],
      [2, 'minor', 'R2'],
      [3, 'main', 'R3'],
    ])
    const north = legs.approaches[0]
    expect(north.path[0]).toEqual(CENTER)
    expect(north.path[1]).toEqual(at(0, 12))
    expect(north.path.at(-1)).toEqual(at(0, 150))
    expect(north.bearing).toBeCloseTo(0, 0)
    expect(legs.approaches[1].bearing).toBeCloseTo(90, 0)
    expect(legs.approaches[2].bearing).toBeCloseTo(180, 0)
    expect(legs.exitOf.get(1)).toBe(3)
    expect(legs.entryOf.get(1)).toBe(3)
    expect(legs.roleOf.get('2')).toBe('minor')
  })

  it('numbers non-numeric approach ids clockwise from the leg nearest north', () => {
    const legs = buildLiveLegs({
      ...MASTER,
      approaches: [approach('S', 'major', 180), approach('E', 'minor', 95), approach('N', 'major', 350)],
      radars: [],
      turns: [],
    })!
    expect([...legs.phaseOf]).toEqual([
      ['S', 3],
      ['E', 2],
      ['N', 1],
    ])
    // ไม่มีเรดาร์ — คีย์แทนต้องไม่ซ้ำ
    expect(legs.approaches.map((a) => a.radarId)).toEqual(['P1', 'P2', 'P3'])
    // ไม่มี turns → ขาฝั่งตรงข้าม
    expect(legs.exitOf.get(1)).toBe(3)
  })

  it('returns null when nothing can be drawn', () => {
    expect(buildLiveLegs({ ...MASTER, center: null, approaches: [] })).toBeNull()
  })
})

describe('buildTwinFrames', () => {
  const legs = buildLiveLegs(MASTER)!
  const geom = buildTwinGeometry(legs.center, legs.approaches)

  // A: สายหลักจากเหนือ เห็น 3 วิ → หายกลางแยก 3 วิ → โผล่ขาใต้ (ขาออก) 2 วิ
  // B: สายรองจากตะวันออก จอดรอที่ 16 ม. วิที่ 1–3 แล้วหายไป (เข้าทางแยก)
  const FRAMES: IcwsFrame[] = [
    frame(0, [obj('A', '1', 60, 'approaching', 50)]),
    frame(1, [obj('A', '1', 46, 'approaching', 50), obj('B', '2', 16, 'approaching', 0)]),
    frame(2, [obj('A', '1', 32, 'approaching', 50), obj('B', '2', 16, 'approaching', 0)]),
    frame(3, [obj('B', '2', 16, 'approaching', 0)]),
    frame(6, [obj('A', '3', 20, 'leaving', 48, '1')]),
    frame(7, [obj('A', '3', 34, 'leaving', 48, '1')]),
  ]

  it('places vehicles by distance along their route and bridges the junction box', () => {
    const { frames } = buildTwinFrames(FRAMES, geom, legs, createLiveTrackState())
    const ts = frames.map((f) => (f.ts - T0) / 1000)
    // frame ว่างเติมในช่วงขาด (วิ 4, 5) ให้รถที่ลากต่อมีที่อยู่
    expect(ts).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    const a = (sec: number) => frames[sec].vehicles.find((v) => v.from === 1)
    expect(a(0)).toMatchObject({ from: 1, to: 3, state: 'detected' })
    expect(a(0)!.s).toBeCloseTo(-60, 0)
    expect(a(6)!.s).toBeCloseTo(20, 0)
    // วิ 3–5 ไม่มีเรดาร์เห็น — ลากจาก −32 ไป +20 เป็นเส้นตรงตามเส้นทาง
    const bridged = [3, 4, 5].map((sec) => a(sec)!.s)
    expect(bridged[0]).toBeGreaterThan(-32)
    expect(bridged[2]).toBeLessThan(20)
    expect(bridged[0]).toBeLessThan(bridged[1])
    expect(bridged[1]).toBeLessThan(bridged[2])
    expect(a(4)!.state).toBe('moving')
    // id คงที่ทั้งเส้นทาง
    expect(new Set([0, 3, 7].map((sec) => a(sec)!.id)).size).toBe(1)
  })

  it('derives radar detection, the warning sign and running counts from real sightings only', () => {
    const { frames } = buildTwinFrames(FRAMES, geom, legs, createLiveTrackState())
    expect(frames.map((f) => f.warning)).toEqual([true, true, true, false, false, false, false, false])
    expect(frames[1].radars.R1).toEqual({ detected: true, count: 1 })
    expect(frames[3].radars.R1).toEqual({ detected: false, count: 1 })
    expect(frames[0].radars.R2).toEqual({ detected: false, count: 0 })
    expect(frames[1].radars.R2).toEqual({ detected: true, count: 1 })
    expect(frames[1].queue).toBe(1)
    expect(frames[1].vehicles.find((v) => v.from === 2)?.state).toBe('waiting')
  })

  it('emits each event once, in the mock feed’s words', () => {
    const state = createLiveTrackState()
    const first = buildTwinFrames(FRAMES.slice(0, 4), geom, legs, state)
    expect(first.events.map((e) => [(e.ts - T0) / 1000, e.kind, e.msg])).toEqual([
      [0, 'info', 'เชื่อมต่อเรดาร์ 3 ตัว — เริ่มรับข้อมูล'],
      [0, 'warn', 'มีรถสายหลักอยู่ในโซนเรดาร์ — ป้ายเตือนกระพริบ'],
      [1, 'info', 'R2 รถทางรองหยุดรอที่เส้นหยุด'],
      [3, 'ok', 'สายหลักว่าง — ป้ายเตือนดับ'],
    ])
    // รอบถัดไปดึงทั้งหน้าต่างซ้ำ — เหตุการณ์เดิมไม่ออกซ้ำ, รถคันเดิมได้ id เดิม
    const idA = first.frames[0].vehicles[0].id
    const second = buildTwinFrames(FRAMES, geom, legs, state)
    expect(second.events.map((e) => [(e.ts - T0) / 1000, e.msg])).toEqual([[4, 'รถทางรอง (R2) ออกตัวเข้าทางแยก']])
    expect(second.frames[0].vehicles[0].id).toBe(idA)
  })

  it('stays silent before eventsFrom (the first poll covers a window already played)', () => {
    const { events } = buildTwinFrames(FRAMES, geom, legs, createLiveTrackState(), { eventsFrom: T0 + 2000 })
    expect(events[0]).toMatchObject({ ts: T0 + 2000, msg: 'เชื่อมต่อเรดาร์ 3 ตัว — เริ่มรับข้อมูล' })
    expect(events.every((e) => e.ts >= T0 + 2000)).toBe(true)
  })

  it('ignores objects on approaches it does not know', () => {
    const { frames } = buildTwinFrames([frame(0, [obj('X', '1', 40, 'approaching', 40), { ...obj('Y', '1', 40, 'approaching', 40), approach_id: '9' }])], geom, legs, createLiveTrackState())
    expect(frames[0].vehicles).toHaveLength(1)
  })
})

describe('passageVolumes / headerFromLive', () => {
  it('counts passages by the approach they came from, else where they left', () => {
    const legs = buildLiveLegs(MASTER)!
    const p = (origin: string | null, destination: string | null) => ({
      passage_id: 1,
      track_id: 't',
      origin_approach_id: origin,
      destination_approach_id: destination,
      turn: null,
      entered_at: '',
      exited_at: '',
    })
    expect(passageVolumes([p('1', '3'), p('3', '1'), p('2', '1'), p(null, '2'), p(null, null), p('9', null)], legs.roleOf)).toEqual({
      main: 2,
      minor: 2,
    })
  })

  it('builds the header from the intersection list and the solution sta', () => {
    const item: APIResponseIcwsIntersection = {
      intersection_id: 'abc',
      name: 'แยกทดสอบ',
      center: null,
      last_data_ts: null,
      status: 'online',
      solution_id: 7,
      project_name: null,
      road_code: 'นม.3020',
    }
    expect(headerFromLive(item, CENTER, '12+345')).toMatchObject({
      roadCode: 'นม.3020',
      installPoint: 'แยกทดสอบ กม.12+345',
      warranty: null,
      projectId: null,
      connection: 'online',
    })
    expect(headerFromLive({ ...item, name: 'แยกทดสอบ กม.12+345' }, CENTER, '12+345').installPoint).toBe('แยกทดสอบ กม.12+345')
    expect(headerFromLive({ ...item, road_code: null, status: 'offline' }, null, null)).toMatchObject({
      roadCode: '-',
      installPoint: 'แยกทดสอบ',
      connection: 'offline',
    })
  })
})

describe('validate', () => {
  it('reports a server without the ICWS service (HTML instead of JSON)', () => {
    expect(() => expectIntersections('<!DOCTYPE html><html>…')).toThrow(IcwsApiError)
    expect(() => expectIntersections('<!DOCTYPE html><html>…')).toThrow(/ยังไม่เปิดใช้งาน/)
  })

  it('treats a null list (Go nil slice) as empty', () => {
    expect(expectFrames({ frames: null })).toEqual([])
    expect(() => expectFrames({ nope: [] })).toThrow(/ไม่ตรงกับสเปก/)
  })
})

describe('playback.replace / stale', () => {
  const f = (ts: number, ids: number[]): TwinFrame => ({
    ts,
    vehicles: ids.map((id) => ({ id, from: 1, to: 3, s: -50, speed: 0, state: 'moving' as const })),
    radars: { R1: { detected: ids.length > 0, count: ids.length } },
    warning: false,
    queue: 0,
    avgSpeed: 0,
  })

  it('replaces the whole span of a batch and clears the map once data stops', () => {
    const playback = createTwinPlayback({ delayMs: 1000, keepMs: 60_000, staleAfterMs: 3000 })
    playback.replace([f(0, [1]), f(1000, [1]), f(2000, [1])], 2000)
    // รอบถัดไป: ช่วง 1000–2000 เปลี่ยน (คัน 2 แทนคัน 1) — frame เดิมในช่วงต้องหาย ไม่ปนกัน
    playback.replace([f(1000, [2]), f(1500, [2]), f(2000, [2])], 2000)
    expect(playback.sample(2000 + 1000)?.vehicles.map((v) => v.id)).toEqual([2])
    expect(playback.sample(1000)?.vehicles.map((v) => v.id)).toEqual([1])
    const stale = playback.sample(2000 + 1000 + 3500)!
    expect(stale.stale).toBe(true)
    expect(stale.vehicles).toEqual([])
    expect(stale.radars.R1).toEqual({ detected: false, count: 1 })
  })
})
