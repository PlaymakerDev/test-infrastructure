import type {
  APIResponseIcwsIntersection,
  APIResponseIcwsMaster,
  APIResponseIcwsQuality,
  IcwsFrame,
  IcwsPassage,
} from '@/types/icws/api'
import type { APIResponseIcwsCentralList, APIResponseIcwsOverview, APIResponseIcwsTotals } from '@/types/icws/overview-api'

// ตรวจรูปร่าง response ของ API ICWS ก่อนใช้
//
// เซิร์ฟเวอร์ที่ยังไม่มี service icws (เช่น its.drr.go.th/api-v2 ณ 22/11/2026) ตอบ `/icws/v1/*`
// ด้วยหน้า HTML ของระบบเก่า (dashvue) สถานะ 200 — ถ้าไม่ตรวจ หน้าเว็บจะเห็นเป็น "ไม่มีทางแยก"
// แทนที่จะบอกว่า API ยังไม่พร้อม · Go ส่ง slice ว่างเป็น null ได้ จึงรับ null เป็นรายการว่าง

export class IcwsApiError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'IcwsApiError'
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

const fail = (data: unknown, what: string): never => {
  if (typeof data === 'string' && data.trimStart().startsWith('<')) {
    throw new IcwsApiError('API ICWS ยังไม่เปิดใช้งานบนเซิร์ฟเวอร์นี้ (ได้หน้าเว็บแทนข้อมูล)')
  }
  throw new IcwsApiError(`รูปแบบข้อมูล ${what} ไม่ตรงกับสเปก API ICWS`)
}

/** `{ [key]: T[] | null }` → T[] */
const listOf = <T>(data: unknown, key: string, what: string): T[] => {
  if (!isRecord(data) || !(data[key] === null || Array.isArray(data[key]))) return fail(data, what)
  return (data[key] as T[] | null) ?? []
}

export const expectIntersections = (data: unknown) =>
  listOf<APIResponseIcwsIntersection>(data, 'intersections', 'รายการทางแยก')

export const expectFrames = (data: unknown) => listOf<IcwsFrame>(data, 'frames', 'frames')

export const expectPassages = (data: unknown) => listOf<IcwsPassage>(data, 'passages', 'การผ่านทางแยก')

export const expectMaster = (data: unknown): APIResponseIcwsMaster => {
  if (!isRecord(data) || typeof data.intersection_id !== 'string') return fail(data, 'ข้อมูลหลักทางแยก')
  const m = data as unknown as APIResponseIcwsMaster
  return { ...m, approaches: m.approaches ?? [], radars: m.radars ?? [], turns: m.turns ?? [] }
}

// ── หน้า overall (endpoint แพทเทิร์นเมนูอื่น — `@/types/icws/overview-api`) ──

export const expectDeptOverview = (data: unknown): APIResponseIcwsOverview => {
  if (!isRecord(data) || !(data.locations === null || Array.isArray(data.locations))) return fail(data, 'แผนที่')
  const o = data as unknown as APIResponseIcwsOverview
  return { locations: o.locations ?? [], centroid: o.centroid ?? null }
}

export const expectCentralTotals = (data: unknown): APIResponseIcwsTotals => {
  if (!isRecord(data) || !isRecord(data.solution) || !isRecord(data.warranty)) return fail(data, 'ยอดรวม')
  return data as unknown as APIResponseIcwsTotals
}

export const expectCentralList = (data: unknown): APIResponseIcwsCentralList => {
  if (data === null) return []
  if (!Array.isArray(data)) return fail(data, 'รายการจุดติดตั้ง')
  return data as APIResponseIcwsCentralList
}

export const expectQuality = (data: unknown): APIResponseIcwsQuality => {
  if (!isRecord(data) || !(data.radars === null || Array.isArray(data.radars))) return fail(data, 'คุณภาพข้อมูล')
  const q = data as unknown as APIResponseIcwsQuality
  return { ...q, radars: q.radars ?? [] }
}

/** ข้อความ error สำหรับแสดงบนหน้า — ใช้ข้อความของ IcwsApiError ตรง ๆ, ซองข้อผิดพลาดของสเปก
 *  (`{error:{code,message}}`), แล้วค่อยสถานะ HTTP */
export const icwsErrorMessage = (err: unknown): string => {
  if (err instanceof IcwsApiError) return err.message
  const e = err as { response?: { status?: number; data?: { error?: { code?: string; message?: string } } }; message?: string }
  const env = e?.response?.data?.error
  if (env?.code) return `${env.code}: ${env.message ?? ''}`.trim()
  if (e?.response?.status === 401 || e?.response?.status === 403) return 'บัญชีนี้ไม่มีสิทธิ์ดูข้อมูล ICWS'
  if (e?.response?.status) return `เรียก API ICWS ไม่สำเร็จ (HTTP ${e.response.status})`
  // ไม่มี response เลย — ในเบราว์เซอร์ เซิร์ฟเวอร์ที่ยังไม่มี service icws ตอบหน้า dashvue โดยไม่มี
  // header CORS จึงออกมาเป็นกรณีนี้ (แยกจากเครือข่ายล่มไม่ได้)
  return 'เชื่อมต่อ API ICWS ไม่ได้ — เซิร์ฟเวอร์อาจยังไม่เปิดใช้งาน service ICWS หรือเครือข่ายขัดข้อง'
}
