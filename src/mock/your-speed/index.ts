// Your Speed mock — ข้อมูลจำลองทั้งเมนู (ยังไม่มี API)
//
// สร้างจากทางแยกจริงใน `junctions.ts` ด้วยตัวสุ่มแบบกำหนด seed เพื่อให้ค่าเท่าเดิม
// ทุกครั้งที่โหลด (ไม่ใช้ Math.random / Date.now — ฝั่ง server กับ client ต้องได้ค่าเดียวกัน)
//
// ลำดับการสร้าง: ตารางรายชั่วโมง 24 ชม. ก่อน แล้วค่าอื่นทั้งหมด (ยอดรายวัน, ยอดต่อเรดาร์,
// การ์ดสถิติ, กราฟ) คำนวณต่อจากตารางนั้น — หน้า overall กับหน้า detail จึงตรงกันเสมอ

import dayjs from 'dayjs'
import { BUREAU_BY_STCH } from '@/features/admin/dashboard/data/bureaus'
import type {
  YourSpeedApproach,
  YourSpeedDetail,
  YourSpeedDetailStats,
  YourSpeedHourlyRow,
  YourSpeedInstallPoint,
  YourSpeedOverview,
  YourSpeedPower,
  YourSpeedRadarCount,
  YourSpeedSolar,
  YourSpeedSpeedBin,
  YourSpeedSummary,
  YourSpeedTrafficDay,
  YourSpeedTrafficHour,
  YourSpeedVolumeDay,
} from '@/types/your-speed'
import { YOUR_SPEED_JUNCTIONS, type YourSpeedRawJunction } from './junctions'
import { between, daySeed, mulberry32, pad2, round1, round2, type Rng } from './random'

// ─── ตัวช่วย ────────────────────────────────────────────────────────────────

/** สัดส่วนปริมาณจราจรรายชั่วโมง — พีคเช้า 07–08 น. และพีคเย็น 17–18 น. */
const HOUR_SHAPE_RAW = [
  0.008, 0.006, 0.005, 0.005, 0.008, 0.018, 0.042, 0.072, 0.076, 0.06, 0.052, 0.052,
  0.054, 0.052, 0.054, 0.06, 0.07, 0.08, 0.072, 0.052, 0.038, 0.028, 0.02, 0.014,
]
const SHAPE_SUM = HOUR_SHAPE_RAW.reduce((sum, v) => sum + v, 0)
const HOUR_SHAPE = HOUR_SHAPE_RAW.map((v) => v / SHAPE_SUM)
const SHAPE_MAX = Math.max(...HOUR_SHAPE)

/** ความเร็วจำกัดของสายทาง (กม./ชม.) */
const SPEED_LIMIT = 80

/** จุดที่ใช้โชว์ในแผงซ้ายของหน้า overall (สป.2001) — บังคับให้ออนไลน์เสมอ */
export const YOUR_SPEED_FEATURED_POINT_ID = 4

/** โครงการที่หมดค้ำประกัน (ลำดับโครงการ เริ่มที่ 0) */
const EXPIRED_PROJECT_INDEXES = new Set([5, 9, 13, 17])

const compassOf = (bearing: number): 'N' | 'E' | 'S' | 'W' => {
  const b = ((bearing % 360) + 360) % 360
  if (b >= 315 || b < 45) return 'N'
  if (b < 135) return 'E'
  if (b < 225) return 'S'
  return 'W'
}

const formatChainage = (metres: number) =>
  `กม.${Math.floor(metres / 1000)}+${String(Math.round(metres % 1000)).padStart(3, '0')}`

// ฟังก์ชัน error (Abramowitz–Stegun 7.1.26) — ใช้แจกแจงความเร็วเป็นช่วง
const erf = (x: number) => {
  const sign = x < 0 ? -1 : 1
  const ax = Math.abs(x)
  const t = 1 / (1 + 0.3275911 * ax)
  const poly =
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t
  return sign * (1 - poly * Math.exp(-ax * ax))
}
const normalCdf = (x: number, mean: number, sd: number) =>
  0.5 * (1 + erf((x - mean) / (sd * Math.SQRT2)))

// ─── Phase / เรดาร์ ──────────────────────────────────────────────────────────

