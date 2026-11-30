"use client"
import React, { useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { TbSolarPanel } from 'react-icons/tb'
import { fmtNumber } from '@/utils/formatNumber'
import { Button, ConfigProvider } from 'antd'
import { POWER_CHIPS } from '../../../data/overview-mock'
import { RadarShareBar, VolumeCard } from '../../../components'
import { ConnectionIcon } from '@/components/icon'
import type { YourSpeedFeaturedView } from '../../../data/view'

interface Props {
  point: YourSpeedFeaturedView | null
  isLoading: boolean
  detailHref: (id: number) => string
}

const LeftPanelYourSpeed: React.FC<Props> = (props) => {
  const { point, isLoading, detailHref } = props
  const router = useRouter()

  const radars = useMemo(
    () =>
      [...(point?.radars ?? [])].sort((a, b) =>
        a.role === b.role ? a.phase - b.phase : a.role === 'main' ? -1 : 1,
      ),
    [point],
  )

  // Hooks must run unconditionally (before the early return below), otherwise
  // the hook order changes across renders and React Compiler can't preserve
  // this memoization (react-hooks/rules-of-hooks).
  const renderPowerChip = useMemo(() => {
    const power = point?.power
    return POWER_CHIPS.map((chip) => {
      const value = power ? fmtNumber(power[chip.key], 1) : '-'
      return (
        <div
          key={chip.key}
          title={`${chip.label} : ${value} ${chip.unit}`}
          className='bg-(--dark-black) flex flex-col items-center justify-center rounded-lg w-full min-w-0 min-h-14 sm:min-h-15 px-0.5 py-1.5 overflow-hidden'
          style={{
            border: '1px solid #66AEFF'
          }}
        >
          <h5 className='m-0 leading-none text-(--default-blue)'>{chip.label}</h5>
          <p className='fs-12 m-0 mt-1.5 tabular-nums leading-none min-w-0 truncate'>{value}</p>
        </div>
      )
    })
  }, [point?.power])

  if (!point) {
    return (
      <div className='min-h-full rounded-[20px] bg-[#2B2B2B] p-3 sm:p-4 flex items-center justify-center'>
        <p className='fs-12 m-0' style={{ color: '#979797' }}>{isLoading ? 'กำลังโหลด...' : 'ไม่พบข้อมูล'}</p>
      </div>
    )
  }

  const isOnline = point.connection === 'online'
  const solarText = !point.solar ? '-' : point.solar === 'connected' ? 'เชื่อมต่อปกติ' : 'ไม่เชื่อมต่อ'

  return (
    <div className='@container rounded-2xl bg-[#2B2B2B] p-3 sm:p-4 flex flex-col'>
      <div className='block sm:flex flex-wrap items-center justify-between'>
        <div className='block sm:flex flex-col'>
          <h4 className='text-(--default-blue)'>{point.installPoint}</h4>
          <p className='fs-12 m-0 min-w-0 truncate text-[#979797]'>IMEI : {point.imei || '-'}</p>
        </div>
        <ConfigProvider
          theme={{
            token: {
              colorPrimary: "#313131",
              colorTextLightSolid: '#FFFFFF'
            },
          }}
        >
          <Button
            htmlType='button'
            type='primary'
            shape='round'
            classNames={{
              content: 'fs-12'
            }}
            className='w-full sm:w-auto'
            onClick={() => router.push(detailHref(point.id))}
          >
            ดูเพิ่มเติม
          </Button>
        </ConfigProvider>
      </div>

      <div className='mt-3 rounded-2xl w-full min-w-0 p-3 sm:p-4 flex flex-col gap-3 relative isolate overflow-hidden bg-[#191919CC]'>
        <div className='relative flex flex-col items-center justify-center text-center py-5'>
          <div
            aria-hidden
            className='bg-[#66AEFF80] blur-xl pointer-events-none absolute left-1/2 top-1/2 -z-10 w-[62%] h-[150%] -translate-x-1/2 -translate-y-1/2 rounded-[50%]'
          />
          <h1 className='m-0 leading-none'>240.2 Volt</h1>
        </div>

        <div className='block gap-2'>
          <VolumeCard
            title='ปริมาณจราจรสายหลัก'
            volume={point.mainVolume}
            maxSpeed={point.mainMaxSpeed}
            color='#FCD116'
            align='center'
          />
        </div>

        <RadarShareBar
          radars={radars}
        />
        <div className='grid grid-cols-4 gap-1 sm:gap-1.5 w-full min-w-0'>
          {renderPowerChip}
        </div>
      </div>

      <div className='grid grid-cols-1 @min-[400px]:grid-cols-2 gap-2 mt-2 shrink-0'>
        <div
          className='bg-[#66AEFF1A] min-w-0 rounded-xl px-2.5 py-2.5 flex flex-col gap-1.5'
          style={{
            border: '2px solid #6666FF'
          }}
        >
          <div className='flex items-center gap-1.5 min-w-0'>
            <ConnectionIcon
              width={24}
              height={24}
              className='shrink-0'
            />
            <h4 className='m-0 leading-tight text-[#6666FF]'>สถานะการเชื่อมต่อ</h4>
          </div>
          <p className='fs-18 font-bold m-0 leading-tight'>
            {isOnline ? 'ออนไลน์' : 'ออฟไลน์'}
          </p>
        </div>
        <div
          className='bg-[#66AEFF1A] min-w-0 rounded-xl px-2.5 py-2.5 flex flex-col gap-1.5'
          style={{
            border: '2px solid #B066FF'
          }}
        >
          <div className='flex items-center gap-1.5 min-w-0'>
            <TbSolarPanel className='fs-22 text-[#B066FF] shrink-0' />
            <h4 className='leading-tight text-[#B066FF]'>สถานะ Solar Power</h4>
          </div>
          <p className='fs-18 font-bold m-0 leading-tight'>
            {solarText}
          </p>
        </div>
      </div>
    </div>
  )
}

export default React.memo(LeftPanelYourSpeed)
