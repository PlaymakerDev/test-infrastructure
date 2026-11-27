import { useQuery } from '@tanstack/react-query'
import { getYourSpeedDetailAPI } from '@/services/routes/YourSpeedService'
import { yourSpeedKeys } from './queryKeys'

/** รายละเอียดจุดติดตั้ง Your Speed หนึ่งจุด (หน้า detail) — `data === null` คือไม่พบจุดนี้ */
export const useYourSpeedDetail = (id: number) =>
  useQuery({
    queryKey: yourSpeedKeys.detail(id),
    queryFn: () => getYourSpeedDetailAPI(id),
    enabled: id > 0,
    // ข้อมูลจำลองคงที่ ไม่ต้อง refetch — ลบบรรทัดนี้เมื่อต่อ API จริง
    staleTime: Infinity,
  })