/** หนึ่งขา = หนึ่ง Phase เรียงตามทิศ; เรดาร์สายหลักตั้งชื่อตามทิศของขา (N/E/S/W),
 *  สายรองเป็น RDR-M (ถ้ามีหลายขาเป็น RDR-M1, RDR-M2, …) */
const buildApproaches = (junction: YourSpeedRawJunction): YourSpeedApproach[] => {
  const legs = [...junction.legs].sort((a, b) => a.bearing - b.bearing)
  const minorTotal = legs.filter((leg) => leg.role === 'minor').length
  const used = new Set<string>()
  let minorSeq = 0

  return legs.map((leg, index) => {
    let radarId: string
    if (leg.role === 'main') {
      radarId = `RDR-${compassOf(leg.bearing)}`
      if (used.has(radarId)) radarId = `${radarId}${index + 1}`
    } else {
      minorSeq += 1
      radarId = minorTotal > 1 ? `RDR-M${minorSeq}` : 'RDR-M'
    }
    used.add(radarId)

    const rawName = leg.name.trim()
    const hasName = rawName !== '' && rawName !== '-'
    const fallback =
      leg.role === 'main' ? junction.roadName.trim() || junction.roadCode : 'ทางเชื่อม'

    return {
      phase: index + 1,
      name: hasName ? rawName : fallback,
      role: leg.role,
      radarId,
      bearing: leg.bearing,
      length: leg.length,
      path: leg.path,
    }
  })
}

// ─── จราจร 24 ชั่วโมง ────────────────────────────────────────────────────────

interface TrafficResult {
  hourly: YourSpeedHourlyRow[]
  stats: YourSpeedDetailStats
  radars: YourSpeedRadarCount[]
  speedBins: YourSpeedSpeedBin[]
  mainVolume: number
  minorVolume: number
  mainMaxSpeed: number
  minorMaxSpeed: number
}

const SPEED_BIN_EDGES: { lo: number; hi: number; label: string }[] = [
  { lo: 0, hi: 30, label: 'ต่ำกว่า 30' },
  { lo: 30, hi: 40, label: '30-40' },
  { lo: 40, hi: 50, label: '40-50' },
  { lo: 50, hi: 60, label: '50-60' },
  { lo: 60, hi: 70, label: '60-70' },
  { lo: 70, hi: 80, label: '70-80' },
  { lo: 80, hi: 90, label: '80-90' },
  { lo: 90, hi: 100, label: '90-100' },
  { lo: 100, hi: Number.POSITIVE_INFINITY, label: '100 ขึ้นไป' },
]

interface SpeedMix {
  mainVolume: number
  minorVolume: number
  avgMain: number
  avgMinor: number
  /** P85 ของสายหลัก */
  p85: number
  maxSpeed: number
}

/** แจกแจงจำนวนรถลงช่วงความเร็ว: สายหลักกระจายรอบค่าเฉลี่ย (sd อนุมานจาก P85),
 *  สายรอง sd 8 — ใช้ทั้งกราฟแท็บภาพรวม (ช่วงละ 10 กม./ชม.) และแท็บสถิติ (5 ช่วง) */
const distributeSpeeds = (
  edges: { lo: number; hi: number; label: string }[],
  { mainVolume, minorVolume, avgMain, avgMinor, p85, maxSpeed }: SpeedMix,
): YourSpeedSpeedBin[] => {
  const total = mainVolume + minorVolume
  const mainSd = Math.max(6, (p85 - avgMain) / 1.036)
  const bins: YourSpeedSpeedBin[] = edges.map(({ lo, hi, label }) => {
    const share = (mean: number, sd: number) =>
      (hi === Number.POSITIVE_INFINITY ? 1 : normalCdf(hi, mean, sd)) -
      (lo === 0 ? 0 : normalCdf(lo, mean, sd))
    return {
      label,
      lo,
      count: Math.round(mainVolume * share(avgMain, mainSd) + minorVolume * share(avgMinor, 8)),
    }
  })
  // ให้กราฟสอดคล้องกับการ์ดสรุป: (1) ช่วงที่ความเร็วสูงสุดตกอยู่ต้องมีรถอย่างน้อย 1 คัน
  // (2) ผลรวมทุกช่วง = ปริมาณจราจรรวมพอดี — ส่วนต่างจากการปัดเศษไปลงช่วงที่มีรถมากสุด
  const topBin = bins.reduce((found, bin) => (maxSpeed >= bin.lo ? bin : found), bins[0])
  if (total > 0 && topBin.count === 0) topBin.count = 1
  const modeBin = bins.reduce((best, bin) => (bin.count > best.count ? bin : best), bins[0])
  const binTotal = bins.reduce((sum, bin) => sum + bin.count, 0)
  modeBin.count = Math.max(0, modeBin.count + total - binTotal)
  return bins
}

