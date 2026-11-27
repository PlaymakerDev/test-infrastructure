import { useQuery } from '@tanstack/react-query'
import { getYourSpeedDeviceStatusAPI } from '@/services/routes/YourSpeedService'
import { yourSpeedKeys } from './queryKeys'

/** สถานะอุปกรณ์ของจุดติดตั้ง Your Speed (แท็บ "สถานะอุปกรณ์และการแจ้งเตือน") — ค่าสดจากตู้
 *  จึงดึงใหม่ทุกนาที */
export const useYourSpeedDeviceStatus = (id: number) =>
  useQuery({
    queryKey: yourSpeedKeys.device(id),
    queryFn: () => getYourSpeedDeviceStatusAPI(id),
    enabled: id > 0,
    staleTime: 60_000,
    refetchInterval: 60_000,
  })
