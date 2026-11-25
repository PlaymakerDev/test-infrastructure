import { buildCardGlb } from './glb'

// ป้ายเตือนทางรองของ digital twin เป็น "แผ่นป้าย" 3 มิติบนแผนที่ (โมเดล GLB สร้างตอนเปิดหน้า)
//
// ชุดเสาเดียวกับ digital twin ของ Enixma (demo69_enixma `icws/src/components/BeaconTwin.jsx`):
// แผงโซลาร์ + เสาอากาศ, ไฟกระพริบหลอดเดียวสีส้ม, ป้ายหยุด (โครงสร้างเดิมของทางรอง),
// ป้าย LED "ระวังทางแยก" (พื้นเหลืองทึบ ตัวอักษรเป็น LED — ดับ = เทาเข้ม · ติด = แดง)
// และตู้ควบคุมที่โคนเสา
//
// ทำไมเป็นโมเดลในฉาก ไม่ใช่ HTML marker: HTML วาดทับ WebGL เสมอ — ป้ายที่ยืนอยู่ฝั่งไกลของถนน
// จึงไปทับรถที่จอดอยู่ด้านหน้า (user 2026-11-23) · แผ่นป้ายในฉากมี depth จริง รถที่อยู่หน้าป้าย
// บังป้าย ป้ายบังของที่อยู่หลังมัน · แผนที่หมุนแผ่นให้หันหน้าเข้าหากล้องตลอด (เหมือนป้ายเดิม)
//
// หนึ่งโมเดลมี 3 ชั้นซ้อนกัน (วัสดุ idle / warn / flash) — แผนที่เลือกชั้นที่แสดงด้วย
// feature-state ผ่าน material override ของ Mapbox ไม่ต้องโหลดโมเดลใหม่ทุกจังหวะไฟ

/** สถานะป้าย — idle = ไม่เตือน · warn = เตือน (ไฟดับช่วงกระพริบ) · flash = เตือน (ไฟติด) */
export type SignState = 'idle' | 'warn' | 'flash'
export const SIGN_STATES: readonly SignState[] = ['idle', 'warn', 'flash']

/** ภาพป้ายวาดในกรอบ 40 × 96 หน่วย (ฐานเสา = กึ่งกลางขอบล่าง) */
export const ART_W = 40
export const ART_H = 96
/** เท็กซ์เจอร์ขนาดกำลังสอง (mipmap ได้) — ภาพเต็มความสูง ด้านข้างเหลือขอบโปร่งใส */
const TEX_W = 256
const TEX_H = 512
/** ความกว้างของแผ่นต่อความสูง (รวมขอบโปร่งใส) — แผ่นสูง 1 หน่วยโมเดล */
export const CARD_ASPECT = TEX_W / TEX_H

const C = {
  pole: '#9aa3b0',
  poleShade: '#7f8996',
  bracket: '#5d6774',
  solar: '#1b3a6d',
  solarEdge: '#3d6bb3',
  antenna: '#22D3C5',
  housing: '#14181e',
  lampOff: '#6b3f1a',
  lampGlow: '#FF8A1F',
  lampOn: '#FFB347',
  lampCore: '#FFF1DC',
  stop: '#c81e2c',
  stopInk: '#f4f6f8',
  plate: '#f0c419',
  plateEdge: '#15130f',
  ledOff: '#4a463c',
  ledOn: '#ff3b30',
  cabinet: '#5b6673',
  cabinetEdge: '#3b434d',
  handle: '#c9d1da',
} as const

const LAMP = { x: 20, y: 21.3 }
const STOP = { x: 20, y: 37.6, r: 9.6 }

const roundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

const circle = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) => {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = fill
  ctx.fill()
}

/** วาดป้ายสถานะ `state` ลง canvas ขนาด TEX_W × TEX_H — พิกเซลนอกตัวป้ายโปร่งใสทั้งหมด
 *  (วัสดุแบบ MASK ตัดที่ alpha 0.5 — ห้ามมีเงา/แสงโปร่งแสงนอกตัวป้าย จะกลายเป็นขอบแข็ง) */
