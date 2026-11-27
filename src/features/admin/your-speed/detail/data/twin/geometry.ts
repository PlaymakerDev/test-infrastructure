import type { YourSpeedApproach, YourSpeedLegRole } from '@/types/your-speed'
import type { TwinVehicle } from './types'

// เรขาคณิตของ digital twin — ทำงานในพิกัดเมตรรอบกลางทางแยก (x = ตะวันออก,
// y = เหนือ) แล้วแปลงกลับเป็น [lng, lat] ตอนส่งให้ Mapbox
//
// ทุกค่าในไฟล์นี้เป็นเมตร รถถูกขยายขนาด ~1.8 เท่าของรถจริงโดยตั้งใจ ไม่อย่างนั้น
// ที่ระดับซูมที่เห็นทั้งทางแยก รถหนึ่งคันจะเหลือไม่ถึง 10 พิกเซล

export const CAR_L = 8
export const CAR_W = 3.4
/** ความสูงตัวถัง / หลังคา (ใช้กับ fill-extrusion) */
export const CAR_BODY_H = 2.1
export const CAR_ROOF_H = 3.5

/** ครึ่งความกว้างผิวจราจร */
export const HALF_MAIN = 6
export const HALF_MINOR = 4.8

/** ครึ่งความยาวของช่วงเลี้ยวในทางแยก — ภายใน ±TURN_R รถวิ่งตามเส้นโค้งจากขาเข้าไปขาออก */
export const TURN_R = 12
/** เส้นหยุดของทางรอง ห่างจากกลางทางแยก */
export const STOP_LINE_D = 13
/** ระยะห่างกึ่งกลางรถขั้นต่ำระหว่างคันหน้ากับคันหลัง */
export const MIN_GAP = CAR_L + 2.5

/** ลำคลื่นเรดาร์ [ใกล้, ไกล] วัดจากกลางทางแยกออกไปตามขา */
export const MAIN_ZONE: readonly [number, number] = [10, 150]
export const MINOR_ZONE: readonly [number, number] = [5, 60]

const M_PER_DEG_LAT = 110_540
const M_PER_DEG_LNG = 111_320

export type LngLat = [number, number]

export interface TwinPoint {
  x: number
  y: number
}

/** ตำแหน่ง + ทิศ (เวกเตอร์หนึ่งหน่วย) */
export interface TwinPose {
  x: number
  y: number
  hx: number
  hy: number
}

export interface TwinLeg {
  phase: number
  role: YourSpeedLegRole
  radarId: string
  name: string
  /** ความยาวจริงของเส้นกึ่งกลาง (คำนวณจาก path ไม่ได้เชื่อค่า `length` ที่ส่งมา) */
  length: number
  halfWidth: number
  /** จุดของเส้นกึ่งกลาง — index 0 = กลางทางแยก (0, 0) */
  pts: TwinPoint[]
  /** ระยะสะสมถึงแต่ละจุด */
  cum: number[]
  /** ลำคลื่นเรดาร์ของขานี้ [ใกล้, ไกล] ตัดให้ไม่เกินความยาวขา */
  zone: [number, number]
}

export interface TwinGeometry {
  center: LngLat
  legs: TwinLeg[]
  legByPhase: Map<number, TwinLeg>
  toLngLat: (x: number, y: number) => LngLat
  /** [lng, lat] → เมตรรอบกลางทางแยก (ใช้วางรถจาก API จริงที่ส่งมาเป็นพิกัด) */
  toLocal: (p: LngLat) => TwinPoint
}

