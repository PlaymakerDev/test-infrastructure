"use client"
import React, { useMemo } from 'react'
import { ConfigProvider, Table } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { TbArrowNarrowRight, TbCar } from 'react-icons/tb'
import { fmtNumber } from '@/utils/formatNumber'
import type { YourSpeedTrafficHour } from '@/types/your-speed'
import { hourLabel, RISK_LEVELS, riskOf, TRAFFIC_COLOR, type MainDirection, type RiskKey } from '../../../data/traffic'
import PanelCardYourSpeed from './PanelCardYourSpeed'

interface Props {
  hours: YourSpeedTrafficHour[]
  directions: MainDirection[]
  dateLabel: string
  speedLimit: number
}

interface Row {
  hour: YourSpeedTrafficHour
  risk: RiskKey
}

const { blue, yellow, red, grey } = TRAFFIC_COLOR

const DirectionTitle: React.FC<{ dir: MainDirection | undefined }> = ({ dir }) =>
  dir ? (
    <span className='inline-flex items-center gap-1.5 whitespace-nowrap'>
      {dir.from}
      <TbArrowNarrowRight size={18} aria-label='ไป' />
      {dir.to}
    </span>
  ) : (
    '-'
  )

const vehicles = (n: number) => `${fmtNumber(n)} คัน`

/** แถวที่ 5 ของแท็บ: ตารางรายชั่วโมง (ล่าสุดอยู่บน) — หัวตารางสีฟ้าตาม Figma
 *  แบบเดียวกับตารางหัวฟ้าในหน้าอื่น (CaseDeviceTable / OutOfWarrantyModal) */
const TrafficTableYourSpeed: React.FC<Props> = ({ hours, directions, dateLabel, speedLimit }) => {
  const rows = useMemo<Row[]>(
    () => [...hours].reverse().map((hour) => ({ hour, risk: riskOf(hour, speedLimit) })),
    [hours, speedLimit],
  )

  const columns: ColumnsType<Row> = [
    {
      title: 'วันที่และเวลา',
      key: 'time',
      width: 150,
      fixed: 'left',
      render: (_, { hour }) => (
        <span className='whitespace-pre-line leading-snug' style={{ color: grey }}>
          {`${dateLabel}\n${hourLabel(hour.hour)} น.`}
        </span>
      ),
    },
    {
      title: <DirectionTitle dir={directions[0]} />,
      key: 'dir0',
      width: 170,
      render: (_, { hour }) => vehicles(hour.mainByDir[0] ?? 0),
    },
    {
      title: <DirectionTitle dir={directions[1]} />,
      key: 'dir1',
      width: 170,
      render: (_, { hour }) => vehicles(hour.mainByDir[1] ?? 0),
    },
    {
      title: 'รวมยานพาหนะสายหลัก',
      key: 'main',
      width: 170,
      render: (_, { hour }) => <span style={{ color: blue }}>{vehicles(hour.main)}</span>,
    },
    {
      title: 'ยานพาหนะสายรอง',
      key: 'minor',
      width: 150,
      render: (_, { hour }) => <span style={{ color: yellow }}>{vehicles(hour.minor)}</span>,
    },
    {
      title: 'ความเร็วเฉลี่ย / สูงสุด',
      key: 'speed',
      width: 170,
      render: (_, { hour }) => (
        <span className='tabular-nums whitespace-nowrap'>
          {hour.avgSpeed.toFixed(1)} /{' '}
          <span style={{ color: hour.maxSpeed > speedLimit ? red : undefined }}>{hour.maxSpeed.toFixed(1)}</span>
        </span>
      ),
    },
    {
      title: 'P85',
      key: 'p85',
      width: 100,
      render: (_, { hour }) => <span style={{ color: grey }}>{hour.p85.toFixed(1)}</span>,
    },
    {
      title: 'ความหนาแน่น (คัน/กม.)',
      key: 'density',
      width: 150,
      render: (_, { hour }) => hour.density.toFixed(1),
    },
    {
      title: 'แจ้งเตือน',
      key: 'warnings',
      width: 100,
      render: (_, { hour }) => fmtNumber(hour.warnings),
    },
    {
      title: 'ระดับความเสี่ยง',
      key: 'risk',
      width: 140,
      align: 'center',
      render: (_, { risk }) => {
        const level = RISK_LEVELS[risk]
        return (
          <span
            className='inline-block min-w-18 rounded-full px-3 py-0.5 text-center whitespace-nowrap'
            style={{ border: `1px solid ${level.color}`, color: level.color }}
          >
            {level.label}
          </span>
        )
      },
    },
  ]

  return (
    <PanelCardYourSpeed
      accent={blue}
      icon={<TbCar size={30} />}
      title='ตารางสรุปผลการวิเคราะห์สภาพการจราจรและระดับความเสี่ยง'
      background='#2B2B2B'
      borderColor='#2B2B2B'
    >
      <ConfigProvider
        theme={{
          components: {
            Table: {
              headerBg: blue,
              headerColor: '#1A1A1A',
              headerSplitColor: 'transparent',
              colorBgContainer: '#2B2B2B',
              colorText: '#FFFFFF',
              borderColor: 'rgba(255,255,255,0.12)',
              rowHoverBg: 'rgba(255,255,255,0.04)',
            },
          },
        }}
      >
        <Table<Row>
          rowKey={(row) => row.hour.hour}
          columns={columns}
          dataSource={rows}
          pagination={false}
          size='middle'
          // ประมาณ 10 แถวแล้วเลื่อนลงในตาราง หัวตารางค้างไว้ (Figma)
          scroll={{ x: 1570, y: 600 }}
          locale={{ emptyText: 'ไม่พบข้อมูล' }}
        />
      </ConfigProvider>
    </PanelCardYourSpeed>
  )
}

export default React.memo<Props>(TrafficTableYourSpeed)
