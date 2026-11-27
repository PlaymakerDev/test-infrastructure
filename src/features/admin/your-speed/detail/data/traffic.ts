// แท็บ "สถิติการจราจร" ของหน้า detail Your Speed — ค่าคงที่ของแบบ Figma และฟังก์ชันคำนวณ
// จากข้อมูลรายชั่วโมงของวันที่เลือก (`YourSpeedTrafficDay`). ทุกส่วนของแท็บ (การ์ด, กราฟ,
// เมทริกซ์, ตาราง, ไฟล์ส่งออก) คำนวณจากชุดชั่วโมงเดียวกัน ตัวเลขจึงตรงกันทุกที่

import type { YourSpeedApproach, YourSpeedTrafficDay, YourSpeedTrafficHour } from '@/types/your-speed'
import { yourSpeedTravelDirection } from './phase'

// ─── สี (Figma แท็บสถิติการจราจร) ─────────────────────────────────────────────

export const TRAFFIC_COLOR = {
  blue: '#66AEFF',
  lightBlue: '#A1C9FF',
  yellow: '#FCD116',
  red: '#E94C4C',
  orange: '#FF7B00',
  amber: '#FF9D00',
  teal: '#05F2DB',
  /** ข้อความรอง / หัวการ์ด */
  grey: '#979797',
  /** ป้ายข้อความสีเทา */
  chipGrey: '#A2A2A2',
} as const

// ─── ระดับความหนาแน่น 5 ระดับ (เมทริกซ์ + กราฟการกระจายความเร็ว) ───────────

export type DensityLevelKey = 'low' | 'moderate' | 'dense' | 'congested' | 'critical'

export interface DensityLevel {
  key: DensityLevelKey
  label: string
  color: string
  /** ค่าเริ่มของระดับ (%) */
  min: number
}

export const DENSITY_LEVELS: readonly DensityLevel[] = [
  { key: 'low', label: 'ต่ำ', color: '#66AEFF', min: 0 },
  { key: 'moderate', label: 'ปานกลาง', color: '#66FFFC', min: 25 },
  { key: 'dense', label: 'หนาแน่น', color: '#66FF78', min: 40 },
  { key: 'congested', label: 'ติดขัด', color: '#FF9E66', min: 70 },
  { key: 'critical', label: 'วิกฤต', color: '#FF6666', min: 85 },
]

export const densityLevelOf = (pct: number): DensityLevel =>
  DENSITY_LEVELS.reduce((found, level) => (pct >= level.min ? level : found), DENSITY_LEVELS[0])

// ─── ระดับการให้บริการ (LOS) จากความหน่วงเวลา — HCM ทางแยกไม่มีสัญญาณไฟ ─────

export interface LosGrade {
  grade: 'A' | 'B' | 'C' | 'D' | 'E' | 'F'
  label: string
  color: string
  /** ความหน่วงเวลาสูงสุดของระดับนี้ (วินาที/คัน) */
  max: number
}

export const LOS_GRADES: readonly LosGrade[] = [
  { grade: 'A', label: 'คล่องตัวมาก', color: '#66FFFC', max: 10 },
  { grade: 'B', label: 'คล่องตัว', color: '#66FFFC', max: 15 },
  { grade: 'C', label: 'ยอมรับได้', color: '#66AEFF', max: 25 },
  { grade: 'D', label: 'เริ่มชะลอตัว', color: '#FF9E66', max: 35 },
  { grade: 'E', label: 'ติดขัด', color: '#FF6666', max: 50 },
  { grade: 'F', label: 'ติดขัดรุนแรง', color: '#FF6666', max: Number.POSITIVE_INFINITY },
]

export const losOf = (delay: number): LosGrade =>
  LOS_GRADES.find((g) => delay <= g.max) ?? LOS_GRADES[LOS_GRADES.length - 1]

// ─── ระดับความเสี่ยงรายชั่วโมง (คอลัมน์สุดท้ายของตาราง) ───────────────────────

export type RiskKey = 'normal' | 'watch' | 'high'

export const RISK_LEVELS: Record<RiskKey, { label: string; color: string }> = {
  normal: { label: 'ปกติ', color: TRAFFIC_COLOR.teal },
  watch: { label: 'เฝ้าระวัง', color: TRAFFIC_COLOR.orange },
  high: { label: 'เสี่ยงสูง', color: TRAFFIC_COLOR.red },
}

