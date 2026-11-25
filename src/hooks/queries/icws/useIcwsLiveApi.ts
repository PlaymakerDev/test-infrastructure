import { useQuery } from '@tanstack/react-query'
import {
  getIcwsIntersectionAPI,
  getIcwsIntersectionsAPI,
  getIcwsPassagesAPI,
  getIcwsQualityAPI,
} from '@/services/routes/ICWSService'
import {
  expectIntersections,
  expectMaster,
  expectPassages,
  expectQuality,
} from '@/features/admin/icws/detail/data/live/validate'
import { icwsKeys } from './queryKeys'

// API จริง `/icws/v1` (ตาม commit 98f7d7a6 ของคุณอาม) — ใช้กับแท็บภาพรวมของหน้า detail
// `id` = intersection_id (crossing_master_index) · frames ไม่มี hook: ตัวป้อนข้อมูลของ digital twin
// ดึงเองเป็นรอบ (detail/data/live/liveFeed.ts)

/** GET /icws/v1/intersections — สถานะออนไลน์ = มี frame/heartbeat ใน 5 นาทีล่าสุด จึงรีเฟรชทุก 30 วิ */
export const useIcwsIntersections = (enabled = true) =>
  useQuery({
    queryKey: icwsKeys.intersections(),
    queryFn: () => getIcwsIntersectionsAPI().then((r) => expectIntersections(r.data)),
    enabled,
    refetchInterval: 30_000,
    retry: 1,
  })

/** GET /icws/v1/intersections/{id} — ขา · เรดาร์ · ทิศเลี้ยว (เปลี่ยนเมื่อแก้ข้อมูลหลักเท่านั้น) */
export const useIcwsIntersection = (id: string | null | undefined) =>
  useQuery({
    queryKey: icwsKeys.info(id ?? ''),
    queryFn: () => getIcwsIntersectionAPI(id!).then((r) => expectMaster(r.data)),
    enabled: !!id,
    staleTime: 5 * 60_000,
    retry: 1,
  })

/** การผ่านทางแยกที่ปิดระเบียนแล้วใน `minutes` นาทีล่าสุด (API รับไม่เกิน 24 ชม.) ใหม่ → เก่า
 *  ใช้นับปริมาณรถ — API ไม่มียอดสรุป จึงดึงทั้งช่วงทุก 5 นาที */
export const useIcwsPassages = (id: string | null | undefined, minutes: number) =>
  useQuery({
    queryKey: icwsKeys.passages(id ?? '', minutes),
    queryFn: async () => {
      const to = new Date()
      const from = new Date(to.getTime() - minutes * 60_000)
      const r = await getIcwsPassagesAPI(id!, { from: from.toISOString(), to: to.toISOString() })
      return [...expectPassages(r.data)].sort((a, b) => b.exited_at.localeCompare(a.exited_at))
    },
    enabled: !!id,
    refetchInterval: 5 * 60_000,
    retry: 1,
  })

/** คุณภาพข้อมูล 1 ชม.ล่าสุด — ใช้สถานะ heartbeat ของเรดาร์ (ok / fault) */
export const useIcwsQuality = (id: string | null | undefined) =>
  useQuery({
    queryKey: icwsKeys.quality(id ?? ''),
    queryFn: () => getIcwsQualityAPI(id!).then((r) => expectQuality(r.data)),
    enabled: !!id,
    refetchInterval: 60_000,
    retry: 1,
  })
