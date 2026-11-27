import { useQuery } from '@tanstack/react-query'
import { getYourSpeedAlertsAPI } from '@/services/routes/YourSpeedService'
import { yourSpeedKeys } from './queryKeys'

/** เหตุการณ์แจ้งเตือนของจุดติดตั้ง Your Speed ในช่วงวันที่ ("YYYY-MM-DD" รวมทั้งสองวัน) */
export const useYourSpeedAlerts = (id: number, from: string, to: string, enabled = true) =>
  useQuery({
    queryKey: yourSpeedKeys.alerts(id, from, to),
    queryFn: () => getYourSpeedAlertsAPI(id, from, to),
    enabled: enabled && id > 0,
    staleTime: 60_000,
    // เปลี่ยนช่วงวันที่แล้วยังโชว์ช่วงเดิมไว้ระหว่างโหลด
    placeholderData: (previous) => previous,
  })
