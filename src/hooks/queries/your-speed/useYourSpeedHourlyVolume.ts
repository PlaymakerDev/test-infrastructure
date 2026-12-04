import { useQuery } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { getYourSpeedHourlyVolumeAPI } from '@/services/routes/YourSpeedService'
import { yourSpeedKeys } from './queryKeys'

/** ปริมาณรถรายชั่วโมงย้อนหลัง 7 วันที่จบที่ `date` ("YYYY-MM-DD") — heatmap แท็บ
 *  "สถิติการจราจร". รอบการดึงใหม่เดียวกับ `useYourSpeedTrafficDay` */
export const useYourSpeedHourlyVolume = (id: number, date: string) => {
  const isToday = date === dayjs().format('YYYY-MM-DD')
  return useQuery({
    queryKey: yourSpeedKeys.hourlyVolume(id, date),
    queryFn: () => getYourSpeedHourlyVolumeAPI(id, date),
    enabled: id > 0,
    staleTime: isToday ? 5 * 60_000 : Infinity,
    refetchInterval: isToday ? 5 * 60_000 : false,
    placeholderData: (previous) => previous,
  })
}
