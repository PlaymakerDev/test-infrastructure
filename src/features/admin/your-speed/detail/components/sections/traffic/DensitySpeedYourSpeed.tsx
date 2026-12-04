import React, { Fragment } from 'react'
import { Tooltip } from 'antd'
import { TbAlertTriangle, TbCircleCheck, TbGridDots, TbRosetteFilled } from 'react-icons/tb'
import { fmtNumber } from '@/utils/formatNumber'
import {
  DENSITY_SLOT_HOURS,
  densityLevelOf,
  hourLabel,
  TRAFFIC_COLOR,
  type Movement,
  type SpeedBandResult,
} from '../../../data/traffic'
import PanelCardYourSpeed from './PanelCardYourSpeed'
import Legend from './Legend'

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

/** พื้นที่กราฟการกระจายความเร็ว (px) และความสูงของแท่งที่มากที่สุด (เหลือที่ให้ป้าย %) */
const BAR_AREA = 190
const BAR_MAX = BAR_AREA - 30

/** คอลัมน์ของเมทริกซ์: ป้ายแถวกว้างคงที่ (ชื่อทิศยาวตัดด้วย … ชี้ดู tooltip) + ช่วงเวลา 2 ชั่วโมง
 *  12 ช่อง กว้างอย่างน้อย 44px (มือถือ/จอแคบเลื่อนข้าง) */
const GRID_COLS = '88px repeat(12, minmax(44px, 1fr))'

/** แถวที่ 2 ของแท็บ: เมทริกซ์ความหนาแน่น (การเคลื่อนที่ × ช่วงเวลา) + การกระจายความเร็ว */
const DensitySpeedYourSpeed: React.FC<Props> = (props) => {
  const {
    movements,
    matrix,
    bands,
    overCount,
    overShare,
    speedLimit
  } = props
  const maxShare = bands.reduce((max, b) => Math.max(max, b.share), 0)
  const slots = matrix[0]?.length ?? 0

  return (
    <div className='grid grid-cols-1 xl:grid-cols-[1060fr_681fr] gap-5'>
      <PanelCardYourSpeed
        borderColor='transparent'
        className='h-full'
        accent={blue}
        icon={<TbRosetteFilled className='fs-24' />}
        title='ความหนาแน่นของจราจรแยกตามทิศทางและช่วงเวลา'
        subtitle='เมทริกซ์วิเคราะห์ระดับความหนาแน่นของการจราจร (Traffic Density Matrix) โดยจำแนกสภาพการจราจรออกเป็น 5 ระดับ'
      >
        <Legend />
        <div className='overflow-x-auto flex-1 flex flex-col justify-center'>
          <div
            className='grid gap-1.5 min-w-max xl:min-w-0'
            style={{
              gridTemplateColumns: GRID_COLS
            }}
          >
            <p className={`fs-12 self-center text-[${grey}]`}>
              ช่วงเวลา
            </p>
            {Array.from({ length: slots }, (_, slot) => (
              <p
                key={slot}
                className={`fs-12 text-center leading-tight whitespace-pre-line text-[${grey}]`}
              >
                {`${hourLabel(slot * DENSITY_SLOT_HOURS)}\n-\n${hourLabel((slot + 1) * DENSITY_SLOT_HOURS)}`}
              </p>
            ))}
            {movements.map((m, row) => (
              <Fragment key={m.key}>
                <Tooltip title={m.label}>
                  <div className='min-w-0 pr-1 self-center'>
                    <p className='fs-12 leading-tight truncate'>{m.shortLabel[0]}</p>
                    <p className='fs-12 leading-tight truncate'>{m.shortLabel[1]}</p>
                  </div>
                </Tooltip>
                {(matrix[row] ?? []).map((value, slot) => {
                  const time = `${hourLabel(slot * DENSITY_SLOT_HOURS)} - ${hourLabel((slot + 1) * DENSITY_SLOT_HOURS)} น.`
                  if (!value) {
                    return (
                      <Tooltip
                        key={slot}
                        title={`${m.label} · ${time} · ยังไม่มีข้อมูล`}
                      >
                        <span className='bg-[#1A1A1A] text-[#5B5B5B] rounded-md flex items-center justify-center min-h-9'                        >
                          <p className='fs-12'>-</p>
                        </span>
                      </Tooltip>
                    )
                  }
                  const level = densityLevelOf(value)
                  return (
                    <Tooltip key={slot} title={`${m.label} · ${time} · ${Math.round(value)}% (${level.label})`}>
                      <span
                        className='rounded-md flex items-center justify-center min-h-9'
                        style={{
                          background: `${level.color}4D`,
                          color: level.color
                        }}
                      >
                        <p className='fs-12 tabular-nums'>{Math.round(value)}%</p>
                      </span>
                    </Tooltip>
                  )
                })}
              </Fragment>
            ))}
          </div>
        </div>
      </PanelCardYourSpeed>

      <PanelCardYourSpeed
        className='h-full'
        accent={yellow}
        icon={<TbGridDots className='fs-24' />}
        title='การกระจายความเร็วของยานพาหนะ (Speed Distribution)'
        subtitle={`จัดหมวดหมู่ความเร็วสะสมตามระดับความปลอดภัย (ความเร็วมาตรฐาน ${fmtNumber(speedLimit)} กม./ชม.)`}
        borderColor='transparent'
      >
        <Legend />
        <div className='mt-auto flex items-end gap-2' style={{ height: BAR_AREA }}>
          {bands.map((band) => (
            <Tooltip
              key={band.label}
              title={`${band.label} กม./ชม. · ${fmtNumber(band.count)} คัน (${band.share.toFixed(1)}%)`}
            >
              <div className='flex-1 min-w-0 flex flex-col justify-end items-center gap-2'>
                <p className={`fs-12 tabular-nums leading-none text-[${grey}]`}>
                  {band.share > 0 && band.share < 1 ? '<1' : Math.round(band.share)}%
                </p>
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
            <p
              key={band.label}
              className={`flex-1 min-w-0 text-center fs-12 whitespace-nowrap text-[${grey}]`}
            >
              {band.label}
            </p>
          ))}
        </div>
        {overCount > 0 ? (
          <div
            className='m-0 mt-4 rounded-md px-3 py-2.5 flex items-center gap-2'
            style={{
              background: `${red}1F`,
              color: red
            }}
          >
            <TbAlertTriangle
              className='fs-18 shrink-0'
              aria-hidden
            />
            <p className='fs-12'>มียานพาหนะใช้ความเร็วเกินกฎหมายกำหนด {overShare.toFixed(overShare < 1 ? 1 : 0)}% ({fmtNumber(overCount)} คัน)</p>
          </div>
        ) : (
          <div
            className='m-0 mt-4 rounded-md px-3 py-2.5 flex items-center gap-2'
            style={{
              background: `${teal}1A`,
              color: teal
            }}
          >
            <TbCircleCheck
              className='fs-18 shrink-0'
              aria-hidden
            />
            <p className='fs-12'>ไม่พบยานพาหนะใช้ความเร็วเกินกฎหมายกำหนด</p>
          </div>
        )}
      </PanelCardYourSpeed>
    </div>
  )
}

export default React.memo<Props>(DensitySpeedYourSpeed)