export const buildTwinGeometry = (center: LngLat, approaches: YourSpeedApproach[]): TwinGeometry => {
  const cosLat = Math.cos((center[1] * Math.PI) / 180)
  const kx = cosLat * M_PER_DEG_LNG
  const toLocal = (p: LngLat): TwinPoint => ({ x: (p[0] - center[0]) * kx, y: (p[1] - center[1]) * M_PER_DEG_LAT })
  const toLngLat = (x: number, y: number): LngLat => [center[0] + x / kx, center[1] + y / M_PER_DEG_LAT]

  const legs: TwinLeg[] = approaches.map((a) => {
    // ทุกขาเริ่มที่กลางทางแยกจุดเดียวกัน — ช่วงเลี้ยวสมมติว่าขามาบรรจบที่ (0, 0)
    const pts: TwinPoint[] = [{ x: 0, y: 0 }]
    for (const raw of a.path.slice(1)) {
      const p = toLocal(raw)
      const last = pts[pts.length - 1]
      if (Math.hypot(p.x - last.x, p.y - last.y) > 0.5) pts.push(p)
    }
    // ไม่มีเส้นทาง (ข้อมูลขาด) → ลากเส้นตรงตามทิศและความยาวของขา
    if (pts.length < 2) {
      const rad = (a.bearing * Math.PI) / 180
      const len = a.length > 0 ? a.length : 200
      pts.push({ x: Math.sin(rad) * len, y: Math.cos(rad) * len })
    }
    const cum = [0]
    for (let i = 1; i < pts.length; i++) {
      cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y))
    }
    const length = cum[cum.length - 1]
    const [near, far] = a.role === 'main' ? MAIN_ZONE : MINOR_ZONE
    return {
      phase: a.phase,
      role: a.role,
      radarId: a.radarId,
      name: a.name,
      length,
      halfWidth: a.role === 'main' ? HALF_MAIN : HALF_MINOR,
      pts,
      cum,
      zone: [Math.min(near, length), Math.min(far, length)],
    }
  })

  return { center, legs, legByPhase: new Map(legs.map((l) => [l.phase, l])), toLngLat, toLocal }
}

/** ระยะตามเส้นกึ่งกลางของขา (เมตรจากกลางทางแยก) ของจุดที่ใกล้ (x, y) ที่สุด —
 *  เกินปลายขาได้ไม่เกินความยาวขา */
export const alongLeg = (leg: TwinLeg, x: number, y: number): number => {
  let best = Infinity
  let along = 0
  for (let i = 0; i < leg.pts.length - 1; i++) {
    const a = leg.pts[i]
    const b = leg.pts[i + 1]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len2 = dx * dx + dy * dy
    if (len2 === 0) continue
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / len2))
    const dist = Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy))
    if (dist < best) {
      best = dist
      along = leg.cum[i] + t * Math.sqrt(len2)
    }
  }
  return along
}

/** จุดบนเส้นกึ่งกลางของขา ที่ระยะ `d` จากกลางทางแยก — (hx, hy) ชี้ออกจากทางแยก */
export const pointAt = (leg: TwinLeg, d: number): TwinPose => {
  const { pts, cum } = leg
  const dd = Math.min(Math.max(d, 0), leg.length)
  let i = 0
  while (i < cum.length - 2 && cum[i + 1] < dd) i++
  const seg = cum[i + 1] - cum[i] || 1
  const t = (dd - cum[i]) / seg
  const a = pts[i]
  const b = pts[i + 1]
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    hx: (b.x - a.x) / seg,
    hy: (b.y - a.y) / seg,
  }
}

/** ตำแหน่งและทิศหัวรถจากระยะตามเส้นทาง `s` (ดู `TwinVehicle.s`)
 *  รถวิ่งชิดซ้าย (ประเทศไทย) — เลื่อนออกจากเส้นกึ่งกลางไปทางซ้ายของทิศที่มุ่งหน้า */
export const vehiclePose = (geom: TwinGeometry, v: Pick<TwinVehicle, 'from' | 'to' | 's'>): TwinPose | null => {
  const from = geom.legByPhase.get(v.from)
  const to = geom.legByPhase.get(v.to)
  if (!from || !to) return null

  let x: number
  let y: number
  let hx: number
  let hy: number
  let lane: number

  if (v.s <= -TURN_R) {
    const p = pointAt(from, -v.s)
    x = p.x
    y = p.y
    hx = -p.hx
    hy = -p.hy
    lane = from.halfWidth / 2
  } else if (v.s >= TURN_R) {
    const p = pointAt(to, v.s)
    x = p.x
    y = p.y
    hx = p.hx
    hy = p.hy
    lane = to.halfWidth / 2
  } else {
    // เส้นโค้ง Bézier กำลังสอง: P0 = ปลายขาเข้า, P1 = กลางแยก (0, 0), P2 = ต้นขาออก
    const t = (v.s + TURN_R) / (2 * TURN_R)
    const u = 1 - t
    const p0 = pointAt(from, TURN_R)
    const p2 = pointAt(to, TURN_R)
    x = u * u * p0.x + t * t * p2.x
    y = u * u * p0.y + t * t * p2.y
    let dx = -u * p0.x + t * p2.x
    let dy = -u * p0.y + t * p2.y
    const len = Math.hypot(dx, dy)
    if (len < 1e-6) {
      dx = -p0.hx
      dy = -p0.hy
    } else {
      dx /= len
      dy /= len
    }
    hx = dx
    hy = dy
    lane = (from.halfWidth / 2) * u + (to.halfWidth / 2) * t
  }

  // ซ้ายของทิศ (hx, hy) = (−hy, hx)
  return { x: x - hy * lane, y: y + hx * lane, hx, hy }
}

