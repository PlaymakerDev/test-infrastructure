// Your Speed mock — แท็บ "สถานะอุปกรณ์และการแจ้งเตือน"
//
// ทุกค่าคำนวณจากจุดติดตั้ง (ขาทางแยก, สถานะออนไลน์/โซลาร์ใน overview) + เวลาปัจจุบัน:
//   • ทุกขาทางแยกมีตู้ควบคุมระบบตรวจจับ + ระบบโซลาร์ของตัวเอง (Figma 2026-11: แผงโซลาร์
//     ทางหลัก 1 / 2 / ทางรอง → ตู้ตรวจจับ CAB-DET-x ขาละตู้) ระบบของขาสายรองจ่ายไฟให้ป้ายเตือน
//     และไฟกระพริบของขานั้น ส่วนขาสายรองขาแรกเลี้ยงตู้ควบคุมระบบแจ้งเตือนด้วย
//   • ระบบโซลาร์จำลองทีละชั่วโมงย้อนหลัง 7 วันถึงชั่วโมงปัจจุบัน แยกทีละขา — แดด/เมฆต่อวัน,
//     ไฟที่ใช้ตามจำนวนครั้งที่ป้ายเตือนกระพริบจากข้อมูลจราจรชุดเดียวกับแท็บสถิติ,
//     แบตเตอรี่เต็มแล้ว MPPT ลดการผลิตลงเท่าที่ใช้ — กลางคืนจึงผลิต 0 W จริง
//   • จุดที่ "Solar ไม่เชื่อมต่อ" = สายแผงของขาหนึ่งถูกตัดเมื่อ 2–6 วันก่อน แบตเตอรี่ค่อย ๆ หมด
//   • โมดูล LED ที่ดับ = เหตุการณ์ "โมดูล LED ดับ" ในรายการแจ้งเตือน ณ เวลาเดียวกัน
//   • จุดออฟไลน์ = ลิงก์ LTE ขึ้นศูนย์ขาด ศูนย์ไม่เห็นอุปกรณ์ในตู้

import dayjs, { type Dayjs } from 'dayjs'
import type {
  YourSpeedAlertEvent,
  YourSpeedAlertType,
  YourSpeedApproach,
  YourSpeedDeviceStatus,
  YourSpeedInstallPoint,
  YourSpeedLedFault,
  YourSpeedLedUnit,
  YourSpeedNetDevice,
  YourSpeedNetLink,
  YourSpeedRiskLevel,
  YourSpeedSolarAlarm,
  YourSpeedSolarAlarmKey,
  YourSpeedSolarHour,
  YourSpeedSolarSite,
} from '@/types/your-speed'
import { getYourSpeedDetailMock, getYourSpeedTrafficDayMock } from './index'
import { between, daySeed, mulberry32, pad2, round1, round2, type Rng } from './random'

// ─── ค่าคงที่ของระบบ ──────────────────────────────────────────────────────────

const PANEL_COUNT = 2
const PANEL_WATT = 340
const SYSTEM_VOLT = 24
const BATTERY_AH = 200
const CAPACITY_WH = SYSTEM_VOLT * BATTERY_AH

/** เกณฑ์แจ้งเตือนของระบบไฟฟ้า — ตรงกับตาราง "สถานะการแจ้งเตือนระบบไฟฟ้า" */
export const YOUR_SPEED_SOLAR_LIMITS = {
  overCurrent: 18,
  overVoltage: 29.5,
  overTemp: 45,
  lowBattery: 23.5,
} as const

/** แสงอาทิตย์รายชั่วโมงเทียบกำลังติดตั้ง (ไทย: ขึ้น ~06:00 ตก ~18:30) */
const SUN = [
  0, 0, 0, 0, 0, 0, 0.04, 0.18, 0.38, 0.56, 0.7, 0.79, 0.82, 0.79, 0.7, 0.56, 0.38, 0.18, 0.03, 0, 0, 0,
  0, 0,
]

/** ป้ายเตือนกระพริบ ~15 วินาทีต่อครั้งที่ ~400 W → พลังงานต่อการเตือนหนึ่งครั้ง (Wh) */
const WH_PER_WARNING = 1.6

/** ไฟเลี้ยงแบตเตอรี่ที่เต็มแล้ว (float charge, W) */
const FLOAT_W = 4

/** ไฟกระพริบเตือนทางแยกกระพริบตลอดเวลา — เฉลี่ยต่อชุด (W) */
const BEACON_W = 28

/** แบตเตอรี่ต่ำกว่านี้ตัดโหลด (low-voltage disconnect) — ป้ายเตือนและไฟกระพริบหยุด */
const LVD_SOC = 3

