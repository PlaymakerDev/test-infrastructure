import { PHASE_COLORS } from '@/features/admin/traffic-signal/overall/data/trafficSignals'
import type { YourSpeedApproach } from '@/types/your-speed'

/** สีประจำ Phase ของ Your Speed — 4 สีแรกเป็นชุดเดียวกับหน้า Traffic Signal
 *  (`PHASE_COLORS`) เพื่อให้ "Phase 1" เป็นสีเดียวกันทั้งสองเมนู ส่วน Phase ที่ 5
 *  (ทางแยก 5 ขา) ใช้ `--default-blue` */
export const YOUR_SPEED_PHASE_COLORS: readonly string[] = [...PHASE_COLORS, '#66AEFF']

export const yourSpeedPhaseColor = (phase: number): string =>
  YOUR_SPEED_PHASE_COLORS[(Math.max(1, phase) - 1) % YOUR_SPEED_PHASE_COLORS.length]

export const YOUR_SPEED_ROLE_LABEL = { main: 'สายหลัก', minor: 'สายรอง' } as const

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

/** ทิศ 8 ทิศภาษาไทยของมุม (องศาจากทิศเหนือตามเข็มนาฬิกา) */
export const compassTh = (bearing: number): string =>
  COMPASS_TH[Math.round((((bearing % 360) + 360) % 360) / 45) % 8]

/** ชื่อทิศของขา — ชื่อที่ BE ส่งมาก่อน ไม่มีค่อยตั้งจากมุมของขา. ทุกส่วนของหน้าที่บอกทิศ
 *  (การ์ดเรดาร์, แท็บสถิติ, แท็บอุปกรณ์, ไฟล์ export) ผ่านฟังก์ชันนี้ */
export const legCompass = (leg: YourSpeedApproach): string => leg.direction?.trim() || compassTh(leg.bearing)

/** ห่างกันกี่องศาบนวงกลม (0–180) */
const angleGap = (a: number, b: number) => {
  const d = (((a - b) % 360) + 360) % 360
  return Math.min(d, 360 - d)
}

/** ขาที่รถจากขา `leg` วิ่งตรงผ่านทางแยกออกไป: ถนนสายเดียวกันอีกขา (สายหลักมี 2 ขา — ถนน
 *  หักมุมก็ยังเป็นขานั้น) ไม่อย่างนั้นขาที่อยู่ใกล้ฝั่งตรงข้ามที่สุด */
export const throughLeg = (leg: YourSpeedApproach, approaches: YourSpeedApproach[]): YourSpeedApproach | undefined => {
  const others = approaches.filter((a) => a.phase !== leg.phase)
  const sameRoad = others.filter((a) => a.role === leg.role)
  if (sameRoad.length === 1) return sameRoad[0]
  const opposite = leg.bearing + 180
  return (sameRoad.length > 0 ? sameRoad : others).reduce<YourSpeedApproach | undefined>(
    (best, a) => (!best || angleGap(a.bearing, opposite) < angleGap(best.bearing, opposite) ? a : best),
    undefined,
  )
}

/** ทิศที่รถวิ่งผ่านเรดาร์ของขาหนึ่ง: มาจากทิศของขานั้น ไปทิศของขาที่วิ่งตรงออกไป เช่น
 *  ขาตะวันตก → "ตะวันตก → ตะวันออก". ทั้งสองฝั่งเป็นขาที่มีอยู่จริงเสมอ (ทางแยก 3 ขามีแค่
 *  3 ทิศ) — ทิศตรงข้ามของมุมใช้ไม่ได้ เพราะถนนที่หักมุมจะได้ทิศที่ไม่มีขา.
 *  `heading` = ทิศที่รถมุ่งหน้า (องศา) สำหรับหมุนลูกศร */
export const yourSpeedTravelDirection = (
  leg: YourSpeedApproach,
  approaches: YourSpeedApproach[],
): { from: string; to: string; heading: number } => {
  const exit = throughLeg(leg, approaches)
  return {
    from: legCompass(leg),
    to: exit ? legCompass(exit) : compassTh(leg.bearing + 180),
    heading: exit ? exit.bearing : (leg.bearing + 180) % 360,
  }
}
