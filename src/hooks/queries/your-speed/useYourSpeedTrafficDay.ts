import { useQuery } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { getYourSpeedTrafficDayAPI } from '@/services/routes/YourSpeedService'
import { yourSpeedKeys } from './queryKeys'

/** สถิติการจราจรรายวันของจุดติดตั้ง Your Speed (แท็บ "สถิติการจราจร") — `date` = "YYYY-MM-DD".
 *  วันนี้ข้อมูลยังเพิ่มขึ้นทุกชั่วโมง จึงดึงใหม่ทุก 5 นาที ส่วนวันก่อนหน้าคงที่ */
export const useYourSpeedTrafficDay = (id: number, date: string) => {
  const isToday = date === dayjs().format('YYYY-MM-DD')
  return useQuery({
    queryKey: yourSpeedKeys.traffic(id, date),
    queryFn: () => getYourSpeedTrafficDayAPI(id, date),
    enabled: id > 0,
    staleTime: isToday ? 5 * 60_000 : Infinity,
    refetchInterval: isToday ? 5 * 60_000 : false,
    // เปลี่ยนวันที่แล้วยังโชว์วันเดิมไว้ระหว่างโหลด — หน้าไม่กระพริบเป็นโครงว่าง
    placeholderData: (previous) => previous,
  })
}