/** สี่เหลี่ยมหมุนตามทิศ → ring [lng, lat] (ปิดวง) */
const rectRing = (
  geom: TwinGeometry,
  cx: number,
  cy: number,
  hx: number,
  hy: number,
  halfL: number,
  halfW: number,
): LngLat[] => {
  const lx = -hy
  const ly = hx
  const a = geom.toLngLat(cx + hx * halfL + lx * halfW, cy + hy * halfL + ly * halfW)
  const b = geom.toLngLat(cx + hx * halfL - lx * halfW, cy + hy * halfL - ly * halfW)
  const c = geom.toLngLat(cx - hx * halfL - lx * halfW, cy - hy * halfL - ly * halfW)
  const d = geom.toLngLat(cx - hx * halfL + lx * halfW, cy - hy * halfL + ly * halfW)
  return [a, b, c, d, a]
}

/** เส้นขนานกับเส้นกึ่งกลางของขา ช่วง [d0, d1] เลื่อนออกด้านข้าง `offset` เมตร
 *  (บวก = ซ้ายของทิศที่ชี้ออกจากทางแยก) */
const offsetLine = (geom: TwinGeometry, leg: TwinLeg, d0: number, d1: number, offset: number, step = 6): LngLat[] => {
  const out: LngLat[] = []
  const n = Math.max(1, Math.ceil((d1 - d0) / step))
  for (let i = 0; i <= n; i++) {
    const p = pointAt(leg, d0 + ((d1 - d0) * i) / n)
    out.push(geom.toLngLat(p.x - p.hy * offset, p.y + p.hx * offset))
  }
  return out
}

type Fc<G extends GeoJSON.Geometry> = GeoJSON.FeatureCollection<G, Record<string, string | number>>

/** ผิวจราจรของทุกขา — `w` = ความกว้างเต็มถนน (เมตร) ใช้คูณในนิพจน์ line-width */
export const roadsGeoJSON = (geom: TwinGeometry): Fc<GeoJSON.LineString> => ({
  type: 'FeatureCollection',
  features: geom.legs.map((leg) => ({
    type: 'Feature',
    properties: { phase: leg.phase, role: leg.role, w: leg.halfWidth * 2 },
    geometry: { type: 'LineString', coordinates: offsetLine(geom, leg, 0, leg.length, 0) },
  })),
})

/** เส้นแบ่งทิศทาง (เส้นประ) + เส้นหยุดของทางรอง */
export const markingsGeoJSON = (geom: TwinGeometry): Fc<GeoJSON.LineString> => {
  const features: Fc<GeoJSON.LineString>['features'] = []
  for (const leg of geom.legs) {
    const start = Math.min(STOP_LINE_D + 1, leg.length)
    if (leg.length > start + 1) {
      features.push({
        type: 'Feature',
        properties: { kind: 'center' },
        geometry: { type: 'LineString', coordinates: offsetLine(geom, leg, start, leg.length, 0) },
      })
    }
    if (leg.role === 'minor' && leg.length > STOP_LINE_D) {
      // ขวางเฉพาะช่องจราจรขาเข้า (ฝั่ง −n ของขา)
      const p = pointAt(leg, STOP_LINE_D)
      features.push({
        type: 'Feature',
        properties: { kind: 'stop' },
        geometry: {
          type: 'LineString',
          coordinates: [
            geom.toLngLat(p.x + p.hy * 0.4, p.y - p.hx * 0.4),
            geom.toLngLat(p.x + p.hy * (leg.halfWidth - 0.4), p.y - p.hx * (leg.halfWidth - 0.4)),
          ],
        },
      })
    }
  }
  return { type: 'FeatureCollection', features }
}