/** ขนาดของทางแยก: ปริมาณรายวันต่อขา + ความเร็วพื้นฐาน — คงที่ต่อจุด */
interface TrafficBase {
  /** ปริมาณรายวันของแต่ละขา (คัน) ลำดับเดียวกับ approaches */
  bases: number[]
  mainSpeedBase: number
  minorSpeedBase: number
}

const drawBase = (approaches: YourSpeedApproach[], rng: Rng): TrafficBase => {
  // ฐานปริมาณรายวันต่อขา: สายหลัก ~3,000–6,400 คัน/ทิศ, สายรอง ~520–1,500 คัน
  const mainBase = between(rng, 3000, 6400)
  const mainSpeedBase = between(rng, 66, 86)
  const minorSpeedBase = between(rng, 31, 42)
  const bases = approaches.map((a) =>
    a.role === 'main' ? mainBase * between(rng, 0.88, 1.12) : between(rng, 520, 1500),
  )
  return { bases, mainSpeedBase, minorSpeedBase }
}

const buildTraffic = (
  approaches: YourSpeedApproach[],
  rng: Rng,
  { bases, mainSpeedBase, minorSpeedBase }: TrafficBase = drawBase(approaches, rng),
): TrafficResult => {
  // ทิศทางเด่นสลับเช้า–เย็น: ขาสายหลักขาแรกหนาแน่นช่วงเช้า อีกขาหนาแน่นช่วงเย็น
  let mainSeen = 0
  const tidal = approaches.map((a) => {
    if (a.role !== 'main') return 0
    mainSeen += 1
    return mainSeen === 1 ? 1 : -1
  })

  const hourly: YourSpeedHourlyRow[] = []
  const phaseTotals = approaches.map(() => 0)
  let mainVolume = 0
  let minorVolume = 0
  let mainSpeedSum = 0
  let minorSpeedSum = 0
  let p85Sum = 0
  let maxSpeed = 0
  let maxSpeedHour = 0
  let warnings24h = 0

  for (let h = 0; h < 24; h += 1) {
    const load = HOUR_SHAPE[h] / SHAPE_MAX
    const volumes = approaches.map((_, i) => {
      const tide = tidal[i] === 0 ? 1 : 1 + tidal[i] * (h < 12 ? 0.14 : -0.14)
      return Math.max(0, Math.round(bases[i] * HOUR_SHAPE[h] * tide * between(rng, 0.9, 1.1)))
    })
    let main = 0
    let minor = 0
    volumes.forEach((v, i) => {
      phaseTotals[i] += v
      if (approaches[i].role === 'main') main += v
      else minor += v
    })
    const total = main + minor

    // ความเร็วคงที่เมื่อถนนโล่งแล้วตกแรงเมื่อปริมาณใกล้เต็ม (โค้งความเร็ว–ปริมาณ):
    // ชั่วโมงเร่งด่วนช้ากว่าค่าเฉลี่ยของวันชัดเจน
    const mainSpeed = mainSpeedBase * (1 - 0.3 * load * load) * between(rng, 0.98, 1.02)
    const minorSpeed = minorSpeedBase * (1 - 0.16 * load * load) * between(rng, 0.98, 1.02)
    const avgSpeed = total > 0 ? (main * mainSpeed + minor * minorSpeed) / total : mainSpeed
    const p85 = mainSpeed * between(rng, 1.12, 1.18)
    // กลางคืนถนนโล่ง → ความเร็วสูงสุดของวันมักเกิดช่วงดึก
    const night = h <= 4 || h >= 22
    const hourMax = p85 + between(rng, 8, 18) + (night ? between(rng, 8, 16) : 0)

    // ระบบเตือนทำงานเมื่อมีรถสายหลักเข้าโซนเรดาร์ขณะมีรถสายรองมาถึงทางแยก
    const mainPresent = 1 - Math.exp((-main * 8) / 3600)
    const warnings = Math.round(minor * mainPresent * 0.35 * between(rng, 0.85, 1.15))

    mainVolume += main
    minorVolume += minor
    mainSpeedSum += main * mainSpeed
    minorSpeedSum += minor * minorSpeed
    p85Sum += main * p85
    warnings24h += warnings
    if (hourMax > maxSpeed) {
      maxSpeed = hourMax
      maxSpeedHour = h
    }

    hourly.push({
      label: `${pad2(h)}:00`,
      volumes,
      main,
      minor,
      total,
      avgSpeed: round1(avgSpeed),
      avgMain: round1(mainSpeed),
      avgMinor: round1(minorSpeed),
      p85: round1(p85),
      maxSpeed: round1(hourMax),
      warnings,
    })
  }

  const dailyVolume = mainVolume + minorVolume
  const avgMain = mainVolume > 0 ? mainSpeedSum / mainVolume : mainSpeedBase
  const avgMinor = minorVolume > 0 ? minorSpeedSum / minorVolume : minorSpeedBase
  const p85 = mainVolume > 0 ? p85Sum / mainVolume : avgMain * 1.15
  maxSpeed = round1(maxSpeed)

  const stats: YourSpeedDetailStats = {
    dailyVolume,
    weekDeltaPct: round1(between(rng, -4, 12)),
    phf: round2(between(rng, 0.82, 0.94)),
    avgSpeed: round1(dailyVolume > 0 ? (mainSpeedSum + minorSpeedSum) / dailyVolume : avgMain),
    avgMain: round1(avgMain),
    avgMinor: round1(avgMinor),
    maxSpeed,
    maxSpeedAt: `${pad2(maxSpeedHour)}:${pad2(Math.floor(rng() * 60))}`,
    p85: round1(p85),
    speedLimit: SPEED_LIMIT,
    warningsPerHour: round1(warnings24h / 24),
    warnings24h,
    conflictsAvoided: Math.round(warnings24h * 0.94),
  }

  // ยอดต่อเรดาร์ = ผลรวมรายชั่วโมงของ Phase นั้น
  let mainRadarSeen = 0
  const radars: YourSpeedRadarCount[] = approaches.map((a, i) => {
    const count = phaseTotals[i]
    const speed = a.role === 'main' ? avgMain : avgMinor
    let radarMax: number
    if (a.role === 'main') {
      mainRadarSeen += 1
      radarMax = mainRadarSeen === 1 ? maxSpeed : round1(maxSpeed - between(rng, 2, 9))
    } else {
      radarMax = round1(avgMinor * between(rng, 1.45, 1.7))
    }
    return {
      radarId: a.radarId,
      phase: a.phase,
      role: a.role,
      count,
      share: dailyVolume > 0 ? round1((count / dailyVolume) * 100) : 0,
      density: speed > 0 ? round1(count / 24 / speed) : 0,
      maxSpeed: radarMax,
    }
  })

  const speedBins = distributeSpeeds(SPEED_BIN_EDGES, {
    mainVolume,
    minorVolume,
    avgMain,
    avgMinor,
    p85,
    maxSpeed,
  })

  const radarMaxOf = (role: 'main' | 'minor') =>
    radars.filter((r) => r.role === role).reduce((max, r) => Math.max(max, r.maxSpeed), 0)

  return {
    hourly,
    stats,
    radars,
    speedBins,
    mainVolume,
    minorVolume,
    mainMaxSpeed: radarMaxOf('main'),
    minorMaxSpeed: radarMaxOf('minor'),
  }
}

