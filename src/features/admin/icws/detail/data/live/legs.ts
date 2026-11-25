import type { IcwsApproach, IcwsLegRole } from '@/types/icws'
import type { APIResponseIcwsMaster, IcwsMasterApproach, IcwsRole } from '@/types/icws/api'

// ข้อมูลหลักของทางแยกจาก API (`/icws/v1/intersections/{id}`) → ขาทางแยกแบบที่หน้าเว็บใช้
// (`IcwsApproach`) — digital twin, การ์ด และแผงสถานะใช้ชุดเดียวกับตอนเป็นข้อมูลจำลอง
//
// ความต่างของสองฝั่ง:
//   API  centerline วาดจาก "ปลายนอก → เข้าหากลางแยก" และจบก่อนถึงกลางแยก (เว้นช่องกลางแยกไว้)
//   เว็บ path เริ่มที่กลางแยก (index 0) แล้วไล่ออกไปด้านนอก
// และ Phase ของเว็บ = เลขขา (approach_id) ของ API ซึ่งสเปกนับตามเข็มนาฬิกาจากขาที่ใกล้ทิศเหนือ
// ที่สุด — ถ้า approach_id ไม่ใช่ตัวเลข จะนับเองตามทิศแบบเดียวกัน

type LngLat = [number, number]

export interface IcwsLiveLegs {
  center: LngLat
  /** เรียงตาม Phase */
  approaches: IcwsApproach[]
  /** approach_id → Phase */
  phaseOf: ReadonlyMap<string, number>
  /** approach_id → บทบาทของขา (นับปริมาณรถจากระเบียนการผ่านทางแยก) */
  roleOf: ReadonlyMap<string, IcwsLegRole>
  /** Phase → ขาออกเมื่อยังไม่รู้ว่ารถจะไปทางไหน (ทางตรงตาม `turns` หรือขาฝั่งตรงข้าม) */
  exitOf: ReadonlyMap<number, number>
  /** Phase ขาออก → ขาเข้าที่น่าจะมา เมื่อเห็นรถตอนขาออกแล้วแต่ไม่รู้ต้นทาง */
  entryOf: ReadonlyMap<number, number>
}

const ROLE: Record<IcwsRole, IcwsLegRole> = { major: 'main', minor: 'minor' }
const M_PER_DEG = 111_195
/** วัดทิศของขาที่ระยะนี้จากกลางแยก — ใกล้พอที่ขาโค้งยังไม่เบนทิศ ไกลพอให้พ้นช่องกลางแยก */
const BEARING_AT_M = 40

const normalizeDeg = (d: number) => ((d % 360) + 360) % 360
/** ห่างกันกี่องศาบนวงกลม (0–180) */
const angleGap = (a: number, b: number) => {
  const d = normalizeDeg(a - b)
  return Math.min(d, 360 - d)
}

interface LegGeo {
  approach: IcwsMasterApproach
  /** กลางแยกก่อน แล้วไล่ออกด้านนอก */
  path: LngLat[]
  bearing: number
  length: number
}

const legGeo = (approach: IcwsMasterApproach, center: LngLat): LegGeo | null => {
  const coords = approach.centerline?.coordinates ?? []
  if (coords.length < 2) return null
  const path: LngLat[] = [center, ...[...coords].reverse().map(([lng, lat]) => [lng, lat] as LngLat)]
  const kx = M_PER_DEG * Math.cos((center[1] * Math.PI) / 180)
  const xy = ([lng, lat]: LngLat) => ({ x: (lng - center[0]) * kx, y: (lat - center[1]) * M_PER_DEG })
  // เดินตามเส้นจนถึง BEARING_AT_M (หรือปลายเส้น) แล้ววัดทิศจากกลางแยกถึงจุดนั้น
  let length = 0
  let probe = xy(path[path.length - 1])
  let found = false
  for (let i = 1; i < path.length; i++) {
    const a = xy(path[i - 1])
    const b = xy(path[i])
    const seg = Math.hypot(b.x - a.x, b.y - a.y)
    if (!found && length + seg >= BEARING_AT_M && seg > 0) {
      const t = (BEARING_AT_M - length) / seg
      probe = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
      found = true
    }
    length += seg
  }
  const bearing = normalizeDeg((Math.atan2(probe.x, probe.y) * 180) / Math.PI)
  return { approach, path, bearing, length }
}

/** กลางแยกเมื่อ API ไม่ส่ง `center` — เฉลี่ยปลายในของทุกขา */
const centroidOfInnerEnds = (approaches: IcwsMasterApproach[]): LngLat | null => {
  const ends = approaches
    .map((a) => a.centerline?.coordinates?.at(-1))
    .filter((p): p is [number, number] => Array.isArray(p) && p.length >= 2)
  if (ends.length === 0) return null
  return [ends.reduce((s, p) => s + p[0], 0) / ends.length, ends.reduce((s, p) => s + p[1], 0) / ends.length]
}