/** การ์ด "แจ้งเตือนทั้งหมด" นับย้อนหลังกี่วัน (รวมวันนี้) — ช่วงเริ่มต้นของ modal ด้วย */
export const YOUR_SPEED_RECENT_ALERT_DAYS = 7

/** วันที่จำลองระบบโซลาร์ย้อนหลังก่อนช่วงที่แสดง — ให้แบตเตอรี่อยู่ในสภาพที่สมจริง */
const SIM_DAYS = 7

const LETTERS = 'ABCDEFGH'

const COMPASS_TH = [
  'เหนือ',
  'ตะวันออกเฉียงเหนือ',
  'ตะวันออก',
  'ตะวันออกเฉียงใต้',
  'ใต้',
  'ตะวันตกเฉียงใต้',
  'ตะวันตก',
  'ตะวันตกเฉียงเหนือ',
] as const

/** ทิศ 8 ทิศภาษาไทย — ชุดเดียวกับ `compassTh` ของหน้า detail (mock ไม่ import โค้ดหน้าเว็บ) */
const compassTh = (bearing: number) => COMPASS_TH[Math.round((((bearing % 360) + 360) % 360) / 45) % 8]

/** "N" จาก "RDR-N" — ใช้ตั้งรหัสตู้ตรวจจับ (CAB-DET-N) และระบบโซลาร์ (SOL-N) ของขา */
const legSuffix = (leg: YourSpeedApproach) => leg.radarId.replace(/^RDR-/, '')

export const yourSpeedCabinetCode = (leg: Pick<YourSpeedApproach, 'radarId'>) => `CAB-DET-${leg.radarId.replace(/^RDR-/, '')}`

// ─── ค่าคงที่ต่อจุด (ไม่เปลี่ยนตามเวลา) ───────────────────────────────────────

interface SiteConfig {
  id: string
  leg: YourSpeedApproach
  /** ชื่อในข้อความเหตุการณ์ เช่น "แผงโซลาร์เซลล์ทางหลักฝั่งตะวันออก" */
  name: string
  mpptEfficiency: number
  /** ไฟเลี้ยงตู้ตรวจจับ (MCU + เรดาร์ + Zigbee) — ขาสายรองขาแรกรวมตู้แจ้งเตือน (MCU + LTE) */
  baseLoad: number
  peakPower: number
  /** เวลาที่สายแผงโซลาร์ของขานี้ถูกตัด (จุด Solar ไม่เชื่อมต่อ) */
  solarCutAt: Dayjs | null
  /** ระดับประจุตอนเริ่มจำลอง */
  socStart: number
  /** ป้ายเตือน/ไฟกระพริบที่ระบบนี้จ่ายไฟให้ (ขาสายรอง) */
  units: YourSpeedLedUnit[]
}

interface PointConfig {
  point: YourSpeedInstallPoint
  installedAt: Dayjs
  sites: SiteConfig[]
  units: YourSpeedLedUnit[]
  /** อุปกรณ์ที่ออฟไลน์เอง ทั้งที่จุดยังออนไลน์ */
  offlineCodes: Set<string>
}

const minorLegs = (approaches: YourSpeedApproach[]) =>
  approaches.filter((a) => a.role === 'minor').sort((a, b) => a.phase - b.phase)

const mainLegs = (approaches: YourSpeedApproach[]) =>
  approaches.filter((a) => a.role === 'main').sort((a, b) => a.phase - b.phase)

/** โมดูลที่ดับ: ~30% ของจุดมีโมดูลป้ายเตือนดับ 1–3 ดวงติดกัน, ~6% ไฟกระพริบดับ 1 ดวง —
 *  เวลาที่ตรวจพบนับย้อนจากสิ้นวันนี้ (`anchor`) ค่าเดิมทั้งวันไม่ว่าเปิดหน้าตอนไหน;
 *  ดวงที่ "ยังไม่ถึงเวลาดับ" ถูกกรองออกตอนส่งข้อมูล */
const buildFaults = (rng: Rng, unit: { cols: number; rows: number }, count: number, anchor: Dayjs): YourSpeedLedFault[] => {
  const row = 1 + Math.floor(rng() * unit.rows)
  const startCol = 1 + Math.floor(rng() * Math.max(1, unit.cols - count + 1))
  return Array.from({ length: count }, (_, i) => ({
    row,
    col: startCol + i,
    detail: 'ไม่ตอบสนอง',
    at: anchor
      .subtract(Math.floor(between(rng, 0, 14 * 24 * 60)), 'minute')
      .second(Math.floor(rng() * 60))
      .toISOString(),
  })).sort((a, b) => b.at.localeCompare(a.at))
}

