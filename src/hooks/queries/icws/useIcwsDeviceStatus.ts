import { useQuery } from '@tanstack/react-query'
import { getIcwsDeviceStatusAPI } from '@/services/routes/ICWSService'
import { icwsKeys } from './queryKeys'

/** สถานะอุปกรณ์ของจุดติดตั้ง ICWS (แท็บ "สถานะอุปกรณ์และการแจ้งเตือน") — ค่าสดจากตู้
 *  จึงดึงใหม่ทุกนาที */
export const useIcwsDeviceStatus = (id: number) =>
  useQuery({
    queryKey: icwsKeys.device(id),
    queryFn: () => getIcwsDeviceStatusAPI(id),
    enabled: id > 0,
    staleTime: 60_000,
    refetchInterval: 60_000,
  })
