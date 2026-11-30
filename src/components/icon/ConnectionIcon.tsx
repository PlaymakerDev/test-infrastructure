import React from 'react'

interface Props extends React.SVGProps<SVGSVGElement> {
  // NORMAL
  width?: number
  height?: number
  fill?: string
  // REC
  recWidth?: number
  recHeight?: number
  rectFill?: string
  // ETC
  strokeWidth?: string
  stroke?: string
}

const ConnectionIcon: React.FC<Props> = (props) => {
  const {
    width = 30,
    height = 30,
    fill = "none",
    recWidth = 30,
    recHeight = 30,
    rectFill = "white",
    strokeWidth = "2",
    stroke = "#6666FF"
  } = props

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 30 30"
      fill={fill}
      xmlns="http://www.w3.org/2000/svg"
    >
      <g clipPath="url(#clip0_6932_35317)">
        <path
          d="M5 8.125C5 8.9538 5.32924 9.74866 5.91529 10.3347C6.50134 10.9208 7.2962 11.25 8.125 11.25C8.9538 11.25 9.74866 10.9208 10.3347 10.3347C10.9208 9.74866 11.25 8.9538 11.25 8.125C11.25 7.2962 10.9208 6.50134 10.3347 5.91529C9.74866 5.32924 8.9538 5 8.125 5C7.2962 5 6.50134 5.32924 5.91529 5.91529C5.32924 6.50134 5 7.2962 5 8.125Z"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke={stroke}
        />
        <path
          d="M18.75 8.125C18.75 8.9538 19.0792 9.74866 19.6653 10.3347C20.2513 10.9208 21.0462 11.25 21.875 11.25C22.7038 11.25 23.4987 10.9208 24.0847 10.3347C24.6708 9.74866 25 8.9538 25 8.125C25 7.2962 24.6708 6.50134 24.0847 5.91529C23.4987 5.32924 22.7038 5 21.875 5C21.0462 5 20.2513 5.32924 19.6653 5.91529C19.0792 6.50134 18.75 7.2962 18.75 8.125Z" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" stroke={stroke} />
        <path
          d="M18.75 21.875C18.75 22.7038 19.0792 23.4987 19.6653 24.0847C20.2513 24.6708 21.0462 25 21.875 25C22.7038 25 23.4987 24.6708 24.0847 24.0847C24.6708 23.4987 25 22.7038 25 21.875C25 21.0462 24.6708 20.2513 24.0847 19.6653C23.4987 19.0792 22.7038 18.75 21.875 18.75C21.0462 18.75 20.2513 19.0792 19.6653 19.6653C19.0792 20.2513 18.75 21.0462 18.75 21.875Z"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke={stroke}
        />
        <path
          d="M5 21.875C5 22.7038 5.32924 23.4987 5.91529 24.0847C6.50134 24.6708 7.2962 25 8.125 25C8.9538 25 9.74866 24.6708 10.3347 24.0847C10.9208 23.4987 11.25 22.7038 11.25 21.875C11.25 21.0462 10.9208 20.2513 10.3347 19.6653C9.74866 19.0792 8.9538 18.75 8.125 18.75C7.2962 18.75 6.50134 19.0792 5.91529 19.6653C5.32924 20.2513 5 21.0462 5 21.875Z"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke={stroke}
        />
        <path
          d="M10.625 19.375L19.375 10.625"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke={stroke}
        />
      </g>
      <defs>
        <clipPath id="clip0_6932_35317">
          <rect
            width={recWidth}
            height={recHeight}
            fill={rectFill}
          />
        </clipPath>
      </defs>
    </svg>

  )
}

export default React.memo<Props>(ConnectionIcon)
