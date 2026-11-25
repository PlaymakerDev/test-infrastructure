"use client"
import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { TbPlugConnectedX } from 'react-icons/tb'
import { ProjectInfoModal } from '@/components/modal'
import { useIcwsDetail } from '@/hooks/queries/icws'
import DeviceSection from '../components/DeviceSection'
import OverallSection from '../components/OverallSection'
import TitleSection from '../components/TitleSection'
import TrafficSection from '../components/TrafficSection'
import { useIcwsDataSource } from '../data/live/source'
import { useIcwsLiveDetail } from '../data/live/useIcwsLiveDetail'
import type { IcwsTwinSource } from '../data/twin/useIcwsTwin'
import { headerFromPoint, summaryFromMock, type IcwsDetailHeader } from '../data/view'

interface Props {
  id: string
}

const MOCK_SOURCE: IcwsTwinSource = { kind: 'mock' }

const Loading: React.FC = () => (
  <div className='main-screen px-10 pt-10 flex items-center justify-center'>
    <div className='flex flex-col items-center gap-3'>
      <div className='w-10 h-10 border-2 border-(--yellow) border-t-transparent rounded-full animate-spin' />
      <p className='text-white/70'>กำลังโหลด...</p>
    </div>
  </div>
)

const Problem: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => {
  const router = useRouter()
  return (
    <div className='main-screen px-10 pt-10'>
      <h1 className='text-(--yellow)'>{title}</h1>
      <p className='text-white/70 mt-2'>{children}</p>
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

const NotFound: React.FC<{ id: string; hint?: string }> = ({ id, hint }) => (
  <Problem title='ไม่พบข้อมูลจุดติดตั้ง ICWS'>
    รหัสจุดติดตั้ง: <span className='text-white'>{id}</span>
    {hint && <span className='block mt-1'>{hint}</span>}
  </Problem>
)

/** แท็บที่ API ICWS ยังไม่มีข้อมูลให้ — โหมด API ไม่เอาข้อมูลจำลองมาปนกับข้อมูลจริง */
const LiveTabPending: React.FC<{ title: string }> = ({ title }) => (
  <div className='rounded-2xl bg-(--light-black) px-6 py-16 flex flex-col items-center gap-3 text-center'>
    <TbPlugConnectedX size={48} className='text-white/40' aria-hidden />
    <p className='fs-18 m-0 text-white'>{title} ยังไม่มีข้อมูลจาก API</p>
    <p className='fs-14 m-0 text-white/60'>API ICWS ตอนนี้มีเฉพาะข้อมูลสดของแท็บภาพรวม</p>
  </div>
)

interface LayoutProps {
  header: IcwsDetailHeader
  overview: React.ComponentProps<typeof OverallSection>
  traffic: React.ReactNode
  device: React.ReactNode
}

/** โครงหน้า detail — 3 แท็บตาม Figma: ภาพรวม / สถิติการจราจร / สถานะอุปกรณ์และการแจ้งเตือน */
const DetailLayout: React.FC<LayoutProps> = ({ header, overview, traffic, device }) => {
  const [currentTab, setCurrentTab] = useState('OVERALL')
  return (
    <div className='main-screen'>
      <TitleSection header={header} setCurrentTab={setCurrentTab} />
      <section className='mt-8 px-10 pb-8'>
        {currentTab === 'OVERALL' && <OverallSection {...overview} />}
        {currentTab === 'TRAFFIC' && traffic}
        {currentTab === 'DEVICE' && device}
      </section>
      {/* Global Project Info modal — เปิดจากไอคอน ⓘ ในหัวหน้า */}
      <ProjectInfoModal />
    </div>
  )
}

/** ข้อมูลจำลองทุกแท็บ — route id = id จุดของข้อมูลจำลอง */
const MockDetail: React.FC<Props> = ({ id }) => {
  const numericId = Number(id)
  const validId = Number.isInteger(numericId) && numericId > 0
  const { data: detail, isLoading } = useIcwsDetail(validId ? numericId : 0)

  if (validId && isLoading) return <Loading />
  if (!detail) return <NotFound id={id} />

  return (
    <DetailLayout
      header={headerFromPoint(detail.point)}
      overview={{
        point: detail.point,
        summary: summaryFromMock(detail),
        source: MOCK_SOURCE,
        twinKey: String(detail.point.id),
      }}
      traffic={<TrafficSection detail={detail} />}
      device={<DeviceSection detail={detail} />}
    />
  )
}

/** API จริง `/icws/v1` (แท็บภาพรวม) — route id = solution_id ของ ICWS */
const LiveDetail: React.FC<Props> = ({ id }) => {
  const live = useIcwsLiveDetail(Number(id))

  if (live.status === 'loading') return <Loading />
  if (live.status === 'not-found') {
    return <NotFound id={id} hint='ไม่พบทางแยก ICWS ของ solution นี้ใน API — หรือบัญชีนี้ไม่มีสิทธิ์ดู' />
  }
  if (live.status === 'error') return <Problem title='เชื่อมต่อข้อมูล ICWS ไม่ได้'>{live.message}</Problem>

  return (
    <DetailLayout
      header={live.header}
      overview={{
        point: live.point,
        summary: live.summary,
        source: live.source,
        twinKey: live.twinKey,
        radarFaults: live.radarFaults,
      }}
      traffic={<LiveTabPending title='สถิติการจราจร' />}
      device={<LiveTabPending title='สถานะอุปกรณ์และการแจ้งเตือน' />}
    />
  )
}

/** หน้า detail ของจุดติดตั้ง ICWS — แหล่งข้อมูลตาม `useIcwsDataSource` (ค่าเริ่มต้นข้อมูลจำลอง,
 *  `?source=api` = แท็บภาพรวมจาก API จริง) */
const IcwsDetailScreen: React.FC<Props> = ({ id }) => {
  const source = useIcwsDataSource()
  return source === 'api' ? <LiveDetail id={id} /> : <MockDetail id={id} />
}

export default React.memo<Props>(IcwsDetailScreen)