// ─── ไฟฟ้า / โซลาร์ ──────────────────────────────────────────────────────────

/** ระบบ 24 V: แรงดันแผง ~34–39 V, แบตเตอรี่ ~25.6–28.2 V */
const buildPower = (solar: YourSpeedSolar, rng: Rng): YourSpeedPower => {
  const connected = solar === 'connected'
  const volt = connected ? round1(between(rng, 34, 39)) : 0
  const amp = connected ? round1(between(rng, 3, 8)) : 0
  return {
    volt,
    amp,
    watt: round1(volt * amp),
    batt: round1(connected ? between(rng, 25.6, 28.2) : between(rng, 23.4, 25.2)),
    temp: round1(between(rng, 31, 44)),
    soc: round1(connected ? between(rng, 62, 98) : between(rng, 24, 55)),
  }
}

// ─── โครงการ → จุดติดตั้ง ───────────────────────────────────────────────────

interface ProjectSeed {
  index: number
  province: string
  stch: number
  junctions: YourSpeedRawJunction[]
}

/** หนึ่งโครงการ = หนึ่งสัญญาต่อจังหวัด เรียงตาม สทช. แล้วตามลำดับทางแยก */
const groupProjects = (): ProjectSeed[] => {
  const sorted = [...YOUR_SPEED_JUNCTIONS].sort((a, b) => a.stch - b.stch || a.id - b.id)
  const byProvince = new Map<string, ProjectSeed>()
  for (const junction of sorted) {
    let project = byProvince.get(junction.province)
    if (!project) {
      project = {
        index: byProvince.size,
        province: junction.province,
        stch: junction.stch,
        junctions: [],
      }
      byProvince.set(junction.province, project)
    }
    project.junctions.push(junction)
  }
  return [...byProvince.values()]
}

