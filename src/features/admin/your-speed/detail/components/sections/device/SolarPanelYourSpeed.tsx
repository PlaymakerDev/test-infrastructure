"use client"
import React, { useEffect, useMemo, useRef, useState } from 'react'
import dayjs from 'dayjs'
import { ConfigProvider, Table } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { TbBattery2, TbBatteryCharging, TbBell, TbBolt, TbCircleCheck, TbClipboardData, TbAlertTriangle, TbSun, TbMoon } from 'react-icons/tb'
import BarChart, { type BarChartDataPoint, type BarConfig } from '@/components/chart/Barchart'
import { fmtNumber } from '@/utils/formatNumber'
import { thaiDateBE } from '@/utils/thaiDate'
import type { YourSpeedApproach, YourSpeedSolarAlarm, YourSpeedSolarHour, YourSpeedSolarSite, YourSpeedSolarSystem } from '@/types/your-speed'
import { DEVICE_COLOR, productionStatus, SOLAR_ALARMS, solarSiteName } from '../../../data/device'
import PanelCardYourSpeed from '../traffic/PanelCardYourSpeed'
import { BLUE_TABLE_THEME, DeviceHeading, GroupHeading, ReadingCard, StateChip, StatusPill } from './DeviceUi'

interface Props {
  /** ระบบโซลาร์ขาละชุด */
  solars: YourSpeedSolarSite[]
  /** ชุดที่เลือกดูอยู่ (`YourSpeedSolarSite.id`) */
  selected: string
  onSelect: (id: string) => void
  approaches: YourSpeedApproach[]
  /** เวลาของข้อมูล (ISO) */
  at: string
}

const { blue, yellow, red, orange, teal, grey, card } = DEVICE_COLOR

const SOC_BARS: BarConfig[] = [{ dataKey: 'soc', color: blue, label: 'ระดับประจุแบตเตอรี่' }]
const SOC_CHART_HEIGHT = 250

/** การ์ดกราฟ SOC (ล่างสุดของคอลัมน์ซ้าย) ยืดให้ขอบล่างตรงกับการ์ดแจ้งเตือน (ล่างสุดของคอลัมน์ขวา)
 *  — สองคอลัมน์สูงตามเนื้อหาของตัวเอง จึงวัดส่วนต่างจริงแล้วเพิ่มให้ความสูงกราฟ (ความสูงฝั่งขวา
 *  เปลี่ยนตามความกว้างจอและตารางรายชั่วโมง); เรียงซ้อนกันบนจอแคบ = ความสูงปกติ */
const useMatchColumnBottoms = (base: number) => {
  const leftRef = useRef<HTMLDivElement>(null)
  const rightRef = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(base)
  useEffect(() => {
    const left = leftRef.current
    const right = rightRef.current
    if (!left || !right) return
    const fit = () => {
      const stacked = Math.abs(left.offsetTop - right.offsetTop) > 1
      const gap = right.getBoundingClientRect().height - left.getBoundingClientRect().height
      setHeight((h) => (stacked ? base : Math.abs(gap) < 0.5 ? h : Math.max(base, h + gap)))
    }
    const observer = new ResizeObserver(fit)
    observer.observe(left)
    observer.observe(right)
    return () => observer.disconnect()
  }, [base])
  return [leftRef, rightRef, height] as const
}

/** "20 เม.ย. 2569 18:14:21 น." */
export const thaiDateTimeSec = (iso: string) => `${thaiDateBE(iso)} ${dayjs(iso).format('HH:mm:ss')} น.`

const PRODUCTION_ICON = {
  ok: <TbCircleCheck size={16} />,
  fault: <TbAlertTriangle size={16} />,
  night: <TbMoon size={16} />,
}

const productionState = (solar: YourSpeedSolarSystem, at: string) => {
  const status = productionStatus(solar, at)
  return { text: `สถานะการผลิต: ${status.label}`, color: status.color, icon: PRODUCTION_ICON[status.kind] }
}

