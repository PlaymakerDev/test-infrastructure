// Digital twin ของทางแยก Your Speed — สัญญาข้อมูลระหว่าง "แหล่งข้อมูลเรดาร์" กับแผนที่
//
// ตอนนี้แหล่งข้อมูลคือตัวจำลองใน `mockFeed.ts` เมื่อ BE มี API (websocket หรือ
// polling) ให้เขียนตัวใหม่ที่ implement `TwinFeed` แล้วสลับที่ `useYourSpeedTwin`
// ที่เดียว — ตัวเล่นย้อนหลัง (`playback.ts`) กับชั้นแผนที่ไม่ต้องแก้

/** moving = วิ่งปกติ · detected = อยู่ในลำคลื่นเรดาร์สายหลัก (ทำให้ป้ายเตือนทำงาน)
 *  · waiting = รถสายรองจอดรอที่เส้นหยุด */
export type TwinVehicleState = 'moving' | 'detected' | 'waiting'

export interface TwinVehicle {
  id: number
  /** Phase ของขาที่รถเข้ามา */
  from: number
  /** Phase ของขาที่รถออกไป */
  to: number
  /** ระยะตามเส้นทาง (เมตร) วัดจากกลางทางแยก: ค่าลบ = กำลังเข้าหาทางแยกบนขา
   *  `from` (ห่างกลางแยก −s เมตร), ค่าบวก = ออกจากทางแยกไปบนขา `to` */
  s: number
  /** ความเร็ว (กม./ชม.) */
  speed: number
  state: TwinVehicleState
}

export interface TwinRadarState {
  /** มีรถอยู่ในลำคลื่นขณะนี้ */
  detected: boolean
  /** จำนวนรถสะสมที่เรดาร์ตัวนี้ตรวจนับได้ตั้งแต่เปิดหน้า */
  count: number
}

/** สภาพทางแยก ณ เวลา `ts` — หนึ่ง frame ต่อหนึ่งรอบที่เรดาร์รายงาน */
export interface TwinFrame {
  /** เวลาที่เรดาร์วัด (epoch ms ตามนาฬิกาของต้นทาง) */
  ts: number
  vehicles: TwinVehicle[]
  /** key = รหัสเรดาร์ เช่น RDR-E */
  radars: Record<string, TwinRadarState>
  /** ป้ายเตือนทางรองกำลังกระพริบ */
  warning: boolean
  /** จำนวนรถที่รออยู่ทางรอง */
  queue: number
  /** ความเร็วเฉลี่ยของรถสายหลักขณะนั้น (กม./ชม.) */
  avgSpeed: number
}

export interface TwinEvent {
  ts: number
  kind: 'warn' | 'ok' | 'info'
  msg: string
}

/** สถานะการรับข้อมูลของแหล่งข้อมูล — connecting = ยังไม่ได้ข้อมูลรอบแรก, no-data = เชื่อมต่อได้แต่
 *  ไม่มี frame ในหน้าต่างล่าสุด (เรดาร์/อุปกรณ์เงียบ), error = เรียก API ไม่สำเร็จ */
export type TwinFeedStatus = 'connecting' | 'receiving' | 'no-data' | 'error'

export interface TwinFeed {
  /** เริ่มรับข้อมูล — คืนฟังก์ชันสำหรับหยุด
   *
   *  ตัวจำลองส่งทีละ frame (`onFrame`) ส่วน API จริงดึงซ้ำทั้งหน้าต่างเวลาทุกรอบ จึงส่งเป็นชุด
   *  (`onBatch`) ให้ตัวเล่นแทนที่ทั้งช่วง — รถที่หายไปกลางทางแยกถูกเติมย้อนหลังได้เมื่อเห็นคันนั้นอีกครั้ง */
  start: (
    onFrame: (frame: TwinFrame) => void,
    onEvent: (event: TwinEvent) => void,
    onBatch?: (frames: TwinFrame[]) => void,
    onStatus?: (status: TwinFeedStatus) => void,
  ) => () => void
}
