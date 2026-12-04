"use client"
import React from 'react'
import { Tooltip } from 'antd'
import { TbAlertTriangle, TbCircleCheck, TbGridDots, TbRosetteFilled } from 'react-icons/tb'
import { fmtNumber } from '@/utils/formatNumber'
import {
  DENSITY_LEVELS,
  DENSITY_SLOT_HOURS,
  densityLevelOf,
  hourLabel,
  TRAFFIC_COLOR,
  type Movement,
  type SpeedBandResult,
} from '../../../data/traffic'
import PanelCardYourSpeed from './PanelCardYourSpeed'

interface Props {
  movements: Movement[]
  /** `matrix[movement][slot]` (%) — ยังไม่มีข้อมูล = null */
  matrix: (number | null)[][]
  bands: SpeedBandResult[]
  overCount: number
  overShare: number
  speedLimit: number
}

const { blue, yellow, red, teal, grey } = TRAFFIC_COLOR

const Legend: React.FC = () => (
  <ul className='m-0 p-0 list-none flex flex-wrap gap-x-6 gap-y-2 mb-4'>
    {DENSITY_LEVELS.map((level) => (
      <li key={level.key} className='inline-flex items-center gap-2'>
        <span className='w-3 h-3 rounded-full shrink-0' style={{ background: level.color }} />
        <span className='fs-12' style={{ color: level.color }}>
          {level.label}
        </span>
      </li>
    ))}
  </ul>
)

/** พื้นที่กราฟการกระจายความเร็ว (px) และความสูงของแท่งที่มากที่สุด (เหลือที่ให้ป้าย %) */
const BAR_AREA = 190
const BAR_MAX = BAR_AREA - 30

/** ช่องของเมทริกซ์: ป้ายเวลา 2 ชั่วโมง 12 ช่อง — กว้างอย่างน้อย 44px (มือถือ/จอแคบเลื่อนข้าง) */
const GRID_COLS = 'minmax(76px, auto) repeat(12, minmax(44px, 1fr))'