/** ป้ายเตือนทำงานถี่ = รถสองสายเข้าทางแยกพร้อมกันบ่อย; ความเร็วสูงสุดเกินเกณฑ์จำกัด
 *  20 กม./ชม. ขึ้นไป = มีรถเร็วจัดผ่านทางแยก. มีอย่างใดอย่างหนึ่ง → เฝ้าระวัง,
 *  เตือน 30 ครั้งขึ้นไป หรือมีทั้งสองอย่าง → เสี่ยงสูง */
export const RISK_WARNINGS_WATCH = 15
export const RISK_WARNINGS_HIGH = 30
export const RISK_OVERSPEED = 20

export const riskOf = (hour: YourSpeedTrafficHour, speedLimit: number): RiskKey => {
  const speeding = hour.maxSpeed >= speedLimit + RISK_OVERSPEED
  if (hour.warnings >= RISK_WARNINGS_HIGH || (hour.warnings >= RISK_WARNINGS_WATCH && speeding)) return 'high'
  if (hour.warnings >= RISK_WARNINGS_WATCH || speeding) return 'watch'
  return 'normal'
}

// ─── ตัวช่วย ────────────────────────────────────────────────────────────────

const pad2 = (n: number) => String(n).padStart(2, '0')

/** "07:00" */
export const hourLabel = (hour: number) => `${pad2(hour)}:00`

/** "07:00 - 08:00 น." */
export const hourRange = (from: number, to: number) => `${hourLabel(from)} - ${hourLabel(to)} น.`

const sum = (hours: YourSpeedTrafficHour[], pick: (h: YourSpeedTrafficHour) => number) =>
  hours.reduce((total, h) => total + pick(h), 0)

/** ค่าเฉลี่ยถ่วงน้ำหนัก (เช่น ความเร็วถ่วงด้วยปริมาณรถ) — ไม่มีน้ำหนักเลย → null */
const weighted = (
  hours: YourSpeedTrafficHour[],
  pick: (h: YourSpeedTrafficHour) => number,
  weight: (h: YourSpeedTrafficHour) => number,
): number | null => {
  const w = sum(hours, weight)
  return w > 0 ? sum(hours, (h) => pick(h) * weight(h)) / w : null
}

// ─── ทิศทางสายหลัก ──────────────────────────────────────────────────────────

export interface MainDirection {
  radarId: string
  /** ทิศที่รถมา / ทิศที่รถมุ่งหน้าไป */
  from: string
  to: string
  /** ทิศที่รถวิ่ง (องศาจากทิศเหนือ) — หมุนลูกศรให้ชี้ไปทางนั้น */
  heading: number
}

/** ขาสายหลักเรียงตาม Phase — ลำดับเดียวกับ `YourSpeedTrafficHour.mainByDir` */
export const mainDirectionsOf = (approaches: YourSpeedApproach[]): MainDirection[] =>
  approaches
    .filter((a) => a.role === 'main')
    .sort((a, b) => a.phase - b.phase)
    .map((a) => ({ radarId: a.radarId, ...yourSpeedTravelDirection(a, approaches) }))

// ─── การ์ดสรุป 6 ใบ ───────────────────────────────────────────────────────────

export interface TrafficSummary {
  /** จำนวนชั่วโมงที่มีข้อมูล (วันนี้ = ถึงชั่วโมงปัจจุบัน) */
  hours: number
  volume: number
  main: number
  minor: number
  /** เทียบวันเดียวกันสัปดาห์ก่อน (%) — สัปดาห์ก่อนไม่มีรถ → null */
  weekDeltaPct: number | null
  phf: number
  avgSpeed: number | null
  avgMain: number | null
  avgMinor: number | null
  maxSpeed: number | null
  maxSpeedAt: string | null
  p85: number | null
  warnings: number
  warningsPerHour: number
  conflictsAvoided: number
}

export const summariseTraffic = (day: YourSpeedTrafficDay): TrafficSummary => {
  const { hours } = day
  const volume = sum(hours, (h) => h.total)
  const top = hours.reduce<YourSpeedTrafficHour | null>((best, h) => (!best || h.maxSpeed > best.maxSpeed ? h : best), null)
  const warnings = sum(hours, (h) => h.warnings)
  return {
    hours: hours.length,
    volume,
    main: sum(hours, (h) => h.main),
    minor: sum(hours, (h) => h.minor),
    weekDeltaPct: day.lastWeekVolume > 0 ? ((volume - day.lastWeekVolume) / day.lastWeekVolume) * 100 : null,
    phf: day.phf,
    avgSpeed: weighted(hours, (h) => h.avgSpeed, (h) => h.total),
    avgMain: weighted(hours, (h) => h.avgMain, (h) => h.main),
    avgMinor: weighted(hours, (h) => h.avgMinor, (h) => h.minor),
    maxSpeed: top?.maxSpeed ?? null,
    maxSpeedAt: top?.maxSpeedAt ?? null,
    p85: weighted(hours, (h) => h.p85, (h) => h.main),
    warnings,
    warningsPerHour: hours.length > 0 ? warnings / hours.length : 0,
    conflictsAvoided: sum(hours, (h) => h.conflictsAvoided),
  }
}

