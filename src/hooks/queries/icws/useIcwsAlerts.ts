import { useQuery } from '@tanstack/react-query'
import { getIcwsAlertsAPI } from '@/services/routes/ICWSService'
import { icwsKeys } from './queryKeys'

/** เหตุการณ์แจ้งเตือนของจุดติดตั้ง ICWS ในช่วงวันที่ ("YYYY-MM-DD" รวมทั้งสองวัน) */
export const useIcwsAlerts = (id: number, from: string, to: string, enabled = true) =>
  useQuery({
    queryKey: icwsKeys.alerts(id, from, to),
    queryFn: () => getIcwsAlertsAPI(id, from, to),
    enabled: enabled && id > 0,
    staleTime: 60_000,
    // เปลี่ยนช่วงวันที่แล้วยังโชว์ช่วงเดิมไว้ระหว่างโหลด
    placeholderData: (previous) => previous,
  })
