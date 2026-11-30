import React from 'react'

interface Props extends React.SVGProps<SVGSVGElement> {
  width?: number
  height?: number
  fill?: string
  stroke?: string
}

const RadarSightIcon: React.FC<Props> = (props) => {
  const {
    width = 24,
    height = 24,
    fill = 'none',
    stroke = 'currentColor'
  } = props

  return (
    <svg
      width={width}
      height={height}
      viewBox='0 0 24 24'
      fill={fill}
      stroke={stroke}
      strokeWidth={2}
      strokeLinecap='round'
      strokeLinejoin='round'
      aria-hidden>
      <path d='M4 8V6a2 2 0 0 1 2-2h2' />
      <path d='M4 16v2a2 2 0 0 0 2 2h2' />
      <path d='M16 4h2a2 2 0 0 1 2 2v2' />
      <path d='M16 20h2a2 2 0 0 0 2-2v-2' />
      <circle cx='12' cy='12' r='2.5' />
      <path d='M12 4v2.5M12 17.5V20M4 12h2.5M17.5 12H20' />
    </svg>
  )
}

export default React.memo<Props>(RadarSightIcon)
