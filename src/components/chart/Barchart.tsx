"use client"
import React, { useMemo, useState } from 'react'
import ReactECharts from 'echarts-for-react'

// ── Types ─────────────────────────────────────────────────────────────────────

export interface BarConfig {
  /** key ที่ตรงกับ field ใน data */
  dataKey: string
  /** สีของ bar */
  color: string
  /** ชื่อที่แสดงใน tooltip */
  label: string
}

/** A per-category color override for one bar value — use instead of a plain
 *  number when each row needs its own color (a ranked/leaderboard list)
 *  rather than one color per series. Falls back to the owning `BarConfig`'s
 *  `color` when `color` is omitted here. */
export interface BarChartColoredValue {
  value: number
  color?: string
  /** Text printed above this one bar (e.g. pointing out the peak hour:
   *  "58 ครั้ง"), in the bar's color. */
  label?: string
}

export interface BarChartDataPoint {
  /** ชื่อบน X-axis รองรับ 2 บรรทัด โดยใช้ \n เช่น "จ.\n27/03" */
  label: string
  /** ข้อความหัว tooltip (option) — ใส่ field `tooltipLabel` ในจุดข้อมูลเพื่อ
   *  แทน label เช่นเวลาที่ซ้ำกันข้ามวันให้ระบุวันที่เต็มได้
   *  ("29 มิ.ย. 2569 19:00"). อ่านผ่าน index signature; default = label.
   *
   *  ค่า `'-'` ของแท่ง = ยังไม่มีข้อมูล (ไม่วาดแท่ง และไม่ขึ้นใน tooltip) เช่น
   *  ชั่วโมงที่ยังมาไม่ถึงของวันนี้ */
  [key: string]: string | number | BarChartColoredValue
}

export interface BarChartStat {
  /** ตัวเลขสรุปแสดงด้านบนกราฟ */
  value: number | string
  /** คำอธิบายใต้ตัวเลข */
  label: string
  /** สีจุดและ label */
  color: string
}

export interface BarChartProps {
  /** ต่อท้าย className ของการ์ดนอกสุด (เช่น 'h-full' ให้เท่ากันในแถว grid) —
   *  เพิ่มเข้าไปหลัง base class `relative rounded-2xl pt-5 px-5 pb-1 w-full
   *  overflow-hidden` ไม่ได้ไปแทนที่ */
  cardClassName?: string
  /** ชื่อหัวข้อ */
  title?: string
  /** ขนาด font ของ title (px) */
  titleSize?: number
  /** คำอธิบายใต้ title */
  subtitle?: string
  /** ขนาด font ของ subtitle (px) */
  subtitleSize?: number
  /** icon แสดงด้านซ้ายของ title */
  icon?: React.ReactNode
  /** ข้อมูลกราฟ */
  data: BarChartDataPoint[]
  /** กำหนด bar แต่ละชุด */
  bars: BarConfig[]
  /** สรุปตัวเลขแสดงเหนือกราฟ */
  stats?: BarChartStat[]
  /** ตัวเลือก tab period — ถ้าไม่ส่งจะไม่แสดง tab */
  periods?: string[]
  /** period ที่ active เริ่มต้น (ใช้ตอน mount ครั้งแรกเท่านั้น — ถ้าต้องคุมค่าจาก
   *  parent ตลอด อายุ component ให้ใช้ `activePeriod` แทน) */
  defaultPeriod?: string
  /** period ที่ active แบบ controlled — ส่ง state ของฝั่ง parent เข้ามาเพื่อให้
   *  tab ที่เลือกไว้ไม่รีเซ็ตกลับไปที่ `defaultPeriod` เวลา component ตัวนี้ถูก
   *  unmount/remount ระหว่างรอ fetch (เช่น parent สลับไปโชว์ Skeleton ระหว่าง
   *  isLoading แล้วสลับกลับมา — internal state ที่ seed จาก defaultPeriod ตอน
   *  mount จะหายไปพร้อม unmount). ถ้าไม่ส่งจะ fallback ไปใช้ internal state เดิม */
  activePeriod?: string
  /** callback เมื่อเปลี่ยน period */
  onPeriodChange?: (period: string) => void
  /** ความสูง chart (default 280) */
  height?: number
  /** กำหนด ticks บน Y-axis */
  yAxisTicks?: number[]
  /** domain ของ Y-axis */
  yAxisDomain?: [number | 'auto', number | 'auto']
  /** หมุน label แกน X (องศา) — default 0 (ไม่หมุน). ใช้กับ label ยาว/หนาแน่น */
  xAxisLabelRotate?: number
  /** ขนาดตัวอักษรของ label แกน X (px) — default 11 */
  xAxisLabelFontSize?: number
  /** ระยะห่างบรรทัดของ label แกน X (px) */
  xAxisLabelLineHeight?: number
  /** สีข้อความของ label แกน X */
  xAxisLabelColor?: string
  /** ฟอนต์ของ label แกน X */
  xAxisLabelFontFamily?: string
  /** ความกว้างพื้นที่ label แกน X (px) */
  xAxisLabelWidth?: number
  /** จำกัดความกว้าง label แกน X (px) แล้วตัดด้วย … (ข้อความเต็มโชว์ใน tooltip) — default ไม่จำกัด */
  xAxisLabelMaxWidth?: number
  /** ระยะห่างของ label แกน X (vertical layout) — `0` = โชว์ทุก label (ไม่ซ่อนตัวที่ชน)
   *  ใช้กับหมวดหมู่จำนวนน้อยที่ต้องเห็นครบทุกชื่อ; ไม่ส่ง = ECharts เลือกเอง (เดิม) */
  xAxisLabelInterval?: number

