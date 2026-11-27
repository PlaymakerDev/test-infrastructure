import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildCardGlb, buildGlb, dropMaterials, gltfExtent, opaqueMaterial, parseGlb, recolorGlb, srgbToLinear } from './glb'

// โมเดลรถจริงที่หน้าเว็บโหลด (public/models/your-speed/ego_car.glb)
const CAR = path.join(process.cwd(), 'public', 'models', 'your-speed', 'ego_car.glb')
const readCar = (): ArrayBuffer => {
  const b = fs.readFileSync(CAR)
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)
}

describe('srgbToLinear', () => {
  it('converts the sRGB car colour to the linear baseColorFactor glTF expects', () => {
    const [r, g, b] = srgbToLinear('#D4DEFF')
    expect(r).toBeCloseTo(0.6584, 3)
    expect(g).toBeCloseTo(0.7305, 3)
    expect(b).toBe(1)
    expect(srgbToLinear('#000000')).toEqual([0, 0, 0])
    expect(() => srgbToLinear('red')).toThrow()
  })
})

describe('parseGlb / buildGlb', () => {
  it('round-trips a real model byte-for-byte in content (JSON + BIN)', () => {
    const glb = readCar()
    const a = parseGlb(glb)
    const again = parseGlb(buildGlb(a.json, a.bin))
    expect(again.json).toEqual(a.json)
    // Buffer.equals — toEqual เทียบ 1.7 MB ทีละไบต์ช้าเกิน timeout
    expect(Buffer.from(again.bin!).equals(Buffer.from(a.bin!))).toBe(true)
  })

  it('pads both chunks to 4 bytes and writes the total length in the header', () => {
    const out = buildGlb({ asset: { version: '2.0' } }, new Uint8Array([1, 2, 3]))
    const view = new DataView(out)
    expect(view.getUint32(8, true)).toBe(out.byteLength)
    expect(out.byteLength % 4).toBe(0)
    const jsonLen = view.getUint32(12, true)
    expect(jsonLen % 4).toBe(0)
    expect(view.getUint32(20 + jsonLen, true)).toBe(4) // BIN 3 → 4
  })

  it('rejects files that are not GLB', () => {
    expect(() => parseGlb(new ArrayBuffer(24))).toThrow('ไม่ใช่ไฟล์ GLB')
  })
})

describe('recolorGlb', () => {
  it('changes only the body paint; glass, tyres and lights keep their colours', () => {
    const glb = readCar()
    const before = parseGlb(glb).json
    const after = parseGlb(recolorGlb(glb, 'body', '#FCD116')).json
    const body = after.materials!.find((m) => m.name === 'body')!
    const [r, g, b, a] = body.pbrMetallicRoughness!.baseColorFactor!
    expect([r, g, b].map((v) => +v.toFixed(3))).toEqual(srgbToLinear('#FCD116').map((v) => +v.toFixed(3)))
    expect(a).toBe(1)
    const others = (j: typeof before) => j.materials!.filter((m) => m.name !== 'body')
    expect(others(after)).toEqual(others(before))
    expect(after.meshes).toEqual(before.meshes)
  })

  it('fails loudly when the model has no such material (a swapped model would otherwise lose its colours silently)', () => {
    expect(() => recolorGlb(readCar(), 'paint', '#FFFFFF')).toThrow('ไม่พบวัสดุ "paint"')
  })
})

describe('opaqueMaterial', () => {
  it('turns the see-through glass (BLEND, alpha 0.3) into solid tinted glass; the body keeps its paint', () => {
    const { json } = parseGlb(readCar())
    expect(json.materials!.find((m) => m.name === 'glass')).toMatchObject({ alphaMode: 'BLEND' })
    const out = opaqueMaterial(json, 'glass', '#1F2A36')
    const glass = out.materials!.find((m) => m.name === 'glass')!
    expect(glass.alphaMode).toBe('OPAQUE')
    const [r, g, b, a] = glass.pbrMetallicRoughness!.baseColorFactor!
    expect([r, g, b]).toEqual(srgbToLinear('#1F2A36'))
    expect(a).toBe(1)
    expect(out.materials!.find((m) => m.name === 'body')).toEqual(json.materials!.find((m) => m.name === 'body'))
    // the input is untouched
    expect(json.materials!.find((m) => m.name === 'glass')!.alphaMode).toBe('BLEND')
  })
})

