"use client"
import React, { useMemo } from 'react'
import { ProjectInfoModal } from '@/components/modal'
import { useYourSpeedDetail } from '@/hooks/queries/your-speed'
import DeviceSection from '../components/DeviceSection'
import OverallSection from '../components/OverallSection'
import TitleSection from '../components/TitleSection'
import TrafficSection from '../components/TrafficSection'
import { summaryFromMock } from '../data/view'
import { Empty, Skeleton } from 'antd'
import { DetailProvider, useDetailContext } from '../context'

interface Props {
  id: string
}

/** โครงหน้า detail — 3 แท็บ: ภาพรวม / สถิติการจราจร / สถานะอุปกรณ์และการแจ้งเตือน */
const DetailContent = () => {
  const { currentTab, solutionId } = useDetailContext()
  const { data: detail } = useYourSpeedDetail(solutionId ? Number(solutionId) : 0)

  const renderContent = useMemo(() => {
    if (!detail) return null
    switch (currentTab) {
      case 'OVERALL':
        return (
          <OverallSection
            point={detail.point}
            summary={summaryFromMock(detail)}
            twinKey={String(detail.point.id)}
          />
        )
      case 'TRAFFIC':
        return <TrafficSection detail={detail} />
      case 'DEVICE':
        return <DeviceSection detail={detail} />
      default:
        return (
          <OverallSection
            point={detail.point}
            summary={summaryFromMock(detail)}
            twinKey={String(detail.point.id)}
          />
        )
    }
  }, [currentTab, detail])

  // Guarded after all hooks above run unconditionally (react-hooks/rules-of-hooks).
  // In practice `detail` is already resolved here — the parent screen below
  // only mounts this once `useYourSpeedDetail` has settled on the same query key.
  if (!detail) return null

  return (
    <div className='main-screen'>
      <TitleSection />
      <section className='mt-8 px-10 pb-8'>
        {renderContent}
      </section>
    </div>
  )
}

const YourSpeedDetailScreen: React.FC<Props> = (props) => {
  const { id } = props
  const solutionId = String(Array.isArray(id) ? id[0] : id ?? '')
  const { data: detail, isLoading, isError } = useYourSpeedDetail(solutionId ? Number(solutionId) : 0)

  if (isLoading) return <Skeleton loading={isLoading} active paragraph={{ rows: 4 }} />
  // `data === null` means "not found" (see useYourSpeedDetail's doc comment) —
  // treat it the same as an error instead of letting a null `detail` through.
  if (isError || !detail) return <Empty description='ไม่พบข้อมูลหรือพบข้อผิดพลาดระหว่างการโหลดข้อมูล' />

  return (
    <DetailProvider
      solutionId={solutionId}
    >
      <DetailContent />
      <ProjectInfoModal />
    </DetailProvider>
  )

}
export default React.memo<Props>(YourSpeedDetailScreen)
