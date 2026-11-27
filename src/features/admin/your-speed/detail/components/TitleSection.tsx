"use client"
import React from 'react'
import { useRouter } from 'next/navigation'
import DetailTitleSection from '@/components/section/DetailTitleSection'
import { useAppDispatch } from '@/stores/hooks'
import { setProjectInfoModalOpen } from '@/stores/reducers/layout/layoutSlice'
import type { YourSpeedDetailHeader } from '../data/view'

interface Props {
  header: YourSpeedDetailHeader
  setCurrentTab: (value: string) => void
}

export const YOUR_SPEED_DETAIL_TABS = [
  { label: 'ภาพรวม', value: 'OVERALL' },
  { label: 'สถิติการจราจร', value: 'TRAFFIC' },
  { label: 'สถานะอุปกรณ์และการแจ้งเตือน', value: 'DEVICE' },
]

// Same color map as ProjectInfoModal / the other detail headers.
const WARRANTY = {
  'in-warranty': { label: 'ในค้ำ', color: '#05F2DB' },
  expired: { label: 'หมดค้ำ', color: '#979797' },
} as const

const TitleSection: React.FC<Props> = ({ header, setCurrentTab }) => {
  const router = useRouter()
  const dispatch = useAppDispatch()
  const projectId = header.projectId

  return (
    <DetailTitleSection
      feature='Your Speed'
      roadCode={header.roadCode}
      installPoint={header.installPoint}
      onBack={() => router.back()}
      // ข้อมูลจำลองยังไม่มี project id — ไอคอน ⓘ แสดงแบบกดไม่ได้จนกว่าจะมี
      onInfo={
        projectId !== null
          ? () =>
              dispatch(
                setProjectInfoModalOpen({
                  open: true,
                  project_id: projectId,
                  road_id: header.roadId > 0 ? header.roadId : null,
                }),
              )
          : undefined
      }
      warranty={header.warranty ? WARRANTY[header.warranty] : undefined}
      googleMap={{ coord: header.coord }}
      online={{ isOnline: header.connection === 'online' }}
      tabs={{
        options: YOUR_SPEED_DETAIL_TABS,
        defaultActive: 'OVERALL',
        onChange: setCurrentTab,
      }}
    />
  )
}

export default React.memo<Props>(TitleSection)
