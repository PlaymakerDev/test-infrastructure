// เครื่องมือไฟล์ GLB (glTF 2.0 แบบ binary) สำหรับโมเดล 3 มิติของ digital twin —
// แกะ/ประกอบไฟล์, เปลี่ยนสีวัสดุหนึ่งชิ้น (สีตัวถังรถ), วัดขนาดโมเดล
//
// ทำงานกับ ArrayBuffer ล้วน ไม่แตะ DOM/WebGL — ทดสอบได้ใน vitest

/** ส่วนของ glTF JSON ที่ใช้ในไฟล์นี้ (ฟิลด์อื่นถูกเก็บไว้ตามเดิม) */
export interface GltfJson {
  asset: { version: string; generator?: string }
  scene?: number
  scenes?: { nodes: number[]; name?: string }[]
  nodes?: {
    name?: string
    mesh?: number
    children?: number[]
    translation?: number[]
    rotation?: number[]
    scale?: number[]
  }[]
  meshes?: { name?: string; primitives: { attributes: Record<string, number>; indices?: number; material?: number }[] }[]
  materials?: {
    name?: string
    pbrMetallicRoughness?: {
      baseColorFactor?: number[]
      baseColorTexture?: { index: number }
      metallicFactor?: number
      roughnessFactor?: number
    }
    alphaMode?: 'OPAQUE' | 'MASK' | 'BLEND'
    alphaCutoff?: number
    doubleSided?: boolean
  }[]
  accessors?: {
    bufferView?: number
    byteOffset?: number
    componentType: number
    count: number
    type: string
    min?: number[]
    max?: number[]
  }[]
  bufferViews?: { buffer: number; byteOffset?: number; byteLength: number; target?: number }[]
  buffers?: { byteLength: number }[]
  images?: { bufferView?: number; mimeType?: string; name?: string }[]
  textures?: { source?: number; sampler?: number }[]
  samplers?: { magFilter?: number; minFilter?: number; wrapS?: number; wrapT?: number }[]
  [key: string]: unknown
}

const MAGIC = 0x46546c67 // "glTF"
const CHUNK_JSON = 0x4e4f534a // "JSON"
const CHUNK_BIN = 0x004e4942 // "BIN\0"

/** แยก GLB เป็น JSON + ก้อน binary (BIN) */
export const parseGlb = (glb: ArrayBuffer): { json: GltfJson; bin: Uint8Array | null } => {
  const view = new DataView(glb)
  if (glb.byteLength < 20 || view.getUint32(0, true) !== MAGIC) throw new Error('ไม่ใช่ไฟล์ GLB')
  if (view.getUint32(4, true) !== 2) throw new Error('รองรับเฉพาะ glTF 2.0')
  let offset = 12
  let json: GltfJson | null = null
  let bin: Uint8Array | null = null
  while (offset + 8 <= glb.byteLength) {
    const length = view.getUint32(offset, true)
    const type = view.getUint32(offset + 4, true)
    const start = offset + 8
    if (type === CHUNK_JSON) json = JSON.parse(new TextDecoder().decode(new Uint8Array(glb, start, length)))
    else if (type === CHUNK_BIN && !bin) bin = new Uint8Array(glb, start, length)
    offset = start + length
  }
  if (!json) throw new Error('GLB ไม่มีส่วน JSON')
  return { json, bin }
}

const pad4 = (n: number) => (n + 3) & ~3

