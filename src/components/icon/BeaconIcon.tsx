import React from 'react'

interface Props extends React.SVGProps<SVGSVGElement> {
  width?: number
  height?: number
  fill?: string
  circleFill?: string
}

const BeaconIcon: React.FC<Props> = (props) => {
  const {
    width = 24,
    height = 24,
    fill = 'none',
    circleFill = 'currentColor'
  } = props

  return (
    <svg
      width={width}
      height={height}
      viewBox='0 0 24 24'
      aria-hidden
      fill={fill}
    >
      <circle
        cx='12'
        cy='12'
        r='10'
        fill={circleFill} />
      <path
        d='M17.2 13.4a5.6 5.6 0 0 1-4.2 4.1'
        fill='none'
        stroke='#191919'
        strokeOpacity={0.75}
        strokeWidth={2}
        strokeLinecap='round'
      />
    </svg>
  )
}

export default React.memo<Props>(BeaconIcon)
