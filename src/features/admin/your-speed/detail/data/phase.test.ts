import { describe, expect, it } from 'vitest'
import type { YourSpeedApproach, YourSpeedLegRole } from '@/types/your-speed'
import { getYourSpeedOverviewMock } from '@/mock/your-speed'
import { deviceInfo, legSideName } from './device'
import { yourSpeedTravelDirection, legCompass, throughLeg } from './phase'
import { mainDirectionsOf } from './traffic'

const leg = (phase: number, role: YourSpeedLegRole, bearing: number, direction?: string): YourSpeedApproach => ({
  phase,
  name: '',
  role,
  radarId: `RDR-${phase}`,
  bearing,
  direction,
  length: 100,
  path: [],
})

describe('ทิศของขาทางแยก — ชื่อทิศทุกที่มาจากขาที่ทางแยกนั้นมีจริง', () => {
  it('every mock junction (3, 4 and 5 legs): radar/traffic directions name only its own legs, every leg named apart', () => {
    for (const { approaches } of getYourSpeedOverviewMock().points) {
      const own = new Set(approaches.map(legCompass))
      for (const d of mainDirectionsOf(approaches)) {
        expect(own.has(d.from)).toBe(true)
        expect(own.has(d.to)).toBe(true)
        expect(d.to).not.toBe(d.from)
      }
      expect(new Set(approaches.map((a) => legSideName(a, approaches))).size).toBe(approaches.length)
    }
  })

  it('a bent main road (mock #4: main 31.9° / 189.6°, minor 304°): traffic leaves by the other main leg', () => {
    const legs = [leg(1, 'main', 31.9), leg(2, 'main', 189.6), leg(3, 'minor', 304)]
    expect(throughLeg(legs[0], legs)).toBe(legs[1])
    // ทิศตรงข้ามของ 31.9° คือ ตะวันตกเฉียงใต้ — ทางแยกนี้ไม่มีขานั้น
    expect(yourSpeedTravelDirection(legs[0], legs)).toEqual({ from: 'ตะวันออกเฉียงเหนือ', to: 'ใต้', heading: 189.6 })
    expect(yourSpeedTravelDirection(legs[1], legs)).toEqual({ from: 'ใต้', to: 'ตะวันออกเฉียงเหนือ', heading: 31.9 })
  })

  it('direction names sent by the BE win over the computed compass in every name', () => {
    const legs = [leg(1, 'main', 60, 'ตะวันออก'), leg(2, 'minor', 170, 'ใต้'), leg(3, 'main', 250, ' ตะวันตก ')]
    expect(legSideName(legs[0], legs)).toBe('ทางหลักฝั่งตะวันออก')
    expect(legSideName(legs[2], legs)).toBe('ทางหลักฝั่งตะวันตก')
    expect(legSideName(legs[1], legs)).toBe('ทางรอง')
    expect(mainDirectionsOf(legs).map((d) => `${d.from} → ${d.to}`)).toEqual(['ตะวันออก → ตะวันตก', 'ตะวันตก → ตะวันออก'])
    expect(deviceInfo({ code: 'RDR-1', kind: 'radar-main', phase: 1, online: true }, legs).name).toBe(
      'เรดาร์ทางหลัก ฝั่งตะวันออก',
    )
    // ส่งมาว่าง = ตั้งจากมุมเหมือนไม่ได้ส่ง
    expect(legCompass(leg(1, 'main', 60, '  '))).toBe('ตะวันออกเฉียงเหนือ')
  })

  it('two legs of one role in the same compass sector carry their Phase, so the solar choices never repeat', () => {
    const legs = [leg(1, 'main', 0), leg(2, 'minor', 80), leg(3, 'minor', 100), leg(4, 'main', 180)]
    expect(legSideName(legs[1], legs)).toBe('ทางรองฝั่งตะวันออก (Phase 2)')
    expect(legSideName(legs[2], legs)).toBe('ทางรองฝั่งตะวันออก (Phase 3)')
    expect(legSideName(legs[0], legs)).toBe('ทางหลักฝั่งเหนือ')
  })
})
