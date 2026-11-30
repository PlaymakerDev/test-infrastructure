"use client"
import React, { useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import DetailTitleSection from '@/components/section/DetailTitleSection'
import { useAppDispatch } from '@/stores/hooks'
import { setProjectInfoModalOpen } from '@/stores/reducers/layout/layoutSlice'
import { headerFromPoint } from '../data/view'
import { useYourSpeedDetail } from '@/hooks/queries/your-speed'
import { useDetailContext } from '../context'

interface Props {

}

export const YOUR_SPEED_DETAIL_TABS = [
  { label: 'ภาพรวม', value: 'OVERALL' },
  { label: 'สถิติการจราจร', value: 'TRAFFIC' },
  { label: 'สถานะอุปกรณ์และการแจ้งเตือน', value: 'DEVICE' },
]

// Same color map as ProjectInfoModal / the other detail headers.
const WARRANTY = {
  'in-warranty': {
    label: 'ในค้ำ',
    color: '#05F2DB'
  },
  'expired': {
    label: 'หมดค้ำ',
    color: '#979797'
  },
}

const TitleSection: React.FC<Props> = (props) => {
  const { } = props
  const { solutionId, setCurrentTab } = useDetailContext()
  const { data: detail } = useYourSpeedDetail(solutionId ? Number(solutionId) : 0)
  const router = useRouter()
  const dispatch = useAppDispatch()
  const header = useMemo(() => (detail ? headerFromPoint(detail.point) : null), [detail])

  const onClickInfo = useCallback(() => {
    if (!header?.projectId) return
    dispatch(
      setProjectInfoModalOpen({
        open: true,
        project_id: header.projectId,
        road_id: header.roadId > 0 ? header.roadId : null,
      }),
    )
  }, [dispatch, header])

  // Guarded after all hooks above run unconditionally (react-hooks/rules-of-hooks).
  if (!header) return null

  return (
    <DetailTitleSection
      feature='Your Speed'
      roadCode={header.roadCode}
      installPoint={header.installPoint}
      onBack={() => router.back()}
      // ข้อมูลจำลองยังไม่มี project id — ไอคอน ⓘ แสดงแบบกดไม่ได้จนกว่าจะมี
      onInfo={onClickInfo}
      warranty={header.warranty ? WARRANTY[header.warranty as keyof typeof WARRANTY] : undefined}
      googleMap={{ coord: header.coord }}
      online={{ isOnline: header.connection === 'online' }}
      tabs={{
        options: YOUR_SPEED_DETAIL_TABS,
        defaultActive: 'OVERALL',
        onChange: (value) => setCurrentTab(value as 'OVERALL' | 'TRAFFIC' | 'DEVICE'),
      }}
    />
  )
}

export default React.memo<Props>(TitleSection)
