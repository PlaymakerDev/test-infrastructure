"use client"
import React, { useMemo, useState } from 'react'
import ReactECharts from 'echarts-for-react'
import { format } from 'echarts'
import {
  findPiece,
  interpolateColor,
  readableTextColor,
  resolveRange,
  toHeatmapCells,
  type HeatmapDataPoint,
  type HeatmapPiece,
} from './heatmapUtils'

export type { HeatmapDataPoint, HeatmapPiece } from './heatmapUtils'

// ── Types ─────────────────────────────────────────────────────────────────────

export interface HeatmapChartProps {
  /** ต่อท้าย className ของการ์ดนอกสุด */
  cardClassName?: string
  /** ชื่อหัวข้อ */
  title?: string
  /** ขนาด font ของ title (px) */
  titleSize?: number
  /** คำอธิบายใต้ title */
  subtitle?: string
  /** icon แสดงด้านซ้ายของ title */
  icon?: React.ReactNode
  /** ห่อ icon ในวงกลม yellow tint (default `true`) */
  iconCircle?: boolean
  /** หมวดบนแกน X (ซ้าย → ขวา) ห้ามซ้ำกัน */
  xLabels: string[]
  /** หมวดบนแกน Y (บน → ล่าง) ห้ามซ้ำกัน */
  yLabels: string[]
  /** ค่าของแต่ละช่อง — ช่องที่ไม่ส่งมาจะเว้นว่าง */
  data: HeatmapDataPoint[]

  // ── Color scale ───────────────────────────────────────────────────────────
  /** ไล่สีจากค่าน้อย → มาก (hex เท่านั้น) ใช้เมื่อไม่ได้ส่ง `pieces` */
  colors?: string[]
  /** ค่าต่ำสุดของแถบสี (default 0 หรือค่าติดลบต่ำสุดในข้อมูล) */
  min?: number
  /** ค่าสูงสุดของแถบสี (default ค่าสูงสุดในข้อมูล) */
  max?: number
  /** แบ่งสีเป็นช่วง (discrete) แทนการไล่สีต่อเนื่อง */
  pieces?: HeatmapPiece[]
  /** แสดงแถบสี/legend ใต้กราฟ (default `true`) */
  showVisualMap?: boolean

  // ── Display ───────────────────────────────────────────────────────────────
  /** แสดงตัวเลขในช่อง (default `true`) — ปิดเมื่อช่องถี่มาก */
  showValueLabel?: boolean
  /** หน่วยต่อท้ายค่าใน tooltip เช่น "คัน" */
  tooltipUnit?: string
  /** ความสูง chart (default 320) */
  height?: number

  // ── Period tabs ───────────────────────────────────────────────────────────
  /** ตัวเลือก tab period — ถ้าไม่ส่งจะไม่แสดง tab */
  periods?: string[]
  /** period ที่ active เริ่มต้น (ใช้ตอน mount ครั้งแรกเท่านั้น) */
  defaultPeriod?: string
  /** period ที่ active แบบ controlled */
  activePeriod?: string
  /** callback เมื่อเปลี่ยน period */
  onPeriodChange?: (period: string) => void

  // ── Theme overrides / slots ───────────────────────────────────────────────
  /** สี title + icon accent (default `#FCD116`) */
  accentColor?: string
  /** สีพื้นหลังการ์ด (default `#00000080`) */
  cardBackground?: string
  /** สีขอบการ์ด (default `#1f2d3d`) */
  cardBorderColor?: string
  /** Content ใต้ title ก่อนกราฟ */
  headerExtra?: React.ReactNode
  /** Content ใต้กราฟ ภายในการ์ด */
  footer?: React.ReactNode
}

/** ชุดสีเดียวกับ visualMap ของแผนที่ใน smart-search (เข้ม → เหลืองแบรนด์) */
const DEFAULT_COLORS = ['#7a6717', '#b89a20', '#FCD116']

// ── Component ─────────────────────────────────────────────────────────────────

