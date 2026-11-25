import { useQuery } from '@tanstack/react-query'
import {
  getIcwsCentralListAPI,
  getIcwsCentralTotalsAPI,
  getIcwsDeptOverviewAPI,
} from '@/services/routes/ICWSService'
import {
  expectCentralList,
  expectCentralTotals,
  expectDeptOverview,
} from '@/features/admin/icws/detail/data/live/validate'
import type { APIRequestIcwsCentralList, APIRequestIcwsOverview, APIRequestIcwsTotals } from '@/types/icws/overview-api'
import { icwsKeys } from './queryKeys'

// หน้า overall จาก API แพทเทิร์นเมนูอื่น — รูปแบบเดียวกับ useTrafficOverview / useTrafficTotals /
// useTrafficCentralList ของ Traffic Signal (`enabled` ปิดได้ตอนใช้ข้อมูลจำลอง)

/** หมุดแผนที่ + centroid */
export const useIcwsDeptOverview = (
  deptId: string | number | null | undefined,
  params: APIRequestIcwsOverview = {},
  enabled = true,
) =>
  useQuery({
    queryKey: icwsKeys.dept.map(deptId ?? '', params),
    queryFn: () => getIcwsDeptOverviewAPI(deptId!, params).then((r) => expectDeptOverview(r.data)),
    enabled: enabled && !!deptId,
    retry: 1,
  })

/** ตัวนับ online/offline + ในค้ำ/หมดค้ำ */
export const useIcwsCentralTotals = (
  deptId: string | number | null | undefined,
  params: APIRequestIcwsTotals = {},
  enabled = true,
) =>
  useQuery({
    queryKey: icwsKeys.dept.totals(deptId ?? '', params),
    queryFn: () => getIcwsCentralTotalsAPI(deptId!, params).then((r) => expectCentralTotals(r.data)),
    enabled: enabled && !!deptId,
    retry: 1,
  })

/** ตาราง — สทช. → หน่วยงาน → จุดติดตั้ง */
export const useIcwsCentralList = (
  deptId: string | number | null | undefined,
  params: APIRequestIcwsCentralList = {},
  enabled = true,
) =>
  useQuery({
    queryKey: icwsKeys.dept.centralList(deptId ?? '', params),
    queryFn: () => getIcwsCentralListAPI(deptId!, params).then((r) => expectCentralList(r.data)),
    enabled: enabled && !!deptId,
    retry: 1,
  })
