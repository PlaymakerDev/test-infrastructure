import type {
  YourSpeedConnection,
  YourSpeedInstallPoint,
  YourSpeedPower,
  YourSpeedRadarCount,
  YourSpeedSolar,
  YourSpeedWarranty,
} from '@/types/your-speed'

// ข้อมูลที่หน้า overall ใช้ แยกจาก type ของข้อมูลจำลอง (`YourSpeedInstallPoint`) เพื่อให้ตอนต่อ
// API จริงเปลี่ยนเฉพาะตัวแปลง — ช่องที่แหล่งข้อมูลไม่มีเป็น null แล้วหน้าเว็บแสดง "-"

/** หนึ่งแถวของตาราง / การ์ด / export = หนึ่งจุดติดตั้ง */
export interface YourSpeedOverallRow {
  id: number
  projectId: number | null
  roadId: number
  /** หัวกลุ่มของตาราง (สทช.) */
  bureau: string
  province: string
  roadCode: string
  roadName: string
  projectName: string
  installPoint: string
  contractNo: string
  budgetYear: number
  warranty: YourSpeedWarranty
  /** 0 = ยังไม่ได้ตั้งค่า → "-" */
  phaseCount: number
  radarCount: number
  connection: YourSpeedConnection
  /** null = แหล่งข้อมูลไม่มี → "-" */
  solar: YourSpeedSolar | null
}

/** หมุดบนแผนที่ */
export interface YourSpeedMapPoint {
  id: number
  coord: [number, number]
  roadCode: string
  installPoint: string
  phaseCount: number
  radarCount: number
  connection: YourSpeedConnection
  solar: YourSpeedSolar | null
  /** สทช. — ไม่มีก็ได้ (RegionSummaryLayer หาจากพิกัดเอง) */
  stch?: number
}

/** จุดติดตั้งที่ยกมาแสดงทาง rail ซ้าย — ช่องที่ไม่มีข้อมูลเป็น null */
export interface YourSpeedFeaturedView {
  id: number
  installPoint: string
  imei: string | null
  /** null/0 = ไม่มีข้อมูล */
  phaseCount: number | null
  power: YourSpeedPower | null
  mainVolume: number | null
  mainMaxSpeed: number | null
  minorVolume: number | null
  minorMaxSpeed: number | null
  /** null = ไม่มีข้อมูลรายเรดาร์ */
  radars: YourSpeedRadarCount[] | null
  connection: YourSpeedConnection
  solar: YourSpeedSolar | null
}

export const rowFromPoint = (p: YourSpeedInstallPoint): YourSpeedOverallRow => ({
  id: p.id,
  projectId: p.projectId,
  roadId: p.roadId,
  bureau: p.bureau,
  province: p.province,
  roadCode: p.roadCode,
  roadName: p.roadName,
  projectName: p.projectName,
  installPoint: p.installPoint,
  contractNo: p.contractNo,
  budgetYear: p.budgetYear,
  warranty: p.warranty,
  phaseCount: p.phaseCount,
  radarCount: p.radarCount,
  connection: p.connection,
  solar: p.solar,
})

export const mapPointFromPoint = (p: YourSpeedInstallPoint): YourSpeedMapPoint => ({
  id: p.id,
  coord: p.coord,
  roadCode: p.roadCode,
  installPoint: p.installPoint,
  phaseCount: p.phaseCount,
  radarCount: p.radarCount,
  connection: p.connection,
  solar: p.solar,
  stch: p.bureauStch,
})

export const featuredFromPoint = (p: YourSpeedInstallPoint): YourSpeedFeaturedView => ({
  id: p.id,
  installPoint: p.installPoint,
  imei: p.imei,
  phaseCount: p.phaseCount,
  power: p.power,
  mainVolume: p.mainVolume,
  mainMaxSpeed: p.mainMaxSpeed,
  minorVolume: p.minorVolume,
  minorMaxSpeed: p.minorMaxSpeed,
  radars: p.radars,
  connection: p.connection,
  solar: p.solar,
})