describe('dropMaterials', () => {
  type Json = ReturnType<typeof parseGlb>['json']
  /** primitives the scene actually draws: meshes of nodes reachable from the scene roots */
  const drawn = (j: Json) => {
    const out: NonNullable<Json['meshes']>[number]['primitives'] = []
    const walk = (i: number) => {
      const n = j.nodes![i]
      if (n.mesh !== undefined) out.push(...j.meshes![n.mesh].primitives)
      for (const c of n.children ?? []) walk(c)
    }
    for (const r of j.scenes![0].nodes) walk(r)
    return out
  }
  const triangles = (j: Json) => drawn(j).reduce((n, p) => n + j.accessors![p.indices!].count / 3, 0)
  const names = (j: Json) => new Set(drawn(j).map((p) => j.materials![p.material!].name))
  const INTERIOR = ['fabric_seat', 'engine', 'dashboard', 'interior', 'steering_wheel', 'trunk']

  it('cuts the interior (seats, engine, dashboard …) — about a quarter of the car — and keeps every exterior part', () => {
    const { json } = parseGlb(readCar())
    const out = dropMaterials(json, (n) => INTERIOR.includes(n))
    for (const n of INTERIOR) expect(names(out).has(n)).toBe(false)
    for (const n of ['body', 'glass', 'wheel', 'rubber', 'lights_front']) expect(names(out).has(n)).toBe(true)
    expect(triangles(json)).toBe(31156)
    expect(triangles(out)).toBe(31156 - 7934)
    // the input is untouched (variants are built from one parsed copy)
    expect(triangles(json)).toBe(31156)
  })

  it('drops the see-through light volumes by unlinking their meshes — the nodes stay (the trunk keeps its child)', () => {
    const { json } = parseGlb(readCar())
    const out = dropMaterials(json, (n) => n.endsWith('_volume'))
    expect([...names(out)].filter((n) => n?.endsWith('_volume'))).toEqual([])
    const node = (j: Json, name: string) => j.nodes!.find((n) => n.name === name)!
    expect(node(out, 'lights_brakes_volume').mesh).toBeUndefined()
    expect(node(out, 'trunk').mesh).toBe(node(json, 'trunk').mesh)
    expect(node(out, 'trunk').children).toEqual(node(json, 'trunk').children)
    expect(out.nodes).toHaveLength(json.nodes!.length)
    // every mesh left in the file still has primitives (glTF forbids empty meshes)
    expect(out.meshes!.every((m) => m.primitives.length > 0)).toBe(true)
    // the input keeps its links
    expect(node(json, 'lights_brakes_volume').mesh).toBeDefined()
  })

  it('a mesh that would end up empty is unlinked, never emptied', () => {
    const out = dropMaterials(
      {
        asset: { version: '2.0' },
        materials: [{ name: 'a' }],
        meshes: [{ primitives: [{ attributes: {}, material: 0 }] }],
        nodes: [{ name: 'n', mesh: 0, translation: [1, 2, 3] }],
      },
      (n) => n === 'a',
    )
    expect(out.meshes![0].primitives).toHaveLength(1)
    expect(out.nodes![0]).toEqual({ name: 'n', translation: [1, 2, 3] })
  })
})

describe('gltfExtent', () => {
  it('measures the car with node offsets (doors, wheels) — 1.63 wide, 1.23 tall, 3.43 long, wheels on the ground', () => {
    const { size, min } = gltfExtent(parseGlb(readCar()).json)
    expect(size[0]).toBeCloseTo(1.625, 2)
    expect(size[1]).toBeCloseTo(1.225, 2)
    expect(size[2]).toBeCloseTo(3.431, 2)
    expect(min[1]).toBeCloseTo(0, 1)
  })
})

describe('buildCardGlb', () => {
  it('stacks one textured quad per layer, MASK + double sided, foot at the origin', () => {
    const png = (n: number) => new Uint8Array([0x89, 0x50, 0x4e, 0x47, n])
    const glb = buildCardGlb([{ name: 'idle', png: png(1) }, { name: 'warn', png: png(2) }, { name: 'flash', png: png(3) }], 0.5, 1)
    const { json, bin } = parseGlb(glb)
    expect(json.materials!.map((m) => [m.name, m.alphaMode, m.doubleSided])).toEqual([
      ['idle', 'MASK', true],
      ['warn', 'MASK', true],
      ['flash', 'MASK', true],
    ])
    expect(json.scenes![0].nodes).toEqual([0, 1, 2])
    expect(json.accessors![0]).toMatchObject({ count: 4, min: [-0.25, 0, 0], max: [0.25, 1, 0] })
    // each image's bytes are where its bufferView says
    for (const [i, img] of json.images!.entries()) {
      const v = json.bufferViews![img.bufferView!]
      expect(Array.from(bin!.subarray(v.byteOffset!, v.byteOffset! + v.byteLength))).toEqual(Array.from(png(i + 1)))
    }
    // every bufferView starts on a 4-byte boundary and fits in the buffer
    for (const v of json.bufferViews!) {
      expect(v.byteOffset! % 4).toBe(0)
      expect(v.byteOffset! + v.byteLength).toBeLessThanOrEqual(json.buffers![0].byteLength)
    }
    // the quad's positions read back as written
    const pos = json.bufferViews![json.accessors![0].bufferView!]
    const f = new Float32Array(bin!.buffer.slice(bin!.byteOffset + pos.byteOffset!, bin!.byteOffset + pos.byteOffset! + pos.byteLength))
    expect(Array.from(f)).toEqual([-0.25, 0, 0, 0.25, 0, 0, 0.25, 1, 0, -0.25, 1, 0])
  })
})
