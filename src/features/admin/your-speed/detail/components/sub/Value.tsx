import React from 'react'
import { WHITE, SUB } from '../constants'

interface Props {
  value: string;
  unit?: string;
  color?: string
}

const Value: React.FC<Props> = (props) => {
  const { value, unit, color = WHITE } = props

  return (
    <>
      <span
        className='fs-24 font-bold tabular-nums'
        style={{ color }}
      >
        {value}
      </span>
      {unit &&
        <span
          className='fs-12 whitespace-nowrap'
          style={{ color: SUB }}
        >
          {unit}
        </span>
      }
    </>
  )
}

export default React.memo<Props>(Value)
