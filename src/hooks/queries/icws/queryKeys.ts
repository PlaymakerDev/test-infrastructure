import { scopeKey } from '@/services/routes/scopeParam'
import type { APIRequestIcwsCentralList, APIRequestIcwsOverview, APIRequestIcwsTotals } from '@/types/icws/overview-api'

export const icwsKeys = {
  all: ['icws'] as const,
  /** หน้า overall จาก API แพทเทิร์นเมนูอื่น — `scopeKey()` แยก cache ตาม `?scope=all` (ดู scopeParam.ts) */
  dept: {
    root: (deptId: string | number) => [...icwsKeys.all, 'dept-overview', deptId, scopeKey()] as const,
    map: (deptId: string | number, params: APIRequestIcwsOverview) => [...icwsKeys.dept.root(deptId), 'map', params] as const,
    totals: (deptId: string | number, params: APIRequestIcwsTotals) => [...icwsKeys.dept.root(deptId), 'totals', params] as const,
    centralList: (deptId: string | number, params: APIRequestIcwsCentralList) =>
      [...icwsKeys.dept.root(deptId), 'central-list', params] as const,
  },
  overview: () => [...icwsKeys.all, 'overview'] as const,
  detail: (id: number) => [...icwsKeys.all, 'detail', id] as const,
  traffic: (id: number, date: string) => [...icwsKeys.all, 'traffic', id, date] as const,
  device: (id: number) => [...icwsKeys.all, 'device', id] as const,
  alerts: (id: number, from: string, to: string) => [...icwsKeys.all, 'alerts', id, from, to] as const,
  // API จริง /icws/v1 — ชื่อ/รูปร่างเดียวกับ commit 98f7d7a6 (`id` = intersection_id)
  intersections: () => [...icwsKeys.all, 'intersections'] as const,
  intersection: (id: string) => [...icwsKeys.all, 'intersection', id] as const,
  /** GET /icws/v1/intersections/{id} แบบผู้ใช้ทั่วไป — แยกจาก `/master` (admin) ที่มีค่าคำนวณเพิ่ม */
  info: (id: string) => [...icwsKeys.intersection(id), 'info'] as const,
  passages: (id: string, minutes: number) => [...icwsKeys.intersection(id), 'passages', minutes] as const,
  quality: (id: string) => [...icwsKeys.intersection(id), 'quality'] as const,
} as const
