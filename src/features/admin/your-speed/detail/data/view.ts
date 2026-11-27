import type { YourSpeedConnection, YourSpeedDetail, YourSpeedInstallPoint, YourSpeedWarranty } from '@/types/your-speed'

// ข้อมูลที่แท็บ "ภาพรวม" ใช้ แยกจาก type ของข้อมูลจำลอง (`YourSpeedDetail`) เพื่อให้ตอนต่อ API จริง
// เปลี่ยนเฉพาะตัวแปลง — ช่องที่แหล่งข้อมูลไม่มีเป็น null แล้วหน้าเว็บแสดง "-" (ไม่เดาค่า)

/** หัวหน้า detail */
export interface YourSpeedDetailHeader {
  roadCode: string
  installPoint: string
  /** null → ไอคอน ⓘ กดไม่ได้ */
  projectId: number | null
  roadId: number
  /** null → ไม่แสดงป้ายในค้ำ/หมดค้ำ */
  warranty: YourSpeedWarranty | null
  coord: [number, number] | null
  connection: YourSpeedConnection
}

/** ส่วนของจุดติดตั้งที่ digital twin ใช้ */
export type YourSpeedTwinPoint = Pick<YourSpeedInstallPoint, 'id' | 'coord' | 'approaches'>

/** ตัวเลขของการ์ดแถวบน (นอกเหนือจากสถานะสดที่อ่านจาก twin) */
export interface YourSpeedOverviewSummary {
  /** ปริมาณจราจร 24 ชม. (คัน) */
  mainVolume: number | null
  minorVolume: number | null
  /** ความเร็วเฉลี่ย (กม./ชม.) */
  avgSpeed: number | null
  avgMain: number | null
  avgMinor: number | null
  /** จำนวนครั้งที่ป้ายเตือนทำงานใน 24 ชม. */
  warnings24h: number | null
  /** ชั่วโมงที่แจ้งเตือนมากที่สุด ("07:00" = 07:00–08:00) */
  peak: { label: string; warnings: number } | null
}

export const headerFromPoint = (point: YourSpeedInstallPoint): YourSpeedDetailHeader => ({
  roadCode: point.roadCode,
  installPoint: point.installPoint,
  projectId: point.projectId,
  roadId: point.roadId,
  warranty: point.warranty,
  coord: point.coord,
  connection: point.connection,
})

export const summaryFromMock = ({ point, stats, hourly }: YourSpeedDetail): YourSpeedOverviewSummary => {
  const peak = hourly.reduce<(typeof hourly)[number] | null>((best, row) => (!best || row.warnings > best.warnings ? row : best), null)
  return {
    mainVolume: point.mainVolume,
    minorVolume: point.minorVolume,
    avgSpeed: stats.avgSpeed,
    avgMain: stats.avgMain,
    avgMinor: stats.avgMinor,
    warnings24h: stats.warnings24h,
    peak: peak ? { label: peak.label, warnings: peak.warnings } : null,
  }
}
