import { describe, expect, it } from 'vitest'
import type { APIResponseIcwsCentralList, IcwsCentralSolution } from '@/types/icws/overview-api'
import { featuredFromRow, mapPointsFromOverview, rowsFromCentralList, summaryFromApi } from './view'

const sol = (
  id: number,
  over: { online?: boolean; warranty?: boolean; phases?: number; radars?: number; solar?: boolean | null; projectId?: number } = {},
): IcwsCentralSolution => ({
  road: { id: 100 + id, code_name: `นม.${3000 + id}` },
  project: { id: over.projectId ?? 7, project_name: 'โครงการติดตั้ง ICWS', budget_year: 2569, contract_no: `สทช.5/${id}/2569` },
  solution: { id, solution_name: `แยก ${id}` },
  icws: {
    total_phases: over.phases ?? 3,
    total_radars: over.radars ?? 3,
    is_online: over.online ?? true,
    ...(over.solar === undefined ? {} : { is_solar_connected: over.solar }),
  },
  is_warranty: over.warranty ?? true,
})

const LIST: APIResponseIcwsCentralList = [
  {
    department_id: 5,
    department_short_name: 'สทช.5',
    sub_department: [
      { department_id: 51, department_short_name: 'ขทช.นม.', solutions: [sol(1, { solar: true }), sol(2, { online: false, solar: false })] },
      { department_id: 52, department_short_name: 'ขทช.ชย.', solutions: [sol(3, { warranty: false, phases: 0, radars: 0 })] },
    ],
  },
  {
    department_id: 6,
    department_short_name: 'สทช.6',
    // solution 1 ซ้ำข้ามหน่วยงาน (แบบที่ Traffic Signal เจอ) — นับครั้งเดียว
    sub_department: [{ department_id: 61, department_short_name: 'ขทช.ขก.', solutions: [sol(1), sol(4, { warranty: false, online: true, projectId: 0 })] }],
  },
]

describe('rowsFromCentralList', () => {
  const rows = rowsFromCentralList(LIST)

  it('flattens bureau → sub-department → solutions, grouped by the sub-department short name', () => {
    expect(rows.map((r) => [r.id, r.bureau])).toEqual([
      [1, 'ขทช.นม.'],
      [2, 'ขทช.นม.'],
      [3, 'ขทช.ชย.'],
      [4, 'ขทช.ขก.'],
    ])
  })

  it('maps the row fields as Traffic Signal does, with "no data" kept apart', () => {
    expect(rows[0]).toMatchObject({
      roadCode: 'นม.3001',
      installPoint: 'แยก 1',
      projectId: 7,
      roadId: 101,
      contractNo: 'สทช.5/1/2569',
      budgetYear: 2569,
      warranty: 'in-warranty',
      connection: 'online',
      phaseCount: 3,
      radarCount: 3,
      solar: 'connected',
    })
    expect(rows[1]).toMatchObject({ connection: 'offline', solar: 'disconnected' })
    // ไม่ได้ตั้งค่า (0) และไม่ส่งสถานะโซลาร์ → 0 / null (หน้าเว็บแสดง "-")
    expect(rows[2]).toMatchObject({ warranty: 'expired', phaseCount: 0, radarCount: 0, solar: null })
    // project id 0 = ไม่มีโครงการ → ⓘ กดไม่ได้
    expect(rows[3].projectId).toBeNull()
  })

  it('survives null branches from the API', () => {
    expect(rowsFromCentralList([{ department_id: 1, department_short_name: 'สทช.1', sub_department: null as never }])).toEqual([])
  })
})

describe('mapPointsFromOverview', () => {
  it('keeps located solutions only and carries status for the popup', () => {
    const points = mapPointsFromOverview({
      centroid: null,
      locations: [
        { road: { id: 1, code_name: 'นม.1' }, solution: { id: 9, solution_name: 'แยก 9' }, icws: { total_phases: 4, total_radars: 4, is_online: false, is_solar_connected: null }, GeometryPoint: [102.1, 14.9] },
        { road: { id: 2, code_name: 'นม.2' }, solution: { id: 10, solution_name: 'แยก 10' }, icws: { total_phases: 3, total_radars: 3, is_online: true }, GeometryPoint: null },
      ],
    })
    expect(points).toEqual([
      { id: 9, coord: [102.1, 14.9], roadCode: 'นม.1', installPoint: 'แยก 9', phaseCount: 4, radarCount: 4, connection: 'offline', solar: null },
    ])
    expect(mapPointsFromOverview(undefined)).toEqual([])
  })
})

describe('summaryFromApi', () => {
  const rows = rowsFromCentralList(LIST)

  it('takes totals from the backend and the per-warranty online counts from the rows', () => {
    expect(
      summaryFromApi({ solution: { total: 40, online: 30, offline: 10 }, warranty: { active: 25, expired: 15 } }, rows),
    ).toEqual({ total: 40, online: 30, offline: 10, inWarranty: 25, inWarrantyOnline: 1, expired: 15, expiredOnline: 2 })
  })

  it('counts the rows when totals have not arrived', () => {
    expect(summaryFromApi(undefined, rows)).toEqual({
      total: 4,
      online: 3,
      offline: 1,
      inWarranty: 2,
      inWarrantyOnline: 1,
      expired: 2,
      expiredOnline: 2,
    })
  })
})

describe('featuredFromRow', () => {
  it('fills what a list row knows and leaves the point-level readings empty', () => {
    const [row] = rowsFromCentralList(LIST)
    expect(featuredFromRow(row)).toEqual({
      id: 1,
      installPoint: 'แยก 1',
      imei: null,
      phaseCount: 3,
      power: null,
      mainVolume: null,
      mainMaxSpeed: null,
      minorVolume: null,
      minorMaxSpeed: null,
      radars: null,
      connection: 'online',
      solar: 'connected',
    })
    expect(featuredFromRow({ ...row, phaseCount: 0 }).phaseCount).toBeNull()
  })
})