const configCache = new Map<string, PointConfig>()

/** ค่าคงที่ของจุด — ขึ้นกับ "วันนี้" เฉพาะเวลาที่สายถูกตัด/โมดูลดับ (นับย้อนจากสิ้นวันนี้) */
const configOf = (point: YourSpeedInstallPoint, now: Dayjs): PointConfig => {
  const key = `${point.id}|${now.format('YYYY-MM-DD')}`
  const anchor = now.startOf('day').add(1, 'day')
  const cached = configCache.get(key)
  if (cached) return cached
  const rng = mulberry32(daySeed(point.id, 'device'))
  const installedAt = now.startOf('day').subtract(Math.floor(between(rng, 120, 420)), 'day')

  // ป้ายเตือน + ไฟกระพริบ ทุกขาสายรอง (A, B, …) — ป้าย 12×8, ไฟกระพริบ 6×2
  const faultRng = mulberry32(daySeed(point.id, 'led'))
  const signFaultLeg = faultRng() < 0.3 ? Math.floor(faultRng() * 8) : -1
  const signFaultCount = 1 + Math.floor(faultRng() * 3)
  const beaconFaultLeg = faultRng() < 0.06 ? Math.floor(faultRng() * 8) : -1
  const minors = minorLegs(point.approaches)
  const units: YourSpeedLedUnit[] = minors.flatMap((leg, i) => {
    const label = LETTERS[i] ?? String(i + 1)
    const sign = { cols: 12, rows: 8 }
    const beacon = { cols: 6, rows: 2 }
    return [
      {
        id: `sign-${label}`,
        kind: 'sign' as const,
        label,
        phase: leg.phase,
        ...sign,
        faults: signFaultLeg % minors.length === i && signFaultLeg >= 0 ? buildFaults(faultRng, sign, signFaultCount, anchor) : [],
      },
      {
        id: `beacon-${label}`,
        kind: 'beacon' as const,
        label,
        phase: leg.phase,
        ...beacon,
        faults: beaconFaultLeg % minors.length === i && beaconFaultLeg >= 0 ? buildFaults(faultRng, beacon, 1, anchor) : [],
      },
    ]
  })

  // ระบบโซลาร์ขาละชุด: ทางหลักตาม Phase แล้วทางรอง (ลำดับเดียวกับแผนผัง Figma)
  const legs = [...mainLegs(point.approaches), ...minors]
  const cutIndex = point.solar === 'disconnected' ? Math.floor(rng() * legs.length) : -1
  const cutDaysAgo = between(rng, 2, 6)
  const cutSecond = Math.floor(rng() * 60)
  const sites: SiteConfig[] = legs.map((leg, i) => {
    const srng = mulberry32(daySeed(point.id, `solar|${leg.radarId}`))
    const side = compassTh(leg.bearing)
    const name =
      leg.role === 'main'
        ? `แผงโซลาร์เซลล์ทางหลักฝั่ง${side}`
        : minors.length > 1
          ? `แผงโซลาร์เซลล์ทางรองฝั่ง${side}`
          : 'แผงโซลาร์เซลล์ทางรอง'
    return {
      id: `SOL-${legSuffix(leg)}`,
      leg,
      name,
      mpptEfficiency: round1(between(srng, 96.6, 98.4)),
      baseLoad: round1(between(srng, 7, 10) + (leg === minors[0] ? between(srng, 6, 9) : 0)),
      peakPower: Math.round(PANEL_COUNT * PANEL_WATT * between(srng, 0.83, 0.92)),
      solarCutAt: i === cutIndex ? anchor.subtract(Math.round(cutDaysAgo * 24 * 60), 'minute').second(cutSecond) : null,
      socStart: between(srng, 55, 90),
      units: units.filter((u) => u.phase === leg.phase),
    }
  })

  // ~8% ของจุดที่ออนไลน์มีเรดาร์สายรองหนึ่งตัวขาดการเชื่อมต่อ
  const offlineCodes = new Set<string>()
  const minor = minors[Math.floor(rng() * Math.max(1, minors.length))]
  if (point.connection === 'online' && rng() < 0.08 && minor) offlineCodes.add(minor.radarId)

  const config: PointConfig = { point, installedAt, sites, units, offlineCodes }
  configCache.set(key, config)
  return config
}

// ─── จำลองระบบโซลาร์ทีละชั่วโมง ───────────────────────────────────────────────

