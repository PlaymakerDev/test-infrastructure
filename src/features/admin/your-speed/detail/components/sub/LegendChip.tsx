import React from 'react'

interface Props {
  color: string;
  label: string
}

const LegendChip: React.FC<Props> = (props) => {
  const { color, label } = props

  return (
    <span className='inline-flex items-center gap-1.5 whitespace-nowrap'>
      <span
        className='inline-block w-4 h-1.5 rounded-full'
        style={{
          background: color
        }}
      />
      <p className='fs-12 text-white/85'>
        {label}
      </p>
    </span>
  )
}

export default React.memo<Props>(LegendChip)
