"use client"
import React, { useMemo, useSyncExternalStore } from 'react'
import {
  TbAlertTriangle,
  TbBatteryCharging,
  TbBolt,
  TbBroadcast,
  TbBulb,
  TbCircleCheck,
  TbCircuitGround,
  TbDeviceDesktop,
  TbFileText,
  TbSolarPanel,
} from 'react-icons/tb'
import type { YourSpeedInstallPoint, YourSpeedLedMode, YourSpeedLedSystem, YourSpeedLedUnit, YourSpeedNetwork, YourSpeedSolarSite } from '@/types/your-speed'
import { busAmp, DEVICE_COLOR, LED_MODES, legOrdinalName } from '../../../data/device'
import { yourSpeedTravelDirection } from '../../../data/phase'
import { useYourSpeedTwin } from '../../../data/twin/useYourSpeedTwin'
import { thaiDateTimeSec } from './SolarPanelYourSpeed'
import DeviceTip, { TIP_HOVER, type DeviceTipContent } from './DeviceTip'
import { detCabinetTip, wrnCabinetTip } from './deviceTips'
import DiagramLinks, { type DiagramLink } from './DiagramLinks'
import { DeviceHeading, KpiCard } from './DeviceUi'
import { useElementWidth } from './useElementWidth'

interface Props {
  led: YourSpeedLedSystem
  solars: YourSpeedSolarSite[]
  network: YourSpeedNetwork
  point: YourSpeedInstallPoint
}

const { blue, yellow, red, grey, node, hub } = DEVICE_COLOR
const WIDE = 1100
const ZIGBEE = '#D9D9D9'
const LIME = DEVICE_COLOR.lime

// ─── กล่องและโซนของแผนผัง ────────────────────────────────────────────────────

type Tone = 'normal' | 'hub' | 'load' | 'display' | 'cabinet'

/** สีกล่องตาม Figma: แผง/MPPT/เรดาร์ ขอบฟ้าเทา · แบตเตอรี่/บัสไฟ น้ำเงินเรืองแสง ·
 *  ตู้ควบคุม ขอบเทามีเงา · ป้ายเตือน/ไฟกระพริบที่กำลังทำงาน เหลือง · จอแสดงผล เส้นประเทา */
const TONE: Record<Tone, { bg: string; border: string; tile: string; icon: string; dashed?: boolean; glow?: string }> = {
  normal: { bg: node, border: '#4B739F', tile: 'rgba(102,174,255,0.14)', icon: blue },
  hub: { bg: hub, border: blue, tile: '#1F5696', icon: '#FFFFFF', glow: '0 0 22px rgba(102,174,255,0.35)' },
  load: { bg: '#2C2917', border: yellow, tile: '#4D4317', icon: yellow, glow: '0 0 18px rgba(252,209,22,0.18)' },
  display: { bg: '#262626', border: '#555555', tile: '#333333', icon: '#BDBDBD', dashed: true },
  cabinet: { bg: '#2B2B2B', border: '#454545', tile: 'rgba(102,174,255,0.14)', icon: blue, glow: '0 16px 20px rgba(0,0,0,0.45)' },
}

const SldNode: React.FC<{
  anchor: string
  tone?: Tone
  icon: React.ReactNode
  title: React.ReactNode
  sub: React.ReactNode
  /** tooltip มีเฉพาะตู้ควบคุม */
  tip?: DeviceTipContent
  className?: string
}> = ({ anchor, tone = 'normal', icon, title, sub, tip, className = '' }) => {
  const t = TONE[tone]
  const box = (
    <div
      data-anchor={anchor}
      tabIndex={tip ? 0 : undefined}
      className={`rounded-2xl px-5 py-4 flex items-center gap-4 min-w-0 border-[1.5px] border-(--nb) ${tip ? TIP_HOVER : ''} ${className}`.trim()}
      style={{ ['--nb' as string]: t.border, borderStyle: t.dashed ? 'dashed' : 'solid', background: t.bg, boxShadow: t.glow }}
    >
      <span className='w-11 h-11 rounded-xl flex items-center justify-center shrink-0' style={{ background: t.tile, color: t.icon }}>
        {icon}
      </span>
      <div className='min-w-0'>
        <p className='fs-18 font-bold text-white m-0 leading-snug'>{title}</p>
        <p className='fs-12 m-0 mt-0.5 leading-snug' style={{ color: tone === 'hub' ? '#D6E4F5' : '#BDBDBD' }}>
          {sub}
        </p>
      </div>
    </div>
  )
  return tip ? <DeviceTip tip={tip}>{box}</DeviceTip> : box
}