interface SimHour {
  at: Dayjs
  produced: number
  consumed: number
  soc: number
  battVolt: number
  battTemp: number
  pvVolt: number
  net: number
}

/** แรงดันแบตเตอรี่ 24 V ตามระดับประจุ (+ขณะชาร์จ / −ขณะจ่าย) — SOC ~12% ≈ 23.5 V */
const batteryVolt = (soc: number, net: number) =>
  22.8 + 4.0 * Math.pow(Math.max(0, soc) / 100, 0.8) + (net > 5 ? 0.6 : net < -5 ? -0.15 : 0)

/** เมฆ/แดดของวัน (0.55–1) และอุณหภูมิอากาศพื้นฐาน — ทุกขาของทางแยกเห็นฟ้าเดียวกัน */
const weatherOf = (id: number, date: string) => {
  const rng = mulberry32(daySeed(id, `weather|${date}`))
  return { cloud: between(rng, 0.55, 1), ambient: between(rng, 26, 30), jitter: Array.from({ length: 24 }, () => between(rng, 0.88, 1.06)) }
}

/** จำนวนครั้งที่ป้ายเตือนกระพริบในแต่ละชั่วโมงของวัน — ชุดเดียวกับแท็บสถิติการจราจร */
const warningsOf = (id: number, date: string, now: Date) => {
  const day = getYourSpeedTrafficDayMock(id, date, now)
  const out = new Array<number>(24).fill(0)
  for (const h of day?.hours ?? []) out[h.hour] = h.warnings
  return out
}

const brightnessAt = (hour: number) => (hour >= 6 && hour < 18 ? 100 : 60)

const simCache = new Map<string, SimHour[]>()

/** จำลองระบบโซลาร์ของขาหนึ่งตั้งแต่ SIM_DAYS วันก่อนถึงชั่วโมงปัจจุบัน (รวม) */
const simulate = (config: PointConfig, site: SiteConfig, now: Dayjs): SimHour[] => {
  const key = `${config.point.id}|${site.id}|${now.format('YYYY-MM-DDTHH')}`
  const cached = simCache.get(key)
  if (cached) return cached
  const { point } = config
  const end = now.startOf('hour')
  let t = end.subtract(SIM_DAYS * 24, 'hour')
  let soc = site.socStart
  const beacons = site.units.filter((u) => u.kind === 'beacon').length
  const signs = site.units.filter((u) => u.kind === 'sign').length
  const days = new Map<string, { weather: ReturnType<typeof weatherOf>; warnings: number[] }>()
  const out: SimHour[] = []
  while (!t.isAfter(end)) {
    const date = t.format('YYYY-MM-DD')
    let day = days.get(date)
    if (!day) {
      day = { weather: weatherOf(point.id, date), warnings: signs ? warningsOf(point.id, date, now.toDate()) : [] }
      days.set(date, day)
    }
    const hour = t.hour()
    const irr = SUN[hour] * day.weather.cloud * day.weather.jitter[hour]
    // ชั่วโมงที่สายถูกตัดและหลังจากนั้นไม่มีไฟจากแผง
    const cut = site.solarCutAt !== null && t.add(1, 'hour').isAfter(site.solarCutAt)
    // กำลังที่แผงผลิตได้ (หักความร้อน/ฝุ่น 15% และประสิทธิภาพ MPPT)
    const potential = cut ? 0 : PANEL_COUNT * PANEL_WATT * irr * 0.85 * (site.mpptEfficiency / 100)
    // แบตเตอรี่หมด (ตัดโหลด) → ป้าย/ไฟกระพริบดับ เหลือไฟเลี้ยงตู้
    const loadsOn = soc > LVD_SOC
    const signWh = signs ? (day.warnings[hour] ?? 0) * WH_PER_WARNING * signs : 0
    const consumed = site.baseLoad + (loadsOn ? (beacons * BEACON_W + signWh) * (brightnessAt(hour) / 100) : 0)
    // แบตเตอรี่เต็ม → MPPT จ่ายเท่าที่ระบบใช้ (บวกไฟเลี้ยงเล็กน้อย); ชั่วโมงที่ชาร์จจนเต็ม
    // ผลิตเท่าที่แบตเตอรี่ยังรับได้
    const room = ((100 - soc) / 100) * (CAPACITY_WH / 0.95)
    let produced = soc >= 99.5 && potential > consumed ? Math.min(potential, consumed + FLOAT_W) : potential
    if (produced - consumed > room) produced = consumed + Math.max(room, FLOAT_W)
    const net = produced - consumed
    soc = Math.min(100, Math.max(0, soc + ((net * (net > 0 ? 0.95 : 1)) / CAPACITY_WH) * 100))
    const charging = net > 5
    out.push({
      at: t,
      produced,
      consumed,
      soc,
      net,
      battVolt: batteryVolt(soc, net),
      battTemp: day.weather.ambient + 7 * SUN[hour] * day.weather.cloud + (charging ? 1.5 : 0),
      // แรงดันแผง: กลางวัน ~Vmp, แบตเตอรี่เต็มแรงดันขึ้นใกล้ Voc, กลางคืน ~0
      pvVolt: cut || irr < 0.01 ? 0.4 + irr * 20 : produced < potential - 1 ? 42.5 + irr * 2 : 35 + irr * 3,
    })
    t = t.add(1, 'hour')
  }
  simCache.set(key, out)
  return out
}

