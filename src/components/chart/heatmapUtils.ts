// Pure helpers behind `HeatmapChart` — kept apart from the component so they can
// be unit-tested in the Node environment (no ECharts / DOM needed).

export interface HeatmapDataPoint {
  /** ต้องตรงกับค่าใน `xLabels` */
  x: string
  /** ต้องตรงกับค่าใน `yLabels` */
  y: string
  /** `null` = ไม่มีข้อมูล (ช่องว่าง ไม่ใช่ 0) */
  value: number | null
  /** ข้อความหัว tooltip (default = "{y} · {x}") */
  tooltipLabel?: string
}

/** ช่วงสีแบบไม่ต่อเนื่อง — รูปแบบเดียวกับ `visualMap.pieces` ของ ECharts */
export interface HeatmapPiece {
  gt?: number
  gte?: number
  lt?: number
  lte?: number
  /** สีของช่องในช่วงนี้ (hex) */
  color: string
  /** ข้อความใน legend */
  label?: string
}

export interface HeatmapCell {
  /** [xIndex, yIndex, value] ตามที่ ECharts ต้องการ */
  value: [number, number, number]
  point: HeatmapDataPoint
}

/** แปลงข้อมูลแบบชื่อ label เป็น index ของ grid — ข้ามจุดที่ไม่มีค่า หรือ label
 *  ไม่อยู่บนแกน */
export const toHeatmapCells = (
  data: HeatmapDataPoint[],
  xLabels: string[],
  yLabels: string[],
): HeatmapCell[] => {
  const xIndex = new Map(xLabels.map((label, i) => [label, i]))
  const yIndex = new Map(yLabels.map((label, i) => [label, i]))

  return data.flatMap((point) => {
    const x = xIndex.get(point.x)
    const y = yIndex.get(point.y)
    if (x === undefined || y === undefined || !Number.isFinite(point.value)) return []
    return [{ value: [x, y, point.value as number], point }]
  })
}

/** ช่วง min–max ของแถบสี: ใช้ค่าที่กำหนดมาก่อน ไม่งั้นคำนวณจากข้อมูล
 *  (เริ่มที่ 0 เว้นแต่มีค่าติดลบ) */
export const resolveRange = (
  values: number[],
  min?: number,
  max?: number,
): { min: number; max: number } => {
  const resolvedMin = min ?? values.reduce((m, v) => Math.min(m, v), 0)
  const resolvedMax = max ?? values.reduce((m, v) => Math.max(m, v), resolvedMin)
  // visualMap ที่ min === max ไล่สีไม่ได้
  return { min: resolvedMin, max: resolvedMax > resolvedMin ? resolvedMax : resolvedMin + 1 }
}

const hexToRgb = (hex: string): [number, number, number] | null => {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim())
  if (!match) return null
  const full = match[1].length === 3 ? [...match[1]].map((c) => c + c).join('') : match[1]
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number]
}

/** สีของช่องแบบ continuous ที่ตำแหน่ง `ratio` (0–1) บนแถบสี */
export const interpolateColor = (colors: string[], ratio: number): string => {
  if (colors.length === 1) return colors[0]
  const position = Math.min(Math.max(ratio, 0), 1) * (colors.length - 1)
  const index = Math.min(Math.floor(position), colors.length - 2)
  const from = hexToRgb(colors[index])
  const to = hexToRgb(colors[index + 1])
  if (!from || !to) return colors[index]
  const t = position - index
  return `#${from
    .map((c, i) => Math.round(c + (to[i] - c) * t).toString(16).padStart(2, '0'))
    .join('')}`
}

export const findPiece = (pieces: HeatmapPiece[], value: number): HeatmapPiece | undefined =>
  pieces.find(
    (p) =>
      (p.gt === undefined || value > p.gt) &&
      (p.gte === undefined || value >= p.gte) &&
      (p.lt === undefined || value < p.lt) &&
      (p.lte === undefined || value <= p.lte),
  )

/** เลือกสีตัวเลขในช่องให้อ่านออก: พื้นสว่าง → ตัวหนังสือเข้ม, พื้นมืด → ขาว */
export const readableTextColor = (background: string): string => {
  const rgb = hexToRgb(background)
  if (!rgb) return '#ffffff'
  const [r, g, b] = rgb
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55 ? '#0d0d0d' : '#ffffff'
}
