// ICWS — ระบบแจ้งเตือนทางแยก
//
// ไฟล์นี้มี 2 ชุด:
//   1) API จริง `/icws/v1` (ส่วนล่าง) — ตาม commit 98f7d7a6 ของคุณอาม (origin/feature/icws)
//      ตอนนี้ใช้กับแท็บ "ภาพรวม" ของหน้า detail เมื่อเปิดโหมด API (ดู detail/data/live/source.ts)
//   2) ข้อมูลจำลอง — ส่วนที่ API ยังไม่มี (หน้า overall, แท็บ 2–3) คืนผ่าน Promise เพื่อให้ hook /
//      หน้าเว็บใช้รูปแบบเดียวกับตอนต่อ API จริง

import ApiService from '../ApiService'
import { centralScope } from './scopeParam'
import { getIcwsDetailMock, getIcwsOverviewMock, getIcwsTrafficDayMock } from '@/mock/icws'
import { getIcwsAlertsMock, getIcwsDeviceStatusMock } from '@/mock/icws/device'
import type { IcwsAlertEvent, IcwsDetail, IcwsDeviceStatus, IcwsOverview, IcwsTrafficDay } from '@/types/icws'
import type {
  APIRequestIcwsWindow,
  APIResponseIcwsFrames,
  APIResponseIcwsIntersectionList,
  APIResponseIcwsMaster,
  APIResponseIcwsPassages,
  APIResponseIcwsQuality,
} from '@/types/icws/api'
import type {
  APIRequestIcwsCentralList,
  APIRequestIcwsOverview,
  APIRequestIcwsTotals,
  APIResponseIcwsCentralList,
  APIResponseIcwsOverview,
  APIResponseIcwsTotals,
} from '@/types/icws/overview-api'

// ─── หน้า overall — endpoint ชุดเดียวกับเมนูอื่น (/{feature}/departments/{dept}/overview…) ──
// สัญญาที่เสนอ: ดู `@/types/icws/overview-api` (BE ยังไม่มี ณ 23/11/2026)

const icwsDeptBase = (deptId: string | number) => `/icws/departments/${deptId}`

/** หมุดแผนที่ + centroid */
export const getIcwsDeptOverviewAPI = (deptId: string | number, params: APIRequestIcwsOverview = {}) =>
  ApiService.fetchData<APIResponseIcwsOverview, APIRequestIcwsOverview>({
    url: `${icwsDeptBase(deptId)}/overview`,
    method: 'GET',
    params: { ...params, ...centralScope(deptId) },
  })

/** ตัวนับ online/offline + ในค้ำ/หมดค้ำ — `/central/` รวมหน่วยงานลูกของ สทช. แบบเมนูอื่น */
export const getIcwsCentralTotalsAPI = (deptId: string | number, params: APIRequestIcwsTotals = {}) =>
  ApiService.fetchData<APIResponseIcwsTotals, APIRequestIcwsTotals>({
    url: `${icwsDeptBase(deptId)}/overview/central/totals`,
    method: 'GET',
    params: { ...params, ...centralScope(deptId) },
  })

/** ตาราง — สทช. → หน่วยงาน → จุดติดตั้ง (พร้อมโครงการ/สัญญา/การค้ำ) */
export const getIcwsCentralListAPI = (deptId: string | number, params: APIRequestIcwsCentralList = {}) =>
  ApiService.fetchData<APIResponseIcwsCentralList, APIRequestIcwsCentralList>({
    url: `${icwsDeptBase(deptId)}/overview/central/list`,
    method: 'GET',
    params: { ...params, ...centralScope(deptId) },
  })

// ─── API จริง (/icws/v1) ─────────────────────────────────────────────────────
// `id` ทุกตัวคือ intersection_id (= crossing_master_index ของทางแยก) ไม่ใช่ solution id —
// หาได้จากรายการทางแยก (`solution_id` อยู่ในแต่ละแถว)

export const ICWS_API_ENDPOINTS = {
  intersections: '/icws/v1/intersections',
  intersection: (id: string) => `/icws/v1/intersections/${id}`,
  frames: (id: string) => `/icws/v1/intersections/${id}/frames`,
  passages: (id: string) => `/icws/v1/intersections/${id}/passages`,
  quality: (id: string) => `/icws/v1/intersections/${id}/quality`,
} as const

