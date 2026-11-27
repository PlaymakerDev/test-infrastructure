"use client"
import React from 'react'
import { Col, Row } from 'antd'
import { TbArrowRampRight, TbShield } from 'react-icons/tb'
import type { YourSpeedSummary } from '@/types/your-speed'
import { fmtNumber } from '@/utils/formatNumber'

// const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? ''

interface Props {
  summary?: YourSpeedSummary
}

const activeText = (online: number, total: number) =>
  total > 0 ? `${online.toLocaleString()} (${((online / total) * 100).toFixed(1)}%)` : '0 (0%)'

/** RIGHT rail — การ์ดสรุป 3 ใบ (ทั้งหมด / ในค้ำ / หมดค้ำ)
 *
 *  โครงการ์ดเหมือน `InfoCardTrafficLighting` ทุกจุด (พื้น 10% ของสีการ์ด,
 *  `border-2 rounded-2xl p-5`, ไอคอน → หัวข้อสี → ตัวเลขใหญ่ + หน่วย → บรรทัด
 *  Active สีเทา) เพื่อให้ rail ขวาอ่านเหมือนหน้า overall เมนูอื่น */
const InfoCardYourSpeed: React.FC<Props> = (props) => {
  const { summary } = props

  const cards = [
    {
      title: 'ภาพรวมระบบแสดงความเร็วและตรวจนับยานพาหนะ',
      color: '#FCD116',
      icon: <TbArrowRampRight className='fs-22 text-[#FCD116]' />,
      value: summary?.total ?? 0,
      active: activeText(summary?.online ?? 0, summary?.total ?? 0),
    },
    {
      title: 'ในค้ำ',
      color: '#05F2DB',
      icon: <TbShield className='fs-22 text-[#05F2DB]' />,
      value: summary?.inWarranty ?? 0,
      active: activeText(summary?.inWarrantyOnline ?? 0, summary?.inWarranty ?? 0),
    },
    {
      title: 'หมดค้ำ',
      color: '#979797',
      icon: <TbShield className='fs-22 text-[#979797]' />,
      value: summary?.expired ?? 0,
      active: activeText(summary?.expiredOnline ?? 0, summary?.expired ?? 0),
    },
  ]

  // คงโครงไว้ระหว่างโหลด — แค่หรี่ลง (แบบเดียวกับ traffic-volume / traffic-lighting)
  const dim = summary ? '' : 'opacity-50'

  return (
    <Row gutter={[16, 16]}>
      {cards.map((card) => (
        <Col key={card.title} xs={24} sm={24} md={12} lg={24} xl={24} xxl={24} xxxl={24}>
          <div
            className={`h-full border-2 rounded-2xl p-5 ${dim}`}
            style={{
              background: `${card.color}1A`,
              borderColor: card.color
            }}
          >
            {card.icon}
            {/* fs on every text (user 2026-11-19) — fs-h3 / fs-14 are the sizes the bare
                <h3> / <p> had, so nothing moves. */}
            <h3 className={`text-[${card.color}]`}>{card.title}</h3>
            <p className='fs-14'>
              <span className='fs-24 font-bold'>{fmtNumber(Number(card.value)) || '0'}</span> จุดติดตั้ง
            </p>
            <p className='fs-12 text-gray-400'>Active : {card.active}</p>
          </div>
        </Col>
      ))}
    </Row>
  )
}

export default React.memo(InfoCardYourSpeed)
