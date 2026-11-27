"use client"
import React from 'react'
import { ConfigProvider, Table } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { TbArrowNarrowRight, TbDatabase, TbFileText, TbTool, TbWifi, TbWifiOff } from 'react-icons/tb'
import { fmtNumber } from '@/utils/formatNumber'
import type { YourSpeedApproach, YourSpeedLedUnit, YourSpeedNetDevice, YourSpeedNetLink, YourSpeedNetwork } from '@/types/your-speed'
import { DEVICE_COLOR, deviceInfo, fmtLatency, fmtRssi, LINK_TYPES, linkColor } from '../../../data/device'
import PanelCardYourSpeed from '../traffic/PanelCardYourSpeed'
import { RadarSightIcon } from '../overall/StatCardsYourSpeed'
import DeviceTip, { TIP_HOVER, type DeviceTipContent } from './DeviceTip'
import { detCabinetTip, wrnCabinetTip } from './deviceTips'
import DiagramLinks, { type DiagramLink } from './DiagramLinks'
import { BLUE_TABLE_THEME, DeviceHeading, KpiCard, StatusPill } from './DeviceUi'
import { useElementWidth } from './useElementWidth'

interface Props {
  network: YourSpeedNetwork
  approaches: YourSpeedApproach[]
  /** ป้ายเตือน/ไฟกระพริบที่ตู้แจ้งเตือนควบคุม (tooltip ตู้แจ้งเตือน) */
  units: YourSpeedLedUnit[]
}

const { blue, yellow, red, teal, lime, grey, card, node, hub } = DEVICE_COLOR
const DOWN = '#5B5B5B'

/** แผนผังแนวนอนแบบ Figma ตั้งแต่กว้าง 1600px — ป้าย Zigbee/LTE ต้องการช่องระหว่างกล่อง ~150px
 *  (แคบกว่านี้ป้ายทับกล่อง วัดแล้วที่ 1280) จึงเรียงขาละคอลัมน์จากบนลงล่างแทน */
const WIDE = 1600

/** หน้าตากล่องตามชนิด (Figma 2026-11): เรดาร์ขอบฟ้าเทา, ตู้ตรวจจับ/ตู้แจ้งเตือนขอบเทามีเงา,
 *  ศูนย์เป็นกล่องน้ำเงินเรืองแสง — อุปกรณ์ทางรองไอคอนเหลือง */
const look = (device: YourSpeedNetDevice, approaches: YourSpeedApproach[]) => {
  const minor =
    device.kind === 'radar-minor' ||
    (device.kind === 'cab-det' && approaches.find((a) => a.phase === device.phase)?.role === 'minor')
  const tile = minor
    ? { background: 'rgba(252,209,22,0.14)', color: yellow }
    : device.kind === 'cab-wrn'
      ? { background: '#3A3A3A', color: '#BDBDBD' }
      : device.kind === 'center'
        ? { background: '#1F5696', color: '#FFFFFF' }
        : { background: 'rgba(102,174,255,0.14)', color: blue }
  if (device.kind === 'center') return { bg: hub, border: '#3376C3', glow: '0 0 26px rgba(102,174,255,0.35)', tile }
  if (device.kind === 'cab-det' || device.kind === 'cab-wrn') {
    return { bg: '#2B2B2B', border: '#454545', glow: '0 16px 20px rgba(0,0,0,0.45)', tile }
  }
  return { bg: node, border: '#4B739F', glow: undefined, tile }
}

const NodeIcon: React.FC<{ kind: YourSpeedNetDevice['kind'] }> = ({ kind }) => {
  if (kind === 'center') return <TbDatabase size={26} />
  if (kind === 'cab-det' || kind === 'cab-wrn') return <TbFileText size={26} />
  return <RadarSightIcon />
}