/** แถวที่ 2 ของแท็บ: เมทริกซ์ความหนาแน่น (การเคลื่อนที่ × ช่วงเวลา) + การกระจายความเร็ว */
const DensitySpeedYourSpeed: React.FC<Props> = ({ movements, matrix, bands, overCount, overShare, speedLimit }) => {
  const maxShare = bands.reduce((max, b) => Math.max(max, b.share), 0)
  const slots = matrix[0]?.length ?? 0

  return (
    <div className='grid grid-cols-1 xl:grid-cols-[1060fr_681fr] gap-5'>
      <PanelCardYourSpeed
        borderColor={'transparent'}
        className='h-full'
        accent={blue}
        icon={<TbRosetteFilled size={30} />}
        title='ความหนาแน่นของจราจรแยกตามทิศทางและช่วงเวลา'
        subtitle='เมทริกซ์วิเคราะห์ระดับความหนาแน่นของการจราจร (Traffic Density Matrix) โดยจำแนกสภาพการจราจรออกเป็น 5 ระดับ'
      >
        <Legend />
        <div className='overflow-x-auto flex-1 flex flex-col justify-center'>
          <div className='grid gap-1.5 min-w-max xl:min-w-0' style={{ gridTemplateColumns: GRID_COLS }}>
            <span className='fs-12 self-center' style={{ color: grey }}>
              ช่วงเวลา
            </span>
            {Array.from({ length: slots }, (_, slot) => (
              <span key={slot} className='fs-12 text-center leading-tight whitespace-pre-line' style={{ color: grey }}>
                {`${hourLabel(slot * DENSITY_SLOT_HOURS)}\n-\n${hourLabel((slot + 1) * DENSITY_SLOT_HOURS)}`}
              </span>
            ))}
            {movements.map((m, row) => (
              <React.Fragment key={m.key}>
                <span className='fs-12 text-white leading-tight self-center pr-1'>
                  {m.shortLabel[0]}
                  <br />
                  {m.shortLabel[1]}
                </span>
                {(matrix[row] ?? []).map((value, slot) => {
                  const time = `${hourLabel(slot * DENSITY_SLOT_HOURS)} - ${hourLabel((slot + 1) * DENSITY_SLOT_HOURS)} น.`
                  if (value === null) {
                    return (
                      <Tooltip key={slot} title={`${m.label} · ${time} · ยังไม่มีข้อมูล`}>
                        <span className='fs-12 rounded-md flex items-center justify-center min-h-9' style={{ background: '#1A1A1A', color: '#5B5B5B' }}>
                          -
                        </span>
                      </Tooltip>
                    )
                  }
                  const level = densityLevelOf(value)
                  return (
                    <Tooltip key={slot} title={`${m.label} · ${time} · ${Math.round(value)}% (${level.label})`}>
                      <span
                        className='fs-12 rounded-md flex items-center justify-center min-h-9 tabular-nums'
                        style={{ background: `${level.color}4D`, color: level.color }}
                      >
                        {Math.round(value)}%
                      </span>
                    </Tooltip>
                  )
                })}
              </React.Fragment>
            ))}
          </div>
        </div>
      </PanelCardYourSpeed>

      <PanelCardYourSpeed
        className='h-full'
        accent={yellow}
        icon={<TbGridDots size={30} />}
        title='การกระจายความเร็วของยานพาหนะ (Speed Distribution)'
        subtitle={`จัดหมวดหมู่ความเร็วสะสมตามระดับความปลอดภัย (ความเร็วมาตรฐาน ${fmtNumber(speedLimit)} กม./ชม.)`}
        borderColor='transparent'
      >
        <Legend />
        <div className='mt-auto flex items-end gap-2' style={{ height: BAR_AREA }}>
          {bands.map((band) => (
            <Tooltip key={band.label} title={`${band.label} กม./ชม. · ${fmtNumber(band.count)} คัน (${band.share.toFixed(1)}%)`}>
              <div className='flex-1 min-w-0 flex flex-col justify-end items-center gap-2'>
                <span className='fs-12 tabular-nums leading-none' style={{ color: grey }}>
                  {band.share > 0 && band.share < 1 ? '<1' : Math.round(band.share)}%
                </span>
                <div
                  className='w-full'
                  style={{
                    // สูงเทียบช่วงที่มากที่สุด อย่างน้อย 4px ให้เห็นว่ามีช่วงนี้
                    height: maxShare > 0 ? Math.max(4, (band.share / maxShare) * BAR_MAX) : 4,
                    background: band.level.color,
                  }}
                />
              </div>
            </Tooltip>
          ))}
        </div>
        <div className='flex gap-2 mt-2'>
          {bands.map((band) => (
            <span key={band.label} className='flex-1 min-w-0 text-center fs-12 whitespace-nowrap' style={{ color: grey }}>
              {band.label}
            </span>
          ))}
        </div>
        {overCount > 0 ? (
          <p className='fs-12 m-0 mt-4 rounded-md px-3 py-2.5 flex items-center gap-2' style={{ background: `${red}1F`, color: red }}>
            <TbAlertTriangle size={22} className='shrink-0' aria-hidden />
            มียานพาหนะใช้ความเร็วเกินกฎหมายกำหนด {overShare.toFixed(overShare < 1 ? 1 : 0)}% ({fmtNumber(overCount)} คัน)
          </p>
        ) : (
          <p className='fs-12 m-0 mt-4 rounded-md px-3 py-2.5 flex items-center gap-2' style={{ background: `${teal}1A`, color: teal }}>
            <TbCircleCheck size={22} className='shrink-0' aria-hidden />
            ไม่พบยานพาหนะใช้ความเร็วเกินกฎหมายกำหนด
          </p>
        )}
      </PanelCardYourSpeed>
    </div>
  )
}

export default React.memo<Props>(DensitySpeedYourSpeed)
