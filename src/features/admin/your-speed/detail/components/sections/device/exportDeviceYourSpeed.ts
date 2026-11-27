// นำออกเอกสารของแท็บ "สถานะอุปกรณ์และการแจ้งเตือน" (Your Speed) — แยกตามแท็บย่อยที่เปิดอยู่
// และรายการแจ้งเตือนใน modal; คอลัมน์และรูปแบบตัวเลขเดียวกับตารางบนหน้า
// (ฟอนต์ไทยของ PDF ไม่มีลูกศร "→" จึงเขียนว่า "ไป" ใน PDF)

import dayjs from 'dayjs'
import type { PdfReportBlock } from '@/utils/export/pdf'
import { fmtNumber } from '@/utils/formatNumber'
import { thaiDateBE } from '@/utils/thaiDate'
import type {
  YourSpeedAlertEvent,
  YourSpeedApproach,
  YourSpeedDeviceStatus,
  YourSpeedInstallPoint,
  YourSpeedLedUnit,
  YourSpeedNetDevice,
  YourSpeedNetLink,
  YourSpeedSolarAlarm,
  YourSpeedSolarHour,
} from '@/types/your-speed'
import { RISK_LEVELS } from '../../../data/traffic'
import {
  ALERT_TYPE_LABEL,
  ALERT_TYPES,
  deviceInfo,
  fmtLatency,
  fmtRssi,
  LED_MODES,
  LINK_TYPES,
  SOLAR_ALARMS,
  solarSiteName,
  summariseDevices,
  type DeviceTab,
} from '../../../data/device'

const dateTimeSec = (iso: string) => `${thaiDateBE(iso)} ${dayjs(iso).format('HH:mm:ss')} น.`

interface Column<Row> {
  header: string
  width: number
  widthPct: number
  align?: 'left' | 'center' | 'right'
  value: (row: Row) => string | number
}

const tableBlock = <Row>(title: string, columns: Column<Row>[], rows: Row[], fontSize?: number): PdfReportBlock => ({
  type: 'table',
  title,
  ...(fontSize ? { fontSize } : {}),
  columns: columns.map(({ header, widthPct, align }) => ({ header, widthPct, align })),
  rows: rows.map((row) => columns.map((c) => c.value(row))),
})

const sheet = async <Row>(sheetName: string, title: string, filterNote: string, columns: Column<Row>[], rows: Row[]) => {
  const { excelSheet } = await import('@/utils/export/excel')
  return excelSheet({
    sheetName,
    title,
    filterNote,
    columns: columns.map(({ header, width, value, align }) => ({ header, width, value, align })),
    rows,
  })
}

// ─── คอลัมน์ ────────────────────────────────────────────────────────────────

const HOUR_COLUMNS: Column<YourSpeedSolarHour>[] = [
  { header: 'วันที่และเวลา', width: 24, widthPct: 30, align: 'left', value: (h) => `${thaiDateBE(h.at)} ${dayjs(h.at).format('HH:mm')} น.` },
  { header: 'ผลิตได้ (W)', width: 14, widthPct: 17, value: (h) => fmtNumber(h.produced) },
  { header: 'ใช้ไป (W)', width: 14, widthPct: 17, value: (h) => fmtNumber(h.consumed) },
  { header: 'สุทธิ (W)', width: 14, widthPct: 18, value: (h) => fmtNumber(h.produced - h.consumed) },
  { header: 'SOC (%)', width: 12, widthPct: 18, value: (h) => h.soc.toFixed(1) },
]

const ALARM_COLUMNS: Column<YourSpeedSolarAlarm>[] = [
  { header: 'รายการแจ้งเตือน', width: 34, widthPct: 30, align: 'left', value: (a) => SOLAR_ALARMS[a.key].label },
  { header: 'เกณฑ์', width: 24, widthPct: 20, value: (a) => SOLAR_ALARMS[a.key].threshold },
  { header: 'ค่าปัจจุบัน', width: 14, widthPct: 14, value: (a) => SOLAR_ALARMS[a.key].format(a.current, a.active) },
  { header: 'สถานะ', width: 12, widthPct: 12, align: 'center', value: (a) => (a.active ? 'แจ้งเตือน' : 'ปกติ') },
  { header: 'เกิดครั้งล่าสุด', width: 26, widthPct: 24, value: (a) => (a.lastAt ? dateTimeSec(a.lastAt) : '-') },
]