const ValueChip: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span
    className='inline-flex rounded-full px-3 py-0.5 fs-12 whitespace-nowrap tabular-nums'
    style={{ background: '#212121', border: '1px solid rgba(102,174,255,0.6)', color: blue }}
  >
    {children}
  </span>
)

type ZoneTone = 'solar' | 'detect' | 'warn'

/** โซนเรียงซ้อน (จอแคบ): เส้น Zigbee ขึ้นจากตู้แจ้งเตือนเยื้องซ้ายของกลาง ไม่ทับเส้น LTE
 *  ที่ขึ้นไปหาป้าย LTE ชิดขวาในหัว ZONE C */
const PORT_SHIFT = -60

const ZONE_STYLE: Record<ZoneTone, { background: string; border: string; label: string }> = {
  solar: { background: '#2D2D2D', border: '1.5px dashed #3D3D3D', label: '#BDBDBD' },
  detect: { background: '#1A2735', border: '1.5px dashed rgba(102,174,255,0.45)', label: blue },
  warn: { background: '#2B2921', border: '1.5px dashed rgba(252,209,22,0.4)', label: yellow },
}

const Zone: React.FC<{
  tone: ZoneTone
  label: string
  title: string
  action?: React.ReactNode
  /** จุดรับเส้นที่ขอบล่างโซน (เส้น Zigbee จากตู้แจ้งเตือนเมื่อโซนเรียงซ้อน) — `PORT_SHIFT` px จากกลาง */
  port?: string
  className?: string
  style?: React.CSSProperties
  children: React.ReactNode
}> = ({ tone, label, title, action, port, className = '', style, children }) => {
  const z = ZONE_STYLE[tone]
  return (
    <div
      className={`relative rounded-2xl p-5 sm:p-7 flex flex-col gap-7 min-w-0 ${className}`.trim()}
      style={{ background: z.background, border: z.border, ...style }}
    >
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <p className='fs-14 m-0'>
          <span style={{ color: z.label }}>{label}</span>
          <span className='text-white'> {title}</span>
        </p>
        {/* ขึ้นบรรทัดใหม่บนจอแคบก็ยังชิดขวา — ไม่ขวางเส้นที่วิ่งผ่านกลางโซน */}
        {action && <div className='ml-auto'>{action}</div>}
      </div>
      {children}
      {/* จุดรับเส้นโปร่งใส — ตัวโซนเป็น anchor เองไม่ได้ (anchor อยู่ชั้นเหนือเส้น พื้นโซนจะบังเส้นข้างใน) */}
      {port && (
        <span
          data-anchor={port}
          aria-hidden
          style={{ position: 'absolute', left: `calc(50% + ${PORT_SHIFT}px)`, bottom: 0, width: 1, height: 1 }}
        />
      )}
    </div>
  )
}

const LEGEND: { sample: React.ReactNode; text: string }[] = [
  { sample: <line x1={1} y1={5} x2={27} y2={5} stroke={blue} strokeWidth={2} />, text: 'เส้นจ่ายไฟฟ้า' },
  { sample: <rect x={8} y={1} width={10} height={9} rx={2} fill='none' stroke={blue} strokeWidth={2} />, text: 'แหล่งเก็บพลังงาน / บัสไฟตรง' },
  { sample: <line x1={1} y1={5} x2={27} y2={5} stroke={ZIGBEE} strokeWidth={2} strokeDasharray='5 4' />, text: 'ลิงก์ไร้สาย Zigbee ระหว่างตู้' },
  { sample: <line x1={1} y1={5} x2={27} y2={5} stroke={LIME} strokeWidth={2} strokeDasharray='5 4' />, text: 'การสื่อสาร LTE ไปยังศูนย์' },
  { sample: <line x1={1} y1={5} x2={27} y2={5} stroke='#BDBDBD' strokeWidth={2} strokeDasharray='1.5 4' strokeLinecap='round' />, text: 'สายสัญญาณไปยังจอแสดงผล' },
  { sample: <rect x={8} y={1} width={10} height={9} rx={2} fill='none' stroke={yellow} strokeWidth={2} />, text: 'โหลดที่กำลังทำงาน (กระพริบ)' },
]

// ─── สถานะรายโมดูล ───────────────────────────────────────────────────────────

