// แท็บ "สถานะอุปกรณ์และการแจ้งเตือน" ของหน้า detail Your Speed — ชื่อ/สี/เกณฑ์ตามแบบ Figma
// และฟังก์ชันสรุปจาก `YourSpeedDeviceStatus` (การ์ดแถวบน, แผนผัง, ตาราง, ไฟล์ส่งออก)

import dayjs from 'dayjs'
import type {
  YourSpeedAlertType,
  YourSpeedApproach,
  YourSpeedDeviceStatus,
  YourSpeedLedMode,
  YourSpeedLinkType,
  YourSpeedNetDevice,
  YourSpeedNetLink,
  YourSpeedSolarAlarmKey,
  YourSpeedSolarSite,
  YourSpeedSolarSystem,
} from '@/types/your-speed'
import { legCompass } from './phase'

export const DEVICE_COLOR = {
  blue: '#66AEFF',
  lightBlue: '#A1C9FF',
  yellow: '#FCD116',
  red: '#E94C4C',
  orange: '#FF7B00',
  teal: '#05F2DB',
  lime: '#B2FF00',
  grey: '#979797',
  /** พื้นการ์ดข้อมูล */
  card: '#2B2B2B',
  /** พื้นโหนดแผนผัง / การ์ด KPI */
  node: '#2A2A2A',
  /** โหนดที่เป็นศูนย์กลาง (แบตเตอรี่ บัสไฟ ศูนย์ควบคุม) */
  hub: '#003F87',
} as const

// ─── ระบบไฟฟ้า ──────────────────────────────────────────────────────────────

/** เกณฑ์แจ้งเตือนของระบบไฟฟ้าโซลาร์ (24 V) */
export const SOLAR_LIMITS = { overCurrent: 18, overVoltage: 29.5, overTemp: 45, lowBattery: 23.5 } as const

export const SOLAR_ALARMS: Record<
  YourSpeedSolarAlarmKey,
  { label: string; threshold: string; format: (value: number | null, active: boolean) => string }
> = {
  overCurrent: {
    label: 'กระแสไฟฟ้าเกิน (Over Current)',
    threshold: `> ${SOLAR_LIMITS.overCurrent.toFixed(1)} A`,
    format: (v) => (v === null ? '-' : `${v.toFixed(2)} A`),
  },
  overVoltage: {
    label: 'แรงดันไฟฟ้าเกิน (Over Voltage)',
    threshold: `> ${SOLAR_LIMITS.overVoltage.toFixed(1)} V`,
    format: (v) => (v === null ? '-' : `${v.toFixed(2)} V`),
  },
  overTemp: {
    label: 'อุณหภูมิเกิน (Over Temperature)',
    threshold: `> ${SOLAR_LIMITS.overTemp.toFixed(1)} °C`,
    format: (v) => (v === null ? '-' : `${v.toFixed(1)} °C`),
  },
  shortCircuit: {
    label: 'การลัดวงจร (Short-Circuit)',
    threshold: 'ตรวจจับกระแสพุ่งฉับพลัน',
    format: (_, active) => (active ? 'ตรวจพบ' : 'ไม่พบ'),
  },
  lowBattery: {
    label: 'แบตเตอรี่แรงดันต่ำ (Low Battery)',
    threshold: `< ${SOLAR_LIMITS.lowBattery.toFixed(1)} V`,
    format: (v) => (v === null ? '-' : `${v.toFixed(2)} V`),
  },
}

/** สถานะการผลิตของแผง: ผลิต 0 W ตอนกลางวัน = แผงไม่ผลิตไฟฟ้า (สายถูกตัด/แผงเสีย),
 *  กลางคืน = ไม่มีแสงอาทิตย์ */
export const productionStatus = (
  solar: YourSpeedSolarSystem,
  at: string,
): { label: string; color: string; kind: 'ok' | 'fault' | 'night' } => {
  const hour = dayjs(at).hour()
  if (solar.pvWatt > 0) return { label: 'ผลิตปกติ', color: DEVICE_COLOR.teal, kind: 'ok' }
  if (hour >= 7 && hour < 17) return { label: 'ไม่ผลิตไฟฟ้า', color: DEVICE_COLOR.red, kind: 'fault' }
  return { label: 'ไม่มีแสงอาทิตย์', color: DEVICE_COLOR.grey, kind: 'night' }
}

