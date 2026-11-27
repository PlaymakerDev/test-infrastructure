// Your Speed mock — จุดติดตั้งและเรขาคณิตขาทางแยก (ข้อมูลตั้งต้นชุดเดียวกับ ICWS)
// ข้อมูลอยู่ใน `junctions.json` ระหว่างที่ยังไม่มี API — สถิติ/สถานะอุปกรณ์คำนวณต่อใน
// `index.ts` และ `device.ts` · path ของแต่ละขา: index 0 = จุดกึ่งกลางทางแยก แล้วไล่ออกไปด้านนอก

import junctions from './junctions.json'

export interface YourSpeedRawLeg {
  role: 'main' | 'minor'
  /** ทิศของขา (องศา วัดจากทิศเหนือตามเข็มนาฬิกา) มองจากกลางแยกออกไป */
  bearing: number
  /** ความยาวขา (เมตร) */
  length: number
  name: string
  path: [number, number][]
}

export interface YourSpeedRawJunction {
  id: number
  stch: number
  province: string
  roadCode: string
  roadName: string
  center: [number, number]
  chainageM: number
  legs: YourSpeedRawLeg[]
}

export const YOUR_SPEED_JUNCTIONS = junctions as YourSpeedRawJunction[]
