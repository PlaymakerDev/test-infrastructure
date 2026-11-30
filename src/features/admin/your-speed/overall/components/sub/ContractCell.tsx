import React from 'react'
import { YourSpeedOverallRow } from '../../data/view'
import { ContractInfoCell, ProjectInfoIcon } from '@/components/modal'

interface Props {
  point: YourSpeedOverallRow
}

const ContractCell: React.FC<Props> = (props) => {
  const { point } = props

  if (!point.projectId != null) {
    return (
      <span className='inline-flex items-center gap-1.5'>
        <span>{point.contractNo || (point.budgetYear ? `ปีงบประมาณ ${point.budgetYear}` : '-')}</span>
        <ProjectInfoIcon
          projectId={null}
          enabled={false}
        />
      </span>
    )
  }

  return (
    <ContractInfoCell
      contractNo={point.contractNo}
      budgetYear={point.budgetYear}
      projectId={point.projectId}
      roadId={point.roadId || null}
    />
  )
}

export default React.memo<Props>(ContractCell)
