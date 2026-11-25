import type {
  IcwsConnection,
  IcwsInstallPoint,
  IcwsPower,
  IcwsRadarCount,
  IcwsSolar,
  IcwsSummary,
  IcwsWarranty,
} from '@/types/icws'
import type {
  APIResponseIcwsCentralList,
  APIResponseIcwsOverview,
  APIResponseIcwsTotals,
  IcwsOverviewInfo,
} from '@/types/icws/overview-api'

// ข้อมูลที่หน้า overall ใช้ แยกจาก type ของข้อมูลจำลอง (`IcwsInstallPoint`) เพราะ API แพทเทิร์น
// เมนูอื่นส่งมาเฉพาะข้อมูลระดับรายการ — ช่องที่แหล่งข้อมูลไม่มีเป็น null แล้วหน้าเว็บแสดง "-"

/** หนึ่งแถวของตาราง / การ์ด / export = หนึ่งจุดติดตั้ง */
export interface IcwsOverallRow {
  id: number
  projectId: number | null
  roadId: number
  /** หัวกลุ่มของตาราง — ข้อมูลจำลอง: สทช., API: หน่วยงาน (ขทช./บทช.) แบบ Traffic Signal */
  bureau: string
  province: string
  roadCode: string
  roadName: string
  projectName: string
  installPoint: string
  contractNo: string
  budgetYear: number
  warranty: IcwsWarranty
  /** 0 = ยังไม่ได้ตั้งค่า → "-" */
  phaseCount: number
  radarCount: number
  connection: IcwsConnection
  /** null = แหล่งข้อมูลไม่มี → "-" */
  solar: IcwsSolar | null
}

/** หมุดบนแผนที่ */
export interface IcwsMapPoint {
  id: number
  coord: [number, number]
  roadCode: string
  installPoint: string
  phaseCount: number
  radarCount: number
  connection: IcwsConnection
  solar: IcwsSolar | null
  /** สทช. — ข้อมูลจำลองมี; API ไม่มี (RegionSummaryLayer หาจากพิกัดเอง แบบ Traffic Signal) */
  stch?: number
}

/** จุดติดตั้งที่ยกมาแสดงทาง rail ซ้าย — ช่องที่ไม่มีข้อมูลเป็น null */
export interface IcwsFeaturedView {
  id: number
  installPoint: string
  imei: string | null
  /** null/0 = ไม่มีข้อมูล */
  phaseCount: number | null
  power: IcwsPower | null
  mainVolume: number | null
  mainMaxSpeed: number | null
  minorVolume: number | null
  minorMaxSpeed: number | null
  /** null = ไม่มีข้อมูลรายเรดาร์ */
  radars: IcwsRadarCount[] | null
  connection: IcwsConnection
  solar: IcwsSolar | null
}

// ── ข้อมูลจำลอง ──────────────────────────────────────────────────────────────

