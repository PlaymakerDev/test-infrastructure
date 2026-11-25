import { useSearchParams } from 'next/navigation'

/** แหล่งข้อมูลของหน้า detail ICWS
 *  - mock — ข้อมูลจำลองทุกแท็บ (route id = id จุดของข้อมูลจำลอง)
 *  - api  — แท็บภาพรวมจาก `/icws/v1` (route id = solution_id ของ ICWS) แท็บ 2–3 ยังไม่มี API */
export type IcwsDataSource = 'mock' | 'api'

/** ⚠ เปลี่ยนเป็น 'api' เมื่อ BE deploy service icws แล้ว — ตรวจ 22/11/2026: its.drr.go.th/api-v2
 *  ตอบ `/icws/v1/*` เป็นหน้า dashvue (ยังไม่มี service) และหน้า overall ยังเป็นข้อมูลจำลองที่ลิงก์
 *  ด้วย id จำลอง ต้องต่อ API ไปพร้อมกัน */
export const ICWS_DEFAULT_SOURCE: IcwsDataSource = 'mock'

/** `?source=api` / `?source=mock` บังคับแหล่งข้อมูล — ใช้ทดสอบกับ BE ที่มี service icws ได้โดยไม่ต้องแก้โค้ด */
export const useIcwsDataSource = (): IcwsDataSource => {
  const param = useSearchParams().get('source')
  return param === 'api' || param === 'mock' ? param : ICWS_DEFAULT_SOURCE
}