/** กระแสที่บัสไฟตรงจ่ายให้โหลด ณ ชั่วโมงล่าสุด (A) */
export const busAmp = (solar: YourSpeedSolarSystem) =>
  solar.battVolt > 0 && solar.hourly.length ? solar.hourly[solar.hourly.length - 1].consumed / solar.battVolt : 0

// ─── ประเภทเหตุการณ์แจ้งเตือน ─────────────────────────────────────────────────

export type AlertGroup = 'electric' | 'device'

/** สีแท่งกราฟตามกลุ่ม: ระบบไฟฟ้า = เหลือง, อุปกรณ์/ความปลอดภัย = ส้ม (Figma) */
export const ALERT_GROUP_COLOR: Record<AlertGroup, string> = { electric: DEVICE_COLOR.yellow, device: DEVICE_COLOR.orange }

/** ลำดับเดียวกับแกนกราฟใน Figma — ระบบไฟฟ้าก่อน แล้วอุปกรณ์/ความปลอดภัย */
export const ALERT_TYPES: { type: YourSpeedAlertType; label: string; axis: string; group: AlertGroup }[] = [
  { type: 'overCurrent', label: 'กระแสไฟฟ้าเกิน (Over Current)', axis: 'กระแส\nไฟฟ้าเกิน', group: 'electric' },
  { type: 'overVoltage', label: 'แรงดันไฟฟ้าเกิน (Over Voltage)', axis: 'แรงดัน\nไฟฟ้าเกิน', group: 'electric' },
  { type: 'overTemp', label: 'อุณหภูมิเกิน (Over Temperature)', axis: 'อุณหภูมิ\nเกิน', group: 'electric' },
  { type: 'shortCircuit', label: 'การลัดวงจร (Short-Circuit)', axis: 'ลัดวงจร', group: 'electric' },
  { type: 'lowBattery', label: 'แบตเตอรี่แรงดันต่ำ (Low Battery)', axis: 'แบตเตอรี่\nแรงดันต่ำ', group: 'electric' },
  { type: 'geofence', label: 'อุปกรณ์เคลื่อนออกนอกพื้นที่ (Geofence)', axis: 'อุปกรณ์\nเคลื่อนออก\nนอกพื้นที่', group: 'device' },
  { type: 'solarCableCut', label: 'สายไฟแผงโซลาร์เซลล์ถูกตัด', axis: 'สายไฟ\nแผงโซลาร์\nถูกตัด', group: 'device' },
  { type: 'loadCableCut', label: 'สายไฟโคมไฟ / ป้ายถูกตัด', axis: 'สายไฟ\nโคมไฟ/ป้าย\nถูกตัด', group: 'device' },
  { type: 'doorOpen', label: 'ประตูตู้ควบคุมถูกเปิด', axis: 'เปิดประตู\nตู้ควบคุม', group: 'device' },
  { type: 'ledModule', label: 'โมดูล LED ดับ', axis: 'โมดูล\nLED ดับ', group: 'device' },
]

export const ALERT_TYPE_LABEL = Object.fromEntries(ALERT_TYPES.map((t) => [t.type, t.label])) as Record<YourSpeedAlertType, string>

// ─── โครงข่ายสื่อสาร ─────────────────────────────────────────────────────────

export const LINK_TYPES: Record<YourSpeedLinkType, { short: string; full: string }> = {
  rs232: { short: 'RS-232', full: 'RS-232 (Isolated)' },
  zigbee: { short: 'Zigbee 2.4 GHz', full: 'Zigbee 2.4 GHz' },
  lte: { short: 'LTE / อินเทอร์เน็ต', full: 'LTE / อินเทอร์เน็ต' },
}

export interface DeviceInfo {
  /** ชื่อเต็มบรรทัดเดียว (ตาราง) */
  name: string
  /** ชื่อบนแผนผัง: บรรทัดแรก + บรรทัดสองที่มีคำเน้นสี */
  lines: [string, { text: string; color?: string }[]]
  /** รายละเอียดใต้ชื่อในตาราง */
  sub: string
  /** วิธีการเชื่อมต่อขึ้นไปหาอุปกรณ์ถัดไป */
  method: string
}

