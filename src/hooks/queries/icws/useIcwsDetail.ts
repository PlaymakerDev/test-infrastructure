import { useQuery } from '@tanstack/react-query'
import { getIcwsDetailAPI } from '@/services/routes/ICWSService'
import { icwsKeys } from './queryKeys'

/** รายละเอียดจุดติดตั้ง ICWS หนึ่งจุด (หน้า detail) — `data === null` คือไม่พบจุดนี้ */
export const useIcwsDetail = (id: number) =>
  useQuery({
    queryKey: icwsKeys.detail(id),
    queryFn: () => getIcwsDetailAPI(id),
    enabled: id > 0,
    // ข้อมูลจำลองคงที่ ไม่ต้อง refetch — ลบบรรทัดนี้เมื่อต่อ API จริง
    staleTime: Infinity,
  })
