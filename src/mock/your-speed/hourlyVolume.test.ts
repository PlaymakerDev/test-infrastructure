import { describe, expect, it } from 'vitest'
import { getYourSpeedHourlyVolumeMock, getYourSpeedTrafficDayMock } from './index'

// วันนี้ 14:30 น. (เวลาท้องถิ่น)
const NOW = new Date(2026, 11, 4, 14, 30)

describe('getYourSpeedHourlyVolumeMock', { timeout: 60_000 }, () => {
  it('returns 7 consecutive days ending at the selected date', () => {
    const days = getYourSpeedHourlyVolumeMock(1, '2026-12-04', NOW)!
    expect(days.map((d) => d.date)).toEqual([
      '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04',
    ])
  })

  it('matches the hourly totals the rest of the tab shows for each day', () => {
    for (const { date, hours } of getYourSpeedHourlyVolumeMock(1, '2026-12-04', NOW)!) {
      const day = getYourSpeedTrafficDayMock(1, date, NOW)!
      expect(hours).toEqual(day.hours.map((h) => ({ hour: h.hour, total: h.total })))
    }
  })

  it('stops today at the current hour and leaves future days empty', () => {
    const today = getYourSpeedHourlyVolumeMock(1, '2026-12-04', NOW)!
    expect(today.map((d) => d.hours.length)).toEqual([24, 24, 24, 24, 24, 24, 15])
    const tomorrow = getYourSpeedHourlyVolumeMock(1, '2026-12-05', NOW)!
    expect(tomorrow.at(-1)!.hours).toEqual([])
  })

  it('returns null for an unknown install point', () => {
    expect(getYourSpeedHourlyVolumeMock(999_999, '2026-12-04', NOW)).toBeNull()
  })
})