  // ── Theme overrides (optional — defaults preserve original look) ──────────
  /** สี title + icon accent (default `#FCD116`) */
  accentColor?: string
  /** สีพื้นหลังการ์ด (default `#00000080`) */
  cardBackground?: string
  /** สีขอบการ์ด (default `#1f2d3d`) */
  cardBorderColor?: string
  /** แสดง golden glow ที่มุมบน 2 มุม (default `false`) */
  showGlow?: boolean
  /** ห่อ icon ในวงกลม yellow tint (default `true`) */
  iconCircle?: boolean
  /** รูปแบบการแสดงผล bar: solid = สีทึบ, gradient = ไล่สีจากบนลงล่าง (default `'solid'`) */
  barFill?: 'solid' | 'gradient'
  /** คำอธิบายบรรทัดที่ 3 ใต้ subtitle เช่น "ข้อมูล 7 วันล่าสุด" */
  /** Optional content rendered inside the card, below the chart. Useful for
   *  putting an average/summary footer inside the same border as the chart. */
  footer?: React.ReactNode
  /** Optional content under the title (before `stats`) — e.g. a row of
   *  summary chips. */
  headerExtra?: React.ReactNode
  /** When `true`, all bar series share the same stack group — each X column
   *  becomes a single stacked bar instead of N side-by-side bars. */
  stacked?: boolean
  /** When `true`, the tooltip appends a "(X%)" suffix per row, computed as
   *  the row's share of the column total. Pairs well with `stacked` mode. */
  tooltipShowPercent?: boolean
  /** Optional unit suffix shown after each value in the tooltip (e.g. "คัน"). */
  tooltipUnit?: string
  /** X-axis zoom/pan (mouse wheel + bottom slider) for dense category data —
   *  e.g. an hourly report spanning many days (traffic-lighting summary,
   *  2026-08-17). The initial view shows the LAST `initialWindow` columns
   *  (default 48) with the slider available to pan back. Off by default so
   *  existing charts are untouched. */
  dataZoom?: boolean | { initialWindow?: number }
  /** ECharts `grid.containLabel` — reserves space so long first/last axis
   *  labels aren't clipped at the card edge ("10 ส.ค." losing its "1").
   *  Opt-in to avoid shifting existing charts' plot area. */
  xAxisContainLabel?: boolean