const DiagramNode: React.FC<{
  device: YourSpeedNetDevice
  approaches: YourSpeedApproach[]
  /** tooltip มีเฉพาะตู้ควบคุม */
  tip?: DeviceTipContent
  className?: string
}> = ({ device, approaches, tip, className = '' }) => {
  const info = deviceInfo(device, approaches)
  const center = device.kind === 'center'
  const l = look(device, approaches)
  const box = (
    <div
      data-anchor={device.code}
      tabIndex={tip ? 0 : undefined}
      className={`rounded-2xl px-5 py-4 flex items-center gap-4 min-w-0 border-[1.5px] border-(--nb) ${tip ? TIP_HOVER : ''} ${className}`.trim()}
      style={{
        ['--nb' as string]: l.border,
        background: l.bg,
        boxShadow: l.glow,
        opacity: device.online ? 1 : 0.6,
      }}
    >
      <span className='w-12 h-12 rounded-xl flex items-center justify-center shrink-0' style={l.tile}>
        <NodeIcon kind={device.kind} />
      </span>
      <div className='min-w-0'>
        <p className='fs-18 font-bold text-white m-0 leading-snug'>
          {info.lines[0]}
          <br />
          {info.lines[1].map((part, i) => (
            <span key={i} style={{ color: part.color }}>
              {part.text}
            </span>
          ))}
        </p>
        {!center && (
          <p className='fs-12 m-0 mt-1 inline-flex items-center gap-1.5' style={{ color: '#B8B8B8' }}>
            <span className='w-2 h-2 rounded-full shrink-0' style={{ background: device.online ? teal : red }} aria-hidden />
            {device.code}
            {!device.online && <span style={{ color: red }}>· ออฟไลน์</span>}
          </p>
        )}
      </div>
    </div>
  )
  return tip ? <DeviceTip tip={tip}>{box}</DeviceTip> : box
}

const LinkChip: React.FC<{ link: YourSpeedNetLink; color: string }> = ({ link, color }) =>
  link.up ? (
    <span
      className='inline-flex items-center gap-1 rounded-full px-3 py-0.5 fs-12 whitespace-nowrap'
      style={{ background: '#212121', border: '1px solid #7D7D7D', color: '#FFFFFF' }}
    >
      <span style={{ color }}>{LINK_TYPES[link.type].short}</span>
      {link.type === 'rs232' && <span>· {fmtLatency(link)}</span>}
    </span>
  ) : (
    <span
      className='inline-flex items-center gap-1 rounded-full px-3 py-0.5 fs-12 whitespace-nowrap'
      style={{ background: '#212121', border: `1px solid ${red}`, color: red }}
    >
      <TbWifiOff size={14} /> ขาดการเชื่อมต่อ
    </span>
  )

/** ป้ายลิงก์ไร้สาย: ชื่อช่องทางเหนือเส้น, ค่าสัญญาณใต้เส้น (เส้นวิ่งผ่านช่องกลาง) */
const WirelessLabel: React.FC<{ link: YourSpeedNetLink; color: string; stacked: boolean }> = ({ link, color, stacked }) => (
  <div className={stacked ? 'flex flex-col items-start gap-1' : 'flex flex-col items-center gap-5'}>
    <LinkChip link={link} color={color} />
    {link.up && (
      <span className='fs-12 whitespace-nowrap' style={{ color: grey }}>
        {fmtRssi(link)} · {fmtLatency(link)}
      </span>
    )}
  </div>
)

const LEGEND = [
  { color: blue, text: 'สายสัญญาณทางหลัก (RS-232 / RS-485 / Analog)' },
  { color: yellow, text: 'สายสัญญาณทางรอง (RS-232 / RS-485 / Analog)' },
  { color: grey, text: 'ไร้สายระหว่างอุปกรณ์ (Zigbee / PSK บนสายเมน)' },
  { color: lime, text: 'อินเทอร์เน็ตขึ้นศูนย์ควบคุม (LTE / 4G / Ethernet)' },
]

const Legend: React.FC = () => (
  <ul className='m-0 p-0 list-none flex flex-wrap gap-x-8 gap-y-2 pt-4 border-t border-[#383838]'>
    {LEGEND.map((item) => (
      <li key={item.text} className='inline-flex items-center gap-2 fs-12' style={{ color: '#BDBDBD' }}>
        <svg width={28} height={4} aria-hidden>
          <line x1={1} y1={2} x2={27} y2={2} stroke={item.color} strokeWidth={2} strokeDasharray='5 4' strokeLinecap='round' />
        </svg>
        {item.text}
      </li>
    ))}
    <li className='inline-flex items-center gap-2 fs-12' style={{ color: '#BDBDBD' }}>
      <span className='w-3.5 h-3.5 rounded-full' style={{ background: teal, boxShadow: `0 0 8px ${teal}` }} aria-hidden />
      แพ็กเก็ตข้อมูลที่กำลังรับ–ส่ง
    </li>
  </ul>
)

type Layout = 'wide' | 'columns' | 'stack'

/** แท็บย่อย "โครงข่ายสื่อสาร" (Figma 2026-11): KPI 2 ใบ → แผนผังการเชื่อมต่อ (เรดาร์แต่ละขา →
 *  ตู้ตรวจจับของขานั้น → ตู้แจ้งเตือน → ศูนย์) → ตารางอุปกรณ์ + ตารางช่องทางสื่อสาร;
 *  ชี้เมาส์ที่ตู้ควบคุมเพื่อดูข้อมูลตู้ */