// ─── เหตุการณ์แจ้งเตือนรายวัน ──────────────────────────────────────────────────

const at = (date: string, hour: number, rng: Rng) =>
  dayjs(`${date}T${pad2(hour)}:${pad2(Math.floor(rng() * 60))}:${pad2(Math.floor(rng() * 60))}`)

const pick = <T>(rng: Rng, items: readonly T[]) => items[Math.floor(rng() * items.length)]

/** เหตุการณ์ของวัน `date` ที่เกิดก่อน `now` เรียงใหม่ → เก่า */
const eventsOfDay = (
  config: PointConfig,
  date: string,
  now: Dayjs,
  sims: ReadonlyMap<string, SimHour[]>,
): YourSpeedAlertEvent[] => {
  const { point, sites } = config
  const rng = mulberry32(daySeed(point.id, `alerts|${date}`))
  const events: Omit<YourSpeedAlertEvent, 'id'>[] = []
  const push = (type: YourSpeedAlertType, when: Dayjs, detail: string, risk: YourSpeedRiskLevel, site?: SiteConfig) =>
    events.push({ type, at: when.toISOString(), detail: site ? `${site.name} — ${detail}` : detail, risk, ...(site ? { siteId: site.id } : {}) })
  const signLabels = config.units.filter((u) => u.kind === 'sign').map((u) => u.label)
  const signSites = sites.filter((s) => s.units.some((u) => u.kind === 'sign'))
  const cabinets = ['ตู้ควบคุมระบบแจ้งเตือนยานพาหนะ', ...sites.map((s) => `ตู้ควบคุมระบบตรวจจับยานพาหนะ ${yourSpeedCabinetCode(s.leg)}`)]

  if (rng() < 0.18) {
    push('doorOpen', at(date, 9 + Math.floor(rng() * 7), rng), `${pick(rng, cabinets)} — ประตูถูกเปิดเกิน 5 นาที (เจ้าหน้าที่เข้าตรวจตามแผน)`, 'normal')
  }
  if (rng() < 0.02) {
    push('doorOpen', at(date, pick(rng, [0, 1, 2, 3, 22, 23]), rng), `${pick(rng, cabinets)} — ประตูถูกเปิดนอกเวลาปฏิบัติงาน`, 'high')
  }
  if (rng() < 0.05) {
    push(
      'geofence',
      at(date, 9 + Math.floor(rng() * 7), rng),
      'อุปกรณ์เคลื่อนออกนอกพื้นที่มากกว่า 50 เมตร (เจ้าหน้าที่เข้าตรวจตามแผน)',
      'normal',
    )
  }
  if (rng() < 0.01 && signLabels.length) {
    push('loadCableCut', at(date, Math.floor(rng() * 24), rng), `ป้ายเตือน ${pick(rng, signLabels)} ไม่มีกระแสไฟฟ้าเข้า`, 'high')
  }
  if (rng() < 0.04) {
    const temp = round1(between(rng, 45.3, 47.5))
    const site = pick(rng, sites)
    push('overTemp', at(date, 13 + Math.floor(rng() * 3), rng), `อุณหภูมิแบตเตอรี่ ${temp.toFixed(1)} °C สูงกว่าเกณฑ์ ${YOUR_SPEED_SOLAR_LIMITS.overTemp.toFixed(1)} °C`, 'watch', site)
  }
  if (rng() < 0.01) {
    const amp = round1(between(rng, 18.2, 19.4))
    const site = pick(rng, sites)
    push('overCurrent', at(date, 11 + Math.floor(rng() * 3), rng), `กระแสชาร์จ ${amp.toFixed(1)} A สูงกว่าเกณฑ์ ${YOUR_SPEED_SOLAR_LIMITS.overCurrent.toFixed(1)} A`, 'watch', site)
  }
  if (rng() < 0.005) {
    const volt = round1(between(rng, 29.6, 30.1))
    const site = pick(rng, sites)
    push('overVoltage', at(date, 12 + Math.floor(rng() * 2), rng), `แรงดันแบตเตอรี่ ${volt.toFixed(1)} V สูงกว่าเกณฑ์ ${YOUR_SPEED_SOLAR_LIMITS.overVoltage.toFixed(1)} V`, 'watch', site)
  }
  if (rng() < 0.002 && signSites.length) {
    push('shortCircuit', at(date, Math.floor(rng() * 24), rng), 'ตรวจพบกระแสพุ่งฉับพลันที่วงจรป้ายเตือน ตัดวงจรอัตโนมัติ', 'high', pick(rng, signSites))
  }

  for (const site of sites) {
    // สายแผงโซลาร์ถูกตัด — วันเกิดเหตุของขาที่ Solar ไม่เชื่อมต่อ
    if (site.solarCutAt && site.solarCutAt.format('YYYY-MM-DD') === date) {
      push('solarCableCut', site.solarCutAt, 'ไม่มีแรงดันไฟฟ้าจากแผงโซลาร์เซลล์ ข้อมูลการผลิตขาดหาย', 'watch', site)
    }
    // แบตเตอรี่แรงดันต่ำ — ครั้งแรกของวันที่แรงดันลงต่ำกว่าเกณฑ์ (จากการจำลอง)
    const low = sims.get(site.id)?.find((h) => h.at.format('YYYY-MM-DD') === date && h.battVolt < YOUR_SPEED_SOLAR_LIMITS.lowBattery)
    if (low) {
      push(
        'lowBattery',
        low.at.minute(Math.floor(rng() * 60)).second(Math.floor(rng() * 60)),
        `แรงดันแบตเตอรี่ ${low.battVolt.toFixed(1)} V ต่ำกว่าเกณฑ์ ${YOUR_SPEED_SOLAR_LIMITS.lowBattery.toFixed(1)} V`,
        'watch',
        site,
      )
    }
  }
  // โมดูล LED ดับ — ตามเวลาที่ตรวจพบ
  for (const unit of config.units) {
    for (const fault of unit.faults) {
      const when = dayjs(fault.at)
      if (when.format('YYYY-MM-DD') !== date) continue
      const name = unit.kind === 'sign' ? 'ป้ายเตือน' : 'ไฟกระพริบ'
      push('ledModule', when, `${name} ${unit.label} — โมดูลตำแหน่ง R${fault.row}C${fault.col} ไม่ตอบสนอง`, 'high')
    }
  }

  return events
    .filter((e) => !dayjs(e.at).isAfter(now) && !dayjs(e.at).isBefore(config.installedAt))
    .sort((a, b) => b.at.localeCompare(a.at))
    .map((e, i) => ({ ...e, id: `${point.id}-${date}-${i}` }))
}