  // ── Horizontal (ranked/leaderboard) mode ────────────────────────────────
  /** `'vertical'` (default) draws bars exactly as before. `'horizontal'`
   *  swaps the axes (category down the left, value along the bottom) and
   *  adds a full-scale background track (`showBackground`) + an in-bar value
   *  label — the ranked-comparison look (e.g. "per-camera today" lists).
   *  When horizontal, every `xAxisLabel*` prop (fontSize/color/lineHeight/
   *  fontFamily/width/maxWidth) controls the CATEGORY axis label instead
   *  (it becomes the Y axis) — reusing the names rather than adding a
   *  parallel set. `yAxisTicks`/`yAxisDomain` likewise control the VALUE
   *  axis, which becomes the X axis. */
  layout?: 'vertical' | 'horizontal'
  /** Left gutter (px) reserved for the category axis labels — only applies
   *  when `layout='horizontal'` (default 120). */
  categoryAxisWidth?: number
}

// ── Component ─────────────────────────────────────────────────────────────────

const BarChart: React.FC<BarChartProps> = ({
  title,
  titleSize = 16,
  cardClassName = '',
  subtitle,
  subtitleSize = 'var(--fs-12)',
  icon,
  data,
  bars,
  stats,
  periods,
  defaultPeriod,
  activePeriod: controlledActivePeriod,
  onPeriodChange,
  height = 280,
  yAxisTicks,
  yAxisDomain = [0, 'auto'],
  xAxisLabelRotate = 0,
  xAxisLabelFontSize = 'var(--fs-12)',
  xAxisLabelLineHeight = 16,
  xAxisLabelColor = '#ffffff',
  xAxisLabelFontFamily,
  xAxisLabelWidth,
  xAxisLabelMaxWidth,
  xAxisLabelInterval,
  accentColor = '#FCD116',
  cardBackground = '#00000080',
  cardBorderColor = '#1f2d3d',
  showGlow = false,
  iconCircle = true,
  barFill = 'solid',
  footer,
  headerExtra,
  stacked = false,
  tooltipShowPercent = false,
  tooltipUnit,
  dataZoom = false,
  xAxisContainLabel = false,
  layout = 'vertical',
  categoryAxisWidth = 120,
}) => {
  const [internalActivePeriod, setInternalActivePeriod] = useState(defaultPeriod ?? periods?.[0] ?? '')
  const activePeriod = controlledActivePeriod ?? internalActivePeriod

  const handlePeriod = (p: string) => {
    if (controlledActivePeriod === undefined) setInternalActivePeriod(p)
    onPeriodChange?.(p)
  }

  const option = useMemo(() => {
    const yMin = yAxisTicks ? yAxisTicks[0] : yAxisDomain[0] === 'auto' ? undefined : yAxisDomain[0]
    const yMax = yAxisTicks ? yAxisTicks[yAxisTicks.length - 1] : yAxisDomain[1] === 'auto' ? undefined : yAxisDomain[1]
    const yInterval = yAxisTicks && yAxisTicks.length >= 2 ? yAxisTicks[1] - yAxisTicks[0] : undefined

    const truncate = typeof xAxisLabelMaxWidth === 'number'

    const zoomEnabled = dataZoom === true || typeof dataZoom === 'object'
    const zoomWindow = (typeof dataZoom === 'object' ? dataZoom.initialWindow : undefined) ?? 48
    // Initial view = the LAST `zoomWindow` columns (most recent data first);
    // 0 when everything already fits.
    const zoomStart = data.length > zoomWindow ? (1 - zoomWindow / data.length) * 100 : 0

    // Rotated labels need more vertical room than the default 44 — near
    // vertical (≥60°) needs the full truncated label length. When
    // `containLabel` is on, ECharts reserves the label space ITSELF — adding
    // the manual lane on top double-reserved it and left a dead band between
    // the labels and the zoom slider (bars lost ~40px of height,
    // reported 2026-08-17). The zoom slider still needs its own lane in both
    // modes (it renders outside the grid, pinned to the card bottom).
    const labelLane = xAxisLabelRotate >= 60 ? 100 : xAxisLabelRotate ? 80 : 44

    const isHorizontal = layout === 'horizontal'

    // The category axis label — driven by the same `xAxisLabel*` props in
    // both orientations (see the `layout` doc comment on why they're shared
    // rather than duplicated per-axis).
    const categoryAxisLabel = {
      color: xAxisLabelColor,
      fontSize: xAxisLabelFontSize,
      lineHeight: xAxisLabelLineHeight,
      ...(xAxisLabelFontFamily ? { fontFamily: xAxisLabelFontFamily } : {}),
      ...(typeof xAxisLabelWidth === 'number' ? { width: xAxisLabelWidth } : {}),
      ...(truncate ? { width: xAxisLabelMaxWidth, overflow: 'truncate' } : {}),
    }

    return {
      backgroundColor: 'transparent',
      grid: isHorizontal
        ? { top: 16, right: 24, bottom: 30, left: categoryAxisWidth, containLabel: false }
        : {
          top: 16,
          right: 8,
          bottom: (xAxisContainLabel ? 6 : labelLane) + (zoomEnabled ? 30 : 0),
          left: 40,
          containLabel: xAxisContainLabel,
        },
      ...(zoomEnabled
        ? {
          dataZoom: [
            { type: 'inside', start: zoomStart, end: 100 },
            {
              type: 'slider',
              start: zoomStart,
              end: 100,
              bottom: 6,
              height: 18,
              borderColor: '#2e3a4e',
              backgroundColor: '#00000040',
              fillerColor: 'rgba(252,209,22,0.15)',
              handleStyle: { color: '#FCD116' },
              moveHandleStyle: { color: '#FCD116' },
              textStyle: { color: '#FFFFFF80', fontSize: 10 },
              brushSelect: false,
            },
          ],
        }
        : {}),
      xAxis: isHorizontal
        ? {
          type: 'value',
          min: yMin,
          max: yMax,
          ...(yInterval ? { interval: yInterval } : {}),
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: { color: '#ffffff', fontSize: "var(--fs-12)" },
          splitLine: { lineStyle: { color: '#1f2d3d', type: 'solid' } },
        }
        : {
          type: 'category',
          data: data.map((d) => d.label),
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: {
            ...categoryAxisLabel,
            align: 'center',
            // Force every label only when rotated (rotation is how we fit many
            // labels); otherwise let ECharts auto-thin so dense time labels don't
            // overlap into an unreadable blur. `hideOverlap` is the safety net.
            interval: xAxisLabelInterval ?? (xAxisLabelRotate ? 0 : 'auto'),
            hideOverlap: xAxisLabelInterval === undefined,
            ...(xAxisLabelRotate ? { rotate: xAxisLabelRotate } : {}),
          },
          splitLine: { show: false },
        },
      yAxis: isHorizontal
        ? {
          type: 'category',
          // Keep the first data row on top, reading top-to-bottom like the
          // source list, instead of ECharts' default bottom-up category order.
          inverse: true,
          data: data.map((d) => d.label),
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: categoryAxisLabel,
          splitLine: { show: false },
        }
        : {
          type: 'value',
          min: yMin,
          max: yMax,
          ...(yInterval ? { interval: yInterval } : {}),
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: { color: '#ffffff', fontSize: "var(--fs-12)" },
          splitLine: { lineStyle: { color: '#1f2d3d', type: 'solid' } },
        },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#1e2533',
        borderColor: '#2e3a4e',
        borderWidth: 1,
        padding: [10, 16],
        textStyle: { color: '#ffffff', fontSize: "var(--fs-12)" },
        formatter: (
          params: { seriesIndex: number; value: number; seriesName: string; axisValue?: string; dataIndex?: number }[]
        ) => {
          // Header — prefer the data point's `tooltipLabel` (e.g. a full date so
          // repeated times across days are distinguishable), else the category
          // value (axisValue = full data value, not the truncated axis label).
          const dp = data[params[0]?.dataIndex ?? -1]
          const headerText = (dp?.tooltipLabel as string | undefined) ?? params[0]?.axisValue
          const header = headerText
            ? `<div style="color:#fff;font-size:13px;font-weight:600;margin-bottom:6px;max-width:260px;white-space:normal;line-height:1.4">${headerText}</div>`
            : ''
          // For "(X%)" suffix, percent base = sum of all series at this column.
          const total = tooltipShowPercent
            ? params.reduce((s, p) => s + Number(p.value || 0), 0)
            : 0
          const rows = params
            .map((p) => {
              const cfg = bars[p.seriesIndex]
              const value = Number(p.value)
              // '-' = no data yet for this column (see `BarChartDataPoint`).
              if (!Number.isFinite(value)) return ''
              // Per-row color override (see `BarChartColoredValue`) wins over
              // the series' own color — everything else about the row
              // (label, unit, %) stays series-driven as before.
              const rawPoint = cfg ? dp?.[cfg.dataKey] : undefined
              const color =
                (rawPoint && typeof rawPoint === 'object' ? rawPoint.color : undefined) ?? cfg?.color
              const pct =
                tooltipShowPercent && total > 0
                  ? ` <span style="color:rgba(255,255,255,0.5)">(${((value / total) * 100).toFixed(1)}%)</span>`
                  : ''
              return `<div style="display:flex;justify-content:space-between;gap:24px">
                <span style="color:${color};display:inline-flex;align-items:center;gap:6px;">
                  <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${color};"></span>
                  ${cfg?.label ?? p.seriesName}
                </span>
                <span style="color:#fff;font-weight:700">${value.toLocaleString()}${tooltipUnit ? ` ${tooltipUnit}` : ''}${pct}</span>
              </div>`
            })
            .join('')
          return rows ? header + rows : ''
        },
      },
      series: bars.map((bar, idx) => ({
        name: bar.label,
        type: 'bar',
        // Sharing a `stack` group glues all series into one bar per column.
        // Only the last (top) series gets a top border-radius; the rest stay
        // square so segments meet cleanly.
        stack: stacked ? 'total' : undefined,
        data: data.map((d) => {
          const raw = d[bar.dataKey]
          // Per-row color override — see `BarChartColoredValue`. Plain
          // numbers (every existing consumer) pass through unchanged.
          if (raw && typeof raw === 'object') {
            return {
              value: raw.value,
              itemStyle: { color: raw.color ?? bar.color },
              ...(raw.label
                ? {
                  label: {
                    show: true,
                    position: isHorizontal ? 'right' : 'top',
                    formatter: raw.label,
                    color: raw.color ?? bar.color,
                    fontSize: xAxisLabelFontSize,
                  },
                }
                : {}),
            }
          }
          return raw ?? 0
        }),
        itemStyle: {
          color: barFill === 'gradient'
            ? {
              type: 'linear',
              x: 0, y: 0, x2: 0, y2: 1,
              colorStops: [
                { offset: 0, color: bar.color },
                { offset: 1, color: `${bar.color}22` },
              ],
            }
            : bar.color,
          borderRadius: stacked
            ? idx === bars.length - 1
              ? (isHorizontal ? [0, 3, 3, 0] : [3, 3, 0, 0])
              : [0, 0, 0, 0]
            : (isHorizontal ? [0, 3, 3, 0] : [3, 3, 0, 0]),
        },
        barMaxWidth: 32,
        barGap: '20%',
        // Ranked/leaderboard look: a full-scale track behind the bar plus the
        // value printed inside its end — see the `layout` doc comment.
        ...(isHorizontal
          ? {
            showBackground: true,
            backgroundStyle: { color: 'rgba(255,255,255,0.08)', borderRadius: [0, 3, 3, 0] },
            label: {
              show: true,
              position: 'insideRight',
              color: '#0d0d0d',
              fontWeight: 700,
              fontSize: "var(--fs-12)",
              formatter: (p: { value: number }) => Number(p.value).toLocaleString(),
            },
          }
          : {}),
      })),
    }
  }, [data, bars, yAxisTicks, yAxisDomain, barFill, stacked, tooltipShowPercent, tooltipUnit, xAxisLabelRotate, xAxisLabelFontSize, xAxisLabelLineHeight, xAxisLabelColor, xAxisLabelFontFamily, xAxisLabelWidth, xAxisLabelMaxWidth, dataZoom, xAxisContainLabel, layout, categoryAxisWidth, xAxisLabelInterval])

  return (
    <div
      className={`relative rounded-2xl pt-5 px-5 pb-4 w-full overflow-hidden ${cardClassName}`.trim()}
      style={{ background: cardBackground, border: `1px solid ${cardBorderColor}` }}
    >
      {showGlow && (
        <>
          {/* Golden glow top-left */}
          <div
            className='pointer-events-none absolute -top-16 -left-16 w-96 h-72'
            style={{ background: 'radial-gradient(ellipse at top left, rgba(234,179,8,0.25) 0%, transparent 70%)' }}
          />
          {/* Golden glow top-right */}
          <div
            className='pointer-events-none absolute -top-16 -right-16 w-96 h-72'
            style={{ background: 'radial-gradient(ellipse at top right, rgba(234,179,8,0.2) 0%, transparent 70%)' }}
          />
        </>
      )}

      {/* Header */}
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
            <h2 className='leading-tight' style={{ color: accentColor, fontSize: titleSize, fontWeight: 400 }}>
              {title}
            </h2>
            {subtitle && (
              <p style={{ color: '#8a9ab5', fontSize: subtitleSize }}>{subtitle}</p>
            )}
          </div>
        </div>

        {/* Period tabs */}
        {periods && periods.length > 0 && (
          <div
            className='flex gap-1 rounded-full p-1 fs-12'
            style={{ background: '#A2A2A233' }}
          >
            {periods.map((p) => (
              <button
                key={p}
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

      {headerExtra && <div className='relative mb-4'>{headerExtra}</div>}

      {/* Stats summary — same layout as LineChart for visual consistency */}
      {stats && stats.length > 0 && (
        <div className='relative flex gap-8 mb-4 flex-wrap'>
          {stats.map((stat, i) => (
            <div key={i} className='flex items-start gap-2'>
              <span
                className='w-3 h-3 rounded-full mt-1.5 shrink-0'
                style={{ background: stat.color }}
              />
              <div>
                {/* fs-22 = 24px on a desktop — text-2xl on a <p> lost to the site's unlayered
                    `p { font-size }` and showed 16px (2026-11-19). */}
                <p className='fs-22 font-bold text-white leading-tight'>
                  {typeof stat.value === 'number' ? stat.value.toLocaleString() : stat.value}
                </p>
                <p className='fs-12 mt-0.5' style={{ color: stat.color }}>{stat.label}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ECharts */}
      <div className='relative'>
        <ReactECharts
          option={option}
          style={{ height }}
          notMerge
          opts={{ renderer: 'svg' }}
        />
      </div>

      {/* Optional footer — renders inside the same card border as the chart.
        * `mb-3` adds breathing room below the footer so it doesn't hug the
        * card's bottom edge. */}
      {footer && <div className='relative mt-3 mb-3'>{footer}</div>}
    </div>
  )
}

export default React.memo(BarChart)