const deviceColumns = (approaches: YourSpeedApproach[]): Column<YourSpeedNetDevice>[] => [
  { header: 'อุปกรณ์', width: 36, widthPct: 34, align: 'left', value: (d) => deviceInfo(d, approaches).name },
  { header: 'รายละเอียด', width: 36, widthPct: 30, align: 'left', value: (d) => deviceInfo(d, approaches).sub },
  { header: 'รหัส', width: 12, widthPct: 12, value: (d) => d.code },
  { header: 'วิธีการเชื่อมต่อ', width: 14, widthPct: 12, value: (d) => deviceInfo(d, approaches).method },
  { header: 'สถานะ', width: 12, widthPct: 12, align: 'center', value: (d) => (d.online ? 'ออนไลน์' : 'ออฟไลน์') },
]

const linkColumns = (arrow: string): Column<YourSpeedNetLink>[] => [
  { header: 'การเชื่อมต่อ', width: 24, widthPct: 24, align: 'left', value: (l) => `${l.from} ${arrow} ${l.to}` },
  { header: 'ชนิด', width: 20, widthPct: 20, value: (l) => LINK_TYPES[l.type].full },
  { header: 'RSSI', width: 12, widthPct: 12, value: (l) => fmtRssi(l) },
  { header: 'หน่วงเวลา', width: 12, widthPct: 12, value: (l) => fmtLatency(l) },
  { header: 'แพ็กเก็ต', width: 12, widthPct: 12, value: (l) => fmtNumber(l.packets) },
  { header: 'สถานะ', width: 16, widthPct: 20, align: 'center', value: (l) => (l.up ? 'ปกติ' : 'ขาดการเชื่อมต่อ') },
]

const unitName = (u: YourSpeedLedUnit) => `${u.kind === 'sign' ? 'ป้ายเตือน' : 'ไฟกระพริบ'} ${u.label} · ทางรอง`

const UNIT_COLUMNS: Column<YourSpeedLedUnit>[] = [
  { header: 'อุปกรณ์', width: 26, widthPct: 30, align: 'left', value: unitName },
  { header: 'ขนาด (คอลัมน์×แถว)', width: 18, widthPct: 20, value: (u) => `${u.cols}×${u.rows}` },
  { header: 'โมดูลทั้งหมด', width: 14, widthPct: 15, value: (u) => u.cols * u.rows },
  { header: 'โมดูลที่ดับ', width: 14, widthPct: 15, value: (u) => u.faults.length },
  { header: 'สถานะ', width: 18, widthPct: 20, align: 'center', value: (u) => (u.faults.length ? `ดับ ${u.faults.length} โมดูล` : 'ปกติทุกโมดูล') },
]

interface FaultRow {
  unit: YourSpeedLedUnit
  row: number
  col: number
  detail: string
  at: string
}

const FAULT_COLUMNS: Column<FaultRow>[] = [
  { header: 'อุปกรณ์', width: 26, widthPct: 30, align: 'left', value: (f) => unitName(f.unit) },
  { header: 'ตำแหน่ง', width: 12, widthPct: 15, value: (f) => `R${f.row}C${f.col}` },
  { header: 'รายละเอียด', width: 18, widthPct: 25, value: (f) => f.detail },
  { header: 'ตรวจพบเมื่อ', width: 26, widthPct: 30, value: (f) => dateTimeSec(f.at) },
]

const ALERT_COLUMNS: Column<YourSpeedAlertEvent>[] = [
  { header: 'วันที่และเวลา', width: 26, widthPct: 20, align: 'left', value: (e) => dateTimeSec(e.at) },
  { header: 'ประเภท', width: 34, widthPct: 24, align: 'left', value: (e) => ALERT_TYPE_LABEL[e.type] },
  { header: 'รายละเอียด', width: 56, widthPct: 42, align: 'left', value: (e) => e.detail },
  { header: 'ระดับความเสี่ยง', width: 14, widthPct: 14, align: 'center', value: (e) => RISK_LEVELS[e.risk].label },
]

