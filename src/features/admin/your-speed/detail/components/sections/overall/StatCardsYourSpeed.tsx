"use client"
import React, { useSyncExternalStore } from 'react'
import { TbAlertCircle, TbCar, TbGauge } from 'react-icons/tb'
import { fmtNumber } from '@/utils/formatNumber'
import type { YourSpeedApproach } from '@/types/your-speed'
import type { TwinLiveStore } from '../../../data/twin/liveStore'
import type { YourSpeedOverviewSummary } from '../../../data/view'
import { LIME, PURPLE, RED, SKY, SUB, TEAL, WHITE } from '../../constants'
import { alertState, getServerSnapshot, hourAfter, noLiveData } from '../../../helpers/speedHelper'
import { BeaconIcon, RadarSightIcon } from '@/components/icon'

interface Props {
  approaches: YourSpeedApproach[]
  summary: YourSpeedOverviewSummary
  store: TwinLiveStore
}

const StatCardsYourSpeed: React.FC<Props> = (props) => {
  const { approaches, summary, store } = props
  const live = useSyncExternalStore(store.subscribe, store.get, getServerSnapshot)
  const { peak } = summary

  const alert = alertState(live)
  const radarsKnown = live.ready && !noLiveData(live)

  const mainRadars = approaches
    .filter((leg) => leg.role === 'main')
    .sort((a, b) => a.phase - b.phase)
    .slice(0, 2)

  return (
    <div className='grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6 gap-3'>
      {/* CARD 1 */}
      <div className={`min-w-0 rounded-2xl px-5 py-4 border-2 border-white bg-[${WHITE}1A]`}>
        <div className={`flex items-center gap-2 min-w-0 text-[${WHITE}]`}>
          <span className='inline-flex shrink-0'>
            <TbAlertCircle className='fs-24' />
          </span>
          <h4 className={`m-0 leading-tight min-w-0 text-[${WHITE}]`}>
            สถานะการแจ้งเตือน
          </h4>
        </div>
        <h1 className={`tabular-nums text-[${alert.color}]`}>{alert.text}</h1>
      </div>

      {/* CARD 2 */}
      <div className={`min-w-0 rounded-2xl px-5 py-4 border-2 border-[${LIME}] bg-[${LIME}1A]`}>
        <div className={`flex items-center gap-2 min-w-0 text-[${LIME}]`}>
          <span className='inline-flex shrink-0'>
            <TbCar className='fs-24' />
          </span>
          <h4 className={`m-0 leading-tight min-w-0 text-[${LIME}]`}>
            ปริมาณจราจร
          </h4>
        </div>
        <h1 className={`tabular-nums`}>
          {fmtNumber(Number(summary.mainVolume)) || 0} <span className='fs-12 font-normal text-white/50'>คัน</span>
        </h1>
      </div>

      {/* CARD 3 */}
      <div className={`min-w-0 rounded-2xl px-5 py-4 border-2 border-[${TEAL}] bg-[${TEAL}1A]`}>
        <div className={`flex items-center gap-2 min-w-0 text-[${TEAL}]`}>
          <span className='inline-flex shrink-0'>
            <TbGauge className='fs-24' />
          </span>
          <h4 className={`m-0 leading-tight min-w-0 text-[${TEAL}]`}>
            ความเร็วเฉลี่ย
          </h4>
        </div>
        <h1 className={`tabular-nums`}>
          {fmtNumber(Number(summary.avgSpeed), 1) || 0} <span className='fs-12 font-normal text-white/50'>กม./ชม.</span>
        </h1>
      </div>

      {/* CARD 4 */}
      <div className={`min-w-0 rounded-2xl px-5 py-4 border-2 border-[${SKY}] bg-[${SKY}1A]`}>
        <div className={`flex items-center gap-2 min-w-0 text-[${SKY}]`}>
          <span className='inline-flex shrink-0'>
            <BeaconIcon width={28} height={28} className={`text-[${SKY}]`} />
          </span>
          <h4 className={`m-0 leading-tight min-w-0 text-[${SKY}]`}>
            ความถี่ป้ายเตือนทำงาน
          </h4>
        </div>
        <h1 className={`tabular-nums`}>
          {fmtNumber(Number(summary.warnings24h), 1) || 0} <span className='fs-12 font-normal text-white/50'>ครั้ง</span>
        </h1>
        <p className={`fs-12 m-0 leading-snug text-white/50`}>
          {peak ? `แจ้งเตือนมากที่สุด : ${fmtNumber(peak.warnings)} ครั้ง (${peak.label}-${hourAfter(peak.label)} น.)` : 'แจ้งเตือนมากที่สุด : -'}
        </p>
      </div>

      {/* CARD 5 */}
      {mainRadars.map((leg, i) => {
        const detected = live.radars[leg.radarId]?.detected ?? false
        return (
          <div
            key={leg.radarId}
            className={`min-w-0 rounded-2xl px-5 py-4 border-2 border-[${PURPLE}] bg-[${PURPLE}1A]`}
          >
            <div className={`flex items-center gap-2 min-w-0 text-[${PURPLE}]`}>
              <span className='inline-flex shrink-0'>
                <RadarSightIcon width={28} height={28} className={`text-[${PURPLE}]`} />
              </span>
              <h4 className={`m-0 leading-tight min-w-0 text-[${PURPLE}]`}>
                {`เรดาร์สายหลักตัวที่ ${i + 1}`}
              </h4>
            </div>
            {radarsKnown ?
              <h1
                className={`tabular-nums`}
                style={{
                  color: detected ? RED : WHITE
                }}
              >
                {detected ? 'ตรวจพบ' : 'ตรวจไม่พบ'}
              </h1>
              :
              <h1
                className={`tabular-nums`}
                style={{ color: SUB }}
              >
                -
              </h1>
            }
          </div>
        )
      })}
    </div>
  )
}

export default React.memo<Props>(StatCardsYourSpeed)