/** ประกอบ GLB จาก JSON + binary — JSON เติมช่องว่าง, BIN เติมศูนย์ให้ครบ 4 ไบต์ตามสเปก */
export const buildGlb = (json: GltfJson, bin: Uint8Array | null): ArrayBuffer => {
  const jsonBytes = new TextEncoder().encode(JSON.stringify(json))
  const jsonLen = pad4(jsonBytes.length)
  const binLen = bin ? pad4(bin.byteLength) : 0
  const total = 12 + 8 + jsonLen + (bin ? 8 + binLen : 0)
  const out = new ArrayBuffer(total)
  const view = new DataView(out)
  const bytes = new Uint8Array(out)
  view.setUint32(0, MAGIC, true)
  view.setUint32(4, 2, true)
  view.setUint32(8, total, true)
  view.setUint32(12, jsonLen, true)
  view.setUint32(16, CHUNK_JSON, true)
  bytes.set(jsonBytes, 20)
  bytes.fill(0x20, 20 + jsonBytes.length, 20 + jsonLen)
  if (bin) {
    const at = 20 + jsonLen
    view.setUint32(at, binLen, true)
    view.setUint32(at + 4, CHUNK_BIN, true)
    bytes.set(bin, at + 8)
  }
  return out
}

/** สี sRGB `#rrggbb` → ค่าเชิงเส้น 0–1 (glTF เก็บ baseColorFactor เป็นค่าเชิงเส้น) */
export const srgbToLinear = (hex: string): [number, number, number] => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) throw new Error(`สีไม่ถูกต้อง: ${hex}`)
  const n = parseInt(m[1], 16)
  const lin = (c: number) => {
    const s = c / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return [lin(n >> 16), lin((n >> 8) & 255), lin(n & 255)]
}

type GltfMaterial = NonNullable<GltfJson['materials']>[number]

/** JSON ใหม่ที่แก้วัสดุชื่อ `material` ด้วย `update` — ไม่พบชื่อวัสดุ = error
 *  (กันไฟล์โมเดลถูกเปลี่ยนแล้วสี/ความทึบหายเงียบ) */
const updateMaterial = (json: GltfJson, material: string, update: (m: GltfMaterial) => GltfMaterial): GltfJson => {
  const index = json.materials?.findIndex((m) => m.name === material) ?? -1
  if (index < 0) throw new Error(`ไม่พบวัสดุ "${material}" ในโมเดล`)
  const materials = [...json.materials!]
  materials[index] = update(materials[index])
  return { ...json, materials }
}

/** JSON ใหม่ที่เปลี่ยนสีพื้นของวัสดุชื่อ `material` (เช่น "body" = สีตัวถัง) — วัสดุอื่น (กระจก
 *  ยาง ไฟ) คงเดิม · ความโปร่งเดิมคงไว้ */
export const recolorMaterial = (json: GltfJson, material: string, hex: string): GltfJson =>
  updateMaterial(json, material, (m) => ({
    ...m,
    pbrMetallicRoughness: {
      ...m.pbrMetallicRoughness,
      baseColorFactor: [...srgbToLinear(hex), m.pbrMetallicRoughness?.baseColorFactor?.[3] ?? 1],
    },
  }))

/** JSON ใหม่ที่ทำวัสดุชื่อ `material` ให้ทึบ สี `hex` — เช่นกระจกรถ: กระจกโปร่งทำให้มองทะลุเห็น
 *  ช่องว่างข้างในหลังตัดชิ้นภายในออก (user 2026-11-23) */
export const opaqueMaterial = (json: GltfJson, material: string, hex: string): GltfJson =>
  updateMaterial(json, material, (m) => ({
    ...m,
    alphaMode: 'OPAQUE',
    pbrMetallicRoughness: { ...m.pbrMetallicRoughness, baseColorFactor: [...srgbToLinear(hex), 1] },
  }))

/** JSON ใหม่ที่ตัดชิ้น (primitive) ของวัสดุที่ `drop(name)` เป็นจริงออก — เช่นชิ้นภายในรถที่มองไม่เห็น
 *  ลดสามเหลี่ยมที่ต้องวาดทุกคันทุก frame (ข้อมูลใน BIN ยังอยู่แต่ไม่ถูกอ่าน) · mesh ที่ไม่เหลือชิ้น
 *  ถูกปลดออกจาก node แทน (glTF ห้าม mesh ว่าง; node ยังอยู่ — ลูกและตำแหน่งไม่เปลี่ยน) */
