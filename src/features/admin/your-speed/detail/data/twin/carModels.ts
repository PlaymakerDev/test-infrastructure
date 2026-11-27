import { VEHICLE_COLOR } from './geometry'
import { buildGlb, dropMaterials, gltfExtent, opaqueMaterial, parseGlb, recolorMaterial } from './glb'
import type { TwinVehicleState } from './types'

// โมเดลรถ 3 มิติของ digital twin (user 2026-11-23: อยากให้รถสมจริง — ใช้ ego car จากตัวอย่าง
// model layer ของ Mapbox, docs.mapbox.com/mapbox-gl-js/assets/ego_car.glb)
//
// โหลดไฟล์ครั้งเดียวแล้วแตกเป็นรุ่นละสีตามสถานะรถ (เปลี่ยนเฉพาะวัสดุตัวถัง "body") —
// model-color ของ Mapbox ย้อมได้ทั้งคัน (กระจก ยาง ไฟ เป็นสีเดียวกันหมด) จึงไม่ใช้

export const CAR_MODEL_URL = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/models/your-speed/ego_car.glb`
/** วัสดุสีตัวถังในโมเดล — ตัวอย่างของ Mapbox ก็เปลี่ยนสีรถที่วัสดุนี้ */
const BODY_MATERIAL = 'body'
/** ชิ้นที่ตัดทิ้งก่อนส่งให้แผนที่:
 *  - ภายในรถ (เบาะ คอนโซล พวงมาลัย ห้องเครื่อง ห้องเก็บของท้าย) — ~25% ของสามเหลี่ยมทั้งคัน
 *    (31k → 23k ต่อคัน) วาดทุกคันทุก frame
 *  - แสงไฟจำลอง `*_volume` (ไฟเบรก/ไฟเลี้ยว/ไฟหน้า แบบโปร่งแสง ตัวอย่างของ Mapbox เปิดตอนเหยียบเบรก)
 *    — Mapbox วาดชิ้นนี้ก่อนกระจก/ตัวถังและเขียน depth ทั้งที่แทบใส ส่วนที่อยู่ข้างหลังจึงไม่ถูกวาด
 *    เห็นเป็นรูทะลุถึงถนน (ไฟเบรกดวงที่สามบนกระจกหลัง, มุมท้าย — user 2026-11-23) */
const INTERIOR_MATERIALS: readonly string[] = ['fabric_seat', 'engine', 'dashboard', 'interior', 'steering_wheel', 'trunk']
const isDropped = (name: string) => INTERIOR_MATERIALS.includes(name) || name.endsWith('_volume')
/** วัสดุกระจกในโมเดล — เดิมโปร่ง (alpha 0.3) มองทะลุเห็นข้างในที่ตัดออกแล้ว จึงทำเป็นกระจกทึบสีเข้ม
 *  แบบฟิล์มกรองแสง (user 2026-11-23) */
const GLASS_MATERIAL = 'glass'
const GLASS_COLOR = '#1F2A36'

export const VEHICLE_STATES: readonly TwinVehicleState[] = ['moving', 'detected', 'waiting']

export interface CarModelSet {
  /** blob URL ของรุ่นสีตามสถานะรถ (สีตัวถัง = VEHICLE_COLOR) */
  urls: Record<TwinVehicleState, string>
  /** ความยาวรถในโมเดล (เมตร, แกน z ของ glTF) — ใช้คำนวณ model-scale ให้ยาวเท่า CAR_L */
  length: number
  revoke: () => void
}

export const loadCarModels = async (signal: AbortSignal): Promise<CarModelSet> => {
  const res = await fetch(CAR_MODEL_URL, { signal })
  if (!res.ok) throw new Error(`โหลดโมเดลรถไม่ได้ (HTTP ${res.status})`)
  const { json, bin } = parseGlb(await res.arrayBuffer())
  const length = gltfExtent(json).size[2]
  const exterior = opaqueMaterial(dropMaterials(json, isDropped), GLASS_MATERIAL, GLASS_COLOR)
  const urls = {} as Record<TwinVehicleState, string>
  for (const state of VEHICLE_STATES) {
    const variant = buildGlb(recolorMaterial(exterior, BODY_MATERIAL, VEHICLE_COLOR[state]), bin)
    urls[state] = URL.createObjectURL(new Blob([variant], { type: 'model/gltf-binary' }))
  }
  return {
    urls,
    length,
    revoke: () => {
      for (const url of Object.values(urls)) URL.revokeObjectURL(url)
    },
  }
}
