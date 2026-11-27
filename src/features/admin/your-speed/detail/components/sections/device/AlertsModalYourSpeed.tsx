"use client"
import React, { useMemo, useRef, useState } from 'react'
import dayjs, { type Dayjs } from 'dayjs'
import 'dayjs/locale/th'
import buddhistEra from 'dayjs/plugin/buddhistEra'
import { Button, ConfigProvider, DatePicker, Modal, Spin, Table } from 'antd'
import thTH from 'antd/locale/th_TH'
import type { ColumnsType } from 'antd/es/table'
import { TbAlertCircle, TbBell, TbCalendar, TbPrinter } from 'react-icons/tb'
import BarChart, { type BarChartDataPoint, type BarConfig } from '@/components/chart/Barchart'
import ExportFileModal from '@/components/export/ExportFileModal'
import { useYourSpeedAlerts } from '@/hooks/queries/your-speed'
import useIsMobile from '@/utils/hooks/useIsMobile'
import { fmtNumber } from '@/utils/formatNumber'
import { thaiDateBE } from '@/utils/thaiDate'
import type { YourSpeedAlertEvent, YourSpeedInstallPoint } from '@/types/your-speed'
import { RISK_LEVELS } from '../../../data/traffic'
import { ALERT_GROUP_COLOR, ALERT_TYPE_LABEL, ALERT_TYPES, DEVICE_COLOR } from '../../../data/device'
import PanelCardYourSpeed from '../traffic/PanelCardYourSpeed'
import { exportAlertsExcel, exportAlertsPdf } from './exportDeviceYourSpeed'
import { StatusPill } from './DeviceUi'

dayjs.extend(buddhistEra)

const { RangePicker } = DatePicker

interface Props {
  open: boolean
  onClose: () => void
  point: YourSpeedInstallPoint
  /** ช่วงเริ่มต้น = กี่วันล่าสุด (เท่ากับการ์ด "แจ้งเตือนทั้งหมด") */
  recentDays: number
}

const { yellow, grey } = DEVICE_COLOR
const BARS: BarConfig[] = [{ dataKey: 'count', color: yellow, label: 'จำนวนการแจ้งเตือน' }]

const columns: ColumnsType<YourSpeedAlertEvent> = [
  {
    title: 'วันที่และเวลา',
    key: 'at',
    width: 130,
    render: (_, e) => (
      <span className='whitespace-pre-line leading-snug' style={{ color: grey }}>
        {`${thaiDateBE(e.at)}\n${dayjs(e.at).format('HH:mm:ss')} น.`}
      </span>
    ),
  },
  { title: 'ประเภท', key: 'type', width: 190, render: (_, e) => <span className='text-white'>{ALERT_TYPE_LABEL[e.type]}</span> },
  { title: 'รายละเอียด', key: 'detail', width: 330, render: (_, e) => <span style={{ color: yellow }}>{e.detail}</span> },
  {
    title: 'ระดับความเสี่ยง',
    key: 'risk',
    width: 130,
    align: 'center',
    render: (_, e) => <StatusPill color={RISK_LEVELS[e.risk].color}>{RISK_LEVELS[e.risk].label}</StatusPill>,
  },
]

/** หน้าต่าง "การแจ้งเตือนและความปลอดภัยของอุปกรณ์" (Figma) — เปิดจากการ์ด "แจ้งเตือนทั้งหมด":
 *  เลือกช่วงวันที่ → กราฟจำนวนการแจ้งเตือนแยกประเภท (ระบบไฟฟ้า เหลือง / อุปกรณ์ ส้ม) +
 *  ตารางเหตุการณ์พร้อมระดับความเสี่ยง */