/** ลำคลื่นเรดาร์ของแต่ละขา (ครึ่งถนนฝั่งขาเข้า) — `active` 1 เมื่อเรดาร์ตรวจพบรถ */
export const radarZonesGeoJSON = (geom: TwinGeometry, active: Record<string, boolean>): Fc<GeoJSON.Polygon> => ({
  type: 'FeatureCollection',
  features: geom.legs
    .filter((leg) => leg.zone[1] - leg.zone[0] > 2)
    .map((leg) => {
      const inner = offsetLine(geom, leg, leg.zone[0], leg.zone[1], 0)
      const outer = offsetLine(geom, leg, leg.zone[0], leg.zone[1], -leg.halfWidth).reverse()
      return {
        type: 'Feature',
        properties: { radarId: leg.radarId, role: leg.role, active: active[leg.radarId] ? 1 : 0 },
        geometry: { type: 'Polygon', coordinates: [[...inner, ...outer, inner[0]]] },
      }
    }),
})

/** พื้นที่ขัดแย้งกลางทางแยก (วงกลม) — กระพริบสีส้มขณะป้ายเตือนทำงาน */
export const junctionBoxGeoJSON = (geom: TwinGeometry): Fc<GeoJSON.Polygon> => {
  const r = Math.max(...geom.legs.map((l) => l.halfWidth), HALF_MINOR) * 1.5
  const ring: LngLat[] = []
  for (let i = 0; i <= 36; i++) {
    const a = (i / 36) * Math.PI * 2
    ring.push(geom.toLngLat(Math.cos(a) * r, Math.sin(a) * r))
  }
  return {
    type: 'FeatureCollection',
    features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } }],
  }
}

/** สีตัวถังตามสถานะรถ — ใช้ทั้งโมเดลรถ 3 มิติ (carModels.ts), รถแบบกล่องสำรอง และคำอธิบายสัญลักษณ์
 *  รถทั่วไป = #D4DEFF ตามสีรถในตัวอย่าง model layer ของ Mapbox (user 2026-11-23) */
export const VEHICLE_COLOR = {
  moving: '#D4DEFF',
  detected: '#FCD116',
  waiting: '#FF6666',
  roof: '#191919',
} as const

/** รถทุกคัน → จุดละคัน สำหรับชั้นโมเดลรถ 3 มิติ — `heading` = ทิศหัวรถ องศาตามเข็มจากทิศเหนือ */
export const vehiclePointsGeoJSON = (geom: TwinGeometry, vehicles: TwinVehicle[]): Fc<GeoJSON.Point> => {
  const features: Fc<GeoJSON.Point>['features'] = []
  for (const v of vehicles) {
    const p = vehiclePose(geom, v)
    if (!p) continue
    features.push({
      type: 'Feature',
      properties: { state: v.state, heading: ((Math.atan2(p.hx, p.hy) * 180) / Math.PI + 360) % 360 },
      geometry: { type: 'Point', coordinates: geom.toLngLat(p.x, p.y) },
    })
  }
  return { type: 'FeatureCollection', features }
}

/** รถทุกคัน → กล่อง 2 ชิ้นต่อคัน (ตัวถัง + หลังคา) สำหรับ fill-extrusion — ใช้ระหว่างโหลดโมเดลรถ
 *  หรือเมื่อโหลดไม่ได้ */
