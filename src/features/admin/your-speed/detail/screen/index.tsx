"use client"
import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ProjectInfoModal } from '@/components/modal'
import { useYourSpeedDetail } from '@/hooks/queries/your-speed'
import DeviceSection from '../components/DeviceSection'
import OverallSection from '../components/OverallSection'
import TitleSection from '../components/TitleSection'
import TrafficSection from '../components/TrafficSection'
import { headerFromPoint, summaryFromMock } from '../data/view'
import type { YourSpeedDetail } from '@/types/your-speed'

interface Props {
  id: string
}

const Loading: React.FC = () => (
  <div className='main-screen px-10 pt-10 flex items-center justify-center'>
    <div className='flex flex-col items-center gap-3'>
      <div className='w-10 h-10 border-2 border-(--yellow) border-t-transparent rounded-full animate-spin' />
      <p className='text-white/70'>กำลังโหลด...</p>
    </div>
  </div>
)

const NotFound: React.FC<Props> = ({ id }) => {
  const router = useRouter()
  return (
    <div className='main-screen px-10 pt-10'>
      <h1 className='text-(--yellow)'>ไม่พบข้อมูลจุดติดตั้ง Your Speed</h1>
      <p className='text-white/70 mt-2'>
        รหัสจุดติดตั้ง: <span className='text-white'>{id}</span>
      </p>
      <button
        className='mt-4 px-4 py-2 rounded bg-(--yellow) text-black font-semibold'
        onClick={() => router.back()}
        type='button'
      >
        กลับ
      </button>
    </div>
  )
}

/** โครงหน้า detail — 3 แท็บ: ภาพรวม / สถิติการจราจร / สถานะอุปกรณ์และการแจ้งเตือน */
const DetailLayout: React.FC<{ detail: YourSpeedDetail }> = ({ detail }) => {
  const [currentTab, setCurrentTab] = useState('OVERALL')
  return (
    <div className='main-screen'>
      <TitleSection header={headerFromPoint(detail.point)} setCurrentTab={setCurrentTab} />
      <section className='mt-8 px-10 pb-8'>
        {currentTab === 'OVERALL' && (
          <OverallSection point={detail.point} summary={summaryFromMock(detail)} twinKey={String(detail.point.id)} />
        )}
        {currentTab === 'TRAFFIC' && <TrafficSection detail={detail} />}
        {currentTab === 'DEVICE' && <DeviceSection detail={detail} />}
      </section>
      {/* Global Project Info modal — เปิดจากไอคอน ⓘ ในหัวหน้า */}
      <ProjectInfoModal />
    </div>
  )
}

/** หน้า detail ของจุดติดตั้ง Your Speed (ข้อมูลจำลอง — route id = id จุดของข้อมูลจำลอง) */
const YourSpeedDetailScreen: React.FC<Props> = ({ id }) => {
  const numericId = Number(id)
  const validId = Number.isInteger(numericId) && numericId > 0
  const { data: detail, isLoading } = useYourSpeedDetail(validId ? numericId : 0)

  if (validId && isLoading) return <Loading />
  if (!detail) return <NotFound id={id} />

  return <DetailLayout detail={detail} />
}

export default React.memo<Props>(YourSpeedDetailScreen)
