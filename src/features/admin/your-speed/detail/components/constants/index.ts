import { TwinEvent, TwinFeedStatus } from "../../data/twin/types"

export const WHITE = '#FFFFFF'
export const LIME = '#B2FF00'
export const TEAL = '#05F2DB'
export const SKY = '#00BFFF'
export const PURPLE = '#CA66FF'
export const RED = '#E94C4C'
export const YELLOW = '#FCD116'
export const SUB = '#979797'
export const ORANGE = '#FF7B00'
export const BLUE = '#66AEFF'
export const GRAY = '#A2A2A2'
export const MUTED = '#9aa7b8'

export const EMPTY_EVENTS_TEXT: Record<TwinFeedStatus, string> = {
  'connecting': 'รอเหตุการณ์จากเรดาร์…',
  'receiving': 'รอเหตุการณ์จากเรดาร์…',
  'no-data': 'ไม่มีข้อมูลจากเรดาร์ใน 1 นาทีล่าสุด',
  'error': 'เชื่อมต่อแหล่งข้อมูลเรดาร์ไม่ได้ — จะลองใหม่อัตโนมัติ',
}

export const EVENT_COLOR: Record<TwinEvent['kind'], string> = {
  warn: ORANGE,
  ok: TEAL,
  info: BLUE
}
