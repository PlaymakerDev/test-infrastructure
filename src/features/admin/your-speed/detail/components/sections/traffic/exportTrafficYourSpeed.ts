// นำออกเอกสารของแท็บสถิติการจราจร (Your Speed) — PDF = รายงานทั้งแท็บ (การ์ด, กราฟ, เมทริกซ์,
// การกระจายความเร็ว, ชั่วโมงเร่งด่วน, ตาราง) / Excel = ตารางรายชั่วโมง
// คอลัมน์ตารางชุดเดียวกับตารางบนหน้า แต่เรียงตามเวลา 00:00 → 23:00 แบบรายงาน

import type { PdfReportBlock } from '@/utils/export/pdf'
import { fmtNumber } from '@/utils/formatNumber'
import type { YourSpeedTrafficHour } from '@/types/your-speed'
import {
  DENSITY_SLOT_HOURS,
  densityLevelOf,
  hourLabel,
  hourRange,
  PHF_RANGE,
  RISK_LEVELS,
  riskOf,
  type MainDirection,
  type Movement,
  type PeakResult,
  type SpeedBandResult,
  type SpeedPeriodResult,
  type TrafficSummary,
} from '../../../data/traffic'

export interface TrafficExportInput {
  /** "20 เม.ย. 2569" */
  dateLabel: string
  /** "สป.2001 ตู้ที่ 1 กม.11+750" */
  installPoint: string
  hours: YourSpeedTrafficHour[]
  directions: MainDirection[]
  speedLimit: number
  summary: TrafficSummary
  movements: Movement[]
  matrix: (number | null)[][]
  bands: SpeedBandResult[]
  overCount: number
  overShare: number
  periods: SpeedPeriodResult[]
  peaks: PeakResult[]
  speedReduction: number
}

const FILENAME = 'YourSpeed_Traffic_Statistics'
const TITLE = 'รายงานสถิติการจราจร ระบบแสดงความเร็วยานพาหนะ (Your Speed)'

interface Column {
  header: string
  /** ความกว้างคอลัมน์ Excel (ตัวอักษร) */
  width: number
  /** ความกว้างคอลัมน์ PDF (% ของตาราง) */
  widthPct: number
  align?: 'left' | 'center' | 'right'
  value: (hour: YourSpeedTrafficHour) => string | number
}

const fixed1 = (n: number | null) => (n === null ? '-' : n.toFixed(1))
/** "ตะวันออก → ตะวันตก" — ฟอนต์ไทยของ PDF ไม่มีลูกศร (ออกมาเป็น ’) จึงใช้คำว่า "ไป" */
const direction = (dir: MainDirection | undefined, joiner: string) => (dir ? `${dir.from} ${joiner} ${dir.to}` : '-')

/** คอลัมน์ตารางรายชั่วโมง — หัวคอลัมน์และรูปแบบตัวเลขเดียวกับตารางบนหน้า */
const hourColumns = (input: TrafficExportInput, joiner: '→' | 'ไป'): Column[] => [
  { header: 'วันที่และเวลา', width: 22, widthPct: 13, align: 'left', value: (h) => `${input.dateLabel} ${hourLabel(h.hour)} น.` },
  { header: direction(input.directions[0], joiner), width: 20, widthPct: 10, value: (h) => fmtNumber(h.mainByDir[0] ?? 0) },
  { header: direction(input.directions[1], joiner), width: 20, widthPct: 10, value: (h) => fmtNumber(h.mainByDir[1] ?? 0) },
  { header: 'รวมยานพาหนะสายหลัก (คัน)', width: 16, widthPct: 10, value: (h) => fmtNumber(h.main) },
  { header: 'ยานพาหนะสายรอง (คัน)', width: 16, widthPct: 9, value: (h) => fmtNumber(h.minor) },
  { header: 'ความเร็วเฉลี่ย / สูงสุด (กม./ชม.)', width: 20, widthPct: 12, value: (h) => `${h.avgSpeed.toFixed(1)} / ${h.maxSpeed.toFixed(1)}` },
  { header: 'P85 (กม./ชม.)', width: 12, widthPct: 8, value: (h) => h.p85.toFixed(1) },
  { header: 'ความหนาแน่น (คัน/กม.)', width: 14, widthPct: 9, value: (h) => h.density.toFixed(1) },
  { header: 'แจ้งเตือน (ครั้ง)', width: 12, widthPct: 8, value: (h) => fmtNumber(h.warnings) },
  { header: 'ระดับความเสี่ยง', width: 14, widthPct: 11, align: 'center', value: (h) => RISK_LEVELS[riskOf(h, input.speedLimit)].label },
]