// ─── แท็บย่อย ────────────────────────────────────────────────────────────────

const TAB_TITLE: Record<DeviceTab, string> = {
  SOLAR: 'ระบบผลิตพลังงานไฟฟ้าด้วยแสงอาทิตย์',
  NETWORK: 'โครงข่ายการสื่อสารและสถานะการส่งข้อมูล',
  LED: 'อุปกรณ์และป้ายเตือนชนิด LED',
}

const FILE: Record<DeviceTab, string> = { SOLAR: 'YourSpeed_Solar_Status', NETWORK: 'YourSpeed_Network_Status', LED: 'YourSpeed_LED_Status' }

/** ระบบโซลาร์ที่เลือกดูอยู่ (ไฟล์ส่งออกแท็บพลังงานแสงอาทิตย์ = ชุดที่เห็นบนหน้า) */
const pickSolar = (status: YourSpeedDeviceStatus, solarId?: string) =>
  status.solars.find((s) => s.id === solarId) ?? status.solars[0]

/** จำนวนแถวของตารางหลักในไฟล์ส่งออก (แสดงในหน้าต่างเลือกรูปแบบไฟล์) */
export const deviceExportCount = (tab: DeviceTab, status: YourSpeedDeviceStatus, solarId?: string) =>
  tab === 'SOLAR'
    ? (pickSolar(status, solarId)?.hourly.length ?? 0)
    : tab === 'NETWORK'
      ? status.network.devices.length
      : status.led.units.length

const note = (point: YourSpeedInstallPoint, status: YourSpeedDeviceStatus, extra?: string) =>
  `${point.installPoint}${extra ? ` · ${extra}` : ''} · ข้อมูลเมื่อ ${dateTimeSec(status.at)}`

const faultRows = (status: YourSpeedDeviceStatus): FaultRow[] =>
  status.led.units.flatMap((unit) => unit.faults.map((f) => ({ unit, ...f })))

