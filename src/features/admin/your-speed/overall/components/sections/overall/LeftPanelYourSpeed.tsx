"use client"
import React, { useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { TbSolarPanel } from 'react-icons/tb'
import { fmtNumber } from '@/utils/formatNumber'
import type { YourSpeedRadarCount } from '@/types/your-speed'
import type { YourSpeedFeaturedView } from '../../../data/view'

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? ''

interface Props {
  /** จุดติดตั้งที่ยกมาแสดง — null ระหว่างโหลด / ไม่มีข้อมูล; ช่องที่แหล่งข้อมูลไม่มีเป็น null → "-" */
  point: YourSpeedFeaturedView | null
  isLoading: boolean
  detailHref: (id: number) => string
}

const SUB = '#979797'
const dash = (v: number | null, digits = 0) => (v === null ? '-' : fmtNumber(v, digits))

const PHASE_WORD: Record<number, string> = { 3: 'Three Phase', 4: 'Four Phase', 5: 'Five Phase' }

// ไล่เฉดน้ำเงินเข้ม → อ่อน — 3 เรดาร์ใช้ 3 สีของ Figma ตรงตัว (#0070F0 · #318EF7 ·
// #66AEFF, วัดจากภาพแบบ) อีก 2 สีเติมให้ไล่กันสำหรับ 4–5 เรดาร์
const SHADES: string[] = ['#0058C0', '#0070F0', '#318EF7', '#4C9EFB', '#66AEFF']
// สีตัวอักษรบนแท่งเหมือนกันทุกแท่ง ตาม Figma (user 2026-11-19): % ขาว, จำนวนคันดำ,
// Dens เหลือง
const BAR_TEXT = { share: '#FFFFFF', count: '#212121', density: '#FCD116' } as const
// เลือกเฉดตามจำนวนเรดาร์ (3 ตัว = สามสีของ Figma)
const SHADE_PICK: Record<number, number[]> = {
  1: [1],
  2: [1, 4],
  3: [1, 2, 4],
  4: [0, 1, 2, 4],
  5: [0, 1, 2, 3, 4],
}
const shadeFor = (index: number, total: number): string => {
  const pick = SHADE_PICK[Math.min(Math.max(total, 1), 5)]
  return SHADES[pick[Math.min(index, pick.length - 1)]]
}

const POWER_CHIPS: { label: string; unit: string; key: 'volt' | 'amp' | 'watt' | 'batt' | 'temp' }[] = [
  { label: 'Volt', unit: 'V (แผงโซลาร์)', key: 'volt' },
  { label: 'Amp', unit: 'A (แผงโซลาร์)', key: 'amp' },
  { label: 'Watt', unit: 'W (แผงโซลาร์)', key: 'watt' },
  { label: 'Batt', unit: 'V (แบตเตอรี่)', key: 'batt' },
  { label: 'Temp', unit: '°C', key: 'temp' },
]

/** `color`: the card's border and title — สายหลัก #FCD116, สายรอง #FFB100 (user 2026-11-19). */
const VolumeCard: React.FC<{ title: string; volume: number | null; maxSpeed: number | null; color: string }> = ({
  title,
  volume,
  maxSpeed,
  color,
}) => (
  <div
    className='min-w-0 rounded-[14px] px-2.5 py-2.5 flex flex-col'
    style={{ background: '#191919', border: `1px solid ${color}` }}
  >
    <p className='m-0 text-right leading-none whitespace-nowrap'>
      <span className='fs-22 font-bold text-white tabular-nums'>{dash(volume)}</span>
      {volume !== null && <span className='fs-12 ml-1' style={{ color: SUB }}>คัน</span>}
    </p>
    <p className='fs-12 font-bold m-0 mt-2 leading-snug text-right' style={{ color }}>{title}</p>
    <p className='fs-12 m-0 mt-0.5 leading-snug text-right' style={{ color: SUB }}>
      ความเร็วสูงสุด : {maxSpeed === null ? '-' : `${fmtNumber(maxSpeed)} กิโลเมตร/ชั่วโมง`}
    </p>
  </div>
)

/** แท่งสัดส่วนปริมาณรถแยกตามเรดาร์ — 3 เรดาร์แสดง 3 บรรทัดในแท่ง (ตาม Figma);
 *  4–5 เรดาร์แท่งแคบเกินไปสำหรับตัวอักษร 14px จึงเหลือแค่ % ในแท่ง
 *  แล้วย้าย คัน/Dens ไปเป็นรายการใต้แท่ง */
const RadarShareBar: React.FC<{ radars: YourSpeedRadarCount[] }> = ({ radars }) => {
  const compact = radars.length > 3

  if (radars.length === 0) {
    return (
      <div className='flex flex-col gap-2'>
        <p className='fs-12 font-bold m-0 text-white'>ปริมาณยานพาหนะที่ตรวจจับ</p>
        <div className='flex items-center justify-center rounded-xl min-h-10' style={{ background: '#191919', border: '1px dashed #363636' }}>
          <span className='fs-12' style={{ color: SUB }}>-</span>
        </div>
      </div>
    )
  }

  return (
    <div className='flex flex-col gap-2'>
      {/* The legend on the title's line at 10px (fs-10), as Figma (user 2026-11-19).
          The title wraps before the legend does. */}
      <div className='flex items-center justify-between gap-2'>
        <p className='fs-12 font-bold m-0 text-white min-w-0'>ปริมาณยานพาหนะที่ตรวจจับ</p>
        {!compact && (
          <div className='flex items-center gap-2 shrink-0'>
            {radars.map((r, i) => (
              <span key={r.radarId} className='inline-flex items-center gap-1 fs-10 leading-none whitespace-nowrap' style={{ color: '#979797' }}>
                <span className='inline-block w-1.5 h-1.5 rounded-full shrink-0' style={{ background: shadeFor(i, radars.length) }} />
                {r.radarId}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className='flex w-full gap-0.5 rounded-xl overflow-hidden'>
        {radars.map((r, i) => {
          const shade = shadeFor(i, radars.length)
          return (
            <div
              key={r.radarId}
              title={`${r.radarId} (Phase ${r.phase}) · ${fmtNumber(r.count)} คัน · Dens ${r.density.toFixed(1)}`}
              className='flex flex-col items-center justify-center text-center min-w-0 px-1 leading-tight'
              style={{
                flex: `${Math.max(r.share, 1)} 1 0`,
                minWidth: compact ? 50 : 78,
                minHeight: compact ? 40 : 76,
                background: shade,
              }}
            >
              <span className='fs-12 font-bold tabular-nums' style={{ color: BAR_TEXT.share }}>{r.share.toFixed(1)}%</span>
              {!compact && (
                <>
                  <span className='fs-12 tabular-nums whitespace-nowrap' style={{ color: BAR_TEXT.count }}>
                    {fmtNumber(r.count)} คัน
                  </span>
                  <span className='fs-12 tabular-nums whitespace-nowrap' style={{ color: BAR_TEXT.density }}>
                    Dens {r.density.toFixed(1)}
                  </span>
                </>
              )}
            </div>
          )
        })}
      </div>

      {compact && (
        <ul className='m-0 p-0 list-none flex flex-col gap-1'>
          {radars.map((r, i) => (
            <li key={r.radarId} className='flex items-center justify-between gap-2 fs-12'>
              <span className='inline-flex items-center gap-1.5 min-w-0 text-white'>
                <span className='inline-block w-2 h-2 rounded-full shrink-0' style={{ background: shadeFor(i, radars.length) }} />
                <span className='whitespace-nowrap'>{r.radarId}</span>
              </span>
              <span className='tabular-nums whitespace-nowrap' style={{ color: '#979797' }}>
                {fmtNumber(r.count)} คัน · Dens {r.density.toFixed(1)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const SocBar: React.FC<{ soc: number | null }> = ({ soc }) => {
  if (soc === null) {
    return (
      <div className='flex flex-col gap-2'>
        <p className='fs-12 font-bold m-0 text-white'>ระดับประจุแบตเตอรี่ (SOC)</p>
        <div className='flex items-center w-full h-[25px] rounded-lg overflow-hidden' style={{ background: '#363636' }}>
          <span className='fs-12 font-bold text-white ml-2'>-</span>
        </div>
      </div>
    )
  }
  const pct = Math.min(Math.max(soc, 0), 100)
  // แถบสั้นเกินกว่าจะวางตัวเลขไว้ข้างใน → ย้ายตัวเลขไปต่อท้ายแถบ (ตัวขาวบนราง)
  const labelInside = pct >= 30
  return (
    <div className='flex flex-col gap-2'>
      <p className='fs-12 font-bold m-0 text-white'>ระดับประจุแบตเตอรี่ (SOC)</p>
      {/* 25px tall, as Figma (user 2026-11-19 — 28px read too big). */}
      <div className='flex items-center w-full h-[25px] rounded-lg overflow-hidden' style={{ background: '#363636' }}>
        <div
          className='h-full flex items-center justify-center rounded-lg'
          style={{ width: `${pct}%`, background: '#05F2DB' }}
        >
          {labelInside && <span className='fs-12 font-bold tabular-nums' style={{ color: '#191919' }}>{pct.toFixed(1)}%</span>}
        </div>
        {!labelInside && <span className='fs-12 font-bold tabular-nums text-white ml-2'>{pct.toFixed(1)}%</span>}
      </div>
    </div>
  )
}

/** LEFT rail — สรุปตู้ Your Speed หนึ่งจุด: Phase, ค่าไฟฟ้าโซลาร์, ปริมาณจราจร
 *  สายหลัก/สายรอง, สัดส่วนรถแยกตามเรดาร์, ระดับแบตเตอรี่ และการ์ดสถานะ 2 ใบ
 *
 *  โครงกล่อง/ชิป/การ์ดสถานะยกมาจาก `LeftPanelTrafficLighting` (หน้า Street Light)
 *  เพื่อให้ rail ซ้ายของสองเมนูหน้าตาเดียวกัน */
const LeftPanelYourSpeed: React.FC<Props> = ({ point, isLoading, detailHref }) => {
  const router = useRouter()

  // สายหลักขึ้นก่อน แล้วค่อยสายรอง (ลำดับเดียวกับ Figma: RDR-E · RDR-W · RDR-M)
  const radars = useMemo(
    () =>
      [...(point?.radars ?? [])].sort((a, b) =>
        a.role === b.role ? a.phase - b.phase : a.role === 'main' ? -1 : 1,
      ),
    [point],
  )

  if (!point) {
    return (
      <div className='min-h-full rounded-[20px] bg-[#2B2B2B] p-3 sm:p-4 flex items-center justify-center'>
        <p className='fs-12 m-0' style={{ color: '#979797' }}>{isLoading ? 'กำลังโหลด...' : 'ไม่พบข้อมูล'}</p>
      </div>
    )
  }

  const isOnline = point.connection === 'online'
  const solarText = point.solar === null ? '-' : point.solar === 'connected' ? 'เชื่อมต่อปกติ' : 'ไม่เชื่อมต่อ'
  const phase = point.phaseCount && point.phaseCount > 0 ? point.phaseCount : null

  return (
    // As tall as its content (user 2026-11-19: the inner card used to stretch to the
    // rail's height, leaving a gap under SOC) — the right rail's cards hug theirs too.
    <div className='@container rounded-[20px] bg-[#2B2B2B] p-3 sm:p-4 flex flex-col'>
      <div className='flex flex-col gap-1 min-w-0 shrink-0'>
        <p className='fs-12 font-normal m-0' style={{ color: '#66AEFF' }}>{point.installPoint}</p>
        <div className='flex flex-row items-center gap-2 justify-between'>
          <p className='fs-12 font-normal m-0 min-w-0 truncate' style={{ color: SUB }}>IMEI : {point.imei || '-'}</p>
          <button
            type='button'
            className='shrink-0 flex items-center justify-center border-0 cursor-pointer p-0 fs-12 font-normal text-white leading-none'
            style={{ width: 80, height: 27, borderRadius: 88, background: '#212121' }}
            onClick={() => router.push(detailHref(point.id))}
          >
            ดูเพิ่มเติม
          </button>
        </div>
      </div>

      <div
        className='mt-3 rounded-[20px] w-full min-w-0 p-3 sm:p-4 flex flex-col gap-3 relative isolate overflow-hidden'
        style={{ background: '#191919CC' }}
      >
        <div className='relative flex flex-col items-center justify-center text-center py-1'>
          {/* Figma: an ellipse in #66AEFF80, blurred, behind "N Phase" (user 2026-11-19) —
              the card clips it to its rounded corners. */}
          <div
            aria-hidden
            className='pointer-events-none absolute left-1/2 top-1/2 -z-10 w-[62%] h-[150%] -translate-x-1/2 -translate-y-1/2 rounded-[50%]'
            style={{ background: '#66AEFF80', filter: 'blur(36px)' }}
          />
          {/* fs-h1 = 32px on a desktop, as Figma (22px on a phone) — Tailwind's
              text-[32px] lives in a layer and lost to the site's unlayered
              `p { font-size }`: it showed 16px. */}
          <p className='fs-h1 font-bold m-0 text-white leading-none'>
            {phase ?? '-'} Phase
          </p>
          <p className='fs-12 font-normal m-0 mt-1' style={{ color: '#66AEFF' }}>
            {phase === null ? '-' : (PHASE_WORD[phase] ?? `${phase} Phase`)}
          </p>
        </div>

        <div className='grid grid-cols-5 gap-1 sm:gap-1.5 w-full min-w-0'>
          {POWER_CHIPS.map((chip) => {
            const value = point.power ? fmtNumber(point.power[chip.key], 1) : '-'
            return (
              <div
                key={chip.key}
                title={`${chip.label} : ${value} ${chip.unit}`}
                className='flex flex-col items-center justify-center rounded-[10px] w-full min-w-0 min-h-[56px] sm:min-h-[60px] px-0.5 py-1.5 overflow-hidden'
                style={{ background: '#191919', border: '1px solid #66AEFF' }}
              >
                <span className='fs-12 font-bold m-0 leading-none' style={{ color: '#66AEFF' }}>{chip.label}</span>
                <span className='fs-12 font-normal m-0 mt-1.5 text-white tabular-nums leading-none text-center w-full min-w-0 truncate'>
                  {value}
                </span>
              </div>
            )
          })}
        </div>

        <div className='grid grid-cols-2 gap-2'>
          <VolumeCard title='ปริมาณจราจรสายหลัก' volume={point.mainVolume} maxSpeed={point.mainMaxSpeed} color='#FCD116' />
          <VolumeCard title='ปริมาณจราจรสายรอง' volume={point.minorVolume} maxSpeed={point.minorMaxSpeed} color='#FFB100' />
        </div>

        <RadarShareBar radars={radars} />
        <SocBar soc={point.power?.soc ?? null} />
      </div>

      {/* Side by side once the card has room for Figma's sizes on one line each
          ("สถานะ Solar Power" 16px is 140px: two cards need ≥ 392px) — stacked in a
          narrower rail and on a phone rather than breaking a title in two. */}
      <div className='grid grid-cols-1 @min-[400px]:grid-cols-2 gap-2 mt-2 shrink-0'>
        <div
          className='min-w-0 rounded-[16px] px-2.5 py-2.5 flex flex-col gap-1.5'
          style={{ background: '#66AEFF1A', border: '2px solid #6666FF' }}
        >
          <div className='flex items-center gap-1.5 min-w-0'>
            <img src={`${BASE_PATH}/images/Lighting/icel1.png`} alt='' width={22} height={22} className='shrink-0 w-5.5 h-5.5' />
            <p className='fs-14 font-bold m-0 leading-tight' style={{ color: '#6666FF' }}>สถานะการเชื่อมต่อ</p>
          </div>
          <p className='fs-18 font-bold m-0 text-white leading-tight'>{isOnline ? 'ออนไลน์' : 'ออฟไลน์'}</p>
        </div>
        <div
          className='min-w-0 rounded-[16px] px-2.5 py-2.5 flex flex-col gap-1.5'
          style={{ background: '#66AEFF1A', border: '2px solid #B066FF' }}
        >
          <div className='flex items-center gap-1.5 min-w-0'>
            <TbSolarPanel size={22} color='#B066FF' className='shrink-0' />
            <p className='fs-14 font-bold m-0 leading-tight' style={{ color: '#B066FF' }}>สถานะ Solar Power</p>
          </div>
          <p className='fs-18 font-bold m-0 text-white leading-tight'>{solarText}</p>
        </div>
      </div>
    </div>
  )
}

export default React.memo(LeftPanelYourSpeed)