const NetworkPanelYourSpeed: React.FC<Props> = ({ network, approaches, units }) => {
  const [boxRef, width] = useElementWidth<HTMLDivElement>()
  const { devices, links } = network
  const radars = devices.filter((d) => d.kind === 'radar-main' || d.kind === 'radar-minor')
  const cabinets = devices.filter((d) => d.kind === 'cab-det')
  const cabWrn = devices.find((d) => d.kind === 'cab-wrn')
  const center = devices.find((d) => d.kind === 'center')
  // เรดาร์คู่กับตู้ตรวจจับของขาเดียวกัน — หนึ่งแถวของแผนผัง
  const pairs = radars.map((radar) => ({ radar, cabinet: cabinets.find((c) => c.phase === radar.phase) }))
  // แนวนอนแบบ Figma ≥ 1100px; การ์ดกว้าง ≥ 900px และไม่เกิน 3 ขา = ขาละคอลัมน์ (เรดาร์บน ตู้ล่าง);
  // แคบกว่านั้นเรียงคอลัมน์เดียวแล้วเส้นตู้ → ตู้แจ้งเตือนอ้อมขอบซ้าย
  const layout: Layout = width >= WIDE ? 'wide' : width >= 900 && pairs.length <= 3 ? 'columns' : 'stack'

  const nonCenter = devices.filter((d) => d.kind !== 'center')
  const onlineCount = nonCenter.filter((d) => d.online).length
  const upLinks = links.filter((l) => l.up && l.latency !== null)
  const slowest = upLinks.reduce<YourSpeedNetLink | null>((max, l) => (!max || (l.latency ?? 0) > (max.latency ?? 0) ? l : max), null)

  const zigbeeLinks = links.filter((l) => l.type === 'zigbee')
  const diagramLinks: DiagramLink[] = links.map((link) => {
    const color = link.up ? linkColor(link, devices) : DOWN
    const base = { id: `${link.from}-${link.to}`, from: link.from, to: link.to, color, flow: link.up, packets: link.up, arrow: true }
    if (link.type === 'rs232') {
      // เรดาร์ → ตู้ของขา: แนวเดียวกัน เส้นตรง ป้ายกลางเส้น
      if (layout === 'wide') return { ...base, label: <LinkChip link={link} color={color} /> }
      return { ...base, route: 'v' as const, label: <LinkChip link={link} color={color} />, labelAt: 'first' as const }
    }
    if (link.type === 'zigbee') {
      // ตู้ตรวจจับทุกขา → ตู้แจ้งเตือน: เข้าขอบซ้ายคนละระดับ เลี้ยวก่อนถึงตู้ (Figma)
      const i = zigbeeLinks.indexOf(link)
      const spread = i - (zigbeeLinks.length - 1) / 2
      if (layout === 'wide') {
        return {
          ...base,
          route: 'h' as const,
          bend: 0.86,
          toShift: spread * 34,
          label: <WirelessLabel link={link} color={color} stacked={false} />,
          labelAt: 'first' as const,
        }
      }
      if (layout === 'columns') return { ...base, route: 'v' as const, toShift: spread * 60, bend: 0.5 }
      return { ...base, route: 'gutter-left' as const, toShift: spread * 18, lane: i * 7 }
    }
    // ตู้แจ้งเตือน → ศูนย์
    return { ...base, label: <WirelessLabel link={link} color={color} stacked={layout !== 'wide'} /> }
  })

  const radarNode = (d: YourSpeedNetDevice, className?: string) => (
    <DiagramNode key={d.code} device={d} approaches={approaches} className={className} />
  )
  const cabinetNode = (d: YourSpeedNetDevice | undefined, className?: string) =>
    d ? <DiagramNode key={d.code} device={d} approaches={approaches} tip={detCabinetTip(d, approaches)} className={className} /> : null
  const wrnNode = (className?: string) =>
    cabWrn ? (
      <DiagramNode key={cabWrn.code} device={cabWrn} approaches={approaches} tip={wrnCabinetTip(cabWrn, units)} className={className} />
    ) : null
  const centerNode = (className?: string) =>
    center ? <DiagramNode key={center.code} device={center} approaches={approaches} className={className} /> : null

  const diagram = (() => {
    if (layout === 'wide') {
      const span = `1 / span ${Math.max(1, pairs.length)}`
      return (
        <div
          className='grid items-center gap-y-10'
          style={{ gridTemplateColumns: '305fr 232fr 295fr 198fr 294fr 150fr 295fr' }}
        >
          {pairs.map(({ radar, cabinet }, row) => (
            <React.Fragment key={radar.code}>
              <div style={{ gridColumn: 1, gridRow: row + 1 }}>{radarNode(radar)}</div>
              <div style={{ gridColumn: 3, gridRow: row + 1 }}>{cabinetNode(cabinet)}</div>
            </React.Fragment>
          ))}
          <div style={{ gridColumn: 5, gridRow: span }}>{wrnNode()}</div>
          <div style={{ gridColumn: 7, gridRow: span }}>{centerNode()}</div>
        </div>
      )
    }
    if (layout === 'columns') {
      return (
        <div className='flex flex-col items-stretch gap-16'>
          <div className='grid gap-x-5 gap-y-16' style={{ gridTemplateColumns: `repeat(${pairs.length}, minmax(0, 1fr))` }}>
            {pairs.map(({ radar }) => radarNode(radar))}
            {pairs.map(({ cabinet }) => cabinetNode(cabinet))}
          </div>
          <div className='flex justify-center pt-6'>{wrnNode('w-full max-w-105')}</div>
          <div className='flex justify-center'>{centerNode('w-full max-w-105')}</div>
        </div>
      )
    }
    return (
      <div className='flex flex-col items-stretch gap-16' style={{ paddingLeft: 40 }}>
        {pairs.map(({ radar, cabinet }) => (
          <React.Fragment key={radar.code}>
            {radarNode(radar, 'w-full max-w-105')}
            {cabinetNode(cabinet, 'w-full max-w-105')}
          </React.Fragment>
        ))}
        {wrnNode('w-full max-w-105')}
        {centerNode('w-full max-w-105')}
      </div>
    )
  })()

  const deviceColumns: ColumnsType<YourSpeedNetDevice> = [
    {
      title: 'อุปกรณ์',
      key: 'name',
      width: 330,
      render: (_, d) => {
        const info = deviceInfo(d, approaches)
        return (
          <div className='flex flex-col'>
            <span className='font-bold text-white'>{info.name}</span>
            <span style={{ color: grey }}>{info.sub}</span>
          </div>
        )
      },
    },
    { title: 'รหัส', key: 'code', width: 130, render: (_, d) => <span style={{ color: yellow }}>{d.code}</span> },
    { title: 'วิธีการเชื่อมต่อ', key: 'method', width: 140, render: (_, d) => <span style={{ color: grey }}>{deviceInfo(d, approaches).method}</span> },
    {
      title: 'สถานะ',
      key: 'status',
      width: 140,
      render: (_, d) =>
        d.online ? (
          <StatusPill color={teal} icon={<TbWifi size={15} />}>
            ออนไลน์
          </StatusPill>
        ) : (
          <StatusPill color={red} icon={<TbWifiOff size={15} />}>
            ออฟไลน์
          </StatusPill>
        ),
    },
  ]

  // ความกว้างขั้นต่ำต่อคอลัมน์ ~ เนื้อหายาวสุด (รวม 770) — ตารางใช้ scroll.x 'max-content' จึงมีแถบเลื่อน
  // แนวนอนเฉพาะการ์ดที่แคบกว่าเนื้อหาจริง (จอ 1920 การ์ดกว้าง ~865 เห็นครบไม่ต้องเลื่อน)
  const linkColumns: ColumnsType<YourSpeedNetLink> = [
    {
      title: 'การเชื่อมต่อ',
      key: 'route',
      width: 210,
      render: (_, l) => (
        <span className='inline-flex items-center gap-1.5 text-white whitespace-nowrap'>
          {l.from} <TbArrowNarrowRight size={16} aria-label='ไป' /> {l.to}
        </span>
      ),
    },
    { title: 'ชนิด', key: 'type', width: 150, render: (_, l) => <span style={{ color: yellow }}>{LINK_TYPES[l.type].full}</span> },
    { title: 'RSSI', key: 'rssi', width: 90, render: (_, l) => fmtRssi(l) },
    { title: 'หน่วงเวลา', key: 'latency', width: 90, render: (_, l) => fmtLatency(l) },
    { title: 'แพ็กเก็ต', key: 'packets', width: 90, render: (_, l) => fmtNumber(l.packets) },
    {
      title: 'สถานะ',
      key: 'status',
      width: 140,
      render: (_, l) =>
        l.up ? (
          <StatusPill color={teal} tint icon={<span className='w-1.5 h-1.5 rounded-full' style={{ background: teal }} />}>
            ปกติ
          </StatusPill>
        ) : (
          <StatusPill color={red} tint icon={<span className='w-1.5 h-1.5 rounded-full' style={{ background: red }} />}>
            ขาดการเชื่อมต่อ
          </StatusPill>
        ),
    },
  ]

  return (
    <div className='flex flex-col gap-6'>
      <DeviceHeading
        title='โครงข่ายการสื่อสารและสถานะการส่งข้อมูล'
        note='การเชื่อมต่อระหว่างอุปกรณ์และสถานะการรับ–ส่งข้อมูลขึ้นศูนย์แบบเรียลไทม์'
      />

      <div className='grid grid-cols-1 sm:grid-cols-2 gap-5 sm:max-w-160'>
        <KpiCard
          value={
            <span className='fs-22 font-bold tabular-nums'>
              <span style={{ color: onlineCount < nonCenter.length ? red : blue }}>{onlineCount}</span>
              <span className='text-white'> / {nonCenter.length}</span>
            </span>
          }
          label='อุปกรณ์ออนไลน์'
          sub={
            onlineCount === nonCenter.length
              ? 'เชื่อมต่อครบทุกอุปกรณ์ในโครงข่าย'
              : `ขาดการเชื่อมต่อ ${nonCenter.length - onlineCount} อุปกรณ์`
          }
        />
        <KpiCard
          value={
            <span className='fs-22 font-bold text-white tabular-nums'>
              {slowest ? slowest.latency : '-'}
              <span className='fs-14 font-normal ml-1' style={{ color: blue }}>
                ms
              </span>
            </span>
          }
          label='หน่วงเวลาสูงสุด'
          sub={slowest ? `ช่องทาง ${slowest.from} → ${slowest.to}` : 'ไม่มีข้อมูลการรับ–ส่ง'}
        />
      </div>

      <section className='flex flex-col gap-5'>
        <h3 className='fs-18 m-0 text-white' style={{ fontWeight: 400 }}>
          แผนผังการโครงข่ายการสื่อสาร
        </h3>
        <div ref={boxRef}>
          {width > 0 && (
            <DiagramLinks links={diagramLinks} gutter={layout === 'wide' ? 14 : 12}>
              {diagram}
            </DiagramLinks>
          )}
        </div>
        <Legend />
      </section>

      {/* สองการ์ดสูงเท่ากันเมื่อวางคู่กัน (grid ยืดทั้งแถว) */}
      <div className='grid grid-cols-1 2xl:grid-cols-2 gap-5'>
        <PanelCardYourSpeed
          accent={blue}
          title='รายการอุปกรณ์ในโครงข่าย'
          background={card}
          borderColor={card}
          action={
            <StatusPill color={blue} icon={<TbTool size={15} />}>
              {devices.length}
            </StatusPill>
          }
        >
          <ConfigProvider theme={BLUE_TABLE_THEME}>
            <Table<YourSpeedNetDevice>
              rowKey='code'
              columns={deviceColumns}
              dataSource={devices}
              pagination={false}
              size='middle'
              scroll={{ x: 740 }}
            />
          </ConfigProvider>
        </PanelCardYourSpeed>
        <PanelCardYourSpeed
          accent={blue}
          title='สถานะการรับ–ส่งข้อมูลของแต่ละช่องทางการสื่อสาร'
          background={card}
          borderColor={card}
        >
          <ConfigProvider theme={BLUE_TABLE_THEME}>
            <Table<YourSpeedNetLink>
              rowKey={(l) => `${l.from}-${l.to}`}
              columns={linkColumns}
              dataSource={links}
              pagination={false}
              size='middle'
              scroll={{ x: 'max-content' }}
            />
          </ConfigProvider>
          <p className='fs-12 m-0 mt-4 leading-relaxed' style={{ color: grey }}>
            อุปกรณ์สื่อสารไร้สายส่งข้อมูลเมื่อเกิดเหตุการณ์หรือสถานะเปลี่ยนแปลงเพื่อประหยัดพลังงาน
            และส่งข้อมูลสรุปไปยังศูนย์ควบคุมทุก 5 นาที พร้อมบันทึกและแจ้งเตือนทันทีเมื่อการเชื่อมต่อขัดข้อง
          </p>
        </PanelCardYourSpeed>
      </div>
    </div>
  )
}

export default React.memo<Props>(NetworkPanelYourSpeed)
