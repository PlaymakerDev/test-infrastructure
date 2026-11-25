import { useQuery } from '@tanstack/react-query'
import { getIcwsOverviewAPI } from '@/services/routes/ICWSService'
import { icwsKeys } from './queryKeys'

/** จุดติดตั้ง ICWS ทั้งหมด + ยอดสรุป (หน้า overall — ข้อมูลจำลอง; โหมด API ใช้ useIcwsOverallApi) */
export const useIcwsOverview = (enabled = true) =>
  useQuery({
    queryKey: icwsKeys.overview(),
    queryFn: getIcwsOverviewAPI,
    // ข้อมูลจำลองคงที่ ไม่ต้อง refetch
    staleTime: Infinity,
    enabled,
  })