const HeatmapChart: React.FC<HeatmapChartProps> = ({
  cardClassName = '',
  title,
  titleSize = 16,
  subtitle,
  icon,
  iconCircle = true,
  xLabels,
  yLabels,
  data,
  colors = DEFAULT_COLORS,
  min,
  max,
  pieces,
  showVisualMap = true,
  showValueLabel = true,
  tooltipUnit,
  height = 320,
  periods,
  defaultPeriod,
  activePeriod: controlledActivePeriod,
  onPeriodChange,
  accentColor = '#FCD116',
  cardBackground = '#00000080',
  cardBorderColor = '#1f2d3d',
  headerExtra,
  footer,
}) => {
  const [internalActivePeriod, setInternalActivePeriod] = useState(defaultPeriod ?? periods?.[0] ?? '')
  const activePeriod = controlledActivePeriod ?? internalActivePeriod

  const handlePeriod = (p: string) => {
    if (controlledActivePeriod === undefined) setInternalActivePeriod(p)
    onPeriodChange?.(p)
  }

  const option = useMemo(() => {
    const cells = toHeatmapCells(data, xLabels, yLabels)
    const range = resolveRange(cells.map((c) => c.value[2]), min, max)

    const cellColor = (value: number) =>
      pieces
        ? findPiece(pieces, value)?.color
        : interpolateColor(colors, (value - range.min) / (range.max - range.min))

    // ความกว้างโดยประมาณของตัวเลขที่ยาวที่สุด (ตัวเลข 12px ≈ 7px ต่อหลัก)
    const widestLabel = cells.reduce((m, c) => Math.max(m, c.value[2].toLocaleString().length), 0) * 7

    const categoryAxis = {
      type: 'category',
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: '#ffffff', fontSize: 12, hideOverlap: true },
      splitLine: { show: false },
    }

    const visualMapBase = {
      show: showVisualMap,
      orient: 'horizontal',
      left: 'center',
      bottom: 0,
      textStyle: { color: '#8a9ab5', fontSize: 12 },
    }

    return {
      backgroundColor: 'transparent',
      grid: { top: 8, right: 8, bottom: showVisualMap ? 56 : 8, left: 8, containLabel: true },
      xAxis: { ...categoryAxis, data: xLabels },
      // `inverse` — แถวแรกอยู่บนสุด อ่านจากบนลงล่างเหมือนตาราง
      yAxis: { ...categoryAxis, data: yLabels, inverse: true },
      visualMap: pieces
        ? { ...visualMapBase, type: 'piecewise', pieces, itemWidth: 12, itemHeight: 12 }
        : {
          ...visualMapBase,
          type: 'continuous',
          min: range.min,
          max: range.max,
          calculable: true,
          inRange: { color: colors },
          itemWidth: 12,
          itemHeight: 160,
        },
      tooltip: {
        trigger: 'item',
        // Render in <body> so the card never clips it; the class lets
        // custom.css force the app font (same as LineChart / PieChart).
        appendToBody: true,
        // จอแคบ: ไม่ให้ tooltip ล้นออกนอกกราฟ
        confine: true,
        className: 'echarts-tooltip',
        backgroundColor: '#1e2533',
        borderColor: '#2e3a4e',
        borderWidth: 1,
        padding: [10, 16],
        textStyle: { color: '#ffffff', fontSize: 12 },
        formatter: (p: { color: string; data: { value: [number, number, number]; point: HeatmapDataPoint } }) => {
          const { point, value } = p.data
          const header = point.tooltipLabel ?? `${point.y} · ${point.x}`
          return `<div style="display:flex;align-items:center;gap:8px">
            <span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${p.color}"></span>
            <span>${format.encodeHTML(header)}</span>
            <span style="font-weight:700;margin-left:8px">${value[2].toLocaleString()}${tooltipUnit ? ` ${format.encodeHTML(tooltipUnit)}` : ''}</span>
          </div>`
        },
      },
      series: [
        {
          type: 'heatmap',
          data: cells.map((cell) => ({
            ...cell,
            label: { color: readableTextColor(cellColor(cell.value[2]) ?? '') },
          })),
          label: {
            show: showValueLabel,
            fontSize: 12,
            formatter: (p: { data: { value: [number, number, number] } }) => p.data.value[2].toLocaleString(),
          },
          // จอแคบ: ถ้าช่องใส่ตัวเลขที่ยาวที่สุดไม่ได้ ซ่อนทุกช่องพร้อมกัน
          // (ไม่ให้เหลือเฉพาะเลขสั้นบางช่อง) — ยังดูค่าได้จาก tooltip
          labelLayout: ({ rect }: { rect: { width: number } }) =>
            widestLabel + 4 > rect.width ? { fontSize: 0 } : {},
          // ช่องว่างระหว่าง cell
          itemStyle: { borderColor: '#191919', borderWidth: 2, borderRadius: 3 },
          emphasis: { itemStyle: { borderColor: '#ffffff' } },
        },
      ],
    }
  }, [data, xLabels, yLabels, colors, min, max, pieces, showVisualMap, showValueLabel, tooltipUnit])

  return (
    <div
      className={`relative rounded-2xl pt-5 px-5 pb-4 w-full overflow-hidden ${cardClassName}`.trim()}
      style={{ background: cardBackground, border: `1px solid ${cardBorderColor}` }}
    >
      {/* Header */}
      {(title || subtitle || icon || periods?.length) && (
        <div className='relative flex items-start justify-between mb-4 flex-wrap gap-3'>
          <div className='flex items-center gap-3'>
            {icon && (
              iconCircle ? (
                <div
                  className='flex items-center justify-center w-9 h-9 rounded-full shrink-0'
                  style={{ background: 'rgba(234,179,8,0.15)', color: accentColor }}
                >
                  {icon}
                </div>
              ) : (
                <div className='shrink-0' style={{ color: accentColor }}>
                  {icon}
                </div>
              )
            )}
            <div>
              {title && (
                <h2 className='leading-tight' style={{ color: accentColor, fontSize: titleSize, fontWeight: 400 }}>
                  {title}
                </h2>
              )}
              {subtitle && <p className='fs-12' style={{ color: '#8a9ab5' }}>{subtitle}</p>}
            </div>
          </div>

          {/* Period tabs */}
          {periods && periods.length > 0 && (
            <div className='flex gap-1 rounded-full p-1 fs-12' style={{ background: '#A2A2A233' }}>
              {periods.map((p) => (
                <button
                  key={p}
                  type='button'
                  onClick={() => handlePeriod(p)}
                  className='px-4 py-1 rounded-full transition-colors cursor-pointer'
                  style={
                    activePeriod === p
                      ? { background: '#0d0d0d', color: '#eab308', fontWeight: 600 }
                      : { color: '#c9b97a' }
                  }
                >
                  {p}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {headerExtra && <div className='relative mb-4'>{headerExtra}</div>}

      <ReactECharts
        option={option}
        style={{ height }}
        notMerge
        opts={{ renderer: 'svg' }}
      />

      {footer && <div className='relative mt-3'>{footer}</div>}
    </div>
  )
}

export default React.memo(HeatmapChart)