/** ชุดที่ต้องดู: มีเกณฑ์แจ้งเตือนทำงาน หรือแผงไม่ผลิตไฟฟ้าตอนกลางวัน */
const needsAttention = (site: YourSpeedSolarSite, at: string) =>
  site.alarms.some((a) => a.active) || productionStatus(site, at).kind === 'fault'

/** ตัวเลือกระบบโซลาร์ (Figma: วงกลม 24px ขอบ 2px — เลือกอยู่เหลือง #FCD116 มีจุดกลาง,
 *  ไม่ได้เลือกเทา #979797) — radio จริงของเบราว์เซอร์ซ่อนไว้ใช้คีย์บอร์ด/โปรแกรมอ่านหน้าจอ;
 *  ชุดที่มีปัญหามีจุดแดงต่อท้ายให้รู้โดยไม่ต้องกดไล่ดูทีละชุด */
const SolarSitePicker: React.FC<Props> = ({ solars, selected, onSelect, approaches, at }) => (
  <div role='radiogroup' aria-label='เลือกแผงโซลาร์เซลล์' className='flex flex-wrap items-center gap-x-5 gap-y-3'>
    {solars.map((site) => {
      const checked = site.id === selected
      const attention = needsAttention(site, at)
      return (
        <label key={site.id} className='inline-flex items-center gap-2.5 cursor-pointer select-none min-w-0'>
          <input
            type='radio'
            name='your-speed-solar-site'
            value={site.id}
            checked={checked}
            onChange={() => onSelect(site.id)}
            className='peer sr-only'
          />
          <span
            aria-hidden
            className='w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2'
            style={{ borderColor: checked ? yellow : grey, outlineColor: yellow }}
          >
            {checked && <span className='w-2.5 h-2.5 rounded-full' style={{ background: yellow }} />}
          </span>
          <span className='fs-12 leading-snug' style={{ color: checked ? yellow : grey }}>
            {solarSiteName(site, approaches)}
          </span>
          {attention && (
            <span className='w-2 h-2 rounded-full shrink-0' style={{ background: red }} role='img' aria-label='มีการแจ้งเตือน' />
          )}
        </label>
      )
    })}
  </div>
)

const socState = (solar: YourSpeedSolarSystem) => {
  const low = solar.alarms.find((a) => a.key === 'lowBattery')?.active
  const text = `ระดับประจุแบตเตอรี่ (SOC): ${solar.soc.toFixed(1)}%`
  if (low || solar.soc < 15) return { text, color: red, icon: <TbAlertTriangle size={16} /> }
  if (solar.soc < 40) return { text, color: orange, icon: <TbAlertTriangle size={16} /> }
  return { text, color: teal, icon: <TbCircleCheck size={16} /> }
}

const Meter: React.FC<{ label: string; value: number; color: string }> = ({ label, value, color }) => (
  <div className='flex flex-col gap-1.5'>
    <div className='flex items-center justify-between gap-3'>
      <span className='fs-12 text-white'>{label}</span>
      <span className='fs-12 tabular-nums' style={{ color }}>
        {value.toFixed(1)} %
      </span>
    </div>
    <div
      className='h-3 rounded-full overflow-hidden'
      style={{ background: '#202020' }}
      role='meter'
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
    >
      <div className='h-full rounded-full' style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: color }} />
    </div>
  </div>
)

const PerfRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <p className='fs-14 m-0 flex flex-wrap gap-x-3 leading-snug'>
    <span style={{ color: grey }}>{label}</span>
    <span className='tabular-nums' style={{ color: blue }}>
      {value}
    </span>
  </p>
)

interface HourRow extends YourSpeedSolarHour {
  key: string
}