const ModuleGrid: React.FC<{ unit: YourSpeedLedUnit }> = ({ unit }) => {
  const failed = new Set(unit.faults.map((f) => `${f.row}-${f.col}`))
  const badRows = new Set(unit.faults.map((f) => f.row))
  const badCols = new Set(unit.faults.map((f) => f.col))
  const cell = unit.cols > 8 ? 'w-[clamp(14px,2.6vw,32px)]' : 'w-[clamp(22px,4vw,40px)]'
  return (
    <div className='overflow-x-auto'>
      <div className='inline-grid gap-1 items-center' style={{ gridTemplateColumns: `auto repeat(${unit.cols}, auto)` }}>
        <span />
        {Array.from({ length: unit.cols }, (_, c) => (
          <span key={c} className='fs-10 text-center' style={{ color: badCols.has(c + 1) ? red : '#8A8A8A' }}>
            C{c + 1}
          </span>
        ))}
        {Array.from({ length: unit.rows }, (_, r) => (
          <React.Fragment key={r}>
            <span className='fs-10 pr-1.5' style={{ color: badRows.has(r + 1) ? red : '#8A8A8A' }}>
              R{r + 1}
            </span>
            {Array.from({ length: unit.cols }, (_, c) => {
              const bad = failed.has(`${r + 1}-${c + 1}`)
              return (
                <span
                  key={c}
                  // โมดูลที่ดับกระพริบแดงช้า ๆ (Figma comment 2026-11)
                  className={`${cell} aspect-square rounded-[4px]${bad ? ' your-speed-led-fault' : ''}`}
                  style={{ background: bad ? red : blue }}
                  title={`R${r + 1}C${c + 1} · ${bad ? 'ไม่ตอบสนอง' : 'ปกติ'}`}
                />
              )
            })}
          </React.Fragment>
        ))}
      </div>
    </div>
  )
}