interface MockStore {
  overview: YourSpeedOverview
  details: Map<number, YourSpeedDetail>
  /** ขนาดทางแยกของแต่ละจุด — แท็บสถิติใช้ต่อเพื่อให้ทุกวันอยู่ในระดับเดียวกัน */
  bases: Map<number, TrafficBase>
}

const buildStore = (): MockStore => {
  const points: YourSpeedInstallPoint[] = []
  const details = new Map<number, YourSpeedDetail>()
  const bases = new Map<number, TrafficBase>()

  for (const project of groupProjects()) {
    const expired = EXPIRED_PROJECT_INDEXES.has(project.index)
    const budgetYear = expired ? 2565 : project.index % 2 === 0 ? 2567 : 2568
    const contractNo = `คค 0709/${10 + project.index}/${budgetYear}`
    const bureauInfo = BUREAU_BY_STCH[project.stch]
    const bureau = bureauInfo ? `${bureauInfo.name} ${bureauInfo.base}` : `สทช.${project.stch}`

    const ordered = [...project.junctions].sort(
      (a, b) => a.roadCode.localeCompare(b.roadCode, 'th') || a.chainageM - b.chainageM,
    )
    const roadCodes = [...new Set(ordered.map((j) => j.roadCode))]
    const projectName = `โครงการติดตั้งระบบแสดงความเร็วยานพาหนะ (Your Speed) สาย ${roadCodes.join(', ')} จังหวัด${project.province} จำนวน ${ordered.length} แห่ง`

    const cabinetSeq = new Map<string, number>()
    for (const junction of ordered) {
      const rng = mulberry32(junction.id * 7919 + 13)
      const cabinet = (cabinetSeq.get(junction.roadCode) ?? 0) + 1
      cabinetSeq.set(junction.roadCode, cabinet)

      const approaches = buildApproaches(junction)
      const online = junction.id === YOUR_SPEED_FEATURED_POINT_ID || rng() < 0.8
      const solarConnected =
        junction.id === YOUR_SPEED_FEATURED_POINT_ID || rng() < (online ? 0.88 : 0.5)
      const solar: YourSpeedSolar = solarConnected ? 'connected' : 'disconnected'

      let imei = '86'
      for (let i = 0; i < 13; i += 1) imei += Math.floor(rng() * 10)

      const power = buildPower(solar, rng)
      const base = drawBase(approaches, rng)
      bases.set(junction.id, base)
      const traffic = buildTraffic(approaches, rng, base)

      const point: YourSpeedInstallPoint = {
        id: junction.id,
        projectId: null,
        roadId: 0,
        projectKey: `your-speed-project-${project.index}`,
        bureauStch: project.stch,
        bureau,
        province: project.province,
        roadCode: junction.roadCode,
        roadName: junction.roadName.trim(),
        projectName,
        contractNo,
        budgetYear,
        warranty: expired ? 'expired' : 'in-warranty',
        installPoint: `${junction.roadCode} ตู้ที่ ${cabinet} ${formatChainage(junction.chainageM)}`,
        imei,
        coord: junction.center,
        phaseCount: approaches.length,
        radarCount: approaches.length,
        connection: online ? 'online' : 'offline',
        solar,
        approaches,
        power,
        mainVolume: traffic.mainVolume,
        mainMaxSpeed: traffic.mainMaxSpeed,
        minorVolume: traffic.minorVolume,
        minorMaxSpeed: traffic.minorMaxSpeed,
        radars: traffic.radars,
      }

      points.push(point)
      details.set(point.id, {
        point,
        stats: traffic.stats,
        hourly: traffic.hourly,
        speedBins: traffic.speedBins,
      })
    }
  }

  const count = (test: (p: YourSpeedInstallPoint) => boolean) => points.filter(test).length
  const summary: YourSpeedSummary = {
    total: points.length,
    online: count((p) => p.connection === 'online'),
    offline: count((p) => p.connection === 'offline'),
    inWarranty: count((p) => p.warranty === 'in-warranty'),
    inWarrantyOnline: count((p) => p.warranty === 'in-warranty' && p.connection === 'online'),
    expired: count((p) => p.warranty === 'expired'),
    expiredOnline: count((p) => p.warranty === 'expired' && p.connection === 'online'),
  }

  return { overview: { points, summary }, details, bases }
}

