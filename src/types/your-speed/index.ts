// Your Speed — ระบบแสดงความเร็วยานพาหนะ
//
// ยังไม่มี API จริง: type ชุดนี้คือสัญญาที่หน้าเว็บใช้อยู่ตอนนี้ (ข้อมูลมาจาก
// `src/mock/your-speed`). เมื่อ BE ส่ง endpoint มา ให้แปลง response เป็น type ชุดนี้
// ใน `YourSpeedService.ts` ที่เดียว — component ไม่ต้องแก้

export type YourSpeedWarranty = 'in-warranty' | 'expired'
export type YourSpeedConnection = 'online' | 'offline'
export type YourSpeedSolar = 'connected' | 'disconnected'

/** สายหลัก = ขาที่เรดาร์ตรวจจับรถเพื่อสั่งป้ายเตือน, สายรอง = ขาที่มีป้ายเตือน
 *  (เรดาร์ฝั่งนี้ใช้นับรถอย่างเดียว) */
export type YourSpeedLegRole = 'main' | 'minor'

/** หนึ่ง Phase = หนึ่งขาของทางแยก (มีเรดาร์ 1 ตัว) — ทางแยกมีได้ 3, 4 หรือ 5 Phase */
export interface YourSpeedApproach {
  /** ลำดับ Phase เริ่มที่ 1 เรียงตามทิศของขา (ตามเข็มนาฬิกาจากทิศเหนือ) */
  phase: number
  /** ชื่อถนนของขานี้ */
  name: string
  role: YourSpeedLegRole
  /** รหัสเรดาร์ เช่น RDR-E, RDR-W, RDR-M */
  radarId: string
  /** ทิศของขา (องศา วัดจากทิศเหนือตามเข็มนาฬิกา) มองจากกลางแยกออกไป */
  bearing: number
  /** ชื่อทิศของขาที่ BE ส่งมา เช่น "ตะวันออก" — มีค่าแล้วทุกส่วนของหน้าใช้ชื่อนี้
   *  ไม่ส่งมาจะตั้งชื่อจาก `bearing` (8 ทิศ) — ดู `legCompass` */
  direction?: string
  /** ความยาวขา (เมตร) */
  length: number
  /** เส้นกึ่งกลางถนน [lng, lat] — index 0 = กลางแยก แล้วไล่ออกไปด้านนอก */
  path: [number, number][]
}

/** ยอดตรวจจับของเรดาร์หนึ่งตัวในรอบ 24 ชั่วโมง */
export interface YourSpeedRadarCount {
  radarId: string
  phase: number
  role: YourSpeedLegRole
  /** จำนวนรถ (คัน) */
  count: number
  /** สัดส่วนต่อปริมาณรวมทั้งทางแยก (%) */
  share: number
  /** ความหนาแน่นจราจร (คัน/กม./ช่อง) */
  density: number
  /** ความเร็วสูงสุดที่เรดาร์ตัวนี้วัดได้ (กม./ชม.) */
  maxSpeed: number
}

/** ค่าระบบไฟฟ้าพลังงานแสงอาทิตย์ของตู้ */
export interface YourSpeedPower {
  /** แรงดันแผงโซลาร์ (V) */
  volt: number
  /** กระแสแผงโซลาร์ (A) */
  amp: number
  /** กำลังไฟฟ้าที่ผลิตได้ (W) */
  watt: number
  /** แรงดันแบตเตอรี่ (V) */
  batt: number
  /** อุณหภูมิแบตเตอรี่ (°C) */
  temp: number
  /** ระดับประจุแบตเตอรี่ (%) */
  soc: number
}