const AlertsModalYourSpeed: React.FC<Props> = ({ open, onClose, point, recentDays }) => {
  const [range, setRange] = useState<[Dayjs, Dayjs]>(() => [dayjs().subtract(recentDays - 1, 'day'), dayjs()])
  const [exportOpen, setExportOpen] = useState(false)
  const chartRef = useRef<HTMLDivElement | null>(null)
  const from = range[0].format('YYYY-MM-DD')
  const to = range[1].format('YYYY-MM-DD')
  const { data, isLoading } = useYourSpeedAlerts(point.id, from, to, open)
  // จอแคบ 10 ประเภทเรียงแนวนอนชื่อทับกัน → แท่งแนวนอน ชื่อประเภทอยู่ซ้าย
  const narrow = useIsMobile(767)
  const events = useMemo(() => data ?? [], [data])

  const chartData = useMemo<BarChartDataPoint[]>(
    () =>
      ALERT_TYPES.map((t) => ({
        label: narrow ? t.axis.split('\n').join(' ') : t.axis,
        tooltipLabel: t.label,
        count: { value: events.filter((e) => e.type === t.type).length, color: ALERT_GROUP_COLOR[t.group] },
      })),
    [events, narrow],
  )
  const maxCount = chartData.reduce((max, d) => Math.max(max, (d.count as { value: number }).value), 0)
  // แกน Y เป็นจำนวนเต็มเสมอ (การแจ้งเตือนนับเป็นครั้ง)
  const step = Math.max(1, Math.ceil(maxCount / 5))
  const ticks = Array.from({ length: Math.max(2, Math.ceil(maxCount / step) + 1) }, (_, i) => i * step)

  return (
    <>
      <ConfigProvider
        theme={{ components: { Modal: { contentBg: '#191919', headerBg: '#191919', colorIcon: '#FFFFFF', colorIconHover: '#FFFFFF', borderRadiusLG: 20 } } }}
      >
        <Modal
          open={open}
          onCancel={onClose}
          footer={null}
          destroyOnHidden
          centered
          width={{ xs: '96vw', xxl: 1760 }}
          mask={{ blur: true }}
          closable={{ 'aria-label': 'ปิด' }}
          title={
            <span className='inline-flex items-center gap-3 text-white fs-22 font-bold'>
              <TbAlertCircle size={30} aria-hidden />
              การแจ้งเตือนและความปลอดภัยของอุปกรณ์
            </span>
          }
          styles={{ body: { maxHeight: '78vh', overflowY: 'auto', overflowX: 'hidden', paddingRight: 4 } }}
        >
          <div className='flex flex-col gap-6 pt-2'>
            <div className='flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-4'>
              <fieldset className='min-w-0'>
                <label className='block fs-12 text-(--yellow) mb-1'>วันที่แสดงข้อมูล</label>
                <ConfigProvider locale={thTH}>
                  <RangePicker
                    value={range}
                    onChange={(v) => {
                      if (v?.[0] && v[1]) setRange([v[0], v[1]])
                    }}
                    allowClear={false}
                    format='D MMM BBBB'
                    disabledDate={(d) => d.isAfter(dayjs(), 'day')}
                    size='large'
                    className='w-full! sm:w-80!'
                    separator={<span className='text-white'>-</span>}
                    suffixIcon={<TbCalendar className='text-(--yellow)' size={18} />}
                  />
                </ConfigProvider>
              </fieldset>
              <ConfigProvider theme={{ token: { colorPrimary: '#66AEFF', colorTextLightSolid: '#0A0A0A' } }}>
                <Button
                  type='primary'
                  size='large'
                  shape='round'
                  icon={<TbPrinter />}
                  className='w-full! sm:w-auto! sm:min-w-45!'
                  onClick={() => setExportOpen(true)}
                  disabled={events.length === 0}
                >
                  <span>นำออกเอกสาร</span>
                </Button>
              </ConfigProvider>
            </div>

            <Spin spinning={isLoading}>
              <div className='grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch'>
                <div ref={chartRef} className='min-w-0'>
                  <BarChart
                    accentColor={yellow}
                    iconCircle={false}
                    showGlow={false}
                    cardBackground='#0C0C0C'
                    cardClassName='h-full'
                    height={narrow ? 420 : 300}
                    layout={narrow ? 'horizontal' : 'vertical'}
                    categoryAxisWidth={150}
                    title='สถิติการแจ้งเตือน (Alarm)'
                    subtitle='ความถี่การแจ้งเตือนเหตุการณ์'
                    headerExtra={
                      <span
                        className='inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 fs-12'
                        style={{ background: '#24200D', color: yellow }}
                      >
                        <TbBell size={16} aria-hidden />
                        แจ้งเตือนเหตุการณ์รวม {fmtNumber(events.length)} ครั้ง
                      </span>
                    }
                    data={chartData}
                    bars={BARS}
                    yAxisTicks={ticks}
                    tooltipUnit='ครั้ง'
                    xAxisLabelLineHeight={15}
                    // ครบทุกประเภทตาม Figma (ECharts ซ่อนเว้นตัวเมื่อคิดว่าชื่อชนกัน)
                    xAxisLabelInterval={0}
                    xAxisContainLabel
                  />
                </div>
                <PanelCardYourSpeed
                  accent={yellow}
                  icon={<TbAlertCircle size={26} />}
                  title='ตารางสรุปการแจ้งเตือนและระดับความเสี่ยง'
                  background={DEVICE_COLOR.card}
                  borderColor={DEVICE_COLOR.card}
                >
                  <Table<YourSpeedAlertEvent>
                    rowKey='id'
                    columns={columns}
                    dataSource={events}
                    pagination={false}
                    size='middle'
                    scroll={{ x: 780, y: 360 }}
                    className='bridge-projects-table'
                    locale={{ emptyText: 'ไม่พบการแจ้งเตือนในช่วงวันที่เลือก' }}
                  />
                </PanelCardYourSpeed>
              </div>
            </Spin>
          </div>
        </Modal>
      </ConfigProvider>
      {/* ต่อจาก modal หลักใน DOM — modal ซ้อนกันลำดับ DOM ตัดสินว่าใครอยู่บน */}
      <ExportFileModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        count={events.length}
        onExportPdf={() => exportAlertsPdf(events, point, from, to, chartRef.current)}
        onExportExcel={() => exportAlertsExcel(events, point, from, to)}
      />
    </>
  )
}

export default React.memo<Props>(AlertsModalYourSpeed)
