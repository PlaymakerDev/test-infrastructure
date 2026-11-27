// ตัวสุ่มแบบกำหนด seed ของข้อมูลจำลอง Your Speed — ค่าเท่าเดิมทุกครั้งที่โหลด
// (ไม่ใช้ Math.random — เปิดจุดเดิม/วันเดิมต้องได้ข้อมูลเดิม)

export const mulberry32 = (seed: number) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Rng = () => number

export const between = (rng: Rng, lo: number, hi: number) => lo + rng() * (hi - lo)
export const round1 = (n: number) => Math.round(n * 10) / 10
export const round2 = (n: number) => Math.round(n * 100) / 100
export const pad2 = (n: number) => String(n).padStart(2, '0')

/** seed ของจุดหนึ่งกับข้อความหนึ่ง (วันที่ "YYYY-MM-DD" ฯลฯ) — FNV-1a ผสม id */
export const daySeed = (id: number, text: string) => {
  let h = Math.imul(id, 2654435761) >>> 0
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0
  return h
}
