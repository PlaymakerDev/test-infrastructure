"use client"
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

/** เส้นเชื่อมหนึ่งเส้นระหว่างโหนด `from` → `to` (ค่า `data-anchor` ของโหนด) */
export interface DiagramLink {
  id: string
  from: string
  to: string
  color: string
  /** default 'dashed' */
  line?: 'dashed' | 'dotted' | 'solid'
  /** เส้นประวิ่งจาก from → to (ทิศทางการไหลของข้อมูล/ไฟฟ้า) */
  flow?: boolean
  /** จุดแพ็กเก็ตวิ่งตามเส้น */
  packets?: boolean
  /** หัวลูกศรที่ปลายทาง */
  arrow?: boolean
  /** เลื่อนจุดเข้า/ออกตามขอบโหนด (px) — แยกหลายเส้นที่เข้าโหนดเดียวกัน */
  fromShift?: number
  toShift?: number
  /** ตำแหน่งหักมุมตามแนวเส้น (0–1) — default 0.5 */
  bend?: number
  /** 'auto' = หักมุมตามตำแหน่งโหนด, 'gutter-left'/'gutter-right' = อ้อมขอบซ้าย/ขวาของแผนผัง
   *  (ใช้เมื่อโหนดเรียงซ้อนแนวตั้งแล้วเส้นตรงจะทับโหนดอื่น), 'vh' = ลงจากใต้ต้นทางแล้วเลี้ยว
   *  เข้าข้างปลายทาง, 'hv' = ออกข้างต้นทางแล้วขึ้น/ลงเข้าปลายทาง, 'v' / 'h' = บังคับหักมุม
   *  แนวตั้ง/แนวนอน (ปลายทางอยู่ทั้งด้านข้างและด้านล่าง 'auto' จะเลือกแนวนอนก่อน),
   *  'drop' = ออกขวาของต้นทางไปเลน `laneX` ลงถึงเหนือปลายทาง `dropY` px แล้วเลี้ยวเข้าบนปลายทาง
   *  (เส้นจ่ายไฟหลายเส้นจากแถวบนลงตู้แถวล่างโดยไม่ตัดกัน — Single Line Diagram),
   *  'plumb' = เส้นดิ่งตรงจากขอบล่าง/บนของต้นทางลงกลางปลายทาง (ตู้ 1 ตู้ → ป้าย 2 ป้ายข้างล่าง
   *  ได้เส้นดิ่งแยกกันแบบ Figma) — ปลายทางไม่อยู่ใต้ต้นทางเลยจะหักมุมแบบ 'v' */
  route?: 'auto' | 'gutter-left' | 'gutter-right' | 'vh' | 'hv' | 'v' | 'h' | 'drop' | 'plumb'
  /** route 'drop': ระยะเลนแนวตั้งจากขอบขวาของแผนผัง (px) */
  laneX?: number
  /** route 'drop': ระยะเลนแนวนอนเหนือขอบบนของปลายทาง (px) */
  dropY?: number
  /** route 'gutter-*': ขยับเลนออกจากขอบเพิ่ม (px) — หลายเส้นในขอบเดียวกันไม่ทับกัน */
  lane?: number
  /** ปลายทางอยู่ด้านข้าง: ลากเส้นแนวนอนตรงที่ระดับของต้นทาง ถ้าระดับนั้นยังอยู่ในความสูงของปลายทาง
   *  (ไม่หักเป็นขั้นเมื่อกล่องสองข้างสูงไม่เท่ากัน) */
  straight?: boolean
  label?: React.ReactNode
  /** ป้ายอยู่กลางท่อนแรก / ท่อนกลาง / ท่อนสุดท้ายของเส้น — default 'mid' */
  labelAt?: 'first' | 'mid' | 'last'
}

interface Props {
  links: DiagramLink[]
  className?: string
  style?: React.CSSProperties
  /** ระยะเส้นอ้อมจากขอบแผนผัง (px) */
  gutter?: number
  children: React.ReactNode
}