// ─── สถานะอุปกรณ์ ─────────────────────────────────────────────────────────────

const SOLAR_ALARM_KEYS: YourSpeedSolarAlarmKey[] = ['overCurrent', 'overVoltage', 'overTemp', 'shortCircuit', 'lowBattery']

/** เวลาที่ศูนย์ได้รับข้อมูลครั้งล่าสุด — จุดออฟไลน์ขาดการเชื่อมต่อไปแล้ว 2–30 ชั่วโมง
 *  (ค่าเดิมทั้งวัน) ข้อมูลอุปกรณ์และเหตุการณ์จึงหยุดอยู่ที่เวลานั้น */
const seenAtOf = (point: YourSpeedInstallPoint, now: Dayjs): Dayjs => {
  if (point.connection === 'online') return now
  const rng = mulberry32(daySeed(point.id, `seen|${now.format('YYYY-MM-DD')}`))
  return now.subtract(Math.round(between(rng, 2, 30) * 60), 'minute')
}

const simsOf = (config: PointConfig, now: Dayjs) => new Map(config.sites.map((s) => [s.id, simulate(config, s, now)]))

/** ระบบโซลาร์หนึ่งขา ณ ชั่วโมงล่าสุดของการจำลอง */
const solarSiteOf = (site: SiteConfig, sim: SimHour[], history: YourSpeedAlertEvent[], now: Dayjs, installedAt: Dayjs): YourSpeedSolarSite => {
  const last = sim[sim.length - 1]
  const today = now.format('YYYY-MM-DD')
  const hourly: YourSpeedSolarHour[] = sim.slice(-24).map((h) => ({
    at: h.at.toISOString(),
    produced: Math.round(h.produced),
    consumed: Math.round(h.consumed),
    soc: round1(h.soc),
  }))
  // ค่าปัจจุบัน = ปลายชั่วโมง: แบตเตอรี่เต็มแล้วเหลือแค่ไฟเลี้ยง ไม่ใช่ค่าเฉลี่ยของชั่วโมงที่ชาร์จจนเต็ม
  const full = last.soc >= 99.5 && last.net > 0
  const pvWattNow = full ? last.consumed + FLOAT_W : last.produced
  const chargeWatt = full ? FLOAT_W : Math.max(0, last.net)
  const pvAmp = last.pvVolt > 1 ? pvWattNow / last.pvVolt : 0

  // เกิดครั้งล่าสุดของแต่ละเกณฑ์: ย้อนดูเหตุการณ์ 30 วันของขานี้
  const lastOf = (key: YourSpeedSolarAlarmKey) => history.find((e) => e.type === key && e.siteId === site.id)?.at ?? null
  const currentOf: Record<YourSpeedSolarAlarmKey, number | null> = {
    overCurrent: round2(chargeWatt / last.battVolt),
    overVoltage: round2(last.battVolt),
    overTemp: round1(last.battTemp),
    shortCircuit: null,
    lowBattery: round2(last.battVolt),
  }
  const activeOf: Record<YourSpeedSolarAlarmKey, boolean> = {
    overCurrent: chargeWatt / last.battVolt > YOUR_SPEED_SOLAR_LIMITS.overCurrent,
    overVoltage: last.battVolt > YOUR_SPEED_SOLAR_LIMITS.overVoltage,
    overTemp: last.battTemp > YOUR_SPEED_SOLAR_LIMITS.overTemp,
    shortCircuit: false,
    lowBattery: last.battVolt < YOUR_SPEED_SOLAR_LIMITS.lowBattery,
  }
  const alarms: YourSpeedSolarAlarm[] = SOLAR_ALARM_KEYS.map((key) => ({
    key,
    current: currentOf[key],
    active: activeOf[key],
    lastAt: lastOf(key),
  }))

  return {
    id: site.id,
    role: site.leg.role,
    phase: site.leg.phase,
    radarId: site.leg.radarId,
    panelCount: PANEL_COUNT,
    panelWatt: PANEL_WATT,
    systemVolt: SYSTEM_VOLT,
    batteryAh: BATTERY_AH,
    pvVolt: round1(last.pvVolt),
    pvAmp: round2(pvAmp),
    pvWatt: Math.round(pvWattNow),
    energyToday: round2(sim.filter((h) => h.at.format('YYYY-MM-DD') === today).reduce((sum, h) => sum + h.produced, 0) / 1000),
    battVolt: round2(last.battVolt),
    chargeAmp: round2(chargeWatt / last.battVolt),
    chargeWatt: Math.round(chargeWatt),
    battTemp: round1(last.battTemp),
    soc: round1(last.soc),
    mpptEfficiency: site.mpptEfficiency,
    peakPower: site.peakPower,
    runHours: Math.max(0, now.diff(installedAt, 'hour')),
    hourly,
    alarms,
  }
}

