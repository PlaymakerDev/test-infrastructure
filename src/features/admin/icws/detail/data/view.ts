import type { IcwsConnection, IcwsDetail, IcwsInstallPoint, IcwsLegRole, IcwsWarranty } from '@/types/icws'
import type { APIResponseIcwsIntersection, IcwsPassage } from '@/types/icws/api'

// ข้อมูลที่แท็บ "ภาพรวม" ใช้ แยกจาก type ของข้อมูลจำลอง (`IcwsDetail`) เพราะ API จริงมีไม่ครบ —
// ช่องที่ API ยังไม่มีเป็น null แล้วหน้าเว็บแสดง "-" (ไม่เดาค่า)

/** หัวหน้า detail */
export interface IcwsDetailHeader {
  roadCode: string
  installPoint: string
  /** null → ไอคอน ⓘ กดไม่ได้ */
  projectId: number | null
  roadId: number
  /** null → ไม่แสดงป้ายในค้ำ/หมดค้ำ */
  warranty: IcwsWarranty | null
  coord: [number, number] | null
  connection: IcwsConnection
}

/** ส่วนของจุดติดตั้งที่ digital twin ใช้ */
export type IcwsTwinPoint = Pick<IcwsInstallPoint, 'id' | 'coord' | 'approaches'>

/** ตัวเลขของการ์ดแถวบน (นอกเหนือจากสถานะสดที่อ่านจาก twin) */
export interface IcwsOverviewSummary {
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

export const headerFromPoint = (point: IcwsInstallPoint): IcwsDetailHeader => ({
  roadCode: point.roadCode,
  installPoint: point.installPoint,
  projectId: point.projectId,
  roadId: point.roadId,
  warranty: point.warranty,
  coord: point.coord,
  connection: point.connection,
})

export const summaryFromMock = ({ point, stats, hourly }: IcwsDetail): IcwsOverviewSummary => {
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

/** หัวหน้าจากรายการทางแยกของ API + sta จาก manage (`/manage/solution/details/{solution_id}`)
 *  API ยังไม่มี project_id / road_id / การค้ำประกัน → ⓘ กดไม่ได้ และไม่แสดงป้ายค้ำ */
export const headerFromLive = (
  item: APIResponseIcwsIntersection,
  center: [number, number] | null,
  sta: string | null | undefined,
): IcwsDetailHeader => {
  const km = sta?.trim() ? `กม.${sta.trim()}` : null
  return {
    roadCode: item.road_code?.trim() || '-',
    // ชื่อทางแยกบางจุดมี กม. อยู่แล้ว — ไม่ต่อซ้ำ
    installPoint: [item.name, km && !item.name.includes(km) ? km : null].filter(Boolean).join(' ') || '-',
    projectId: null,
    roadId: 0,
    warranty: null,
    coord: center,
    connection: item.status === 'online' ? 'online' : 'offline',
  }
}

/** ปริมาณรถจากระเบียนการผ่านทางแยก — นับตามขาที่รถเข้ามา (ไม่รู้ต้นทาง → ใช้ขาที่ออกไป) */
export const passageVolumes = (
  passages: IcwsPassage[],
  roleOf: ReadonlyMap<string, IcwsLegRole>,
): { main: number; minor: number } => {
  let main = 0
  let minor = 0
  for (const p of passages) {
    const role =
      (p.origin_approach_id ? roleOf.get(p.origin_approach_id) : undefined) ??
      (p.destination_approach_id ? roleOf.get(p.destination_approach_id) : undefined)
    if (role === 'main') main += 1
    else if (role === 'minor') minor += 1
  }
  return { main, minor }
}

export const summaryFromLive = (volumes: { main: number; minor: number } | null): IcwsOverviewSummary => ({
  mainVolume: volumes?.main ?? null,
  minorVolume: volumes?.minor ?? null,
  // API ยังไม่มีความเร็วย้อนหลัง (frames ย้อนได้ ≤ 5 นาที, passages ไม่มีความเร็ว) และไม่มีบันทึกป้ายเตือน
  avgSpeed: null,
  avgMain: null,
  avgMinor: null,
  warnings24h: null,
  peak: null,
})