interface Box {
  left: number
  top: number
  right: number
  bottom: number
  cx: number
  cy: number
}

interface Drawn {
  link: DiagramLink
  d: string
  length: number
  label: { x: number; y: number; vertical: boolean } | null
}

type Pt = [number, number]

/** ระยะเยื้องที่ถือว่าเป็นเส้นตรง (px) */
const SNAP = 8

const toPath = (pts: Pt[]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')

const lengthOf = (pts: Pt[]) =>
  pts.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - pts[i][0], y - pts[i][1]), 0)

/** จุดหักมุมของเส้นตามตำแหน่งโหนดต้นทาง/ปลายทาง */
const route = (s: Box, t: Box, link: DiagramLink, width: number, gutter: number): Pt[] => {
  const fs = link.fromShift ?? 0
  const ts = link.toShift ?? 0
  const bend = link.bend ?? 0.5
  if (link.straight) {
    const y = s.cy + fs
    const level = y >= t.top + 6 && y <= t.bottom - 6
    if (level && t.left >= s.right - 1) return [[s.right, y], [t.left, y]]
    if (level && t.right <= s.left + 1) return [[s.left, y], [t.right, y]]
  }
  if (link.route === 'drop') {
    const lx = width - (link.laneX ?? gutter)
    const ly = t.top - (link.dropY ?? 24)
    // ไม่กำหนด toShift = เข้าตรงเลนถ้าเลนอยู่เหนือกล่อง ไม่งั้นเข้าใกล้ขอบฝั่งเลน (Figma)
    const ex = link.toShift !== undefined ? t.cx + ts : Math.min(Math.max(lx, t.left + 20), t.right - 20)
    const y0 = s.cy + fs
    // เลนตรงกับจุดเข้าปลายทางพอดี → ลงตรงไม่ต้องเลี้ยว
    if (Math.abs(lx - ex) < SNAP) return [[s.right, y0], [ex, y0], [ex, t.top]]
    return [[s.right, y0], [lx, y0], [lx, ly], [ex, ly], [ex, t.top]]
  }
  if (link.route === 'gutter-left' || link.route === 'gutter-right') {
    const left = link.route === 'gutter-left'
    const g = gutter + (link.lane ?? 0)
    const gx = left ? Math.max(2, Math.min(s.left, t.left) - g) : Math.min(width - 2, Math.max(s.right, t.right) + g)
    const sx = left ? s.left : s.right
    const tx = left ? t.left : t.right
    return [
      [sx, s.cy + fs],
      [gx, s.cy + fs],
      [gx, t.cy + ts],
      [tx, t.cy + ts],
    ]
  }
  if (link.route === 'vh') {
    const x = s.cx + fs
    const y = t.cy + ts
    const down = t.cy > s.cy
    return [
      [x, down ? s.bottom : s.top],
      [x, y],
      [x > t.cx ? t.right : t.left, y],
    ]
  }
  if (link.route === 'hv') {
    const y = s.cy + fs
    const x = t.cx + ts
    const right = t.cx > s.cx
    return [
      [right ? s.right : s.left, y],
      [x, y],
      [x, y > t.cy ? t.bottom : t.top],
    ]
  }
  // เยื้องกันไม่กี่ px → เส้นตรง (ไม่ทำรอยหยักเล็ก ๆ กลางเส้น)
  const elbowH = (x1: number, y1: number, x2: number, y2: number): Pt[] => {
    if (Math.abs(y1 - y2) < SNAP) return [[x1, y1], [x2, y1]]
    const mx = x1 + (x2 - x1) * bend
    return [[x1, y1], [mx, y1], [mx, y2], [x2, y2]]
  }
  const elbowV = (x1: number, y1: number, x2: number, y2: number): Pt[] => {
    if (Math.abs(x1 - x2) < SNAP) return [[x1, y1], [x1, y2]]
    const my = y1 + (y2 - y1) * bend
    return [[x1, y1], [x1, my], [x2, my], [x2, y2]]
  }
  if (link.route === 'v') {
    return t.cy > s.cy ? elbowV(s.cx + fs, s.bottom, t.cx + ts, t.top) : elbowV(s.cx + fs, s.top, t.cx + ts, t.bottom)
  }
  if (link.route === 'plumb') {
    const x = Math.min(Math.max(t.cx + ts, s.left + 12), s.right - 12)
    const down = t.cy > s.cy
    if (x >= t.left + 12 && x <= t.right - 12) return [[x, down ? s.bottom : s.top], [x, down ? t.top : t.bottom]]
    return down ? elbowV(s.cx + fs, s.bottom, t.cx + ts, t.top) : elbowV(s.cx + fs, s.top, t.cx + ts, t.bottom)
  }
  if (link.route === 'h') {
    return t.cx > s.cx ? elbowH(s.right, s.cy + fs, t.left, t.cy + ts) : elbowH(s.left, s.cy + fs, t.right, t.cy + ts)
  }
  if (t.left >= s.right - 1) return elbowH(s.right, s.cy + fs, t.left, t.cy + ts)
  if (t.right <= s.left + 1) return elbowH(s.left, s.cy + fs, t.right, t.cy + ts)
  if (t.top >= s.bottom - 1) return elbowV(s.cx + fs, s.bottom, t.cx + ts, t.top)
  if (t.bottom <= s.top + 1) return elbowV(s.cx + fs, s.top, t.cx + ts, t.bottom)
  return [[s.cx, s.cy], [t.cx, t.cy]]
}