export const vehiclesGeoJSON = (geom: TwinGeometry, vehicles: TwinVehicle[]): Fc<GeoJSON.Polygon> => {
  const features: Fc<GeoJSON.Polygon>['features'] = []
  for (const v of vehicles) {
    const p = vehiclePose(geom, v)
    if (!p) continue
    features.push({
      type: 'Feature',
      properties: { color: VEHICLE_COLOR[v.state], base: 0.35, height: CAR_BODY_H },
      geometry: { type: 'Polygon', coordinates: [rectRing(geom, p.x, p.y, p.hx, p.hy, CAR_L / 2, CAR_W / 2)] },
    })
    // หลังคาเยื้องไปท้ายรถเล็กน้อย ให้ดูออกว่าหัวรถอยู่ทางไหน
    const rx = p.x - p.hx * 0.7
    const ry = p.y - p.hy * 0.7
    features.push({
      type: 'Feature',
      properties: { color: VEHICLE_COLOR.roof, base: CAR_BODY_H, height: CAR_ROOF_H },
      geometry: {
        type: 'Polygon',
        coordinates: [rectRing(geom, rx, ry, p.hx, p.hy, CAR_L * 0.27, CAR_W * 0.42)],
      },
    })
  }
  return { type: 'FeatureCollection', features }
}

/** ตำแหน่งป้ายชื่อเรดาร์ของขา — ริมถนนฝั่งขาเข้า (สายหลัก) / ฝั่งตรงข้ามป้ายเตือน (สายรอง)
 *  ระยะ 48 ม. จากกลางทางแยก: ไกลพอให้พ้นป้ายเตือน (~22 ม.) และยังอยู่ในกรอบกล้องของ
 *  จอมือถือ (รัศมี 75 ม.) โดยตัวป้ายที่ยื่นออกด้านนอกไม่ล้นขอบแผนที่ */
export const radarMarkerPos = (geom: TwinGeometry, leg: TwinLeg): LngLat => {
  const d = Math.min(48, leg.length * 0.6)
  const side = leg.role === 'main' ? -1 : 1
  const p = pointAt(leg, d)
  const off = (leg.halfWidth + 3) * side
  return geom.toLngLat(p.x - p.hy * off, p.y + p.hx * off)
}

/** ระยะจากขอบทางถึงเสาป้ายเตือน (เมตร) — ป้ายบนแผนที่ขยายใหญ่กว่าจริงมาก (signCard.ts)
 *  ชิดขอบ 1 ม. แผ่นป้ายพาดเข้ามาในถนน (user 2026-11-23: ขยับออกทั้ง 2 ฝั่ง) · อาคารของแผนที่ฐาน
 *  รอบฐานเสาถูกซ่อนด้วย clip layer จึงไม่บังป้ายแม้ยืนห่างถนน */
export const SIGN_SETBACK = 4

/** ตำแหน่งป้ายเตือนของทางรอง — ข้างทางด้านซ้ายของรถที่กำลังเข้าทางแยก ห่างขอบทาง `SIGN_SETBACK` */
export const signMarkerPos = (geom: TwinGeometry, leg: TwinLeg): LngLat => {
  const p = pointAt(leg, Math.min(STOP_LINE_D + 9, leg.length * 0.5))
  const off = -(leg.halfWidth + SIGN_SETBACK)
  return geom.toLngLat(p.x - p.hy * off, p.y + p.hx * off)
}

/** วงกลมรัศมี `r` เมตรรอบแต่ละจุด (เช่นฐานป้ายเตือน) — ใช้กับ clip layer ซ่อนอาคารของแผนที่ฐาน */
export const circlesGeoJSON = (geom: TwinGeometry, centers: LngLat[], r: number): Fc<GeoJSON.Polygon> => ({
  type: 'FeatureCollection',
  features: centers.map((c) => {
    const o = geom.toLocal(c)
    const ring: LngLat[] = []
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2
      ring.push(geom.toLngLat(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r))
    }
    return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } }
  }),
})

/** จุดที่ใช้จัดกรอบกล้อง: กลางทางแยก + จุดบนแต่ละขาที่ระยะไม่เกิน `radius` */
export const viewCoords = (geom: TwinGeometry, radius: number): LngLat[] => [
  geom.center,
  ...geom.legs.map((leg) => {
    const p = pointAt(leg, Math.min(leg.length, radius))
    return geom.toLngLat(p.x, p.y)
  }),
]

/** เมตรต่อพิกเซลของ Mapbox (tile 512px) ที่ละติจูด/ระดับซูมที่กำหนด */
export const metresPerPixel = (lat: number, zoom: number): number =>
  (78271.517 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom
