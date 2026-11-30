import { RED, SUB, WHITE } from '../components/constants';
import { TWIN_LIVE_INITIAL, type TwinLive } from '../data/twin/liveStore'

export const fmtSpeed = (v: number | null) => (v === null ? '-' : v.toFixed(1))

export const noLiveData = (live: TwinLive) => live.feed === 'no-data' || live.feed === 'error' || live.stale

export const alertState = (live: TwinLive): { text: string; color: string } => {
  if (live.feed === 'error') return { text: 'เชื่อมต่อไม่ได้', color: SUB }
  if (noLiveData(live)) return { text: 'ไม่มีข้อมูล', color: SUB }
  if (!live.ready) return { text: 'กำลังเชื่อมต่อ', color: SUB }
  return live.warning ? { text: 'กำลังเตือน', color: RED } : { text: 'ปลอดภัย', color: WHITE }
}

export const getServerSnapshot = () => TWIN_LIVE_INITIAL

export const formatTime = (ts: number) => new Date(ts).toLocaleTimeString('th-TH', { hour12: false })

/** "07:00" → "08:00" (the hour a row of `hourly` ends). */
export const hourAfter = (label: string) => `${String(Number(label.slice(0, 2)) + 1).padStart(2, '0')}:00`