import React from 'react'
import { SUB } from '../constants';

interface Props {
  color: string;
  icon: React.ReactNode;
  title: string;
  sub?: React.ReactNode;
  children?: React.ReactNode
}

const StatCard: React.FC<Props> = (props) => {
  const {
    color,
    icon,
    title,
    sub,
    children
  } = props

  return (
    <div
      className='min-w-0 rounded-2xl px-5 py-4'
      style={{
        border: `2px solid ${color}`,
        background: `${color}1A`
      }}
    >
      <div
        className='flex items-center gap-2 min-w-0'
        style={{ color }}
      >
        <span className='inline-flex shrink-0'>{icon}</span>
        <h4
          className='m-0 leading-tight min-w-0'
          style={{ color }}
        >
          {title}
        </h4>
      </div>
      <p className='m-0 leading-tight'>{children}</p>
      {sub && (
        <p
          className='fs-12 m-0 leading-snug'
          style={{ color: SUB }}
        >
          {sub}
        </p>
      )}
    </div>
  )
}

export default React.memo<Props>(StatCard)
