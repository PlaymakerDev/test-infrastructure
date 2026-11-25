// ICWS — API หน้า overall แบบเดียวกับเมนูอื่น (user 2026-11-23: "ใช้ api เดียวกับเมนูอื่นๆ")
//
// ⚠ สัญญาที่ FE เสนอ — BE ยังไม่มี (23/11/2026: its.drr.go.th/api-v2 ตอบ `/icws/*` เป็นหน้า dashvue)
// ยกรูปทรงจาก Traffic Signal ทั้งชุด (`traffic/internal/dto/overview/dto.go` ของ BE และ
// `@/types/traffic-signal/overview-api`) — ต่างกันที่ก้อน `traffic` กลายเป็น `icws` เท่านั้น
// ให้คุณอามทำ endpoint ตามนี้ หรือแก้ไฟล์นี้ให้ตรงกับที่ BE ส่งจริงที่เดียว (ตัวแปลงอยู่ที่
// `features/admin/icws/overall/data/view.ts`)
//
//   GET /icws/departments/{dept}/overview                 → หมุดแผนที่
//   GET /icws/departments/{dept}/overview/central/totals  → ตัวนับ/การ์ดสรุป
//   GET /icws/departments/{dept}/overview/central/list    → ตาราง (สทช. → หน่วยงาน → จุดติดตั้ง)
//   query: `scope=all` ตาม URL (centralScope), `road_id` (ไม่บังคับ) — เหมือนเมนูอื่น

export interface IcwsOverviewRoad {
  id: number
  code_name: string
}

export interface IcwsOverviewSolution {
  id: number
  solution_name: string
}

export interface IcwsOverviewProject {
  id: number
  project_name: string
  budget_year: number
  contract_no: string
}

/** ก้อนเฉพาะ ICWS (ตำแหน่งเดียวกับ `traffic` ของ Traffic Signal) */
export interface IcwsOverviewInfo {
  /** จำนวน Phase = จำนวนขาทางแยก (0 = ยังไม่ได้ตั้งค่า) */
  total_phases: number
  /** จำนวนเรดาร์ */
  total_radars: number
  /** online = มีข้อมูลจากอุปกรณ์ใน 5 นาทีล่าสุด (นิยามเดียวกับ /icws/v1/intersections) */
  is_online: boolean
  /** ระบบไฟฟ้าโซลาร์เชื่อมต่อปกติ — null/ไม่ส่ง = ไม่มีข้อมูล (หน้าเว็บแสดง "-") */
  is_solar_connected?: boolean | null
}

// ── GET /icws/departments/{dept}/overview ────────────────────────────────────

export interface APIRequestIcwsOverview {
  solution_id?: string | number
  road_id?: string | number
}

export interface IcwsOverviewLocation {
  road: IcwsOverviewRoad
  solution: IcwsOverviewSolution
  icws: IcwsOverviewInfo
  /** [lng, lat] — ชื่อฟิลด์ตาม DTO ของ BE (ไม่มี json tag เหมือน Traffic Signal) */
  GeometryPoint: [number, number] | null
}

export interface APIResponseIcwsOverview {
  locations: IcwsOverviewLocation[]
  centroid: [number, number] | null
}

// ── GET /icws/departments/{dept}/overview/central/totals ─────────────────────

export interface APIRequestIcwsTotals {
  road_id?: string | number
}

export interface APIResponseIcwsTotals {
  solution: { total: number; online: number; offline: number }
  warranty: { active: number; expired: number }
}

// ── GET /icws/departments/{dept}/overview/central/list ───────────────────────

export interface APIRequestIcwsCentralList {
  road_id?: string | number
}

export interface IcwsCentralSolution {
  road: IcwsOverviewRoad
  project: IcwsOverviewProject
  solution: IcwsOverviewSolution
  icws: IcwsOverviewInfo
  is_warranty: boolean
}

export interface IcwsCentralDept {
  department_id: number
  department_short_name: string
  solutions: IcwsCentralSolution[]
}

export interface IcwsCentralItem {
  department_id: number
  department_short_name: string
  sub_department: IcwsCentralDept[]
}

export type APIResponseIcwsCentralList = IcwsCentralItem[]