export const exportDevicePdf = async (
  tab: DeviceTab,
  status: YourSpeedDeviceStatus,
  point: YourSpeedInstallPoint,
  chartsContainer: HTMLElement | null,
  solarId?: string,
) => {
  const [{ exportReportPdf }, { captureEchartsPng }] = await Promise.all([
    import('@/utils/export/pdf'),
    import('@/utils/export/chart'),
  ])
  const summary = summariseDevices(status)
  const blocks: PdfReportBlock[] = [
    {
      type: 'kv',
      title: 'สรุปสถานะอุปกรณ์',
      columns: 2,
      items: [
        { label: 'โมดูล LED ที่ทำงาน', value: `${summary.leds.ok} / ${summary.leds.total} โมดูล` },
        { label: 'เรดาร์ตรวจจับออนไลน์', value: `${summary.radars.online} / ${summary.radars.total} ตัว` },
        { label: 'ตู้ควบคุมหลัก Your Speed ออนไลน์', value: `${summary.cabinets.online} / ${summary.cabinets.total} ตู้` },
        { label: `แจ้งเตือน (${summary.alerts.days} วันล่าสุด)`, value: `${summary.alerts.count} รายการ` },
      ],
    },
  ]

  const solar = pickSolar(status, solarId)
  const solarName = solar ? solarSiteName(solar, point.approaches) : undefined
  if (tab === 'SOLAR' && solar) {
    const s = solar
    blocks.push({
      type: 'kv',
      title: `ข้อมูลแผงเซลล์แสงอาทิตย์และแบตเตอรี่ — ${solarName}`,
      columns: 2,
      items: [
        { label: 'แรงดันไฟฟ้าแผง', value: `${s.pvVolt.toFixed(1)} V` },
        { label: 'แรงดันไฟฟ้าแบตเตอรี่', value: `${s.battVolt.toFixed(1)} V` },
        { label: 'กระแสไฟฟ้าแผง', value: `${s.pvAmp.toFixed(2)} A` },
        { label: 'กระแสชาร์จแบตเตอรี่', value: `${s.chargeAmp.toFixed(2)} A` },
        { label: 'กำลังไฟฟ้าที่ผลิตได้', value: `${fmtNumber(s.pvWatt)} W` },
        { label: 'กำลังชาร์จแบตเตอรี่', value: `${fmtNumber(s.chargeWatt)} W` },
        { label: 'พลังงานสะสมวันนี้', value: `${s.energyToday.toFixed(2)} kWh` },
        { label: 'อุณหภูมิแบตเตอรี่', value: `${s.battTemp.toFixed(1)} °C` },
        { label: 'ระดับประจุแบตเตอรี่ (SOC)', value: `${s.soc.toFixed(1)} %` },
        { label: 'ประสิทธิภาพ MPPT', value: `${s.mpptEfficiency.toFixed(1)} %` },
        { label: 'กำลังไฟฟ้าสูงสุดของระบบ', value: `${fmtNumber(s.peakPower)} W` },
        { label: 'ชั่วโมงการทำงานสะสม', value: `${fmtNumber(s.runHours)} ชม. (${fmtNumber(Math.floor(s.runHours / 24))} วัน)` },
        { label: 'ขนาดแผงติดตั้ง', value: `${s.panelCount} × ${s.panelWatt} W` },
        { label: 'ความจุแบตเตอรี่', value: `${s.systemVolt} V ${s.batteryAh} Ah` },
      ],
    })
    const charts = chartsContainer ? await captureEchartsPng(chartsContainer) : []
    charts.forEach((chart) => blocks.push({ type: 'image', title: 'ระดับประจุแบตเตอรี่ (SOC) ย้อนหลัง 24 ชั่วโมง', ...chart }))
    blocks.push(tableBlock('กำลังไฟฟ้าที่ผลิตได้และการใช้พลังงานของระบบ ย้อนหลัง 24 ชั่วโมง', HOUR_COLUMNS, s.hourly))
    blocks.push(tableBlock('สถานะการแจ้งเตือนระบบไฟฟ้า (Alarm)', ALARM_COLUMNS, s.alarms))
  }

  if (tab === 'NETWORK') {
    const devices = status.network.devices
    const nonCenter = devices.filter((d) => d.kind !== 'center')
    blocks.push(tableBlock('รายการอุปกรณ์ในโครงข่าย', deviceColumns(point.approaches), devices))
    blocks.push(tableBlock('สถานะการรับ–ส่งข้อมูลของแต่ละช่องทางการสื่อสาร', linkColumns('ไป'), status.network.links))
    blocks.splice(1, 0, {
      type: 'kv',
      title: 'สถานะโครงข่าย',
      columns: 2,
      items: [
        { label: 'อุปกรณ์ออนไลน์', value: `${nonCenter.filter((d) => d.online).length} / ${nonCenter.length}` },
        {
          label: 'หน่วงเวลาสูงสุด',
          value: (() => {
            const max = Math.max(0, ...status.network.links.map((l) => l.latency ?? 0))
            return max ? `${max} ms` : '-'
          })(),
        },
      ],
    })
  }

  if (tab === 'LED') {
    blocks.push({
      type: 'kv',
      title: 'สถานะป้ายเตือน',
      columns: 2,
      items: [
        { label: 'ระดับความสว่าง', value: `${status.led.brightness}%` },
        {
          label: 'รูปแบบการแสดงผล',
          value: status.network.devices.find((d) => d.kind === 'cab-wrn')?.online ? LED_MODES[status.led.mode].label : 'ไม่ทราบสถานะ',
        },
      ],
    })
    blocks.push(tableBlock('สถานะการทำงานของโมดูล LED', UNIT_COLUMNS, status.led.units))
    const faults = faultRows(status)
    if (faults.length) blocks.push(tableBlock('โมดูลที่มีปัญหา', FAULT_COLUMNS, faults))
  }

  await exportReportPdf({
    filenameBase: FILE[tab],
    title: `${TAB_TITLE[tab]} (Your Speed)`,
    subtitleNote: note(point, status, tab === 'SOLAR' ? solarName : undefined),
    orientation: 'landscape',
    blocks,
  })
}