/** GET /icws/v1/intersections — ทุกทางแยกที่บัญชีนี้มีสิทธิ์เห็น */
export const getIcwsIntersectionsAPI = () =>
  ApiService.fetchData<APIResponseIcwsIntersectionList>({
    url: ICWS_API_ENDPOINTS.intersections,
    method: 'GET',
  })

/** GET /icws/v1/intersections/{id} — ข้อมูลหลักของทางแยก (ขา · เรดาร์ · ทิศเลี้ยว) แบบผู้ใช้ทั่วไป
 *  (ตัว admin `/master` มีค่าคำนวณ radar_m / offset_m / line_len_m เพิ่ม — หน้านี้ไม่ใช้) */
export const getIcwsIntersectionAPI = (id: string) =>
  ApiService.fetchData<APIResponseIcwsMaster>({
    url: ICWS_API_ENDPOINTS.intersection(id),
    method: 'GET',
  })

/** GET /icws/v1/intersections/{id}/frames — ตำแหน่งรถ (lat/lng) ทุกวินาที ช่วงละไม่เกิน 5 นาที */
export const getIcwsFramesAPI = (id: string, params: APIRequestIcwsWindow) =>
  ApiService.fetchData<APIResponseIcwsFrames>({
    url: ICWS_API_ENDPOINTS.frames(id),
    method: 'GET',
    params,
  })

/** GET /icws/v1/intersections/{id}/passages — การผ่านทางแยกที่ปิดระเบียนแล้ว ช่วงละไม่เกิน 24 ชม. */
export const getIcwsPassagesAPI = (id: string, params: APIRequestIcwsWindow) =>
  ApiService.fetchData<APIResponseIcwsPassages>({
    url: ICWS_API_ENDPOINTS.passages(id),
    method: 'GET',
    params,
  })

/** GET /icws/v1/intersections/{id}/quality — คุณภาพข้อมูล + heartbeat เรดาร์ (ค่าเริ่มต้น 1 ชม.ล่าสุด) */
export const getIcwsQualityAPI = (id: string, params: APIRequestIcwsWindow = {}) =>
  ApiService.fetchData<APIResponseIcwsQuality>({
    url: ICWS_API_ENDPOINTS.quality(id),
    method: 'GET',
    params,
  })

// ─── ข้อมูลจำลอง ─────────────────────────────────────────────────────────────

export const getIcwsOverviewAPI = (): Promise<IcwsOverview> =>
  Promise.resolve(getIcwsOverviewMock())

export const getIcwsDetailAPI = (id: number): Promise<IcwsDetail | null> =>
  Promise.resolve(getIcwsDetailMock(id))

/** สถิติการจราจรของจุดติดตั้ง `id` ในวันที่ `date` ("YYYY-MM-DD") — แท็บ "สถิติการจราจร"
 *  วันนี้มีข้อมูลถึงชั่วโมงปัจจุบัน, `null` คือไม่พบจุดนี้ */
export const getIcwsTrafficDayAPI = (id: number, date: string): Promise<IcwsTrafficDay | null> =>
  Promise.resolve(getIcwsTrafficDayMock(id, date, new Date()))

/** สถานะอุปกรณ์ทั้งชุดของจุดติดตั้ง `id` (แท็บ "สถานะอุปกรณ์และการแจ้งเตือน") —
 *  จุดออฟไลน์ได้ข้อมูลล่าสุดก่อนขาดการเชื่อมต่อ (`at`), `null` คือไม่พบจุดนี้ */
export const getIcwsDeviceStatusAPI = (id: number): Promise<IcwsDeviceStatus | null> =>
  Promise.resolve(getIcwsDeviceStatusMock(id, new Date()))

/** เหตุการณ์แจ้งเตือนของจุด `id` ระหว่างวันที่ `from` – `to` ("YYYY-MM-DD" รวมทั้งสองวัน)
 *  เรียงใหม่ → เก่า, `null` คือไม่พบจุดนี้ */
export const getIcwsAlertsAPI = (id: number, from: string, to: string): Promise<IcwsAlertEvent[] | null> =>
  Promise.resolve(getIcwsAlertsMock(id, from, to, new Date()))