const drawSign = (ctx: CanvasRenderingContext2D, state: SignState, font: string) => {
  const k = TEX_H / ART_H
  ctx.clearRect(0, 0, TEX_W, TEX_H)
  ctx.save()
  ctx.translate((TEX_W - ART_W * k) / 2, 0)
  ctx.scale(k, k)

  // เสา
  ctx.fillStyle = C.pole
  ctx.fillRect(18.8, 10, 2.4, ART_H - 10)
  ctx.fillStyle = C.poleShade
  ctx.fillRect(20, 10, 1.2, ART_H - 10)

  // แผงโซลาร์ (เอียง) + เสาอากาศ Zigbee
  ctx.fillStyle = C.bracket
  ctx.fillRect(18.3, 9.5, 3.4, 3)
  ctx.beginPath()
  ctx.moveTo(2.5, 6.8)
  ctx.lineTo(37.5, 11.8)
  ctx.lineTo(37.5, 14.6)
  ctx.lineTo(2.5, 9.6)
  ctx.closePath()
  ctx.fillStyle = C.solar
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(2.5, 6.8)
  ctx.lineTo(37.5, 11.8)
  ctx.strokeStyle = C.solarEdge
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(12, 8.2)
  ctx.lineTo(12, 2)
  ctx.strokeStyle = C.antenna
  ctx.lineWidth = 0.9
  ctx.stroke()
  circle(ctx, 12, 1.9, 1.4, C.antenna)

  // ไฟกระพริบ
  roundRect(ctx, 15.3, 16.6, 9.4, 9.4, 1.4)
  ctx.fillStyle = C.housing
  ctx.fill()
  if (state === 'flash') {
    // แสงทึบ (ไม่โปร่งแสง) ล้นกล่องออกมา — อ่านออกว่าไฟติดแม้ป้ายเล็ก
    circle(ctx, LAMP.x, LAMP.y, 5.8, C.lampGlow)
    circle(ctx, LAMP.x, LAMP.y, 3.6, C.lampOn)
    circle(ctx, LAMP.x, LAMP.y, 1.7, C.lampCore)
  } else {
    circle(ctx, LAMP.x, LAMP.y, 3.3, C.lampOff)
  }

  // ป้ายหยุด (แปดเหลี่ยมด้านบนแบน)
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 8 + (i * Math.PI) / 4
    const x = STOP.x + STOP.r * Math.sin(a)
    const y = STOP.y - STOP.r * Math.cos(a)
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
  ctx.fillStyle = C.stop
  ctx.fill()
  ctx.strokeStyle = C.stopInk
  ctx.lineWidth = 1.2
  ctx.lineJoin = 'round'
  ctx.stroke()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = C.stopInk
  ctx.font = `700 6.4px ${font}`
  ctx.fillText('หยุด', STOP.x, STOP.y + 0.4)

  // ป้าย LED "ระวังทางแยก" — ตัวอักษรเรืองแสงอยู่บนพื้นเหลืองทึบ (เงาเรืองยังทึบทั้งหมด)
  roundRect(ctx, 3.5, 50, 33, 21.5, 1.2)
  ctx.fillStyle = C.plate
  ctx.fill()
  ctx.strokeStyle = C.plateEdge
  ctx.lineWidth = 1.4
  ctx.stroke()
  const lit = state !== 'idle'
  ctx.save()
  ctx.fillStyle = lit ? C.ledOn : C.ledOff
  if (lit) {
    ctx.shadowColor = 'rgba(255, 59, 48, 0.75)'
    // shadowBlur ไม่ถูกย่อ/ขยายตาม transform — กำหนดเป็นพิกเซลของเท็กซ์เจอร์
    ctx.shadowBlur = 6
  }
  ctx.font = `700 6.8px ${font}`
  ctx.fillText('ระวัง', 20, 56.4)
  ctx.fillText('ทางแยก', 20, 65.2)
  ctx.restore()

  // ตู้ควบคุมที่โคนเสา
  roundRect(ctx, 12, 81, 16, 15, 1)
  ctx.fillStyle = C.cabinet
  ctx.fill()
  ctx.strokeStyle = C.cabinetEdge
  ctx.lineWidth = 0.7
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(20, 82.4)
  ctx.lineTo(20, 94.6)
  ctx.lineWidth = 0.6
  ctx.stroke()
  roundRect(ctx, 21.4, 86.5, 1, 3.4, 0.4)
  ctx.fillStyle = C.handle
  ctx.fill()

  ctx.restore()
}

/** PNG ของ canvas แบบ synchronous — toBlob ส่งผลกลับเป็น task ที่ต่อคิวหลังงานวาดแผนที่
 *  (วัดในเครื่องที่วาดด้วย CPU: ป้ายขึ้นช้ากว่ารถหลายวินาที) ภาพเล็ก เข้ารหัสในเธรดหลักไม่กี่ ms */
const toPng = (canvas: HTMLCanvasElement): Uint8Array => {
  const bin = atob(canvas.toDataURL('image/png').slice('data:image/png;base64,'.length))
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

/** รอฟอนต์ไม่เกินเท่านี้ — ฟอนต์ยังไม่มาก็วาดด้วยฟอนต์สำรอง ดีกว่าป้ายไม่ขึ้น */
const FONT_WAIT_MS = 1500

/** โมเดลแผ่นป้าย (GLB) สูง 1 หน่วย กว้าง `CARD_ASPECT` หน่วย ฐานเสาอยู่จุดกำเนิด — วัสดุ 3 ชั้น
 *  ตามชื่อใน `SIGN_STATES` · ใช้ฟอนต์ของหน้าเว็บ (รอโหลดก่อนวาด ไม่งั้นได้ฟอนต์สำรอง) */
export const buildSignCardGlb = async (): Promise<ArrayBuffer> => {
  const font = getComputedStyle(document.body).fontFamily || 'sans-serif'
  await Promise.race([
    document.fonts.load(`700 36px ${font}`, 'หยุดระวังทางแยก').catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, FONT_WAIT_MS)),
  ])
  const canvas = document.createElement('canvas')
  canvas.width = TEX_W
  canvas.height = TEX_H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('เบราว์เซอร์ไม่รองรับ canvas 2D')
  const layers = SIGN_STATES.map((state) => {
    drawSign(ctx, state, font)
    return { name: state, png: toPng(canvas) }
  })
  return buildCardGlb(layers, CARD_ASPECT, 1)
}