const labelPoint = (pts: Pt[], at: DiagramLink['labelAt']) => {
  const segs = pts.length - 1
  const i = at === 'first' ? 0 : at === 'last' ? segs - 1 : Math.floor((segs - 1) / 2)
  const [x1, y1] = pts[i]
  const [x2, y2] = pts[i + 1]
  return { x: (x1 + x2) / 2, y: (y1 + y2) / 2, vertical: Math.abs(x2 - x1) < Math.abs(y2 - y1) }
}

const DASH = { dashed: '8 6', dotted: '2 6', solid: undefined } as const

const usePrefersReducedMotion = () => {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return reduced
}

/** ชั้นเส้นเชื่อมของแผนผัง: ลูกที่มี `data-anchor` คือโหนด — วัดตำแหน่งจริงทุกครั้งที่
 *  ขนาดเปลี่ยน แล้ววาดเส้นหักมุมด้วย SVG ทับด้านหลังโหนด ป้ายของเส้นเป็น HTML */
const DiagramLinks: React.FC<Props> = ({ links, className = '', style, gutter = 14, children }) => {
  const boxRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [drawn, setDrawn] = useState<Drawn[]>([])
  const reduced = usePrefersReducedMotion()

  const measure = useCallback(() => {
    const box = boxRef.current
    if (!box) return
    const origin = box.getBoundingClientRect()
    const boxes = new Map<string, Box>()
    box.querySelectorAll<HTMLElement>('[data-anchor]').forEach((el) => {
      const r = el.getBoundingClientRect()
      const left = r.left - origin.left
      const top = r.top - origin.top
      boxes.set(el.dataset.anchor ?? '', {
        left,
        top,
        right: left + r.width,
        bottom: top + r.height,
        cx: left + r.width / 2,
        cy: top + r.height / 2,
      })
    })
    const next: Drawn[] = []
    for (const link of links) {
      const s = boxes.get(link.from)
      const t = boxes.get(link.to)
      if (!s || !t) continue
      const pts = route(s, t, link, origin.width, gutter)
      next.push({ link, d: toPath(pts), length: lengthOf(pts), label: link.label ? labelPoint(pts, link.labelAt) : null })
    }
    setSize({ w: origin.width, h: origin.height })
    setDrawn(next)
  }, [links, gutter])

  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box) return
    let frame = 0
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    }
    schedule()
    const observer = new ResizeObserver(schedule)
    observer.observe(box)
    box.querySelectorAll('[data-anchor]').forEach((el) => observer.observe(el))
    // ฟอนต์ไทยโหลดเสร็จทีหลังได้ — ขนาดตัวอักษรเปลี่ยนแล้วโหนดเลื่อนโดยกล่องไม่เปลี่ยนขนาด
    let alive = true
    document.fonts?.ready.then(() => alive && schedule())
    const late = window.setTimeout(schedule, 400)
    return () => {
      alive = false
      cancelAnimationFrame(frame)
      window.clearTimeout(late)
      observer.disconnect()
    }
  }, [measure, children])

  const colors = [...new Set(links.filter((l) => l.arrow).map((l) => l.color))]
  const markerId = (color: string) => `your-speed-arrow-${color.replace(/[^0-9a-z]/gi, '')}`

  return (
    // ลำดับชั้น: พื้นของกลุ่ม (เช่น Zone) → เส้น (SVG z 1) → โหนด `data-anchor` (z 2) → ป้าย (z 3)
    // — พื้นทึบของ Zone จึงไม่บังเส้นที่วิ่งอยู่ข้างใน
    <div ref={boxRef} className={`your-speed-diagram relative isolate ${className}`.trim()} style={style}>
      <style>{`
        @keyframes your-speed-link-flow { to { stroke-dashoffset: -28; } }
        .your-speed-link-flow { animation: your-speed-link-flow 1.1s linear infinite; }
        @media (prefers-reduced-motion: reduce) { .your-speed-link-flow { animation: none; } }
        .your-speed-diagram [data-anchor] { position: relative; z-index: 2; }
      `}</style>
      <svg
        className='absolute inset-0 pointer-events-none overflow-visible'
        width={size.w}
        height={size.h}
        aria-hidden
        style={{ zIndex: 1 }}
      >
        <defs>
          {colors.map((color) => (
            <marker
              key={color}
              id={markerId(color)}
              viewBox='0 0 10 10'
              refX='8.5'
              refY='5'
              markerWidth='7'
              markerHeight='7'
              orient='auto-start-reverse'
            >
              <path d='M1 1 L9 5 L1 9 Z' fill={color} />
            </marker>
          ))}
        </defs>
        {drawn.map(({ link, d, length }) => (
          <g key={link.id} data-link={link.id} data-from={link.from} data-to={link.to}>
            <path
              d={d}
              fill='none'
              stroke={link.color}
              strokeWidth={2.5}
              strokeLinecap='round'
              strokeDasharray={DASH[link.line ?? 'dashed']}
              className={link.flow && (link.line ?? 'dashed') !== 'solid' ? 'your-speed-link-flow' : undefined}
              markerEnd={link.arrow ? `url(#${markerId(link.color)})` : undefined}
              style={{ filter: `drop-shadow(0 0 3px ${link.color}66)` }}
            />
            {link.packets && !reduced && (
              <circle r={4.5} fill='#05F2DB' style={{ filter: 'drop-shadow(0 0 5px #05F2DB)' }}>
                <animateMotion dur={`${Math.max(1.4, length / 160).toFixed(2)}s`} repeatCount='indefinite' path={d} rotate='auto' />
              </circle>
            )}
          </g>
        ))}
      </svg>
      {drawn.map(({ link, label }) =>
        label ? (
          <div
            key={`label-${link.id}`}
            className='absolute pointer-events-none'
            style={{
              left: label.x,
              top: label.y,
              transform: label.vertical ? 'translate(10px, -50%)' : 'translate(-50%, -50%)',
              zIndex: 3,
            }}
          >
            {link.label}
          </div>
        ) : null,
      )}
      <div>{children}</div>
    </div>
  )
}

export default React.memo(DiagramLinks)