const UnitCard: React.FC<{ unit: YourSpeedLedUnit }> = ({ unit }) => {
  const total = unit.cols * unit.rows
  const name = unit.kind === 'sign' ? 'ป้ายเตือน' : 'ไฟกระพริบ'
  const bad = unit.faults.length
  return (
    <div className='rounded-2xl p-4 sm:p-5 flex flex-col gap-4 min-w-0' style={{ background: DEVICE_COLOR.card }}>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <p className='fs-14 m-0'>
          <span className='font-bold text-white'>
            {name} {unit.label} · ทางรอง
          </span>{' '}
          <span style={{ color: grey }}>
            {unit.cols}×{unit.rows} = {total} โมดูล
          </span>
        </p>
        <span
          className='inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 fs-12'
          style={bad ? { background: '#422F2F', border: `1px solid ${red}`, color: red } : { background: '#323B45', border: `1px solid ${blue}`, color: blue }}
        >
          <span className='w-1.5 h-1.5 rounded-full' style={{ background: bad ? red : blue }} />
          {bad ? `ดับ ${bad} โมดูล` : 'ปกติทุกโมดูล'}
        </span>
      </div>
      <div className='grid grid-cols-1 @min-[720px]:grid-cols-[1.3fr_1fr] gap-4'>
        <div className='rounded-xl p-4 flex items-center justify-center min-w-0' style={{ background: '#1A1A1A' }}>
          <ModuleGrid unit={unit} />
        </div>
        <div className='rounded-xl p-4 flex flex-col min-w-0 min-h-40' style={{ background: '#1A1A1A' }}>
          <p className='fs-12 text-white m-0 mb-3'>โมดูลที่มีปัญหา</p>
          {bad ? (
            <table className='w-full fs-12 border-collapse'>
              <thead>
                <tr style={{ color: '#8A8A8A' }}>
                  <th className='text-left font-normal pb-2'>ตำแหน่ง</th>
                  <th className='text-left font-normal pb-2'>รายละเอียด</th>
                  <th className='text-right font-normal pb-2'>ตรวจพบเมื่อ</th>
                </tr>
              </thead>
              <tbody>
                {unit.faults.map((f) => (
                  <tr key={`${f.row}-${f.col}`} className='border-t border-[#333333]'>
                    <td className='py-3 fs-14 font-bold' style={{ color: red }}>
                      R{f.row}C{f.col}
                    </td>
                    <td className='py-3 text-white'>{f.detail}</td>
                    <td className='py-3 text-right whitespace-pre-line' style={{ color: '#BDBDBD' }}>
                      {thaiDateTimeSec(f.at).replace(/ (\d\d:\d\d:\d\d)/, '\n$1')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className='flex-1 flex flex-col items-center justify-center gap-1 text-center py-4'>
              <TbCircleCheck size={30} style={{ color: blue }} aria-hidden />
              <p className='fs-14 text-white m-0'>ทำงานปกติทุกโมดูล</p>
              <p className='fs-12 m-0' style={{ color: grey }}>
                ไม่พบโมดูลที่ดับหรือไม่ตอบสนอง
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── รูปแบบการแสดงผลสด ───────────────────────────────────────────────────────

/** กระพริบถี่เมื่อเรดาร์ทางหลักตรวจพบยานพาหนะ — อ่านจากข้อมูลเรดาร์สด (digital twin ชุดเดียว
 *  กับแท็บภาพรวม) ส่วนกระพริบปกติ/ไม่กระพริบมาจากสถานะตู้แจ้งเตือน; ตู้ออฟไลน์ = ไม่ทราบ (null) */
const useLiveLedMode = (point: YourSpeedInstallPoint, base: YourSpeedLedMode, online: boolean): YourSpeedLedMode | null => {
  const twin = useYourSpeedTwin(point)
  const warning = useSyncExternalStore(
    twin.store.subscribe,
    () => twin.store.get().warning,
    () => false,
  )
  if (!online) return null
  if (base === 'off') return 'off'
  return warning ? 'fast' : 'normal'
}

/** จุดหน้า "กระพริบอยู่" กระพริบตามจังหวะจริง (ปกติช้า / ถี่เร็ว) */
const BlinkDot: React.FC<{ mode: YourSpeedLedMode; color: string }> = ({ mode, color }) => (
  <span
    className={`inline-block w-2 h-2 rounded-full align-middle mr-1 ${mode === 'fast' ? 'your-speed-blink-fast' : mode === 'normal' ? 'your-speed-blink' : ''}`}
    style={{ background: color }}
    aria-hidden
  />
)

// ─── แผนผัง ──────────────────────────────────────────────────────────────────

type Layout = 'wide' | 'narrow'

/** แท็บย่อย "อุปกรณ์และป้าย LED" (Figma 2026-11): KPI 2 ใบ → Single Line Diagram
 *  (ZONE A ระบบโซลาร์ขาละแถว: แผง → MPPT → แบตเตอรี่ → บัสไฟตรง; บัสแต่ละขาจ่ายไฟให้ตู้ตรวจจับ
 *  ของขานั้นใน ZONE B; ZONE C ตู้แจ้งเตือน → ป้ายเตือน/ไฟกระพริบ คุยกับ ZONE B ผ่าน Zigbee และขึ้น
 *  ศูนย์ผ่าน LTE) → สถานะรายโมดูลของป้ายเตือนและไฟกระพริบทุกขาสายรอง;
 *  ชี้เมาส์ที่ตู้ควบคุมเพื่อดูข้อมูลตู้ */
const LedPanelYourSpeed: React.FC<Props> = ({ led, solars, network, point }) => {
  const { approaches } = point
  const [boxRef, width] = useElementWidth<HTMLDivElement>()
  const layout: Layout = width >= WIDE ? 'wide' : 'narrow'
  const cabWrn = network.devices.find((d) => d.kind === 'cab-wrn')
  const online = cabWrn?.online ?? false
  const mode = useLiveLedMode(point, led.mode, online)
  const blinking = mode === 'normal' || mode === 'fast'

  // แถวของแต่ละขา: ระบบโซลาร์ + ตู้ตรวจจับ + เรดาร์ (ลำดับเดียวกับ ZONE A: ทางหลัก 1, 2, ทางรอง)
  const sites = useMemo(
    () =>
      solars.map((solar) => {
        const leg = approaches.find((a) => a.phase === solar.phase)
        const cabinet = network.devices.find((d) => d.kind === 'cab-det' && d.phase === solar.phase)
        const radar = network.devices.find((d) => d.code === solar.radarId)
        return { solar, leg, cabinet, radar, name: legOrdinalName(leg, approaches) }
      }),
    [solars, approaches, network.devices],
  )
  // ZONE B เรียงกลับด้าน (ทางรองซ้ายสุด) ให้เส้นจ่ายไฟจากบัสแต่ละแถวลงตู้ไม่ตัดกัน (Figma)
  const columns = useMemo(() => [...sites].reverse(), [sites])
  // ขาละคอลัมน์ได้เมื่อกว้างพอ (≥ 900px และไม่เกิน 3 ขา) — แคบกว่านั้นเรียงทีละขาลงมา
  const detColumns = layout === 'wide' ? sites.length <= 3 || width >= 1500 : width >= 900 && sites.length <= 3
  const sideBySide = layout === 'wide' && sites.length <= 3
  // ZONE A: แถวละขาแนวนอน (wide) / ขาละ 2×2 (≥ 560) / เรียงลงมา (มือถือ)
  const chain: 'row' | 'grid' | 'column' = layout === 'wide' ? 'row' : width >= 560 ? 'grid' : 'column'
  const loadRow = layout === 'wide' || width >= 560

  const signs = led.units.filter((u) => u.kind === 'sign')
  const beacons = led.units.filter((u) => u.kind === 'beacon')
  const signLabels = signs.map((u) => u.label).join(' / ')

  // เลนเส้นจ่ายไฟด้านขวาของ ZONE A (แถวบนสุดอยู่นอกสุด) — ZONE A เว้นขอบขวาให้เลน
  const LANE0 = 60
  const LANE_GAP = 46
  const laneRight = LANE0 + Math.max(0, sites.length - 1) * LANE_GAP + 34

  // React Compiler จำค่าให้เอง (useMemo ตรงนี้ทำให้ compiler ข้ามทั้ง component)
  const links = (() => {
    const out: DiagramLink[] = []
    const chipAt = chain === 'column' ? ('first' as const) : ('mid' as const)
    sites.forEach(({ solar, cabinet, radar }, r) => {
      const id = solar.id
      const power = (key: string, from: string, to: string, label: string, extra: Partial<DiagramLink> = {}): DiagramLink => ({
        id: `${id}-${key}`,
        from,
        to,
        color: blue,
        flow: true,
        arrow: true,
        label: <ValueChip>{label}</ValueChip>,
        labelAt: chipAt,
        ...extra,
      })
      out.push(power('pv', `sld-pv-${id}`, `sld-mppt-${id}`, `${solar.pvVolt.toFixed(1)} V`, chain === 'column' ? { route: 'v' } : {}))
      out.push(
        power('mppt', `sld-mppt-${id}`, `sld-batt-${id}`, `${solar.pvWatt} W`, chain === 'row' ? {} : { route: 'v', labelAt: 'mid' }),
      )
      out.push(power('batt', `sld-batt-${id}`, `sld-bus-${id}`, `${busAmp(solar).toFixed(1)} A`, chain === 'column' ? { route: 'v' } : {}))
      if (cabinet) {
        // บัสแต่ละแถว → ตู้ของขา: แถวบนใช้เลนนอกสุด/เลี้ยวต่ำสุด เส้นจึงไม่ตัดกัน; ZONE B เรียงทีละขา
        // ลงมา (จอแคบ) อ้อมขอบขวา — ตู้ที่อยู่สูงกว่าใช้เลนในกว่า
        const powerRoute: Partial<DiagramLink> =
          layout === 'wide'
            ? { route: 'drop', laneX: LANE0 + r * LANE_GAP, dropY: r === 0 ? 0 : 22 + (r - 1) * 24 }
            : detColumns
              ? { route: 'drop', laneX: 14 + r * 16, dropY: 22 + r * 24 }
              : { route: 'gutter-right', lane: columns.findIndex((c) => c.solar.id === id) * 8 }
        out.push({
          id: `${id}-bus`,
          from: `sld-bus-${id}`,
          to: `sld-${cabinet.code}`,
          color: blue,
          flow: true,
          arrow: true,
          ...powerRoute,
        })
        if (radar) {
          out.push({
            id: `${id}-radar`,
            from: `sld-${cabinet.code}`,
            to: `sld-${radar.code}`,
            color: blue,
            flow: radar.online,
            arrow: true,
            route: 'plumb',
          })
          // Figma ลากเส้นสัญญาณจอผ่านใต้เรดาร์ — ต่อจากเรดาร์ลงจอแทนการลอดกล่อง
          out.push({
            id: `${id}-disp`,
            from: `sld-${radar.code}`,
            to: `sld-disp-${cabinet.code}`,
            color: '#BDBDBD',
            line: 'dotted',
            route: 'plumb',
          })
        }
      }
    })
    // ตู้แจ้งเตือน → ระบบตรวจจับ (Zigbee) / → ป้าย / → ไฟกระพริบ / → จอ / → LTE
    const firstColumn = columns[0]?.cabinet
    out.push({
      id: 'zigbee',
      from: 'sld-wrn',
      to: sideBySide && firstColumn ? `sld-${firstColumn.code}` : 'sld-zone-b',
      color: ZIGBEE,
      line: 'dashed',
      flow: online,
      // Figma: เส้นตรงจากครึ่งล่างของตู้แจ้งเตือนเข้ากลุ่มตู้ตรวจจับ
      ...(sideBySide ? { straight: true, fromShift: 15 } : { route: 'v' as const, fromShift: PORT_SHIFT }),
    })
    // ป้าย/ไฟกระพริบเรียงคู่ใต้ตู้ = เส้นดิ่งแยกกัน (Figma); มือถือเรียงซ้อน — ไฟกระพริบอ้อมขอบซ้าย
    out.push({ id: 'sign', from: 'sld-wrn', to: 'sld-sign', color: yellow, flow: blinking, arrow: true, route: loadRow ? 'plumb' : 'gutter-left' })
    out.push({ id: 'beacon', from: 'sld-wrn', to: 'sld-beacon', color: yellow, flow: blinking, arrow: true, route: loadRow ? 'plumb' : 'gutter-left', lane: loadRow ? 0 : 8 })
    out.push({ id: 'disp-wrn', from: 'sld-wrn', to: 'sld-disp-wrn', color: '#BDBDBD', line: 'dotted', route: loadRow ? 'plumb' : 'gutter-right' })
    out.push({
      id: 'lte',
      from: 'sld-wrn',
      to: 'sld-lte',
      color: online ? LIME : '#5B5B5B',
      flow: online,
      packets: online,
      arrow: true,
      // ป้าย LTE เหนือมุมขวาของ ZONE C (จอกว้าง) / ในหัว ZONE C — ออกคนละจุดกับเส้น Zigbee
      ...(sideBySide ? { route: 'hv' as const, fromShift: -18 } : { route: 'plumb' as const, fromShift: 80 }),
    })
    return out
  })()

  const lte = (
    <span
      data-anchor='sld-lte'
      className='inline-flex rounded-lg px-4 py-1.5 fs-12 font-bold whitespace-nowrap'
      style={{ background: online ? hub : '#3A3A3A', border: `1.5px solid ${online ? blue : '#5B5B5B'}`, color: '#FFFFFF' }}
    >
      {online ? 'LTE → ศูนย์ควบคุม' : 'LTE ขาดการเชื่อมต่อ'}
    </span>
  )

  // ── ZONE A: ระบบโซลาร์ขาละแถว
  const powerChain = ({ solar, name }: (typeof sites)[number]) => {
    const id = solar.id
    return [
      <SldNode
        key='pv'
        anchor={`sld-pv-${id}`}
        icon={<TbSolarPanel size={24} />}
        title={
          <>
            แผงโซลาร์เซลล์
            <br />
            {name}
          </>
        }
        sub={`${solar.panelCount}×${solar.panelWatt} W`}
      />,
      <SldNode
        key='mppt'
        anchor={`sld-mppt-${id}`}
        icon={<TbBolt size={24} />}
        title='เครื่องควบคุมการประจุ'
        sub={`MPPT ${solar.mpptEfficiency.toFixed(1)}%`}
      />,
      <SldNode
        key='batt'
        anchor={`sld-batt-${id}`}
        tone='hub'
        icon={<TbBatteryCharging size={24} />}
        title='แบตเตอรี่'
        sub={`${solar.battVolt.toFixed(2)} V · SOC ${solar.soc.toFixed(0)}%`}
      />,
      <SldNode
        key='bus'
        anchor={`sld-bus-${id}`}
        tone='hub'
        icon={<TbCircuitGround size={24} />}
        title={`บัสไฟตรง ${solar.systemVolt} V`}
        sub='พร้อมฟิวส์/เบรกเกอร์'
      />,
    ]
  }

  const zoneA = (
    <Zone tone='solar' label='ZONE A' title='ระบบพลังงานแสงอาทิตย์' style={layout === 'wide' ? { marginRight: laneRight } : undefined}>
      {chain === 'row' ? (
        <div className='flex flex-col gap-5'>
          {sites.map((site) => (
            <div key={site.solar.id} className='grid items-center' style={{ gridTemplateColumns: '270fr 141fr 320fr 140fr 280fr 140fr 280fr' }}>
              {powerChain(site).map((child, i) => (
                <div key={child.key} style={{ gridColumn: i * 2 + 1 }}>
                  {child}
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div className='flex flex-col gap-10' style={{ paddingRight: 36 }}>
          {sites.map((site) => (
            <div key={site.solar.id} className='flex flex-col gap-3'>
              <p className='fs-14 m-0' style={{ color: grey }}>
                {site.name}
              </p>
              <div
                className={chain === 'grid' ? 'grid grid-cols-2 gap-x-22 gap-y-14' : 'flex flex-col gap-14'}
                style={chain === 'column' ? { maxWidth: 420 } : undefined}
              >
                {powerChain(site)}
              </div>
            </div>
          ))}
        </div>
      )}
    </Zone>
  )

  // ── ZONE B: ตู้ตรวจจับขาละตู้ → เรดาร์ → จอแสดงผล
  const detColumn = ({ cabinet, radar, leg, name }: (typeof sites)[number]) => {
    if (!cabinet) return null
    const dir = leg && leg.role === 'main' ? yourSpeedTravelDirection(leg, approaches) : null
    return {
      cabinet: (
        <SldNode
          anchor={`sld-${cabinet.code}`}
          tone='cabinet'
          icon={<TbFileText size={24} />}
          title={
            <>
              ตู้ควบคุมระบบตรวจจับ
              <br />
              {/* ชื่อขาไม่ตัดกลางคำ ("ทาง|รอง") บนจอแคบ */}
              ยานพาหนะ<span className='whitespace-nowrap'>{name}</span>
            </>
          }
          sub={`MCU · RS-232 · IO 4/15`}
          tip={detCabinetTip(cabinet, approaches)}
        />
      ),
      radar: radar ? (
        <SldNode
          anchor={`sld-${radar.code}`}
          icon={<TbBroadcast size={24} />}
          title={
            <>
              เรดาร์<span className='whitespace-nowrap'>{name}</span>
            </>
          }
          sub={
            <>
              {dir && (
                <>
                  ฝั่ง{dir.from} - ฝั่ง{dir.to}
                  <br />
                </>
              )}
              24 GHz · 50 ม.
            </>
          }
        />
      ) : null,
      display: (
        <SldNode
          anchor={`sld-disp-${cabinet.code}`}
          tone='display'
          icon={<TbDeviceDesktop size={24} />}
          title='จอแสดงผลหน้าตู้'
          sub='สถานะ/พารามิเตอร์'
        />
      ),
    }
  }

  const zoneB = (
    <Zone tone='detect' label='ZONE B' title='ระบบตรวจจับยานพาหนะ' port='sld-zone-b' className='h-full'>
      {detColumns ? (
        <div className='flex flex-col gap-y-16'>
          <div
            className='grid gap-5 rounded-2xl p-4 -mx-1'
            style={{
              gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
              background: 'rgba(102,174,255,0.06)',
              border: '1.5px dashed rgba(102,174,255,0.35)',
            }}
          >
            {columns.map((site) => (
              <React.Fragment key={site.solar.id}>{detColumn(site)?.cabinet}</React.Fragment>
            ))}
          </div>
          <div className='grid gap-5 px-3' style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}>
            {columns.map((site) => (
              <React.Fragment key={site.solar.id}>{detColumn(site)?.radar}</React.Fragment>
            ))}
          </div>
          <div className='grid gap-5 px-3' style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}>
            {columns.map((site) => (
              <React.Fragment key={site.solar.id}>{detColumn(site)?.display}</React.Fragment>
            ))}
          </div>
        </div>
      ) : (
        <div className='flex flex-col gap-14' style={{ paddingRight: 36 }}>
          {columns.map((site) => {
            const col = detColumn(site)
            return col ? (
              <div key={site.solar.id} className='flex flex-col gap-14' style={{ maxWidth: 420 }}>
                {col.cabinet}
                {col.radar}
                {col.display}
              </div>
            ) : null
          })}
        </div>
      )}
    </Zone>
  )

  // ── ZONE C: ตู้แจ้งเตือน → ป้ายเตือน / ไฟกระพริบ / จอ
  const signSize = signs[0] ? signs[0].cols * signs[0].rows : 0
  // จอกว้าง: ZONE C สูงเท่า ZONE B — ตู้/ป้าย/จอ ตรงระดับเดียวกับ ตู้ตรวจจับ/เรดาร์/จอ ของ ZONE B (Figma)
  const zoneC = (
    <Zone tone='warn' label='ZONE C' title='ระบบแจ้งเตือนยานพาหนะ' action={sideBySide ? undefined : lte} className='h-full'>
      <div className={sideBySide ? 'flex-1 flex flex-col' : 'flex flex-col gap-y-14'}>
      <div className={`flex justify-center ${sideBySide ? 'pt-4' : ''}`}>
        <SldNode
          anchor='sld-wrn'
          tone='cabinet'
          icon={<TbFileText size={24} />}
          title='ตู้ควบคุมระบบแจ้งเตือนยานพาหนะ'
          sub='MCU · RS-232 ×2 · IO 4/15'
          tip={wrnCabinetTip(cabWrn, led.units)}
          className='w-full max-w-125'
        />
      </div>
      <div
        className={`grid gap-x-8 gap-y-14 ${sideBySide ? 'flex-1 content-center py-10' : 'pt-8'}`}
        style={{ gridTemplateColumns: loadRow ? '1fr 1fr' : '1fr', paddingLeft: loadRow ? 0 : 26 }}
      >
        <SldNode
          anchor='sld-sign'
          tone={blinking ? 'load' : 'normal'}
          icon={<TbAlertTriangle size={24} />}
          title={`ป้ายเตือน LED ${signLabels}`}
          sub={
            <>
              {signSize} โมดูล/ป้าย ·{' '}
              {mode === null ? (
                <span style={{ color: grey }}>ไม่ทราบสถานะ</span>
              ) : blinking ? (
                <span style={{ color: yellow }}>
                  <BlinkDot mode={mode} color={yellow} />
                  กระพริบอยู่
                </span>
              ) : (
                <span className='text-white'>{LED_MODES.off.label}</span>
              )}
            </>
          }
        />
        <SldNode
          anchor='sld-beacon'
          tone={blinking ? 'load' : 'normal'}
          icon={<TbBulb size={24} />}
          title={`ไฟกระพริบ LED ${beacons.map((u) => u.label).join(' / ')}`}
          sub={`${beacons[0] ? beacons[0].cols * beacons[0].rows : 0} โมดูล/ชุด`}
        />
      </div>
      <div className={`flex justify-center ${sideBySide ? '' : 'pt-6'}`} style={{ paddingLeft: loadRow ? 0 : 26 }}>
        <SldNode
          anchor='sld-disp-wrn'
          tone='display'
          icon={<TbDeviceDesktop size={24} />}
          title='จอแสดงผลหน้าตู้'
          sub='สถานะ/พารามิเตอร์'
          className='w-full sm:max-w-80'
        />
      </div>
      </div>
    </Zone>
  )

  const modeInfo = mode ? LED_MODES[mode] : null

  return (
    <div className='flex flex-col gap-6'>
      <style>{`
        @keyframes your-speed-led-fault { 0%, 100% { opacity: 1; } 50% { opacity: 0.25; } }
        .your-speed-led-fault { animation: your-speed-led-fault 2.4s ease-in-out infinite; }
        @keyframes your-speed-blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0.15; } }
        .your-speed-blink { animation: your-speed-blink 1.2s linear infinite; }
        .your-speed-blink-fast { animation: your-speed-blink 0.45s linear infinite; }
        @media (prefers-reduced-motion: reduce) { .your-speed-led-fault, .your-speed-blink, .your-speed-blink-fast { animation: none; } }
      `}</style>
      <DeviceHeading
        title='อุปกรณ์และป้ายเตือนชนิด LED'
        note='ตรวจสอบสถานะรายโมดูลของป้ายเตือนและชุดไฟกระพริบ พร้อมแผนผังการเชื่อมต่ออุปกรณ์ (Single Line Diagram) แบบเรียลไทม์'
      />

      <div className='grid grid-cols-1 sm:grid-cols-2 gap-5 sm:max-w-160'>
        <KpiCard
          value={<span className='fs-22 font-bold text-white tabular-nums'>{mode ? `${led.brightness}%` : '-'}</span>}
          label='ระดับความสว่าง'
          sub='ความสว่างปรับอัตโนมัติเมื่อมีแสงน้อย'
        />
        <KpiCard
          value={
            <span className='fs-22 font-bold' style={{ color: modeInfo?.color ?? grey }} aria-live='polite'>
              {modeInfo ? modeInfo.label : 'ไม่ทราบสถานะ'}
              {modeInfo?.note && <span className='fs-14 font-normal'> ({modeInfo.note})</span>}
            </span>
          }
          label='รูปแบบการแสดงผล'
          sub={modeInfo ? modeInfo.sub : 'ตู้ควบคุมระบบแจ้งเตือนขาดการเชื่อมต่อ'}
        />
      </div>

      <section className='flex flex-col gap-5'>
        <h3 className='fs-18 m-0 text-white' style={{ fontWeight: 400 }}>
          แผนผังการเชื่อมต่ออุปกรณ์ (Single Line Diagram)
        </h3>
        <div ref={boxRef}>
          {width > 0 && (
            <DiagramLinks links={links} gutter={layout === 'wide' ? 14 : 10}>
              {sideBySide ? (
                <div className='flex flex-col' style={{ gap: 82 }}>
                  {zoneA}
                  <div className='grid items-stretch' style={{ gridTemplateColumns: '747fr 1050fr', gap: 23 }}>
                    <div className='relative'>
                      {/* ป้าย LTE อยู่เหนือมุมขวาของ ZONE C (Figma) */}
                      <div style={{ position: 'absolute', right: 0, top: -64 }}>{lte}</div>
                      {zoneC}
                    </div>
                    {zoneB}
                  </div>
                </div>
              ) : (
                <div className='flex flex-col gap-12'>
                  {zoneA}
                  {zoneB}
                  {zoneC}
                </div>
              )}
            </DiagramLinks>
          )}
        </div>
        <ul className='m-0 p-0 list-none flex flex-wrap gap-x-8 gap-y-2 pt-4 border-t border-[#383838]'>
          {LEGEND.map((item) => (
            <li key={item.text} className='inline-flex items-center gap-2 fs-12' style={{ color: '#BDBDBD' }}>
              <svg width={28} height={11} aria-hidden>
                {item.sample}
              </svg>
              {item.text}
            </li>
          ))}
        </ul>
      </section>

      <section className='flex flex-col gap-5'>
        <h3 className='fs-18 m-0 text-white' style={{ fontWeight: 400 }}>
          สถานะการทำงานของโมดูล LED
        </h3>
        <div className='@container grid grid-cols-1 2xl:grid-cols-2 gap-5'>
          {led.units.map((unit) => (
            <div key={unit.id} className='@container min-w-0'>
              <UnitCard unit={unit} />
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

export default React.memo<Props>(LedPanelYourSpeed)
