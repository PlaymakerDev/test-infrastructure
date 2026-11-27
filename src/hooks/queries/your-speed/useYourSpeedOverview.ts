import { useQuery } from '@tanstack/react-query'
import { getYourSpeedOverviewAPI } from '@/services/routes/YourSpeedService'
import { yourSpeedKeys } from './queryKeys'

/** จุดติดตั้ง Your Speed ทั้งหมด + ยอดสรุป (หน้า overall — ข้อมูลจำลอง) */
export const useYourSpeedOverview = () =>
  useQuery({
    queryKey: yourSpeedKeys.overview(),
    queryFn: getYourSpeedOverviewAPI,
    // ข้อมูลจำลองคงที่ ไม่ต้อง refetch — ลบบรรทัดนี้เมื่อต่อ API จริง
    staleTime: Infinity,
  })