const hourColumns: ColumnsType<HourRow> = [
  { title: 'ชั่วโมง', key: 'hour', width: 72, render: (_, r) => <span style={{ color: grey }}>{dayjs(r.at).format('HH:mm')}</span> },
  { title: 'ผลิตได้ (W)', key: 'produced', render: (_, r) => <span style={{ color: blue }}>{fmtNumber(r.produced)}</span> },
  { title: 'ใช้ไป (W)', key: 'consumed', render: (_, r) => <span style={{ color: blue }}>{fmtNumber(r.consumed)}</span> },
  { title: 'สุทธิ (W)', key: 'net', render: (_, r) => <span style={{ color: blue }}>{fmtNumber(r.produced - r.consumed)}</span> },
  { title: 'SOC (%)', key: 'soc', render: (_, r) => <span style={{ color: blue }}>{r.soc.toFixed(1)}</span> },
]

const alarmColumns: ColumnsType<YourSpeedSolarAlarm> = [
  {
    title: 'รายการแจ้งเตือน',
    key: 'label',
    width: 250,
    render: (_, a) => <span style={{ color: '#D9D9D9' }}>{SOLAR_ALARMS[a.key].label}</span>,
  },
  {
    title: 'เกณฑ์',
    key: 'threshold',
    width: 180,
    render: (_, a) => <span style={{ color: yellow }}>{SOLAR_ALARMS[a.key].threshold}</span>,
  },
  {
    title: 'ค่าปัจจุบัน',
    key: 'current',
    width: 120,
    render: (_, a) => <span style={{ color: a.active ? red : blue }}>{SOLAR_ALARMS[a.key].format(a.current, a.active)}</span>,
  },
  {
    title: 'สถานะ',
    key: 'status',
    width: 110,
    align: 'center',
    render: (_, a) => (a.active ? <StatusPill color={red}>แจ้งเตือน</StatusPill> : <StatusPill color={teal}>ปกติ</StatusPill>),
  },
  {
    title: 'เกิดครั้งล่าสุด',
    key: 'last',
    width: 210,
    render: (_, a) => <span style={{ color: grey }}>{a.lastAt ? thaiDateTimeSec(a.lastAt) : '-'}</span>,
  },
]

/** แท็บย่อย "พลังงานแสงอาทิตย์" (Figma): ตัวเลือกระบบโซลาร์ของแต่ละขา → ค่าแผง + แบตเตอรี่ +
 *  กราฟ SOC 24 ชม. ทางซ้าย, ประสิทธิภาพระบบ + ตารางผลิต/ใช้ไฟรายชั่วโมง + เกณฑ์แจ้งเตือนทางขวา */
const SolarPanelYourSpeed: React.FC<Props> = ({ solars, selected, onSelect, approaches, at }) => {
  const solar = solars.find((s) => s.id === selected) ?? solars[0]
  if (!solar) {
    return <p className='fs-14 m-0 text-white/70'>ไม่พบข้อมูลระบบโซลาร์ของจุดติดตั้งนี้</p>
  }
  return <SolarSystemView solar={solar} solars={solars} onSelect={onSelect} approaches={approaches} at={at} />
}

