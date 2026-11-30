import React from 'react'

interface Props {
  soc: number | null
}

const SocBar: React.FC<Props> = (props) => {
  const { soc } = props

  if (!soc) {
    return (
      <div className='flex flex-col gap-2'>
        <h4 className='m-0'>ระดับประจุแบตเตอรี่ (SOC)</h4>
        <div className='flex items-center w-full h-6.25 rounded-lg overflow-hidden bg-(--light-gray-2)' >
          <p className='fs-12 font-bold ml-2'>-</p>
        </div>
      </div>
    )
  }

  const pct = Math.min(Math.max(soc, 0), 100)
  const labelInside = pct >= 30

  return (
    <div className='flex flex-col gap-2'>
      <h4 className='m-0'>ระดับประจุแบตเตอรี่ (SOC)</h4>
      <div className='bg-[#363636] flex items-center w-full h-6.25 rounded-lg overflow-hidden'>
        <div
          className='h-full flex items-center justify-center rounded-lg bg-[#05F2DB]'
          style={{
            width: `${pct}%`,
          }}
        >
          {labelInside &&
            <p className='font-bold tabular-nums text-(--dark-black)' >
              {pct.toFixed(1)}%
            </p>
          }
        </div>
        {!labelInside &&
          <p className='font-bold tabular-nums ml-2'>
            {pct.toFixed(1)}%
          </p>
        }
      </div>
    </div>
  )
}

export default React.memo<Props>(SocBar)