/** เกณฑ์ Peak Hour Factor ที่ถือว่าปริมาณกระจายสม่ำเสมอพอ (การ์ดอัตราส่วนชั่วโมงเร่งด่วน) */
export const PHF_RANGE = [0.85, 0.92] as const

// ─── ปริมาณแยกตามทิศทาง (4 การเคลื่อนที่) ───────────────────────────────────

export type MovementKey = 'main0' | 'main1' | 'left' | 'right'

export interface Movement {
  key: MovementKey
  label: string
  /** ชื่อแถวในเมทริกซ์ (2 บรรทัด) */
  shortLabel: [string, string]
  color: string
  count: number
  /** สัดส่วนต่อปริมาณรวม (%) */
  share: number
  /** ทิศที่รถวิ่งของสายหลัก (องศา) — การเลี้ยวเป็น null */
  heading: number | null
}

export const movementsOf = (hours: YourSpeedTrafficHour[], directions: MainDirection[]): Movement[] => {
  const total = sum(hours, (h) => h.total)
  const share = (count: number) => (total > 0 ? (count / total) * 100 : 0)
  const mains: Movement[] = directions.slice(0, 2).map((dir, i) => {
    const count = sum(hours, (h) => h.mainByDir[i] ?? 0)
    return {
      key: i === 0 ? 'main0' : 'main1',
      label: `มุ่งหน้าทิศ${dir.to} (สายหลัก)`,
      shortLabel: ['สายหลัก', `มุ่ง${dir.to}`],
      color: TRAFFIC_COLOR.blue,
      count,
      share: share(count),
      heading: dir.heading,
    }
  })
  const left = sum(hours, (h) => h.minorLeft)
  const right = sum(hours, (h) => h.minorRight)
  return [
    ...mains,
    {
      key: 'left',
      label: 'เลี้ยวซ้ายเข้าสายรอง (ทางแยก)',
      shortLabel: ['เลี้ยวซ้าย', 'เข้าสายรอง'],
      color: TRAFFIC_COLOR.yellow,
      count: left,
      share: share(left),
      heading: null,
    },
    {
      key: 'right',
      label: 'เลี้ยวขวาตัดข้ามทาง (จุดวิกฤต)',
      shortLabel: ['เลี้ยวขวา', 'ตัดข้ามทาง'],
      color: TRAFFIC_COLOR.red,
      count: right,
      share: share(right),
      heading: null,
    },
  ]
}

// ─── เมทริกซ์ความหนาแน่น (การเคลื่อนที่ × ช่วงละ 2 ชั่วโมง) ─────────────────

export const DENSITY_SLOT_HOURS = 2
export const DENSITY_SLOTS = 24 / DENSITY_SLOT_HOURS

/** `cells[movement][slot]` — ค่าเฉลี่ยของชั่วโมงในช่วงนั้น, ยังไม่มีข้อมูล = null */
export const densityMatrixOf = (hours: YourSpeedTrafficHour[]): (number | null)[][] =>
  [0, 1, 2, 3].map((m) =>
    Array.from({ length: DENSITY_SLOTS }, (_, slot) => {
      const inSlot = hours.filter((h) => Math.floor(h.hour / DENSITY_SLOT_HOURS) === slot)
      return inSlot.length > 0 ? sum(inSlot, (h) => h.saturation[m] ?? 0) / inSlot.length : null
    }),
  )

// ─── ความเร็วตามช่วงเวลา (3 การ์ดข้างกราฟความเร็ว) ──────────────────────────

export interface SpeedPeriod {
  key: 'night' | 'day' | 'rush'
  title: string
  /** ชั่วโมงเริ่ม (รวม) / ชั่วโมงจบ (ไม่รวม) */
  from: number
  to: number
}

export const SPEED_PERIODS: readonly SpeedPeriod[] = [
  { key: 'night', title: 'ช่วงกลางคืน', from: 0, to: 5 },
  { key: 'day', title: 'ช่วงกลางวัน', from: 10, to: 16 },
  { key: 'rush', title: 'ช่วงชั่วโมงเร่งด่วน', from: 7, to: 9 },
]

export interface SpeedPeriodResult extends SpeedPeriod {
  /** ความเร็วเฉลี่ยของช่วง (ถ่วงด้วยปริมาณรถ) — ยังไม่มีข้อมูล → null */
  speed: number | null
  note: string
  color: string
}