/** ขาที่ทิศใกล้ `bearing` ที่สุด (ไม่นับขา `except`) */
const nearestLeg = (legs: { phase: number; bearing: number }[], bearing: number, except: number) =>
  legs
    .filter((l) => l.phase !== except)
    .reduce<{ phase: number; gap: number } | null>((best, l) => {
      const gap = angleGap(l.bearing, bearing)
      return !best || gap < best.gap ? { phase: l.phase, gap } : best
    }, null)?.phase

/** `null` เมื่อวาดทางแยกไม่ได้ (ไม่มีกลางแยก หรือไม่มีขาที่มีเส้นกึ่งกลาง) */
export const buildLiveLegs = (master: APIResponseIcwsMaster, fallbackCenter: LngLat | null = null): IcwsLiveLegs | null => {
  const center: LngLat | null = master.center
    ? [master.center.lng, master.center.lat]
    : (fallbackCenter ?? centroidOfInnerEnds(master.approaches ?? []))
  if (!center) return null

  const geos = (master.approaches ?? []).map((a) => legGeo(a, center)).filter((g): g is LegGeo => g !== null)
  if (geos.length === 0) return null

  // Phase = approach_id เมื่อเป็นเลขไม่ซ้ำทุกขา ไม่อย่างนั้นนับตามเข็มนาฬิกาจากทิศเหนือ
  const ids = geos.map((g) => g.approach.approach_id)
  const numeric = ids.every((id) => /^[1-9]\d*$/.test(id)) && new Set(ids).size === ids.length
  // เริ่มที่ขาที่ใกล้ทิศเหนือที่สุด (350° มาก่อน 20°) แล้ววนตามเข็มนาฬิกา — แบบเดียวกับสเปก/เทมเพลต
  const northmost = geos.reduce((best, g) => (angleGap(g.bearing, 0) < angleGap(best.bearing, 0) ? g : best))
  const byBearing = [...geos].sort(
    (a, b) => normalizeDeg(a.bearing - northmost.bearing) - normalizeDeg(b.bearing - northmost.bearing),
  )
  const phaseOfGeo = new Map<LegGeo, number>(
    geos.map((g) => [g, numeric ? Number(g.approach.approach_id) : byBearing.indexOf(g) + 1]),
  )

  const radars = master.radars ?? []
  const approaches: IcwsApproach[] = geos
    .map((g) => {
      const phase = phaseOfGeo.get(g)!
      const radar = radars.find((r) => r.approach_id === g.approach.approach_id)
      return {
        phase,
        name: g.approach.road_name || (g.approach.role === 'major' ? 'ทางหลัก' : 'ทางรอง'),
        role: ROLE[g.approach.role] ?? 'minor',
        // ขาที่ยังไม่ได้ผูกเรดาร์ — ใช้ชื่อ Phase เป็นคีย์แทน (ต้องไม่ซ้ำกันในแผนที่/แผงสถานะ)
        radarId: radar?.radar_id || `P${phase}`,
        bearing: Math.round(g.bearing * 10) / 10,
        length: Math.round(g.length),
        path: g.path,
      }
    })
    .sort((a, b) => a.phase - b.phase)

  const phaseOf = new Map(geos.map((g) => [g.approach.approach_id, phaseOfGeo.get(g)!]))
  const roleOf = new Map(geos.map((g) => [g.approach.approach_id, ROLE[g.approach.role] ?? 'minor']))
  const legs = approaches.map((a) => ({ phase: a.phase, bearing: a.bearing }))

  // ทางตรงตามข้อมูลทิศเลี้ยวก่อน ไม่มีค่อยใช้ขาฝั่งตรงข้าม (ทิศ +180°)
  const exitOf = new Map<number, number>()
  const entryOf = new Map<number, number>()
  for (const t of master.turns ?? []) {
    if (t.turn !== 'through') continue
    const from = phaseOf.get(t.from)
    const to = phaseOf.get(t.to)
    if (from === undefined || to === undefined) continue
    if (!exitOf.has(from)) exitOf.set(from, to)
    if (!entryOf.has(to)) entryOf.set(to, from)
  }
  for (const leg of legs) {
    const opposite = nearestLeg(legs, leg.bearing + 180, leg.phase)
    if (opposite === undefined) continue
    if (!exitOf.has(leg.phase)) exitOf.set(leg.phase, opposite)
    if (!entryOf.has(leg.phase)) entryOf.set(leg.phase, opposite)
  }

  return { center, approaches, phaseOf, roleOf, exitOf, entryOf }
}