/** จุดติดตั้ง Your Speed หนึ่งจุด (หนึ่งทางแยก / หนึ่งตู้) */
export interface YourSpeedInstallPoint {
  id: number
  /** id โครงการใน BE — ยังไม่มีในข้อมูลจำลอง (null → ไอคอน ⓘ เป็นสีเทา) */
  projectId: number | null
  /** id สายทางใน BE — ข้อมูลจำลองใช้ 0 */
  roadId: number
  /** คีย์จัดกลุ่มโครงการฝั่ง FE (ใช้ row-span ในตาราง) */
  projectKey: string
  bureauStch: number
  /** เช่น "สทช.1 ปทุมธานี" */
  bureau: string
  province: string
  roadCode: string
  roadName: string
  projectName: string
  contractNo: string
  budgetYear: number
  warranty: YourSpeedWarranty
  /** เช่น "สป.2001 ตู้ที่ 1 กม.0+540" */
  installPoint: string
  imei: string
  /** [lng, lat] */
  coord: [number, number]
  phaseCount: number
  radarCount: number
  connection: YourSpeedConnection
  solar: YourSpeedSolar
  approaches: YourSpeedApproach[]
  power: YourSpeedPower
  /** ปริมาณจราจรสายหลัก 24 ชม. (คัน) */
  mainVolume: number
  mainMaxSpeed: number
  /** ปริมาณจราจรสายรอง 24 ชม. (คัน) */
  minorVolume: number
  minorMaxSpeed: number
  radars: YourSpeedRadarCount[]
}

export interface YourSpeedSummary {
  total: number
  online: number
  offline: number
  inWarranty: number
  inWarrantyOnline: number
  expired: number
  expiredOnline: number
}

export interface YourSpeedOverview {
  points: YourSpeedInstallPoint[]
  summary: YourSpeedSummary
}

/** ข้อมูลหนึ่งชั่วโมง — `volumes[i]` คือปริมาณรถของ Phase ที่ i + 1 */
export interface YourSpeedHourlyRow {
  /** "00:00" … "23:00" */
  label: string
  volumes: number[]
  main: number
  minor: number
  total: number
  /** ความเร็วเฉลี่ยทั้งทางแยก (กม./ชม.) */
  avgSpeed: number
  /** ความเร็วเฉลี่ยสายหลัก / สายรอง (กม./ชม.) */
  avgMain: number
  avgMinor: number
  /** ความเร็วเปอร์เซ็นไทล์ที่ 85 ของสายหลัก (กม./ชม.) */
  p85: number
  maxSpeed: number
  /** จำนวนครั้งที่ระบบแจ้งเตือนทำงาน */
  warnings: number
}

export interface YourSpeedSpeedBin {
  /** เช่น "60-70" */
  label: string
  /** ขอบล่างของช่วง (กม./ชม.) */
  lo: number
  count: number
}

export interface YourSpeedDetailStats {
  dailyVolume: number
  /** เทียบกับสัปดาห์ที่ผ่านมา (%) */
  weekDeltaPct: number
  /** Peak Hour Factor */
  phf: number
  avgSpeed: number
  avgMain: number
  avgMinor: number
  maxSpeed: number
  /** เวลาที่วัดความเร็วสูงสุดได้ เช่น "02:15" */
  maxSpeedAt: string
  p85: number
  /** ความเร็วจำกัดของสายทาง (กม./ชม.) */
  speedLimit: number
  warningsPerHour: number
  warnings24h: number
  /** จำนวนครั้งที่การเตือนตรงกับจังหวะที่มีรถสายรองรออยู่ */
  conflictsAvoided: number
}

export interface YourSpeedDetail {
  point: YourSpeedInstallPoint
  stats: YourSpeedDetailStats
  hourly: YourSpeedHourlyRow[]
  speedBins: YourSpeedSpeedBin[]
}

// ─── แท็บ "สถิติการจราจร" (ข้อมูลรายวันของจุดติดตั้งหนึ่งจุด) ───────────────

