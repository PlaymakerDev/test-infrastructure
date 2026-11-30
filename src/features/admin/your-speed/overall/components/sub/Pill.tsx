import React from 'react'

interface Props {
  text: string;
  color: string;
  icon?: React.ReactNode
}

const Pill: React.FC<Props> = (props) => {
  const { text, color, icon } = props

  return (
    <span
      className='inline-flex items-center gap-1 px-3 rounded-full fs-12 whitespace-nowrap'
      style={{
        border: `1px solid ${color}`, color
      }}
    >
      {icon}
      {text}
    </span>
  )
}

export default React.memo<Props>(Pill)