let store: MockStore | null = null
const getStore = () => (store ??= buildStore())

/** รายการจุดติดตั้งทั้งหมด เรียง สทช. → โครงการ → รหัสสายทาง → กม. */
export const getYourSpeedOverviewMock = (): YourSpeedOverview => getStore().overview

export const getYourSpeedDetailMock = (id: number): YourSpeedDetail | null =>
  getStore().details.get(id) ?? null

// ─── สถิติการจราจรรายวัน (แท็บ "สถิติการจราจร") ─────────────────────────────
//
// หนึ่งวันของหนึ่งจุด = ตารางรายชั่วโมงจาก `buildTraffic` ชุดเดียวกับแท็บภาพรวม แต่ seed
// ตามวันที่ (เปิดวันเดิมได้ค่าเดิม) แล้วต่อยอดค่าที่แท็บนี้ใช้: ทิศทาง, การเลี้ยว,
// v/c, ความหน่วงเวลา. วันนี้มีข้อมูลถึงชั่วโมงปัจจุบันเท่านั้น

const SPEED_BAND_EDGES: { lo: number; hi: number; label: string }[] = [
  { lo: 0, hi: 40, label: '< 40' },
  { lo: 40, hi: 60, label: '40 - 60' },
  { lo: 60, hi: 80, label: '60 - 80' },
  { lo: 80, hi: 100, label: '80 - 100' },
  { lo: 100, hi: Number.POSITIVE_INFINITY, label: '> 100' },
]


/** ความจุของรถสายรองที่ต้องรอช่องว่างระหว่างรถสายหลัก (คัน/ชม.) — HCM potential
 *  capacity: `conflicting` = ปริมาณรถสายหลักที่ตัดกระแส, `tc` / `tf` = critical gap /
 *  follow-up time (วินาที) */
const gapCapacity = (conflicting: number, tc: number, tf: number) =>
  conflicting <= 0
    ? 3600 / tf
    : (conflicting * Math.exp((-conflicting * tc) / 3600)) / (1 - Math.exp((-conflicting * tf) / 3600))

/** critical gap / follow-up time (วินาที) ของรถเลี้ยวซ้ายเข้าช่องทางใกล้ และรถเลี้ยวขวา
 *  ที่ต้องตัดข้ามรถทั้งสองทิศ */
const GAP_LEFT = { tc: 6.2, tf: 3.3 } as const
const GAP_RIGHT = { tc: 7.1, tf: 3.5 } as const