/** ข้อมูลหนึ่งชั่วโมงของวันที่เลือก */
export interface YourSpeedTrafficHour {
  /** 0 … 23 */
  hour: number
  /** ปริมาณรถสายหลักแยกตามทิศ — ลำดับเดียวกับขาสายหลักใน `point.approaches`
   *  (เรียงตาม Phase) ขาหนึ่งนับรถที่วิ่งเข้าหาทางแยกจากปลายขานั้น */
  mainByDir: number[]
  main: number
  minor: number
  /** รถเลี้ยวเข้า-ออกสายรอง แยกเป็นเลี้ยวซ้าย / เลี้ยวขวาตัดข้ามทาง (รวมกัน = `minor`) */
  minorLeft: number
  minorRight: number
  total: number
  /** ความเร็วเฉลี่ยทั้งทางแยก / สายหลัก / สายรอง (กม./ชม.) */
  avgSpeed: number
  avgMain: number
  avgMinor: number
  /** ความเร็วเปอร์เซ็นไทล์ที่ 85 ของสายหลัก (กม./ชม.) */
  p85: number
  /** ความเร็วสูงสุดที่ตรวจจับได้ในชั่วโมงนี้ (สายหลัก) และเวลาที่วัดได้ "HH:mm" */
  maxSpeed: number
  maxSpeedAt: string
  /** ความหนาแน่นสายหลัก (คัน/กม. ต่อทิศทาง) */
  density: number
  /** ระดับความหนาแน่น (%) ของ [สายหลักทิศที่ 1, สายหลักทิศที่ 2, เลี้ยวซ้ายเข้าสายรอง,
   *  เลี้ยวขวาตัดข้ามทาง] — ใช้ทำเมทริกซ์ความหนาแน่น. สายหลัก = ปริมาณต่อความจุ (v/c),
   *  การเลี้ยว = สัดส่วนเวลาที่ช่องว่างระหว่างรถสายหลักไม่พอให้เลี้ยว (รถเลี้ยวต้องรอ) */
  saturation: [number, number, number, number]
  /** ความหน่วงเวลาเฉลี่ยของรถสายรองที่รอเข้าทางแยก (วินาที/คัน) */
  delay: number
  /** จำนวนครั้งที่ป้ายเตือนสายรองทำงาน */
  warnings: number
  /** จำนวนครั้งที่การเตือนตรงกับจังหวะที่รถสองสายจะเข้าทางแยกพร้อมกัน */
  conflictsAvoided: number
}

/** ช่วงความเร็วของกราฟการกระจายความเร็ว */
export interface YourSpeedSpeedBand {
  /** เช่น "< 40", "40 - 60", "> 100" */
  label: string
  /** ขอบล่างของช่วง (กม./ชม.) */
  lo: number
  count: number
}

/** สถิติการจราจรของจุดติดตั้งหนึ่งจุดในวันที่เลือก */
export interface YourSpeedTrafficDay {
  /** "YYYY-MM-DD" */
  date: string
  /** ชั่วโมงที่มีข้อมูลแล้ว เรียง 00 → 23 (วันนี้ = ถึงชั่วโมงปัจจุบัน) */
  hours: YourSpeedTrafficHour[]
  /** ปริมาณรวมของวันเดียวกันเมื่อสัปดาห์ก่อน ในชั่วโมงเดียวกัน (เทียบ % ในการ์ด) */
  lastWeekVolume: number
  /** Peak Hour Factor ของชั่วโมงเร่งด่วน */
  phf: number
  /** ความเร็วเฉลี่ยสายหลักที่ลดลงขณะป้ายเตือนทำงาน (กม./ชม.) */
  speedReduction: number
  /** การกระจายความเร็วของรถทุกคันในชั่วโมงที่มีข้อมูล */
  speedBands: YourSpeedSpeedBand[]
  /** ความเร็วจำกัดของสายทาง (กม./ชม.) */
  speedLimit: number
}

/** ปริมาณรถรายชั่วโมงของหนึ่งวัน — heatmap "ปริมาณจราจรรายชั่วโมง" */
export interface YourSpeedVolumeDay {
  /** "YYYY-MM-DD" */
  date: string
  /** ชั่วโมงที่มีข้อมูลแล้ว เรียง 00 → 23 (วันนี้ = ถึงชั่วโมงปัจจุบัน) */
  hours: Pick<YourSpeedTrafficHour, 'hour' | 'total'>[]
}

// ─── แท็บ "สถานะอุปกรณ์และการแจ้งเตือน" ─────────────────────────────────────

/** ระดับความเสี่ยงของเหตุการณ์ (ชุดเดียวกับตารางแท็บสถิติ) */
export type YourSpeedRiskLevel = 'normal' | 'watch' | 'high'