const filterNote = (input: TrafficExportInput) => {
  const last = input.hours[input.hours.length - 1]
  const range = last ? `${hourLabel(input.hours[0].hour)} - ${hourLabel(last.hour + 1)} น.` : 'ไม่มีข้อมูล'
  return `${input.installPoint} · วันที่ ${input.dateLabel} (${range})`
}

/** การ์ดสรุป 6 ใบ — ข้อความเดียวกับบนหน้า */
const summaryItems = ({ summary: s, speedLimit }: TrafficExportInput) => [
  {
    label: 'ปริมาณจราจรรายวัน',
    value: `${fmtNumber(s.volume)} คัน${s.weekDeltaPct === null ? '' : ` (${s.weekDeltaPct >= 0 ? '+' : ''}${s.weekDeltaPct.toFixed(1)}% จากสัปดาห์ที่ผ่านมา)`}`,
  },
  { label: 'อัตราส่วนชั่วโมงเร่งด่วน', value: `${s.phf.toFixed(2)} PHF (เกณฑ์ความจุ ${PHF_RANGE[0].toFixed(2)}-${PHF_RANGE[1].toFixed(2)})` },
  { label: 'ความเร็วเฉลี่ยทั้งทางแยก', value: `${fixed1(s.avgSpeed)} กม./ชม. (หลัก ${fixed1(s.avgMain)} / รอง ${fixed1(s.avgMinor)})` },
  { label: 'ความเร็วสูงสุดที่ตรวจจับ', value: `${fixed1(s.maxSpeed)} กม./ชม.${s.maxSpeedAt ? ` (${s.maxSpeedAt} น. สายหลัก)` : ''}` },
  {
    label: 'เปอร์เซ็นไทล์ 85 (P85)',
    value: `${fixed1(s.p85)} กม./ชม. (${s.p85 !== null && s.p85 > speedLimit ? 'เกินเกณฑ์จำกัด' : 'อยู่ในเกณฑ์จำกัด'} ${fmtNumber(speedLimit)})`,
  },
  {
    label: 'ความถี่แจ้งเตือน Your Speed',
    value: `${s.warningsPerHour.toFixed(1)} ครั้ง/ชม. (ลดขัดแย้ง ${fmtNumber(s.conflictsAvoided)} ครั้ง / ${s.hours} ชม.)`,
  },
]

