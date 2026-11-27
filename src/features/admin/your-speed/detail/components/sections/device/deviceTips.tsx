// เนื้อหา tooltip บนแผนผังโครงข่ายสื่อสารและ Single Line Diagram — มีเฉพาะกล่องตู้ควบคุม
// (ตู้ตรวจจับขาละตู้ + ตู้แจ้งเตือน) ตามที่ user กำหนด 2026-11-25; กล่องอื่นไม่มี tooltip
//
// หน้าตาตามใบเดียวที่ Figma ให้เห็น (ตู้ควบคุมระบบตรวจจับ — component ของกล่องมาจากไฟล์ต้นทาง
// ที่ MCP เข้าไม่ถึง): หัวข้อ "ข้อมูล…", บรรทัดรอง, แถว ชื่อ ↔ ค่า (ตัวเลขฟ้า) — สเปกตู้ตามหน้า
// Device ของ demo69 ที่ Figma ยกมา

import React from 'react'
import type { YourSpeedApproach, YourSpeedLedUnit, YourSpeedNetDevice } from '@/types/your-speed'
import { DEVICE_COLOR, legSideName } from '../../../data/device'
import { TipNum, type DeviceTipContent } from './DeviceTip'

const { teal, red } = DEVICE_COLOR

const Status: React.FC<{ online: boolean }> = ({ online }) => (
  <span style={{ color: online ? teal : red }}>{online ? 'ออนไลน์' : 'ออฟไลน์'}</span>
)

/** ตู้ตรวจจับขาละตู้ — แถวตามการ์ด "ข้อมูลตู้ควบคุมระบบตรวจจับยานพาหนะ" ใน Figma */
export const detCabinetTip = (cabinet: YourSpeedNetDevice, approaches: YourSpeedApproach[]): DeviceTipContent => {
  const leg = approaches.find((a) => a.phase === cabinet.phase)
  const main = leg?.role === 'main'
  return {
    title: 'ข้อมูลตู้ควบคุมระบบตรวจจับยานพาหนะ',
    sub: `${cabinet.code} · เรดาร์ 1 ตัว (${legSideName(leg, approaches) || '-'})`,
    rows: [
      { label: 'หน่วยประมวลผล', value: 'ไมโครคอนโทรลเลอร์ (MCU)' },
      { label: 'อุปกรณ์ตรวจจับ', value: `เรดาร์ 24 GHz จำนวน 1 ตัว (${main ? 'สายหลัก' : 'สายรองสำหรับตรวจนับ'})` },
      { label: 'ระยะตรวจจับ', value: 'ไม่น้อยกว่า 50 เมตร' },
      { label: 'จำนวนช่องจราจรที่ตรวจจับ', value: <TipNum value='2' unit='ช่องจราจร/ตัว' /> },
      { label: 'วัดความเร็วยานพาหนะ', value: 'ได้' },
      { label: 'ระดับการป้องกัน', value: <TipNum value='IP66' /> },
      { label: 'อุณหภูมิใช้งานสูงสุด', value: <TipNum value='65' unit='°C' /> },
      { label: 'สถานะ', value: <Status online={cabinet.online} /> },
    ],
  }
}

/** ตู้แจ้งเตือน — สเปกตามการ์ด "ข้อมูลตู้ควบคุมระบบแจ้งเตือนยานพาหนะ" ของ demo69 */
export const wrnCabinetTip = (cabinet: YourSpeedNetDevice | undefined, units: YourSpeedLedUnit[]): DeviceTipContent => {
  const signs = units.filter((u) => u.kind === 'sign').length
  const beacons = units.filter((u) => u.kind === 'beacon').length
  return {
    title: 'ข้อมูลตู้ควบคุมระบบแจ้งเตือนยานพาหนะ',
    sub: `CAB-WRN · ป้ายเตือน ${signs} ป้าย · ไฟกระพริบ ${beacons} ชุด`,
    rows: [
      { label: 'หน่วยประมวลผล', value: 'ไมโครคอนโทรลเลอร์ (MCU)' },
      { label: 'ช่องสื่อสาร RS-232 แบบแยกสัญญาณ', value: <TipNum value='2' unit='ช่อง' /> },
      { label: 'ช่องสื่อสารอื่น', value: <TipNum value='5' unit='ช่อง' /> },
      { label: 'ช่องรับสัญญาณ 12 VDC (Isolated)', value: <TipNum value='4' unit='ช่อง' /> },
      { label: 'ช่องส่งสัญญาณ 12 VDC (Isolated)', value: <TipNum value='15' unit='ช่อง' /> },
      { label: 'จอแสดงผลหน้าตู้', value: 'มี — แสดงสถานะและพารามิเตอร์' },
      { label: 'โหมดกระพริบที่รองรับ', value: '2 รูปแบบ (กระพริบปกติ / กระพริบถี่)' },
      { label: 'สถานะ', value: <Status online={cabinet?.online ?? false} /> },
    ],
  }
}