/** "ฝั่งตะวันออก" — สองขาบทบาทเดียวกันอยู่ในทิศเดียวกัน (เช่น 80° กับ 100°) ต่อ Phase ไว้
 *  ไม่ให้ชื่อซ้ำกัน (ตัวเลือกแผงโซลาร์/ชื่อตู้จะแยกไม่ออก) */
const legSide = (leg: YourSpeedApproach, approaches: YourSpeedApproach[]): string => {
  const side = legCompass(leg)
  const clash = approaches.some((a) => a.phase !== leg.phase && a.role === leg.role && legCompass(a) === side)
  return `ฝั่ง${side}${clash ? ` (Phase ${leg.phase})` : ''}`
}

/** "ทางหลักฝั่งตะวันออก" / "ทางรอง" (มีหลายขาสายรองจึงบอกฝั่ง) — ชื่อขาที่ใช้ทุกที่ในแท็บนี้ */
export const legSideName = (leg: YourSpeedApproach | undefined, approaches: YourSpeedApproach[]): string => {
  if (!leg) return ''
  if (leg.role === 'main') return `ทางหลัก${legSide(leg, approaches)}`
  return approaches.filter((a) => a.role === 'minor').length > 1 ? `ทางรอง${legSide(leg, approaches)}` : 'ทางรอง'
}

/** ลำดับขาในแผนผัง: ทางหลักตาม Phase แล้วทางรอง — "ทางหลัก 1", "ทางหลัก 2", "ทางรอง" (Figma) */
export const legOrdinalName = (leg: YourSpeedApproach | undefined, approaches: YourSpeedApproach[]): string => {
  if (!leg) return ''
  const same = approaches.filter((a) => a.role === leg.role).sort((a, b) => a.phase - b.phase)
  const n = same.indexOf(leg) + 1
  if (leg.role === 'main') return `ทางหลัก ${n}`
  return same.length > 1 ? `ทางรอง ${n}` : 'ทางรอง'
}

/** ตัวเลือกระบบโซลาร์ "แผงโซลาร์เซลล์ทางหลักฝั่งตะวันออก" (Figma) */
export const solarSiteName = (site: YourSpeedSolarSite, approaches: YourSpeedApproach[]): string =>
  `แผงโซลาร์เซลล์${legSideName(approaches.find((a) => a.phase === site.phase), approaches)}`

/** ชื่อ/รายละเอียดของอุปกรณ์ — เรดาร์และตู้ตรวจจับบอกฝั่งตามทิศของขาที่ติดตั้ง */
export const deviceInfo = (device: YourSpeedNetDevice, approaches: YourSpeedApproach[]): DeviceInfo => {
  const leg = approaches.find((a) => a.phase === device.phase)
  const side = leg ? legSide(leg, approaches) : ''
  switch (device.kind) {
    case 'radar-main':
      return {
        name: `เรดาร์ทางหลัก ${side}`.trim(),
        lines: ['เรดาร์ตรวจจับ', [{ text: 'ทางหลัก', color: DEVICE_COLOR.blue }, { text: side }]],
        sub: '24 GHz · 2 ช่องจราจร · 50 ม.',
        method: 'RS-232',
      }
    case 'radar-minor': {
      const many = approaches.filter((a) => a.role === 'minor').length > 1
      return {
        name: many ? `เรดาร์ทางรอง ${side}` : 'เรดาร์ทางรอง',
        lines: ['เรดาร์ตรวจจับ', [{ text: 'ทางรอง', color: DEVICE_COLOR.yellow }, ...(many ? [{ text: side }] : [])]],
        sub: '24 GHz · นับปริมาณจราจรสายรอง',
        method: 'RS-232',
      }
    }
    case 'cab-det':
      // ขาละตู้ (Figma 2026-11) — ตารางบอกขาต่อท้ายชื่อ ส่วนแผนผังแยกด้วยรหัสใต้ชื่อ
      return {
        name: `ตู้ควบคุมระบบตรวจจับยานพาหนะ ${legSideName(leg, approaches)}`.trim(),
        lines: ['ตู้ควบคุมระบบ', [{ text: 'ตรวจจับยานพาหนะ' }]],
        sub: 'MCU · IO 4 in / 15 out',
        method: 'Zigbee',
      }
    case 'cab-wrn':
      return {
        name: 'ตู้ควบคุมระบบแจ้งเตือนยานพาหนะ',
        lines: ['ตู้ควบคุมระบบ', [{ text: 'แจ้งเตือนยานพาหนะ' }]],
        sub: 'MCU · ควบคุมป้าย LED + ไฟกระพริบ',
        method: 'LTE',
      }
    default:
      return {
        name: 'ศูนย์บริหารจัดการจราจรและอุบัติเหตุ',
        lines: ['ศูนย์บริหารจัดการ', [{ text: 'จราจรและอุบัติเหตุ' }]],
        sub: 'ITS Central Platform · เก็บข้อมูลย้อนหลัง',
        method: '-',
      }
  }
}