/** สัดส่วนเวลาที่ช่องว่างระหว่างรถสายหลักสั้นกว่า critical gap — รถที่จะเลี้ยวมาถึงช่วงนี้
 *  ต้องรอ (รถสายหลักมาถึงแบบสุ่ม: 1 − e^(−q·tc)) */
const blockedShare = (conflicting: number, tc: number) => 1 - Math.exp((-conflicting * tc) / 3600)

/** ความหน่วงเวลาเฉลี่ยของรถสายรอง (วินาที/คัน) — HCM two-way stop control,
 *  ช่วงวิเคราะห์ 15 นาที */
const controlDelay = (volume: number, capacity: number) => {
  const T = 0.25
  const x = volume / capacity
  return (
    3600 / capacity +
    900 * T * (x - 1 + Math.sqrt((x - 1) ** 2 + ((3600 / capacity) * x) / (450 * T))) +
    5
  )
}

/** ขนาดทางแยกของวันหนึ่ง: ปริมาณต่างกันวันละ ±8% และเสาร์–อาทิตย์รถน้อยกว่าวันทำงาน */
const dayBase = (base: TrafficBase, date: string, rng: Rng): TrafficBase => {
  const weekday = dayjs(date).day()
  const factor = between(rng, 0.92, 1.08) * (weekday === 0 || weekday === 6 ? 0.86 : 1)
  return { ...base, bases: base.bases.map((b) => b * factor) }
}

/**
 * สถิติการจราจรของจุด `id` ในวันที่ `date` ("YYYY-MM-DD") — `now` บอกว่าวันนี้คือวันไหน
 * และถึงชั่วโมงไหนแล้ว (วันในอนาคตไม่มีข้อมูล) — `null` คือไม่พบจุดนี้
 */