/** หนึ่งชั่วโมงของระบบไฟฟ้าพลังงานแสงอาทิตย์ */
export interface YourSpeedSolarHour {
  /** เวลาเริ่มของชั่วโมง (ISO) */
  at: string
  /** กำลังไฟฟ้าที่ผลิตได้เฉลี่ยในชั่วโมงนี้ (W) */
  produced: number
  /** กำลังไฟฟ้าที่ระบบใช้เฉลี่ยในชั่วโมงนี้ (W) */
  consumed: number
  /** ระดับประจุแบตเตอรี่ตอนจบชั่วโมง (%) */
  soc: number
}

export type YourSpeedSolarAlarmKey = 'overCurrent' | 'overVoltage' | 'overTemp' | 'shortCircuit' | 'lowBattery'

export interface YourSpeedSolarAlarm {
  key: YourSpeedSolarAlarmKey
  /** ค่าที่วัดได้ตอนนี้ — การลัดวงจรไม่มีค่าวัด (null) ดูที่ `active` */
  current: number | null
  /** อยู่ในสถานะแจ้งเตือนตอนนี้ */
  active: boolean
  /** เกิดครั้งล่าสุด (ISO) — ยังไม่เคยเกิด = null */
  lastAt: string | null
}

/** ระบบผลิตไฟฟ้าด้วยแสงอาทิตย์ของจุดติดตั้ง (ค่าปัจจุบัน + ย้อนหลัง 24 ชั่วโมง) */
export interface YourSpeedSolarSystem {
  panelCount: number
  /** กำลังต่อแผง (W) */
  panelWatt: number
  /** แรงดันระบบ / ความจุแบตเตอรี่ */
  systemVolt: number
  batteryAh: number
  pvVolt: number
  pvAmp: number
  pvWatt: number
  /** พลังงานที่ผลิตได้ตั้งแต่เที่ยงคืน (kWh) */
  energyToday: number
  battVolt: number
  /** กระแส / กำลังที่ชาร์จเข้าแบตเตอรี่ (0 เมื่อแบตเตอรี่จ่ายไฟออก) */
  chargeAmp: number
  chargeWatt: number
  battTemp: number
  soc: number
  /** ประสิทธิภาพการติดตามจุดกำลังสูงสุด (%) */
  mpptEfficiency: number
  /** กำลังไฟฟ้าสูงสุดที่ระบบเคยผลิตได้ (W) */
  peakPower: number
  /** ชั่วโมงการทำงานสะสมตั้งแต่ติดตั้ง */
  runHours: number
  /** 24 ชั่วโมงล่าสุด เรียงเก่า → ใหม่ (ชั่วโมงสุดท้าย = ชั่วโมงปัจจุบัน) */
  hourly: YourSpeedSolarHour[]
  alarms: YourSpeedSolarAlarm[]
}

/** ระบบโซลาร์ของขาทางแยกหนึ่งขา — ตู้ตรวจจับของแต่ละขามีแผง + เครื่องควบคุมการประจุ +
 *  แบตเตอรี่ + บัสไฟตรงของตัวเอง (Figma 2026-11: แผงโซลาร์เซลล์ทางหลัก 1 / 2 / ทางรอง)
 *  ระบบของขาสายรองจ่ายไฟให้ป้ายเตือน/ไฟกระพริบของขานั้น และตู้แจ้งเตือนด้วย */
export interface YourSpeedSolarSite extends YourSpeedSolarSystem {
  /** SOL-E, SOL-W, SOL-M … ตามรหัสเรดาร์ของขา */
  id: string
  role: YourSpeedLegRole
  /** Phase ของขาที่ติดตั้ง */
  phase: number
  /** เรดาร์ของขานี้ — ตู้ตรวจจับที่ระบบนี้จ่ายไฟให้ */
  radarId: string
}

export type YourSpeedNetDeviceKind = 'radar-main' | 'radar-minor' | 'cab-det' | 'cab-wrn' | 'center'

export interface YourSpeedNetDevice {
  /** RDR-E, CAB-DET-E, CAB-WRN, CENTER … */
  code: string
  kind: YourSpeedNetDeviceKind
  /** Phase ของขาที่ติดตั้ง (เรดาร์และตู้ตรวจจับ — ตู้ตรวจจับมีขาละตู้) */
  phase: number | null
  online: boolean
}

