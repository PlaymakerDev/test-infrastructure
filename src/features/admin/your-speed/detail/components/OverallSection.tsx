"use client"
import React from 'react'
import { useYourSpeedTwin } from '../data/twin/useYourSpeedTwin'
import type { YourSpeedOverviewSummary, YourSpeedTwinPoint } from '../data/view'
import StatCardsYourSpeed from './sections/overall/StatCardsYourSpeed'
import TwinSectionYourSpeed from './sections/overall/TwinSectionYourSpeed'

interface Props {
  point: YourSpeedTwinPoint
  summary: YourSpeedOverviewSummary
  twinKey: string
}

type LiveProps = Omit<Props, 'twinKey'>

const OverviewLive: React.FC<LiveProps> = (props) => {
  const { point, summary } = props
  const twin = useYourSpeedTwin(point)
  return (
    <>
      <StatCardsYourSpeed
        approaches={point.approaches}
        summary={summary}
        store={twin.store}
      />
      <TwinSectionYourSpeed
        {...twin}
      />
    </>
  )
}

const OverallSection: React.FC<Props> = (props) => {
  const { twinKey, ...rest } = props
  return (
    <div className='flex flex-col gap-6'>
      <OverviewLive
        key={twinKey}
        {...rest}
      />
    </div>
  )
}

export default React.memo<Props>(OverallSection)
