import React from 'react'
import type { IconBaseProps, IconType } from 'react-icons'

// ICWS (ระบบแจ้งเตือนทางแยก) glyph — the radar from the design's map marker
// (marker-icws.svg, user 2026-11-20): two arcs around a dot on a stem. The
// paths keep the marker file's coordinates. Same contract as IconLPR /
// IconTracking (size / color / strokeWidth), so it works in the map's
// iconToImage() and the region bubbles alike.
//
// Proportioned like the Tabler icons beside it: the radar (~26.5 units with
// its stroke) sits in a 36-unit box — ~74% of it, as a Tabler glyph is of its
// 24 — raised 1.5 units off centre (the stem hangs low), and `strokeWidth`
// counts in those icons' 24 units. The marker file's own tight 27-unit box
// filled the whole icon, so in a 15px region bubble the stem met the count
// under it (user 2026-11-20); this leaves Incident Detection's gap to it.
const VIEW = 36
const CENTRE_Y = 31.5
const IconICWS: IconType = (props: IconBaseProps) => {
  const { size = 24, color, strokeWidth: stroke = 2, style, ...rest } = props
  const strokeWidth = Number(stroke) * (VIEW / 24)
  return (
    <svg
      width={size}
      height={size}
      viewBox={`${40 - VIEW / 2} ${CENTRE_Y - VIEW / 2} ${VIEW} ${VIEW}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={color ? { color, ...style } : style}
      {...rest}
    >
      <path
        d="M50.2274 35.9099C51.5271 33.6586 52.0477 31.0414 51.7084 28.464C51.3691 25.8867 50.1889 23.4934 48.3507 21.6552C46.5125 19.817 44.1192 18.6367 41.5418 18.2974C38.9645 17.9581 36.3472 18.4787 34.0959 19.7785C31.8446 21.0783 30.0851 23.0846 29.0903 25.4863C28.0955 27.888 27.921 30.5508 28.5938 33.0618C29.2666 35.5728 30.7492 37.7916 32.8116 39.3742C34.8739 40.9567 37.4009 41.8145 40.0004 41.8145"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M40 41.8145L40 31.6924" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <path
        d="M41.6865 30.0044C41.6865 29.557 41.5088 29.1279 41.1924 28.8115C40.876 28.4951 40.4469 28.3174 39.9995 28.3174C39.778 28.3174 39.5586 28.361 39.3539 28.4458C39.1492 28.5306 38.9633 28.6549 38.8066 28.8115C38.65 28.9682 38.5257 29.1541 38.4409 29.3588C38.3561 29.5635 38.3125 29.7829 38.3125 30.0044C38.3125 30.4518 38.4902 30.8809 38.8066 31.1973C39.123 31.5137 39.5521 31.6914 39.9995 31.6914C40.4469 31.6914 40.876 31.5137 41.1924 31.1973C41.5088 30.8809 41.6865 30.4518 41.6865 30.0044Z"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M45.8459 33.3779C46.5886 32.0915 46.8861 30.5959 46.6922 29.1231C46.4983 27.6504 45.8239 26.2828 44.7735 25.2324C43.7231 24.182 42.3555 23.5075 40.8827 23.3137C39.41 23.1198 37.9144 23.4173 36.6279 24.16C35.3415 24.9027 34.336 26.0492 33.7676 27.4216C33.1991 28.794 33.0994 30.3156 33.4838 31.7505C33.8683 33.1853 34.7155 34.4532 35.894 35.3575C37.0725 36.2618 38.5165 36.752 40.0019 36.752"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default IconICWS
