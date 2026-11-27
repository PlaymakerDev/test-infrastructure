"use client"
import React, { useMemo, useRef, useState } from 'react'
import { Button, ConfigProvider, Segmented } from 'antd'
import { TbPrinter, TbWifiOff } from 'react-icons/tb'
import ExportFileModal from '@/components/export/ExportFileModal'
import { useYourSpeedDeviceStatus } from '@/hooks/queries/your-speed'
import useIsMobile from '@/utils/hooks/useIsMobile'
import type { YourSpeedDetail } from '@/types/your-speed'
import { DEVICE_COLOR, DEVICE_TABS, summariseDevices, type DeviceTab } from '../data/device'
import AlertsModalYourSpeed from './sections/device/AlertsModalYourSpeed'
import DeviceSummaryCardsYourSpeed from './sections/device/DeviceSummaryCardsYourSpeed'
import { deviceExportCount, exportDeviceExcel, exportDevicePdf } from './sections/device/exportDeviceYourSpeed'
import LedPanelYourSpeed from './sections/device/LedPanelYourSpeed'
import NetworkPanelYourSpeed from './sections/device/NetworkPanelYourSpeed'
import SolarPanelYourSpeed, { thaiDateTimeSec } from './sections/device/SolarPanelYourSpeed'

interface Props {
  detail: YourSpeedDetail
}

/** แท็บ "สถานะอุปกรณ์และการแจ้งเตือน" ของหน้า detail Your Speed (Figma): การ์ด 4 ใบ →
 *  แท็บย่อย พลังงานแสงอาทิตย์ / โครงข่ายสื่อสาร / อุปกรณ์และป้าย LED + นำออกเอกสาร →
 *  เนื้อหาของแท็บย่อย; การ์ด "แจ้งเตือนทั้งหมด" เปิดหน้าต่างรายการแจ้งเตือน */
const DeviceSection: React.FC<Props> = ({ detail }) => {
  const { point } = detail
  const [tab, setTab] = useState<DeviceTab>('SOLAR')
  const [alertsOpen, setAlertsOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  // ระบบโซลาร์ที่เลือกดู (แท็บพลังงานแสงอาทิตย์) — ค้างไว้เมื่อสลับแท็บย่อย, ไฟล์ส่งออกใช้ชุดเดียวกัน
  const [solarPick, setSolarPick] = useState<string | null>(null)
  // กราฟ ECharts ของแท็บย่อยที่เปิดอยู่ — PDF จับภาพจากที่นี่
  const contentRef = useRef<HTMLDivElement | null>(null)
  const { data: status, isLoading } = useYourSpeedDeviceStatus(point.id)
  // มือถือ: แท็บย่อย 3 ปุ่มยาวเกินจอ → เต็มความกว้าง แบ่งเท่ากัน ตัดคำได้
  const phone = useIsMobile(639)
  const summary = useMemo(() => (status ? summariseDevices(status) : null), [status])

  if (!status || !summary) {
    return (
      <div className='flex items-center justify-center py-24'>
        {isLoading ? (
          <div className='flex flex-col items-center gap-3'>
            <div className='w-10 h-10 border-2 border-(--yellow) border-t-transparent rounded-full animate-spin' />
            <p className='text-white/70'>กำลังโหลด...</p>
          </div>
        ) : (
          <p className='text-white/70'>ไม่พบข้อมูลสถานะอุปกรณ์ของจุดติดตั้งนี้</p>
        )}
      </div>
    )
  }

  const solar = status.solars.find((s) => s.id === solarPick) ?? status.solars[0]

  return (
    <div className='flex flex-col gap-6'>
      {point.connection === 'offline' && (
        <p
          className='fs-12 m-0 rounded-lg px-4 py-2.5 flex items-center gap-2'
          style={{ background: `${DEVICE_COLOR.red}1F`, color: DEVICE_COLOR.red }}
          role='status'
        >
          <TbWifiOff size={18} className='shrink-0' aria-hidden />
          จุดติดตั้งขาดการเชื่อมต่อกับศูนย์ — ค่าที่แสดงเป็นข้อมูลล่าสุดเมื่อ {thaiDateTimeSec(status.at)}
        </p>
      )}

      <DeviceSummaryCardsYourSpeed summary={summary} onOpenAlerts={() => setAlertsOpen(true)} />

      <div className='flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-4'>
        <Segmented<DeviceTab>
          value={tab}
          onChange={setTab}
          options={DEVICE_TABS.map((t) => ({ label: t.label, value: t.value }))}
          size='large'
          block={phone}
          className={`border! border-(--yellow)! ${phone ? '[&_.ant-segmented-item-label]:whitespace-normal! [&_.ant-segmented-item-label]:leading-tight! [&_.ant-segmented-item-label]:py-1! [&_.ant-segmented-item-label]:min-h-10! [&_.ant-segmented-item-label]:flex! [&_.ant-segmented-item-label]:items-center! [&_.ant-segmented-item-label]:justify-center!' : ''}`}
        />
        <ConfigProvider theme={{ token: { colorPrimary: '#66AEFF', colorTextLightSolid: '#0A0A0A' } }}>
          <Button
            type='primary'
            size='large'
            shape='round'
            icon={<TbPrinter />}
            className='w-full! sm:w-auto! sm:min-w-45!'
            onClick={() => setExportOpen(true)}
          >
            <span>นำออกเอกสาร</span>
          </Button>
        </ConfigProvider>
      </div>

      <div ref={contentRef}>
        {tab === 'SOLAR' && (
          <SolarPanelYourSpeed
            solars={status.solars}
            selected={solar?.id ?? ''}
            onSelect={setSolarPick}
            approaches={point.approaches}
            at={status.at}
          />
        )}
        {tab === 'NETWORK' && <NetworkPanelYourSpeed network={status.network} approaches={point.approaches} units={status.led.units} />}
        {tab === 'LED' && <LedPanelYourSpeed led={status.led} solars={status.solars} network={status.network} point={point} />}
      </div>

      <ExportFileModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        count={deviceExportCount(tab, status, solar?.id)}
        onExportPdf={() => exportDevicePdf(tab, status, point, contentRef.current, solar?.id)}
        onExportExcel={() => exportDeviceExcel(tab, status, point, solar?.id)}
      />
      <AlertsModalYourSpeed
        open={alertsOpen}
        onClose={() => setAlertsOpen(false)}
        point={point}
        recentDays={summary.alerts.days}
      />
    </div>
  )
}

export default React.memo<Props>(DeviceSection)
