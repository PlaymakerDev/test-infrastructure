// Your Speed — ระบบแสดงความเร็วยานพาหนะ
//
// ยังไม่มี API: ทุกฟังก์ชันคืนข้อมูลจำลองจาก `@/mock/your-speed` ผ่าน Promise เพื่อให้ hook /
// หน้าเว็บใช้รูปแบบเดียวกับตอนต่อ API จริง — เมื่อ BE ส่ง endpoint มา ให้เปลี่ยนเฉพาะไฟล์นี้เป็น
// `ApiService.fetchData()` แล้วแปลง response เป็น type ใน `@/types/your-speed`

import { getYourSpeedDetailMock, getYourSpeedHourlyVolumeMock, getYourSpeedOverviewMock, getYourSpeedTrafficDayMock } from '@/mock/your-speed'
import { getYourSpeedAlertsMock, getYourSpeedDeviceStatusMock } from '@/mock/your-speed/device'
import type { YourSpeedAlertEvent, YourSpeedDetail, YourSpeedDeviceStatus, YourSpeedOverview, YourSpeedTrafficDay, YourSpeedVolumeDay } from '@/types/your-speed'

export const getYourSpeedOverviewAPI = (): Promise<YourSpeedOverview> =>
  Promise.resolve(getYourSpeedOverviewMock())

export const getYourSpeedDetailAPI = (id: number): Promise<YourSpeedDetail | null> =>
  Promise.resolve(getYourSpeedDetailMock(id))

/** สถิติการจราจรของจุดติดตั้ง `id` ในวันที่ `date` ("YYYY-MM-DD") — แท็บ "สถิติการจราจร"
 *  วันนี้มีข้อมูลถึงชั่วโมงปัจจุบัน, `null` คือไม่พบจุดนี้ */
export const getYourSpeedTrafficDayAPI = (id: number, date: string): Promise<YourSpeedTrafficDay | null> =>
  Promise.resolve(getYourSpeedTrafficDayMock(id, date, new Date()))

/** ปริมาณรถรายชั่วโมง 7 วันที่จบที่ `date` (heatmap "ปริมาณจราจรรายชั่วโมง")
 *  เรียงวันเก่า → ใหม่, `null` คือไม่พบจุดนี้ */
export const getYourSpeedHourlyVolumeAPI = (id: number, date: string): Promise<YourSpeedVolumeDay[] | null> =>
  Promise.resolve(getYourSpeedHourlyVolumeMock(id, date, new Date()))

/** สถานะอุปกรณ์ทั้งชุดของจุดติดตั้ง `id` (แท็บ "สถานะอุปกรณ์และการแจ้งเตือน") —
 *  จุดออฟไลน์ได้ข้อมูลล่าสุดก่อนขาดการเชื่อมต่อ (`at`), `null` คือไม่พบจุดนี้ */
export const getYourSpeedDeviceStatusAPI = (id: number): Promise<YourSpeedDeviceStatus | null> =>
  Promise.resolve(getYourSpeedDeviceStatusMock(id, new Date()))

/** เหตุการณ์แจ้งเตือนของจุด `id` ระหว่างวันที่ `from` – `to` ("YYYY-MM-DD" รวมทั้งสองวัน)
 *  เรียงใหม่ → เก่า, `null` คือไม่พบจุดนี้ */
export const getYourSpeedAlertsAPI = (id: number, from: string, to: string): Promise<YourSpeedAlertEvent[] | null> =>
  Promise.resolve(getYourSpeedAlertsMock(id, from, to, new Date()))
