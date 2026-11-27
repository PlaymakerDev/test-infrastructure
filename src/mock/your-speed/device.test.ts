import { describe, expect, it } from 'vitest'
import { getYourSpeedAlertsMock, getYourSpeedDeviceStatusMock, yourSpeedCabinetCode } from './device'
import { getYourSpeedDetailMock } from './index'
import { YOUR_SPEED_JUNCTIONS } from './junctions'

// เที่ยงวันของวันทดสอบ — แดดออกทุกจุด ค่าเดิมทุกครั้งที่รัน
const NOON = new Date('2026-11-25T12:00:00+07:00')
// จุดตัวแทน (จำลองทั้ง 45 จุดใช้เวลาหลายสิบวินาที): 4 = 3 ขา, 1 = 4 ขา, 44/45 = 5 ขา, 9 = ออฟไลน์
// + จุด "Solar ไม่เชื่อมต่อ" ทุกจุด
const ids = [
  ...new Set([
    1, 4, 9, 44, 45,
    ...YOUR_SPEED_JUNCTIONS.map((j) => j.id).filter((id) => getYourSpeedDetailMock(id)?.point.solar === 'disconnected'),
  ]),
].filter((id) => getYourSpeedDetailMock(id))

// จำลองโซลาร์ย้อน 7 วันของหลายจุด ใช้ 1–4 วิ/ข้อตอนรันเดี่ยว — รันทั้งชุดพร้อมไฟล์อื่นเกิน 5 วิ (ค่าเริ่มต้น)
describe('getYourSpeedDeviceStatusMock — โครงตามแบบ Figma 2026-11 (ระบบโซลาร์ + ตู้ตรวจจับขาละชุด)', { timeout: 60_000 }, () => {
  it('every leg has its own solar system, ordered main legs (by phase) then minor legs', () => {
    for (const id of ids) {
      const point = getYourSpeedDetailMock(id)!.point
      const status = getYourSpeedDeviceStatusMock(id, NOON)!
      expect(status.solars).toHaveLength(point.approaches.length)
      const roles = status.solars.map((s) => s.role)
      expect(roles).toEqual([...roles].sort((a, b) => (a === b ? 0 : a === 'main' ? -1 : 1)))
      for (const s of status.solars) {
        const leg = point.approaches.find((a) => a.phase === s.phase)!
        expect(s.radarId).toBe(leg.radarId)
        expect(s.id).toBe(`SOL-${leg.radarId.replace('RDR-', '')}`)
        expect(s.hourly).toHaveLength(24)
        expect(s.soc).toBeGreaterThanOrEqual(0)
        expect(s.soc).toBeLessThanOrEqual(100)
        expect(s.alarms.map((a) => a.key)).toEqual(['overCurrent', 'overVoltage', 'overTemp', 'shortCircuit', 'lowBattery'])
      }
    }
  })

  it('network: radar → its own detection cabinet (RS-232) → CAB-WRN (Zigbee) → CENTER (LTE)', () => {
    for (const id of ids) {
      const point = getYourSpeedDetailMock(id)!.point
      const { network } = getYourSpeedDeviceStatusMock(id, NOON)!
      const cabinets = network.devices.filter((d) => d.kind === 'cab-det')
      expect(cabinets.map((c) => c.code).sort()).toEqual(point.approaches.map((a) => yourSpeedCabinetCode(a)).sort())
      for (const leg of point.approaches) {
        const cab = yourSpeedCabinetCode(leg)
        expect(cabinets.find((c) => c.code === cab)?.phase).toBe(leg.phase)
        expect(network.links).toContainEqual(expect.objectContaining({ from: leg.radarId, to: cab, type: 'rs232' }))
        expect(network.links).toContainEqual(expect.objectContaining({ from: cab, to: 'CAB-WRN', type: 'zigbee' }))
      }
      expect(network.links.filter((l) => l.type === 'lte')).toEqual([expect.objectContaining({ from: 'CAB-WRN', to: 'CENTER' })])
      expect(network.links).toHaveLength(point.approaches.length * 2 + 1)
    }
  })

  it('LED mode comes from the device (normal / off) — fast blinking is live radar data, never stored', () => {
    for (const id of ids) {
      expect(['normal', 'off']).toContain(getYourSpeedDeviceStatusMock(id, NOON)!.led.mode)
    }
  })

  it('a "Solar ไม่เชื่อมต่อ" point has exactly one leg producing nothing at noon; the others produce', () => {
    // จุดออฟไลน์ค่าหยุดที่เวลาที่ขาดการเชื่อมต่อ (อาจเป็นกลางคืน) — ดูเฉพาะจุดออนไลน์
    const cut = ids.filter((id) => {
      const { point } = getYourSpeedDetailMock(id)!
      return point.solar === 'disconnected' && point.connection === 'online'
    })
    expect(cut.length).toBeGreaterThan(0)
    for (const id of cut) {
      const { solars } = getYourSpeedDeviceStatusMock(id, NOON)!
      expect(solars.filter((s) => s.pvWatt === 0)).toHaveLength(1)
    }
    const fine = ids.filter((id) => getYourSpeedDetailMock(id)!.point.solar === 'connected' && getYourSpeedDetailMock(id)!.point.connection === 'online')
    for (const id of fine) {
      expect(getYourSpeedDeviceStatusMock(id, NOON)!.solars.every((s) => s.pvWatt > 0)).toBe(true)
    }
  })

  it('electrical alerts name their solar system (siteId + name in the detail); alarm "last seen" is per system', () => {
    const electric = new Set(['overCurrent', 'overVoltage', 'overTemp', 'shortCircuit', 'lowBattery', 'solarCableCut'])
    let checked = 0
    for (const id of ids) {
      const status = getYourSpeedDeviceStatusMock(id, NOON)!
      const siteIds = new Set(status.solars.map((s) => s.id))
      // ย้อน 30 วันจากเวลาที่ศูนย์ได้รับข้อมูลล่าสุด (จุดออฟไลน์ย้อนจากเมื่อวาน) — เผื่อขอบไว้
      const events = getYourSpeedAlertsMock(id, '2026-10-20', '2026-11-25', NOON)!
      for (const e of events.filter((ev) => electric.has(ev.type))) {
        expect(e.siteId && siteIds.has(e.siteId)).toBe(true)
        expect(e.detail).toMatch(/^แผงโซลาร์เซลล์ทาง(หลัก|รอง)/)
        checked++
      }
      for (const s of status.solars) {
        for (const a of s.alarms.filter((x) => x.lastAt)) {
          expect(events.some((e) => e.type === a.key && e.siteId === s.id && e.at === a.lastAt)).toBe(true)
        }
      }
    }
    expect(checked).toBeGreaterThan(0)
  })
})