export const dropMaterials = (json: GltfJson, drop: (name: string) => boolean): GltfJson => {
  const dropped = new Set<number>()
  json.materials?.forEach((m, i) => {
    if (m.name && drop(m.name)) dropped.add(i)
  })
  const emptied = new Set<number>()
  const meshes = json.meshes?.map((mesh, i) => {
    const kept = mesh.primitives.filter((p) => p.material === undefined || !dropped.has(p.material))
    if (kept.length > 0) return { ...mesh, primitives: kept }
    emptied.add(i)
    return mesh
  })
  const nodes = json.nodes?.map((node) => {
    if (node.mesh === undefined || !emptied.has(node.mesh)) return node
    const copy = { ...node }
    delete copy.mesh
    return copy
  })
  return { ...json, meshes, nodes }
}

/** GLB เดิมแต่เปลี่ยนสีวัสดุ `material` (ดู `recolorMaterial`) */
export const recolorGlb = (glb: ArrayBuffer, material: string, hex: string): ArrayBuffer => {
  const { json, bin } = parseGlb(glb)
  return buildGlb(recolorMaterial(json, material, hex), bin)
}

export interface GltfExtent {
  min: [number, number, number]
  max: [number, number, number]
  /** [กว้าง (x), สูง (y), ยาว (z)] ในหน่วยของโมเดล (glTF: y = ขึ้น) */
  size: [number, number, number]
}

/** กรอบของทั้งโมเดลจาก min/max ของ POSITION + translation/scale ของ node
 *  (ไม่คิด rotation — โมเดลรถที่ใช้ไม่มี; ถ้ามีจะได้กรอบโดยประมาณ) */
export const gltfExtent = (json: GltfJson): GltfExtent => {
  const min: [number, number, number] = [Infinity, Infinity, Infinity]
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity]
  const nodes = json.nodes ?? []
  const walk = (index: number, t: number[], s: number[]) => {
    const node = nodes[index]
    if (!node) return
    const nt = node.translation ?? [0, 0, 0]
    const ns = node.scale ?? [1, 1, 1]
    const T = [0, 1, 2].map((k) => t[k] + nt[k] * s[k])
    const S = [0, 1, 2].map((k) => s[k] * ns[k])
    if (node.mesh !== undefined) {
      for (const prim of json.meshes?.[node.mesh]?.primitives ?? []) {
        const acc = json.accessors?.[prim.attributes.POSITION]
        if (!acc?.min || !acc.max) continue
        for (let k = 0; k < 3; k++) {
          const a = T[k] + acc.min[k] * S[k]
          const b = T[k] + acc.max[k] * S[k]
          min[k] = Math.min(min[k], a, b)
          max[k] = Math.max(max[k], a, b)
        }
      }
    }
    for (const child of node.children ?? []) walk(child, T, S)
  }
  const roots = json.scenes?.[json.scene ?? 0]?.nodes ?? nodes.map((_, i) => i)
  for (const root of roots) walk(root, [0, 0, 0], [1, 1, 1])
  if (!Number.isFinite(min[0])) throw new Error('โมเดลไม่มีขอบเขตตำแหน่ง (POSITION min/max)')
  return { min, max, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] }
}

// ── ประกอบโมเดลแผ่นป้ายจากภาพ PNG ───────────────────────────────────────────

const FLOAT = 5126
const UINT16 = 5123
const ARRAY_BUFFER = 34962
const ELEMENT_ARRAY_BUFFER = 34963
const LINEAR = 9729
const LINEAR_MIPMAP_LINEAR = 9987
const CLAMP_TO_EDGE = 33071

export interface CardLayer {
  /** ชื่อวัสดุ — ใช้เลือกชั้นที่แสดงผ่าน material override ของ Mapbox */
  name: string
  /** ภาพ PNG ของชั้นนี้ (โปร่งใสนอกตัวป้าย) */
  png: Uint8Array
}

