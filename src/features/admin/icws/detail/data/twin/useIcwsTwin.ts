"use client"
import { useEffect, useState } from 'react'
import type { IcwsTwinPoint } from '../view'
import type { IcwsLiveLegs } from '../live/legs'
import { createIcwsLiveFeed, LIVE_DELAY_MS, LIVE_PLAYBACK } from '../live/liveFeed'
import { buildTwinGeometry, type TwinGeometry } from './geometry'
import { createTwinLiveStore, mergeTwinLive, type TwinLiveStore } from './liveStore'
import { createMockTwinFeed } from './mockFeed'
import { createTwinPlayback, PLAYBACK_DELAY_MS, type TwinPlayback } from './playback'

/** รอบอัปเดตสถานะสด (แผนที่วาดเองด้วย requestAnimationFrame ไม่ได้ใช้ค่านี้) */
const PANEL_TICK_MS = 200

/** แหล่งข้อมูลของ twin — ตัวจำลอง หรือ frames จริงของทางแยก `intersectionId` */
export type IcwsTwinSource = { kind: 'mock' } | { kind: 'api'; intersectionId: string; legs: IcwsLiveLegs }

export interface IcwsTwin {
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
 *  แหล่งข้อมูล: ตัวจำลอง (`mockFeed.ts`) หรือ API จริง (`live/liveFeed.ts` — frames
 *  `/icws/v1` ซึ่งอุปกรณ์ส่งเป็นชุดทุก 10–30 วิ จึงต้องหน่วงมากกว่า)
 *
 *  ผู้เรียกต้องอยู่ใต้ component ที่ใส่ `key` ตามจุดติดตั้ง (และเวอร์ชันข้อมูลหลัก) เพื่อสร้างชุดใหม่
 *  เมื่อเปลี่ยนจุด — ค่าทั้งหมดถูกอ่านครั้งเดียวตอน mount */
export const useIcwsTwin = (point: IcwsTwinPoint, source: IcwsTwinSource = { kind: 'mock' }): IcwsTwin => {
  const [geom] = useState(() => buildTwinGeometry(point.coord, point.approaches))
  const [playback] = useState(() => createTwinPlayback(source.kind === 'api' ? LIVE_PLAYBACK : undefined))
  const [store] = useState(() => createTwinLiveStore())
  const [feed] = useState(() =>
    source.kind === 'api'
      ? createIcwsLiveFeed({ intersectionId: source.intersectionId, geom, legs: source.legs })
      : createMockTwinFeed(geom),
  )
  const [note] = useState(() =>
    source.kind === 'api'
      ? `ข้อมูลจากเรดาร์ · ${delayNote(LIVE_DELAY_MS)}`
      : `ข้อมูลจำลอง · ${delayNote(PLAYBACK_DELAY_MS)}`,
  )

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