export type YourSpeedLinkType = 'rs232' | 'zigbee' | 'lte'

/** ช่องทางสื่อสารระหว่างอุปกรณ์สองตัว (ทิศส่งข้อมูล from → to) */
export interface YourSpeedNetLink {
  from: string
  to: string
  type: YourSpeedLinkType
  /** ความแรงสัญญาณ (dBm) — สายสัญญาณไม่มีค่า (null) */
  rssi: number | null
  /** หน่วงเวลา (ms) — ลิงก์ขาด = null */
  latency: number | null
  /** จำนวนแพ็กเก็ตที่รับ–ส่งตั้งแต่เที่ยงคืน */
  packets: number
  up: boolean
}

export interface YourSpeedNetwork {
  devices: YourSpeedNetDevice[]
  links: YourSpeedNetLink[]
}

/** โมดูลที่ดับ / ไม่ตอบสนอง (แถว/คอลัมน์ เริ่มที่ 1) */
export interface YourSpeedLedFault {
  row: number
  col: number
  detail: string
  /** ตรวจพบเมื่อ (ISO) */
  at: string
}

/** ป้ายเตือนหรือชุดไฟกระพริบหนึ่งชุด — หนึ่งขาสายรองมีอย่างละชุด (A, B, …) */
export interface YourSpeedLedUnit {
  id: string
  kind: 'sign' | 'beacon'
  /** A, B, C ตามลำดับขาสายรอง */
  label: string
  /** Phase ของขาสายรองที่ติดตั้ง */
  phase: number
  cols: number
  rows: number
  faults: YourSpeedLedFault[]
}

/** รูปแบบการแสดงผลของป้ายเตือน/ไฟกระพริบ: กระพริบปกติ, กระพริบถี่ (เรดาร์ทางหลักพบ
 *  ยานพาหนะ), ไม่กระพริบ (ไม่มีไฟเลี้ยง / ตู้สั่งหยุด) */
export type YourSpeedLedMode = 'normal' | 'fast' | 'off'

export interface YourSpeedLedSystem {
  /** ระดับความสว่าง (%) — ปรับลดอัตโนมัติเมื่อแสงน้อย */
  brightness: number
  /** รูปแบบการแสดงผล ณ เวลาของข้อมูล — หน้าเว็บสลับเป็น 'fast' ตามข้อมูลเรดาร์สด */
  mode: YourSpeedLedMode
  units: YourSpeedLedUnit[]
}

export type YourSpeedAlertType =
  | 'overCurrent'
  | 'overVoltage'
  | 'overTemp'
  | 'shortCircuit'
  | 'lowBattery'
  | 'geofence'
  | 'solarCableCut'
  | 'loadCableCut'
  | 'doorOpen'
  | 'ledModule'

/** เหตุการณ์แจ้งเตือนหนึ่งครั้งของอุปกรณ์ */
export interface YourSpeedAlertEvent {
  id: string
  /** เวลาเกิด (ISO) */
  at: string
  type: YourSpeedAlertType
  detail: string
  risk: YourSpeedRiskLevel
  /** ระบบโซลาร์ที่เกิดเหตุ (`YourSpeedSolarSite.id`) — เฉพาะเหตุการณ์ของระบบไฟฟ้า */
  siteId?: string
}

/** สถานะอุปกรณ์ทั้งชุดของจุดติดตั้ง ณ เวลาที่ดึงข้อมูล */
export interface YourSpeedDeviceStatus {
  /** เวลาของข้อมูล (ISO) */
  at: string
  /** ระบบโซลาร์ขาละชุด เรียงทางหลักตาม Phase แล้วทางรอง */
  solars: YourSpeedSolarSite[]
  network: YourSpeedNetwork
  led: YourSpeedLedSystem
  /** จำนวนเหตุการณ์แจ้งเตือนย้อนหลัง `days` วันรวมวันนี้ (การ์ด "แจ้งเตือนทั้งหมด") */
  recentAlerts: { days: number; count: number }
}