/** ความเร็วของช่วงเทียบกับความเร็วเฉลี่ยทั้งวัน: เร็วกว่า 10% ขึ้นไปหรือเกินเกณฑ์จำกัด →
 *  แดง, ช้ากว่า 7% ขึ้นไป → ส้ม, นอกนั้นคล่องตัว */
export const speedPeriodsOf = (hours: YourSpeedTrafficHour[], speedLimit: number): SpeedPeriodResult[] => {
  const dayAvg = weighted(hours, (h) => h.avgSpeed, (h) => h.total)
  const dayHourly = hours.length > 0 ? sum(hours, (h) => h.total) / hours.length : 0
  return SPEED_PERIODS.map((period) => {
    const inPeriod = hours.filter((h) => h.hour >= period.from && h.hour < period.to)
    const speed = weighted(inPeriod, (h) => h.avgSpeed, (h) => h.total)
    if (speed === null || dayAvg === null) {
      return { ...period, speed: null, note: 'ยังไม่มีข้อมูลช่วงนี้', color: TRAFFIC_COLOR.grey }
    }
    const ratio = speed / dayAvg
    const light = sum(inPeriod, (h) => h.total) / inPeriod.length < dayHourly
    if (speed > speedLimit || ratio >= 1.1) {
      return {
        ...period,
        speed,
        note: light ? 'การจราจรเบาบาง ความเร็วพุ่งสูง' : 'ความเร็วสูงกว่าปกติ',
        color: '#FF6666',
      }
    }
    if (ratio <= 0.93) {
      return {
        ...period,
        speed,
        note: light ? 'ความเร็วต่ำกว่าปกติ' : 'ความหนาแน่นสูง ชะลอตัวต่อเนื่อง',
        color: '#FF9E66',
      }
    }
    return { ...period, speed, note: 'การจราจรคล่องตัวสม่ำเสมอ', color: '#66FFFC' }
  })
}

// ─── ชั่วโมงเร่งด่วนเช้า / เย็น ─────────────────────────────────────────────

export interface PeakWindow {
  key: 'morning' | 'evening'
  title: string
  from: number
  to: number
  accent: string
}

export const PEAK_WINDOWS: readonly PeakWindow[] = [
  { key: 'morning', title: 'ช่วงชั่วโมงเร่งด่วนเช้า (Morning Peak)', from: 6, to: 11, accent: TRAFFIC_COLOR.yellow },
  { key: 'evening', title: 'ช่วงชั่วโมงเร่งด่วนเย็น (Evening Peak)', from: 15, to: 20, accent: TRAFFIC_COLOR.blue },
]

export interface PeakResult extends PeakWindow {
  /** ชั่วโมงที่ปริมาณรถมากที่สุดในช่วง — ยังไม่ถึงช่วงนี้ → null */
  peak: YourSpeedTrafficHour | null
  los: LosGrade | null
}

export const peaksOf = (hours: YourSpeedTrafficHour[]): PeakResult[] =>
  PEAK_WINDOWS.map((window) => {
    const peak = hours
      .filter((h) => h.hour >= window.from && h.hour < window.to)
      .reduce<YourSpeedTrafficHour | null>((best, h) => (!best || h.total > best.total ? h : best), null)
    return { ...window, peak, los: peak ? losOf(peak.delay) : null }
  })

// ─── การกระจายความเร็ว ──────────────────────────────────────────────────────

export interface SpeedBandResult {
  label: string
  lo: number
  count: number
  share: number
  level: DensityLevel
  over: boolean
}

export const speedBandsOf = (day: YourSpeedTrafficDay): { bands: SpeedBandResult[]; overCount: number; overShare: number } => {
  const total = day.speedBands.reduce((s, b) => s + b.count, 0)
  const bands = day.speedBands.map((b) => {
    const share = total > 0 ? (b.count / total) * 100 : 0
    return { ...b, share, level: densityLevelOf(share), over: b.lo >= day.speedLimit }
  })
  const overCount = bands.reduce((s, b) => s + (b.over ? b.count : 0), 0)
  return { bands, overCount, overShare: total > 0 ? (overCount / total) * 100 : 0 }
}

/** ชั่วโมงที่ป้ายเตือนทำงานมากที่สุด — ไม่มีการเตือนเลย → null */
export const warningPeakOf = (hours: YourSpeedTrafficHour[]): YourSpeedTrafficHour | null =>
  hours.reduce<YourSpeedTrafficHour | null>((best, h) => (h.warnings > 0 && (!best || h.warnings > best.warnings) ? h : best), null)