/** โมเดลแผ่นสี่เหลี่ยมตั้งฉากพื้น กว้าง `width` สูง `height` (หน่วยโมเดล = เมตร) ฐานกลางขอบล่าง
 *  อยู่ที่จุดกำเนิด หันหน้าไป +Z ของ glTF — หนึ่งชั้นต่อภาพ ซ้อนกันที่ตำแหน่งเดียว (แสดงทีละชั้น)
 *  วัสดุแบบ MASK: พิกเซลโปร่งใสถูกทิ้ง ไม่เขียน depth จึงไม่บังของด้านหลัง */
export const buildCardGlb = (layers: CardLayer[], width: number, height: number): ArrayBuffer => {
  const hw = width / 2
  // x ขวา, y ขึ้น, z หน้า — uv ของ glTF เริ่มมุมซ้ายบนของภาพ
  const positions = new Float32Array([-hw, 0, 0, hw, 0, 0, hw, height, 0, -hw, height, 0])
  const normals = new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1])
  const uvs = new Float32Array([0, 1, 1, 1, 1, 0, 0, 0])
  const indices = new Uint16Array([0, 1, 2, 0, 2, 3])

  const chunks: Uint8Array[] = []
  const views: NonNullable<GltfJson['bufferViews']> = []
  let length = 0
  const push = (data: Uint8Array, target?: number) => {
    const offset = pad4(length)
    if (offset > length) chunks.push(new Uint8Array(offset - length))
    chunks.push(data)
    length = offset + data.byteLength
    views.push({ buffer: 0, byteOffset: offset, byteLength: data.byteLength, ...(target && { target }) })
    return views.length - 1
  }
  const bytesOf = (a: Float32Array | Uint16Array) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength)

  const posView = push(bytesOf(positions), ARRAY_BUFFER)
  const nrmView = push(bytesOf(normals), ARRAY_BUFFER)
  const uvView = push(bytesOf(uvs), ARRAY_BUFFER)
  const idxView = push(bytesOf(indices), ELEMENT_ARRAY_BUFFER)
  const imageViews = layers.map((l) => push(l.png))

  const bin = new Uint8Array(pad4(length))
  let at = 0
  for (const c of chunks) {
    bin.set(c, at)
    at += c.byteLength
  }

  const json: GltfJson = {
    asset: { version: '2.0', generator: 'your-speed twin sign card' },
    scene: 0,
    scenes: [{ nodes: layers.map((_, i) => i) }],
    nodes: layers.map((l, i) => ({ name: l.name, mesh: i })),
    meshes: layers.map((l, i) => ({
      name: l.name,
      primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: i }],
    })),
    materials: layers.map((l, i) => ({
      name: l.name,
      pbrMetallicRoughness: { baseColorTexture: { index: i }, metallicFactor: 0, roughnessFactor: 1 },
      alphaMode: 'MASK',
      alphaCutoff: 0.5,
      doubleSided: true,
    })),
    accessors: [
      { bufferView: posView, componentType: FLOAT, count: 4, type: 'VEC3', min: [-hw, 0, 0], max: [hw, height, 0] },
      { bufferView: nrmView, componentType: FLOAT, count: 4, type: 'VEC3' },
      { bufferView: uvView, componentType: FLOAT, count: 4, type: 'VEC2' },
      { bufferView: idxView, componentType: UINT16, count: 6, type: 'SCALAR' },
    ],
    bufferViews: views,
    buffers: [{ byteLength: bin.byteLength }],
    images: layers.map((l, i) => ({ name: l.name, bufferView: imageViews[i], mimeType: 'image/png' })),
    textures: layers.map((_, i) => ({ source: i, sampler: 0 })),
    samplers: [{ magFilter: LINEAR, minFilter: LINEAR_MIPMAP_LINEAR, wrapS: CLAMP_TO_EDGE, wrapT: CLAMP_TO_EDGE }],
  }
  return buildGlb(json, bin)
}