export const rowFromPoint = (p: IcwsInstallPoint): IcwsOverallRow => ({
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

export const mapPointFromPoint = (p: IcwsInstallPoint): IcwsMapPoint => ({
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

export const featuredFromPoint = (p: IcwsInstallPoint): IcwsFeaturedView => ({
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

// ── API แพทเทิร์นเมนูอื่น ────────────────────────────────────────────────────

const solarOf = (info: IcwsOverviewInfo): IcwsSolar | null =>
  info.is_solar_connected === true ? 'connected' : info.is_solar_connected === false ? 'disconnected' : null

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : 0)

/** central list (สทช. → หน่วยงาน → จุดติดตั้ง) → แถวเรียงตามที่ BE ส่ง, หัวกลุ่ม = ชื่อย่อหน่วยงาน
 *  (แบบ Traffic Signal) · solution ซ้ำข้ามหน่วยงานนับครั้งเดียว (`dedupeTrafficSignalSolutions`) */
export const rowsFromCentralList = (list: APIResponseIcwsCentralList): IcwsOverallRow[] => {
  const seen = new Set<number>()
  const rows: IcwsOverallRow[] = []
  for (const bureau of list ?? []) {
    for (const sub of bureau.sub_department ?? []) {
      for (const sol of sub.solutions ?? []) {
        if (!sol?.solution || seen.has(sol.solution.id)) continue
        seen.add(sol.solution.id)
        rows.push({
          id: sol.solution.id,
          projectId: sol.project?.id || null,
          roadId: sol.road?.id ?? 0,
          bureau: sub.department_short_name || bureau.department_short_name || '-',
          province: '',
          roadCode: sol.road?.code_name ?? '',
          roadName: '',
          projectName: sol.project?.project_name ?? '',
          installPoint: sol.solution.solution_name ?? '',
          contractNo: sol.project?.contract_no ?? '',
          budgetYear: sol.project?.budget_year ?? 0,
          warranty: sol.is_warranty ? 'in-warranty' : 'expired',
          phaseCount: count(sol.icws?.total_phases),
          radarCount: count(sol.icws?.total_radars),
          connection: sol.icws?.is_online ? 'online' : 'offline',
          solar: sol.icws ? solarOf(sol.icws) : null,
        })
      }
    }
  }
  return rows
}

/** หมุดจาก `/overview` — จุดที่ไม่มีพิกัดไม่วาด */
export const mapPointsFromOverview = (res: APIResponseIcwsOverview | undefined): IcwsMapPoint[] =>
  (res?.locations ?? []).flatMap((l) => {
    const g = l.GeometryPoint
    if (!Array.isArray(g) || g.length < 2 || !Number.isFinite(g[0]) || !Number.isFinite(g[1])) return []
    return [
      {
        id: l.solution.id,
        coord: [g[0], g[1]] as [number, number],
        roadCode: l.road?.code_name ?? '',
        installPoint: l.solution.solution_name ?? '',
        phaseCount: count(l.icws?.total_phases),
        radarCount: count(l.icws?.total_radars),
        connection: l.icws?.is_online ? 'online' : 'offline',
        solar: l.icws ? solarOf(l.icws) : null,
      },
    ]
  })

/** rail ซ้ายจากแถวของ central list — ข้อมูลระดับจุด (IMEI, ไฟฟ้า, ปริมาณรายเรดาร์) ไม่มีใน API ชุดนี้ */
export const featuredFromRow = (row: IcwsOverallRow): IcwsFeaturedView => ({
  id: row.id,
  installPoint: row.installPoint,
  imei: null,
  phaseCount: row.phaseCount > 0 ? row.phaseCount : null,
  power: null,
  mainVolume: null,
  mainMaxSpeed: null,
  minorVolume: null,
  minorMaxSpeed: null,
  radars: null,
  connection: row.connection,
  solar: row.solar,
})

/** การ์ดสรุป rail ขวา: ยอดรวมจาก totals ของ BE (ไม่มีก็นับจากแถว) + ออนไลน์รายกลุ่มการค้ำนับจากแถว
 *  (แบบ InfoCardTrafficSignal — totals ไม่แยกออนไลน์ตามการค้ำ) */
export const summaryFromApi = (totals: APIResponseIcwsTotals | undefined, rows: IcwsOverallRow[]): IcwsSummary => {
  const onlineOf = (warranty: IcwsWarranty) => rows.filter((r) => r.warranty === warranty && r.connection === 'online').length
  const of = (warranty: IcwsWarranty) => rows.filter((r) => r.warranty === warranty).length
  const online = rows.filter((r) => r.connection === 'online').length
  return {
    total: totals?.solution.total ?? rows.length,
    online: totals?.solution.online ?? online,
    offline: totals?.solution.offline ?? rows.length - online,
    inWarranty: totals?.warranty.active ?? of('in-warranty'),
    inWarrantyOnline: onlineOf('in-warranty'),
    expired: totals?.warranty.expired ?? of('expired'),
    expiredOnline: onlineOf('expired'),
  }
}