export const exportDeviceExcel = async (tab: DeviceTab, status: YourSpeedDeviceStatus, point: YourSpeedInstallPoint, solarId?: string) => {
  const { exportExcelSheets } = await import('@/utils/export/excel')
  const title = `${TAB_TITLE[tab]} (Your Speed)`
  const solar = pickSolar(status, solarId)
  const filterNote = note(point, status, tab === 'SOLAR' && solar ? solarSiteName(solar, point.approaches) : undefined)
  const sheets =
    tab === 'SOLAR'
      ? [
          await sheet('ผลิต-ใช้ไฟ 24 ชม.', title, filterNote, HOUR_COLUMNS, solar?.hourly ?? []),
          await sheet('เกณฑ์แจ้งเตือน', title, filterNote, ALARM_COLUMNS, solar?.alarms ?? []),
        ]
      : tab === 'NETWORK'
        ? [
            await sheet('อุปกรณ์', title, filterNote, deviceColumns(point.approaches), status.network.devices),
            await sheet('ช่องทางสื่อสาร', title, filterNote, linkColumns('→'), status.network.links),
          ]
        : [
            await sheet('โมดูล LED', title, filterNote, UNIT_COLUMNS, status.led.units),
            await sheet('โมดูลที่มีปัญหา', title, filterNote, FAULT_COLUMNS, faultRows(status)),
          ]
  exportExcelSheets({ filenameBase: FILE[tab], sheets })
}

// ─── รายการแจ้งเตือน (modal) ─────────────────────────────────────────────────

const ALERT_TITLE = 'รายงานการแจ้งเตือนและความปลอดภัยของอุปกรณ์ (Your Speed)'

const alertNote = (point: YourSpeedInstallPoint, from: string, to: string) =>
  `${point.installPoint} · วันที่ ${thaiDateBE(from)}${from === to ? '' : ` – ${thaiDateBE(to)}`}`

export const exportAlertsPdf = async (
  events: YourSpeedAlertEvent[],
  point: YourSpeedInstallPoint,
  from: string,
  to: string,
  chartContainer: HTMLElement | null,
) => {
  const [{ exportReportPdf }, { captureEchartsPng }] = await Promise.all([
    import('@/utils/export/pdf'),
    import('@/utils/export/chart'),
  ])
  const blocks: PdfReportBlock[] = [
    {
      type: 'kv',
      title: `แจ้งเตือนเหตุการณ์รวม ${fmtNumber(events.length)} ครั้ง`,
      columns: 2,
      items: ALERT_TYPES.map((t) => ({
        label: t.label,
        value: `${fmtNumber(events.filter((e) => e.type === t.type).length)} ครั้ง`,
      })),
    },
  ]
  const charts = chartContainer ? await captureEchartsPng(chartContainer) : []
  charts.forEach((chart) => blocks.push({ type: 'image', title: 'สถิติการแจ้งเตือน (Alarm)', ...chart }))
  blocks.push(tableBlock('รายการแจ้งเตือนและระดับความเสี่ยง', ALERT_COLUMNS, events))
  await exportReportPdf({
    filenameBase: 'YourSpeed_Alerts',
    title: ALERT_TITLE,
    subtitleNote: alertNote(point, from, to),
    orientation: 'landscape',
    blocks,
  })
}

export const exportAlertsExcel = async (events: YourSpeedAlertEvent[], point: YourSpeedInstallPoint, from: string, to: string) => {
  const { exportExcel } = await import('@/utils/export/excel')
  exportExcel({
    filenameBase: 'YourSpeed_Alerts',
    sheetName: 'Your Speed Alerts',
    title: ALERT_TITLE,
    filterNote: alertNote(point, from, to),
    columns: ALERT_COLUMNS.map(({ header, width, value, align }) => ({ header, width, value, align })),
    rows: events,
  })
}