export const getYourSpeedTrafficDayMock = (id: number, date: string, now: Date): YourSpeedTrafficDay | null => {
  const detail = getStore().details.get(id)
  const base = getStore().bases.get(id)
  if (!detail || !base) return null
  const { point } = detail
  const approaches = point.approaches
  const mainIdx = approaches
    .map((a, i) => ({ a, i }))
    .filter(({ a }) => a.role === 'main')
    .sort((x, y) => x.a.phase - y.a.phase)
    .map(({ i }) => i)

  const rng = mulberry32(daySeed(id, date))
  const traffic = buildTraffic(approaches, rng, dayBase(base, date, rng))
  // ค่าที่สุ่มต่อจาก buildTraffic — ลำดับคงที่ ค่าไม่เปลี่ยนเมื่อเปิดวันเดิม
  const rightShare = between(rng, 0.32, 0.48)
  const speedReduction = round1(between(rng, 6.5, 15.5))
  const minuteRng = mulberry32(daySeed(id, date) ^ 0x9e3779b9)
  const minutes = Array.from({ length: 24 }, () => Math.floor(minuteRng() * 60))

  // ความจุสายหลักต่อทิศ: ชั่วโมงเร่งด่วนของ "วันนี้" ในแท็บภาพรวม ≈ 86% ของความจุ
  const capacityMain = Math.max(
    120,
    ((point.mainVolume / Math.max(1, mainIdx.length)) * SHAPE_MAX * 1.14) / 0.86,
  )

  const today = dayjs(now).format('YYYY-MM-DD')
  const lastHour = date < today ? 23 : date === today ? now.getHours() : -1

  const hours: YourSpeedTrafficHour[] = traffic.hourly.slice(0, lastHour + 1).map((row, h) => {
    const mainByDir = mainIdx.map((i) => row.volumes[i] ?? 0)
    const minorRight = Math.round(row.minor * rightShare * (0.9 + 0.2 * ((minutes[h] % 10) / 10)))
    const minorLeft = row.minor - minorRight
    // เลี้ยวซ้ายรอช่องว่างของรถทิศเดียว, เลี้ยวขวาตัดข้ามรถทั้งสองทิศ
    const conflictLeft = row.main / 2
    const conflictRight = row.main
    const capLeft = gapCapacity(conflictLeft, GAP_LEFT.tc, GAP_LEFT.tf)
    const capRight = gapCapacity(conflictRight, GAP_RIGHT.tc, GAP_RIGHT.tf)
    const shared = row.minor > 0 ? row.minor / (minorLeft / capLeft + minorRight / capRight) : capLeft
    return {
      hour: h,
      mainByDir,
      main: row.main,
      minor: row.minor,
      minorLeft,
      minorRight,
      total: row.total,
      avgSpeed: row.avgSpeed,
      avgMain: row.avgMain,
      avgMinor: row.avgMinor,
      p85: row.p85,
      maxSpeed: row.maxSpeed,
      maxSpeedAt: `${pad2(h)}:${pad2(minutes[h])}`,
      density: row.avgMain > 0 ? round1(row.main / mainIdx.length / row.avgMain) : 0,
      saturation: [
        round1(((mainByDir[0] ?? 0) / capacityMain) * 100),
        round1(((mainByDir[1] ?? 0) / capacityMain) * 100),
        round1(blockedShare(conflictLeft, GAP_LEFT.tc) * 100),
        round1(blockedShare(conflictRight, GAP_RIGHT.tc) * 100),
      ],
      delay: round1(controlDelay(row.minor, shared)),
      warnings: row.warnings,
      conflictsAvoided: Math.round(row.warnings * 0.94),
    }
  })

  // สัปดาห์ก่อน: วันเดียวกัน ชั่วโมงเดียวกัน
  const lastWeekDate = dayjs(date).subtract(7, 'day').format('YYYY-MM-DD')
  const lastWeekRng = mulberry32(daySeed(id, lastWeekDate))
  const lastWeek = buildTraffic(approaches, lastWeekRng, dayBase(base, lastWeekDate, lastWeekRng))
  const lastWeekVolume = lastWeek.hourly
    .slice(0, lastHour + 1)
    .reduce((sum, row) => sum + row.total, 0)

  const mainVolume = hours.reduce((sum, h) => sum + h.main, 0)
  const minorVolume = hours.reduce((sum, h) => sum + h.minor, 0)
  const weighted = (pick: (h: YourSpeedTrafficHour) => number, weight: (h: YourSpeedTrafficHour) => number) => {
    const w = hours.reduce((sum, h) => sum + weight(h), 0)
    return w > 0 ? hours.reduce((sum, h) => sum + pick(h) * weight(h), 0) / w : 0
  }
  const speedBands = hours.length
    ? distributeSpeeds(SPEED_BAND_EDGES, {
        mainVolume,
        minorVolume,
        avgMain: weighted((h) => h.avgMain, (h) => h.main),
        avgMinor: weighted((h) => h.avgMinor, (h) => h.minor),
        p85: weighted((h) => h.p85, (h) => h.main),
        maxSpeed: hours.reduce((max, h) => Math.max(max, h.maxSpeed), 0),
      })
    : SPEED_BAND_EDGES.map(({ lo, label }) => ({ lo, label, count: 0 }))

  return {
    date,
    hours,
    lastWeekVolume,
    phf: traffic.stats.phf,
    speedReduction,
    speedBands,
    speedLimit: SPEED_LIMIT,
  }
}

// ─── ปริมาณจราจรรายชั่วโมงย้อนหลัง (heatmap วัน × ชั่วโมง) ──────────────────

const VOLUME_DAYS = 7

/**
 * ปริมาณรถรายชั่วโมง 7 วันที่จบที่ `date` เรียงวันเก่า → ใหม่ — ดึงจาก
 * `getYourSpeedTrafficDayMock` ทีละวัน ตัวเลขจึงตรงกับการ์ดและตารางของวันนั้น
 * — `null` คือไม่พบจุดนี้
 */
export const getYourSpeedHourlyVolumeMock = (id: number, date: string, now: Date): YourSpeedVolumeDay[] | null => {
  if (!getStore().details.has(id)) return null
  return Array.from({ length: VOLUME_DAYS }, (_, i) => {
    const target = dayjs(date).subtract(VOLUME_DAYS - 1 - i, 'day').format('YYYY-MM-DD')
    const day = getYourSpeedTrafficDayMock(id, target, now)
    return { date: target, hours: (day?.hours ?? []).map(({ hour, total }) => ({ hour, total })) }
  })
}