/** สถานะอุปกรณ์ทั้งชุดของจุด `id` ณ `nowDate` — `null` คือไม่พบจุดนี้ */
export const getYourSpeedDeviceStatusMock = (id: number, nowDate: Date): YourSpeedDeviceStatus | null => {
  const detail = getYourSpeedDetailMock(id)
  if (!detail) return null
  const { point } = detail
  const realNow = dayjs(nowDate)
  const config = configOf(point, realNow)
  // ค่าอุปกรณ์ทั้งหมดเป็นของเวลาที่ศูนย์ได้รับข้อมูลล่าสุด (จุดออฟไลน์ = ก่อนขาดการเชื่อมต่อ)
  const now = seenAtOf(point, realNow)
  const sims = simsOf(config, now)

  const history = Array.from({ length: 30 }, (_, i) => now.subtract(i, 'day').format('YYYY-MM-DD')).flatMap((date) =>
    eventsOfDay(config, date, now, sims),
  )
  const solars = config.sites.map((site) => solarSiteOf(site, sims.get(site.id) ?? [], history, now, config.installedAt))

  // ── โครงข่าย: เรดาร์ → ตู้ตรวจจับของขา (RS-232) → ตู้แจ้งเตือน (Zigbee) → ศูนย์ (LTE)
  const online = point.connection === 'online'
  const radars: YourSpeedNetDevice[] = config.sites.map((s) => ({
    code: s.leg.radarId,
    kind: s.leg.role === 'main' ? ('radar-main' as const) : ('radar-minor' as const),
    phase: s.leg.phase,
    online: online && !config.offlineCodes.has(s.leg.radarId),
  }))
  const cabinets: YourSpeedNetDevice[] = config.sites.map((s) => ({
    code: yourSpeedCabinetCode(s.leg),
    kind: 'cab-det' as const,
    phase: s.leg.phase,
    online,
  }))
  const devices: YourSpeedNetDevice[] = [
    ...radars,
    ...cabinets,
    { code: 'CAB-WRN', kind: 'cab-wrn', phase: null, online },
    { code: 'CENTER', kind: 'center', phase: null, online: true },
  ]
  const netRng = mulberry32(daySeed(point.id, 'network'))
  const hoursToday = now.diff(now.startOf('day'), 'minute') / 60
  const packets = (perHour: number) => Math.round(perHour * hoursToday)
  const links: YourSpeedNetLink[] = [
    ...radars.map((r, i) => {
      const main = r.kind === 'radar-main'
      return {
        from: r.code,
        to: cabinets[i].code,
        type: 'rs232' as const,
        rssi: null,
        latency: r.online ? Math.round(main ? between(netRng, 3, 5.5) : between(netRng, 18, 24)) : null,
        packets: r.online ? packets(main ? between(netRng, 900, 1100) : between(netRng, 1800, 2100)) : 0,
        up: r.online,
      }
    }),
    ...cabinets.map((c) => ({
      from: c.code,
      to: 'CAB-WRN',
      type: 'zigbee' as const,
      rssi: online ? Math.round(between(netRng, -84, -72)) : null,
      latency: online ? Math.round(between(netRng, 42, 58)) : null,
      packets: online ? packets(between(netRng, 440, 520)) : 0,
      up: online,
    })),
    {
      from: 'CAB-WRN',
      to: 'CENTER',
      type: 'lte',
      rssi: online ? Math.round(between(netRng, -92, -70)) : null,
      latency: online ? Math.round(between(netRng, 45, 80)) : null,
      packets: online ? packets(between(netRng, 440, 520)) : 0,
      up: online,
    },
  ]

  // ป้ายเตือน/ไฟกระพริบหยุดเมื่อแบตเตอรี่ของขาสายรองที่เลี้ยงตู้แจ้งเตือนหมด (ตัดโหลด)
  const warningSite = config.sites.find((s) => s.leg.role === 'minor')
  const warningSim = warningSite ? sims.get(warningSite.id) : undefined
  const warningSoc = warningSim?.length ? warningSim[warningSim.length - 1].soc : 100

  return {
    at: now.toISOString(),
    solars,
    network: { devices, links },
    led: {
      brightness: brightnessAt(now.hour()),
      mode: warningSoc > LVD_SOC ? 'normal' : 'off',
      // ดวงที่เวลาตรวจพบยังมาไม่ถึงยังไม่ดับ
      units: config.units.map((u) => ({ ...u, faults: u.faults.filter((f) => !dayjs(f.at).isAfter(now)) })),
    },
    recentAlerts: {
      days: YOUR_SPEED_RECENT_ALERT_DAYS,
      count: Array.from({ length: YOUR_SPEED_RECENT_ALERT_DAYS }, (_, i) =>
        eventsOfDay(config, now.subtract(i, 'day').format('YYYY-MM-DD'), now, sims),
      ).reduce((sum, events) => sum + events.length, 0),
    },
  }
}

/** เหตุการณ์แจ้งเตือนของจุด `id` ระหว่างวันที่ `from` – `to` ("YYYY-MM-DD" รวมทั้งสองวัน)
 *  ที่เกิดก่อน `nowDate` เรียงใหม่ → เก่า — `null` คือไม่พบจุดนี้ */
export const getYourSpeedAlertsMock = (id: number, from: string, to: string, nowDate: Date): YourSpeedAlertEvent[] | null => {
  const detail = getYourSpeedDetailMock(id)
  if (!detail) return null
  const realNow = dayjs(nowDate)
  const config = configOf(detail.point, realNow)
  // จุดออฟไลน์: ศูนย์ยังไม่ได้รับเหตุการณ์หลังขาดการเชื่อมต่อ
  const now = seenAtOf(detail.point, realNow)
  const sims = simsOf(config, now)
  const out: YourSpeedAlertEvent[] = []
  let d = dayjs(to)
  const start = dayjs(from)
  while (!d.isBefore(start, 'day')) {
    out.push(...eventsOfDay(config, d.format('YYYY-MM-DD'), now, sims))
    d = d.subtract(1, 'day')
  }
  return out
}