const SolarSystemView: React.FC<{
  solar: YourSpeedSolarSite
  solars: YourSpeedSolarSite[]
  onSelect: (id: string) => void
  approaches: YourSpeedApproach[]
  at: string
}> = ({ solar, solars, onSelect, approaches, at }) => {
  const production = productionState(solar, at)
  const soc = socState(solar)
  const [leftRef, rightRef, socHeight] = useMatchColumnBottoms(SOC_CHART_HEIGHT)

  const socData = useMemo<BarChartDataPoint[]>(
    () =>
      solar.hourly.map((h) => ({
        label: dayjs(h.at).format('HH:mm'),
        tooltipLabel: `${thaiDateBE(h.at)} ${dayjs(h.at).format('HH:mm')} น.`,
        soc: h.soc,
      })),
    [solar.hourly],
  )

  // ล่าสุดอยู่บน: 12 ชั่วโมงล่าสุดตารางซ้าย, 12 ชั่วโมงก่อนหน้าตารางขวา (Figma)
  const [recent, earlier] = useMemo(() => {
    const rows: HourRow[] = [...solar.hourly].reverse().map((h) => ({ ...h, key: h.at }))
    return [rows.slice(0, 12), rows.slice(12)]
  }, [solar.hourly])

  const runDays = Math.floor(solar.runHours / 24)

  return (
    <div className='flex flex-col gap-6'>
      {solars.length > 1 && (
        <SolarSitePicker solars={solars} selected={solar.id} onSelect={onSelect} approaches={approaches} at={at} />
      )}
      <DeviceHeading
        title='ระบบผลิตพลังงานไฟฟ้าด้วยแสงอาทิตย์'
        note={`แผงเซลล์แสงอาทิตย์ ${solar.panelCount} แผง × ${solar.panelWatt} วัตต์ (${fmtNumber(solar.panelCount * solar.panelWatt)} วัตต์) • ${solar.systemVolt} V • แบตเตอรี่ ${solar.batteryAh} Ah`}
      />

      <div className='grid grid-cols-1 xl:grid-cols-[765fr_966fr] gap-6 xl:gap-7.5 items-start'>
        {/* ── ซ้าย: ค่าแผง / แบตเตอรี่ / กราฟ SOC */}
        <div ref={leftRef} className='@container flex flex-col gap-5 min-w-0'>
          <GroupHeading
            icon={<TbSun size={20} />}
            title='ข้อมูลแผงเซลล์แสงอาทิตย์ (PV Information)'
            badge={
              <StateChip color={production.color} icon={production.icon}>
                {production.text}
              </StateChip>
            }
          />
          <div className='grid grid-cols-2 @min-[620px]:grid-cols-4 gap-4'>
            <ReadingCard label='แรงดันไฟฟ้า' value={solar.pvVolt.toFixed(1)} unit='V' />
            <ReadingCard label='กระแสไฟฟ้า' value={solar.pvAmp.toFixed(2)} unit='A' />
            <ReadingCard label='กำลังไฟฟ้าที่ผลิตได้' value={fmtNumber(solar.pvWatt)} unit='W' />
            <ReadingCard label='พลังงานสะสมวันนี้' value={solar.energyToday.toFixed(2)} unit='kWh' />
          </div>

          <GroupHeading
            icon={<TbBattery2 size={20} />}
            title='ข้อมูลแบตเตอรี่ (Battery Information)'
            badge={
              <StateChip color={soc.color} icon={soc.icon}>
                {soc.text}
              </StateChip>
            }
          />
          <div className='grid grid-cols-2 @min-[620px]:grid-cols-4 gap-4'>
            <ReadingCard label='แรงดันไฟฟ้าแบตเตอรี่' value={solar.battVolt.toFixed(1)} unit='V' />
            <ReadingCard label='กระแสชาร์จแบตเตอรี่' value={solar.chargeAmp.toFixed(2)} unit='A' />
            <ReadingCard label='กำลังชาร์จแบตเตอรี่' value={fmtNumber(solar.chargeWatt)} unit='W' />
            <ReadingCard label='อุณหภูมิแบตเตอรี่' value={solar.battTemp.toFixed(1)} unit='°C' />
          </div>

          <BarChart
            accentColor={blue}
            iconCircle={false}
            showGlow={false}
            height={socHeight}
            title='ระดับประจุแบตเตอรี่ (SOC) ย้อนหลัง 24 ชั่วโมง'
            icon={<TbBatteryCharging size={26} />}
            data={socData}
            bars={SOC_BARS}
            yAxisTicks={[0, 20, 40, 60, 80, 100]}
            tooltipUnit='%'
            xAxisContainLabel
            footer={
              <div className='flex flex-col gap-4'>
                <Meter label='ระดับประจุปัจจุบัน' value={solar.soc} color={blue} />
                <Meter label='ประสิทธิภาพการติดตามจุดกำลังสูงสุด (MPPT Efficiency)' value={solar.mpptEfficiency} color={yellow} />
              </div>
            }
          />
        </div>

        {/* ── ขวา: ประสิทธิภาพระบบ / ตารางรายชั่วโมง / เกณฑ์แจ้งเตือน */}
        <div ref={rightRef} className='flex flex-col gap-5 min-w-0'>
          <PanelCardYourSpeed
            accent={blue}
            icon={<TbClipboardData size={24} />}
            title='ข้อมูลประสิทธิภาพระบบ'
            background={card}
            borderColor={card}
          >
            <div className='grid grid-cols-1 md:grid-cols-[1fr_1px_1fr] gap-x-8 gap-y-3 pl-1 pb-1'>
              <div className='flex flex-col gap-3'>
                <PerfRow label='ประสิทธิภาพการติดตามจุดกำลังสูงสุด (MPPT)' value={`${solar.mpptEfficiency.toFixed(1)} %`} />
                <PerfRow label='กำลังไฟฟ้าสูงสุดของระบบ' value={`${fmtNumber(solar.peakPower)} W`} />
                <PerfRow label='ชั่วโมงการทำงานสะสม' value={`${fmtNumber(solar.runHours)} ชม. (${fmtNumber(runDays)} วัน)`} />
              </div>
              <div className='hidden md:block' style={{ background: '#414141' }} aria-hidden />
              <div className='flex flex-col gap-3'>
                <PerfRow label='พลังงานที่ผลิตได้วันนี้' value={`${solar.energyToday.toFixed(2)} kWh`} />
                <PerfRow label='ขนาดแผงติดตั้ง' value={`${solar.panelCount} × ${solar.panelWatt} W`} />
                <PerfRow label='ความจุแบตเตอรี่' value={`${solar.systemVolt} V ${solar.batteryAh} Ah`} />
              </div>
            </div>
          </PanelCardYourSpeed>

          <PanelCardYourSpeed
            accent={blue}
            icon={<TbBolt size={24} />}
            title='กำลังไฟฟ้าที่ผลิตได้และการใช้พลังงานของระบบ ย้อนหลัง 24 ชั่วโมง'
            background={card}
            borderColor={card}
          >
            <ConfigProvider theme={BLUE_TABLE_THEME}>
              {/* สองตารางวางคู่กันตั้งแต่กล่องกว้าง 744 (จอ 1536 = 754) — เรียงซ้อนแล้วคอลัมน์ขวาสูงจน
                  กราฟ SOC ฝั่งซ้ายต้องยืดเกือบเท่าตัว; ตารางละ 364 = เนื้อหาจริงไม่ต้องเลื่อน */}
              <div className='@container'>
                <div className='grid grid-cols-1 @min-[744px]:grid-cols-2 gap-x-4 gap-y-4'>
                  {[recent, earlier].map((rows, i) => (
                    <Table<HourRow>
                      key={i}
                      rowKey='key'
                      columns={hourColumns}
                      dataSource={rows}
                      pagination={false}
                      size='middle'
                      // เห็น 5 ชั่วโมงแล้วเลื่อนดูที่เหลือในตาราง (Figma)
                      scroll={{ x: 364, y: 236 }}
                      locale={{ emptyText: 'ไม่พบข้อมูล' }}
                    />
                  ))}
                </div>
              </div>
            </ConfigProvider>
          </PanelCardYourSpeed>

          <PanelCardYourSpeed
            accent={blue}
            icon={<TbBell size={24} />}
            title='สถานะการแจ้งเตือนระบบไฟฟ้า (Alarm)'
            background={card}
            borderColor={card}
          >
            <ConfigProvider theme={BLUE_TABLE_THEME}>
              <Table<YourSpeedSolarAlarm>
                rowKey='key'
                columns={alarmColumns}
                dataSource={solar.alarms}
                pagination={false}
                size='middle'
                scroll={{ x: 870 }}
              />
            </ConfigProvider>
          </PanelCardYourSpeed>
        </div>
      </div>
    </div>
  )
}

export default React.memo<Props>(SolarPanelYourSpeed)