export const exportTrafficPdf = async (input: TrafficExportInput, chartsContainer: HTMLElement | null) => {
  const [{ exportReportPdf }, { captureEchartsPng }] = await Promise.all([
    import('@/utils/export/pdf'),
    import('@/utils/export/chart'),
  ])

  // ตารางขึ้นหน้าใหม่เสมอ (engine กลางกันหัวตารางค้างท้ายหน้า) — ข้อมูลสั้น ๆ จึงเป็นบล็อก
  // รายการซึ่งต่อกันในหน้าเดียวได้ เหลือเป็นตารางเฉพาะเมทริกซ์และตารางรายชั่วโมง
  const blocks: PdfReportBlock[] = [
    { type: 'kv', title: 'สรุปสถิติการจราจร', items: summaryItems(input), columns: 2 },
    {
      type: 'kv',
      title: 'ปริมาณแยกตามทิศทาง',
      columns: 2,
      items: input.movements.map((m) => ({ label: m.label, value: `${fmtNumber(m.count)} คัน (${m.share.toFixed(1)}%)` })),
    },
  ]

  // กราฟจาก ECharts บนหน้า ตามลำดับ DOM: ปริมาณรายชั่วโมง → ความเร็ว → ป้ายเตือน
  const charts = chartsContainer ? await captureEchartsPng(chartsContainer) : []
  const CHART_TITLES = ['ปริมาณจราจรรายชั่วโมง (ย้อนหลัง 7 วัน)', 'ความเร็วรายชั่วโมง', 'สถิติการทำงานของระบบแจ้งเตือน (Your Speed Performance)']
  charts.forEach((chart, i) => blocks.push({ type: 'image', title: CHART_TITLES[i], ...chart }))

  blocks.push({
    type: 'kv',
    title: `การกระจายความเร็วของยานพาหนะ (ความเร็วมาตรฐาน ${fmtNumber(input.speedLimit)} กม./ชม.)`,
    columns: 2,
    items: [
      ...input.bands.map((b) => ({
        label: `${b.label} กม./ชม.`,
        value: `${fmtNumber(b.count)} คัน (${b.share.toFixed(1)}%) · ${b.level.label}`,
      })),
      { label: 'ใช้ความเร็วเกินกฎหมายกำหนด', value: `${input.overShare.toFixed(1)}% (${fmtNumber(input.overCount)} คัน)` },
      { label: 'ความเร็วเฉลี่ยลดลงขณะป้ายเตือนทำงาน', value: `${input.speedReduction.toFixed(1)} กม./ชม.` },
      { label: 'ป้ายกระพริบเตือนสายรองรวม', value: `${fmtNumber(input.summary.warnings)} ครั้ง` },
    ],
  })

  blocks.push({
    type: 'kv',
    title: 'ความเร็วตามช่วงเวลา และชั่วโมงเร่งด่วน',
    columns: 2,
    items: [
      ...input.periods.map((p) => ({
        label: `${p.title} (${hourLabel(p.from)} - ${hourLabel(p.to)} น.)`,
        value: p.speed === null ? p.note : `${p.speed.toFixed(1)} กม./ชม. — ${p.note}`,
      })),
      ...input.peaks.map((p) => ({
        label: p.title,
        value: p.peak
          ? `${hourRange(p.peak.hour, p.peak.hour + 1)} · ${fmtNumber(p.peak.total)} คัน/ชั่วโมง · ความหน่วงเวลาเฉลี่ย ${p.peak.delay.toFixed(1)} วินาที · LOS ${p.los?.grade} (${p.los?.label})`
          : `ยังไม่ถึงช่วง ${hourLabel(p.from)} - ${hourLabel(p.to)} น.`,
      })),
    ],
  })

  const slots = input.matrix[0]?.length ?? 0
  const slotPct = Math.floor(88 / Math.max(1, slots))
  blocks.push({
    type: 'table',
    title: 'ความหนาแน่นของจราจรแยกตามทิศทางและช่วงเวลา (%)',
    fontSize: 8,
    cellPadding: 3,
    columns: [
      { header: 'ทิศทาง', widthPct: 100 - slotPct * slots, align: 'left' },
      ...Array.from({ length: slots }, (_, slot) => ({
        header: `${hourLabel(slot * DENSITY_SLOT_HOURS)}\n-\n${hourLabel((slot + 1) * DENSITY_SLOT_HOURS)}`,
        widthPct: slotPct,
      })),
    ],
    rows: input.movements.map((m, row) => [
      `${m.shortLabel[0]}\n${m.shortLabel[1]}`,
      ...(input.matrix[row] ?? []).map((v) => (v === null ? '-' : `${Math.round(v)}%\n${densityLevelOf(v).label}`)),
    ]),
  })

  const columns = hourColumns(input, 'ไป')
  blocks.push({
    type: 'table',
    title: 'ตารางสรุปผลการวิเคราะห์สภาพการจราจรและระดับความเสี่ยง',
    fontSize: 8,
    columns: columns.map(({ header, widthPct, align }) => ({ header, widthPct, align })),
    rows: input.hours.map((h) => columns.map((c) => c.value(h))),
  })

  await exportReportPdf({
    filenameBase: FILENAME,
    title: TITLE,
    subtitleNote: filterNote(input),
    orientation: 'landscape',
    blocks,
  })
}

export const exportTrafficExcel = async (input: TrafficExportInput) => {
  const { exportExcel } = await import('@/utils/export/excel')
  exportExcel({
    filenameBase: FILENAME,
    sheetName: 'Your Speed Traffic',
    title: TITLE,
    filterNote: filterNote(input),
    columns: hourColumns(input, '→').map(({ header, width, value, align }) => ({ header, width, align, value })),
    rows: input.hours,
  })
}
