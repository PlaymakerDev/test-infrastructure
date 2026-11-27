"use client"
import { useEffect, useState } from 'react'
import type { YourSpeedTwinPoint } from '../view'
import { buildTwinGeometry, type TwinGeometry } from './geometry'
import { createTwinLiveStore, mergeTwinLive, type TwinLiveStore } from './liveStore'
import { createMockTwinFeed } from './mockFeed'
import { createTwinPlayback, PLAYBACK_DELAY_MS, type TwinPlayback } from './playback'

/** รอบอัปเดตสถานะสด (แผนที่วาดเองด้วย requestAnimationFrame ไม่ได้ใช้ค่านี้) */
const PANEL_TICK_MS = 200

export interface YourSpeedTwin {
  geom: TwinGeometry
  playback: TwinPlayback
  store: TwinLiveStore
  /** บรรทัดท้ายคำอธิบายสัญลักษณ์ของแผนที่ */
  note: string
}

const delayNote = (ms: number) => `แสดงผลหน่วง ~${Math.max(1, Math.round(ms / 1000))} วินาที`

/** Digital twin ของทางแยกหนึ่งจุด — ใช้ร่วมกันระหว่างการ์ดแถวบน (สถานะการแจ้งเตือน,
 *  เรดาร์สายหลัก) กับแผนที่และแผงสถานะ จึงตรงกันเสมอ
 *
 *  สายข้อมูล: แหล่งข้อมูลเรดาร์ (`TwinFeed`) → ตัวเล่นย้อนหลัง (`playback`) →
 *    (ก) แผนที่ อ่าน `playback.sample()` ทุก frame
 *    (ข) การ์ด/แผงสถานะ/ป้ายบนแผนที่ อ่านจาก live store ที่อัปเดตทุก 200 ms
 *  ทั้งสองทางอ่านจากตัวเล่นตัวเดียวกัน จึงหน่วงเท่ากัน
 *
 *  แหล่งข้อมูล: ตัวจำลอง (`mockFeed.ts`) — ต่อ API จริงด้วยการทำ `TwinFeed` อีกตัวแล้วสลับที่นี่
 *
 *  ผู้เรียกต้องอยู่ใต้ component ที่ใส่ `key` ตามจุดติดตั้ง เพื่อสร้างชุดใหม่เมื่อเปลี่ยนจุด —
 *  ค่าทั้งหมดถูกอ่านครั้งเดียวตอน mount */
export const useYourSpeedTwin = (point: YourSpeedTwinPoint): YourSpeedTwin => {
  const [geom] = useState(() => buildTwinGeometry(point.coord, point.approaches))
  const [playback] = useState(() => createTwinPlayback())
  const [store] = useState(() => createTwinLiveStore())
  const [feed] = useState(() => createMockTwinFeed(geom))
  const [note] = useState(() => `ข้อมูลจำลอง · ${delayNote(PLAYBACK_DELAY_MS)}`)

  useEffect(() => {
    const stopFeed = feed.start(
      (frame) => playback.push(frame),
      (event) => playback.pushEvent(event),
      (frames) => playback.replace(frames),
      (status) => {
        const prev = store.get()
        if (prev.feed !== status) store.set({ ...prev, feed: status })
      },
    )
    // เรดาร์สายหลัก = ตัวที่สั่งป้ายเตือน — "ตรวจพบยานพาหนะล่าสุด" นับจากตัวเหล่านี้
    const mainRadars = geom.legs.filter((leg) => leg.role === 'main').map((leg) => leg.radarId)
    // แยกจากแผนที่โดยตั้งใจ — การ์ดและแผงสถานะยังทำงานแม้ WebGL ใช้ไม่ได้
    const timer = setInterval(() => {
      const now = Date.now()
      const sample = playback.sample(now)
      if (!sample) return
      const prev = store.get()
      const detected = mainRadars.some((id) => sample.radars[id]?.detected)
      const lastDetectedAt = detected ? sample.ts : prev.lastDetectedAt
      const next = mergeTwinLive(prev, { ...sample, lastDetectedAt }, playback.drainEvents(now))
      if (next !== prev) store.set(next)
    }, PANEL_TICK_MS)
    return () => {
      stopFeed()
      clearInterval(timer)
    }
  }, [feed, geom, playback, store])

  return { geom, playback, store, note }
}