/** สีเส้นของลิงก์บนแผนผัง: สายสัญญาณทางหลัก ฟ้า / ทางรอง เหลือง / ไร้สาย เทา / LTE เขียว */
export const linkColor = (link: YourSpeedNetLink, devices: YourSpeedNetDevice[]) => {
  if (link.type === 'zigbee') return DEVICE_COLOR.grey
  if (link.type === 'lte') return DEVICE_COLOR.lime
  return devices.find((d) => d.code === link.from)?.kind === 'radar-minor' ? DEVICE_COLOR.yellow : DEVICE_COLOR.blue
}

export const fmtLatency = (link: YourSpeedNetLink) => (link.latency === null ? '-' : `${link.latency} ms`)
export const fmtRssi = (link: YourSpeedNetLink) => (link.rssi === null ? '-' : `−${Math.abs(link.rssi)} dBm`)

// ─── การ์ดแถวบน ─────────────────────────────────────────────────────────────

export interface DeviceSummary {
  leds: { ok: number; total: number }
  radars: { online: number; total: number }
  cabinets: { online: number; total: number }
  alerts: { count: number; days: number }
}

export const summariseDevices = (status: YourSpeedDeviceStatus): DeviceSummary => {
  const total = status.led.units.reduce((sum, u) => sum + u.cols * u.rows, 0)
  const failed = status.led.units.reduce((sum, u) => sum + u.faults.length, 0)
  const radars = status.network.devices.filter((d) => d.kind === 'radar-main' || d.kind === 'radar-minor')
  const cabinets = status.network.devices.filter((d) => d.kind === 'cab-det' || d.kind === 'cab-wrn')
  return {
    leds: { ok: total - failed, total },
    radars: { online: radars.filter((d) => d.online).length, total: radars.length },
    cabinets: { online: cabinets.filter((d) => d.online).length, total: cabinets.length },
    alerts: status.recentAlerts,
  }
}

// ─── ป้ายเตือน / ไฟกระพริบ ──────────────────────────────────────────────────

/** รูปแบบการแสดงผล (Figma comment 2026-11): กระพริบปกติ เขียว · กระพริบถี่ (พบยานพาหนะ)
 *  ส้ม #FF7B00 · ไม่กระพริบ ขาว — "เขียว" ของ Figma คือ #05F2DB (สีที่การ์ดใช้อยู่) */
export const LED_MODES: Record<YourSpeedLedMode, { label: string; note?: string; color: string; sub: string }> = {
  normal: { label: 'กระพริบปกติ', color: DEVICE_COLOR.teal, sub: 'ป้ายเตือนและไฟกระพริบทำงานตามรอบปกติ' },
  fast: { label: 'กระพริบถี่', note: 'พบยานพาหนะ', color: DEVICE_COLOR.orange, sub: 'เรดาร์ทางหลักตรวจพบยานพาหนะเข้าทางแยก' },
  off: { label: 'ไม่กระพริบ', color: '#FFFFFF', sub: 'ป้ายเตือนและไฟกระพริบไม่ทำงาน (แบตเตอรี่ตัดโหลด)' },
}

/** ชื่อแท็บย่อย */
export const DEVICE_TABS = [
  { label: 'พลังงานแสงอาทิตย์', value: 'SOLAR' },
  { label: 'โครงข่ายสื่อสาร', value: 'NETWORK' },
  { label: 'อุปกรณ์และป้าย LED', value: 'LED' },
] as const

export type DeviceTab = (typeof DEVICE_TABS)[number]['value']
