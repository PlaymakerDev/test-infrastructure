"use client"
import React from 'react'
import dayjs, { type Dayjs } from 'dayjs'
import 'dayjs/locale/th'
import buddhistEra from 'dayjs/plugin/buddhistEra'
import { Button, ConfigProvider, DatePicker } from 'antd'
import thTH from 'antd/locale/th_TH'
import { TbCalendar, TbPrinter } from 'react-icons/tb'

// `BBBB` (Buddhist-Era year) for the picker's `D MMM BBBB` display format.
dayjs.extend(buddhistEra)

interface Props {
  value: Dayjs
  onChange: (value: Dayjs) => void
  /** นำออกเอกสาร — หน้าแท็บเป็นเจ้าของ modal และข้อมูลที่ส่งออก */
  onExport: () => void
  /** ยังไม่มีข้อมูลให้ส่งออก → ปุ่มกดไม่ได้ */
  exportDisabled?: boolean
}

/** แถวเลือกวันที่ + ปุ่มนำออกเอกสาร — ช่องวันที่กว้างคงที่ 288px (Figma ~280px) แบบ
 *  ช่องวันที่ของ Incident Detection / Crosswalk, มือถือเรียงซ้อนเต็มความกว้าง */
const FormSearchTrafficYourSpeed: React.FC<Props> = (props) => {
  const { value, onChange, onExport, exportDisabled } = props
  return (
    <div className='flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-4'>
      <fieldset className='min-w-0'>
        <label className='block fs-12 text-(--yellow) mb-1'>วันที่แสดงข้อมูล</label>
        <ConfigProvider locale={thTH}>
          <DatePicker
            value={value}
            onChange={(d) => {
              if (d) onChange(d)
            }}
            allowClear={false}
            // ข้อมูลมีถึงวันนี้เท่านั้น
            disabledDate={(d) => d.isAfter(dayjs(), 'day')}
            placeholder='เลือกวันที่'
            format='D MMM BBBB'
            size='large'
            className='w-full! sm:w-72!'
            suffix={<TbCalendar className='fs-18 text-(--yellow)' />}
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
          onClick={onExport}
          disabled={exportDisabled}
        >
          <p className='fs-12'>นำออกเอกสาร</p>
        </Button>
      </ConfigProvider>
    </div>
  )
}

export default React.memo<Props>(FormSearchTrafficYourSpeed)
