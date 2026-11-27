"use client"
import React, { useEffect, useMemo, useRef, useSyncExternalStore, type RefObject } from 'react'
import type { ExpressionSpecification, GeoJSONSource, Map as MapboxMap, ModelSource } from 'mapbox-gl'
import BaseMap, { type MapEdgeFadeProps } from '@/components/map/BaseMap'
import HTMLMarker from '@/components/map/primitives/HTMLMarker'
import { useMap } from '@/components/map/hooks/useMap'
import { yourSpeedPhaseColor } from '../../../data/phase'
import { loadCarModels, VEHICLE_STATES, type CarModelSet } from '../../../data/twin/carModels'
import {
  CAR_L,
  circlesGeoJSON,
  junctionBoxGeoJSON,
  markingsGeoJSON,
  metresPerPixel,
  pointAt,
  radarMarkerPos,
  radarZonesGeoJSON,
  roadsGeoJSON,
  signMarkerPos,
  vehiclePointsGeoJSON,
  vehiclesGeoJSON,
  viewCoords,
  type LngLat,
  type TwinGeometry,
  type TwinLeg,
} from '../../../data/twin/geometry'
import type { TwinLiveStore } from '../../../data/twin/liveStore'
import type { TwinPlayback } from '../../../data/twin/playback'
import { ART_H, buildSignCardGlb, SIGN_STATES, type SignState } from '../../../data/twin/signCard'
import type { TwinVehicleState } from '../../../data/twin/types'

interface Props {
  geom: TwinGeometry
  playback: TwinPlayback
  store: TwinLiveStore
  /** Optional vignette overlay forwarded to BaseMap. */
  edgeFade?: MapEdgeFadeProps
}

const YELLOW = '#FCD116'
const ORANGE = '#FF7B00'
const BLUE = '#66AEFF'
const GRAY = '#A2A2A2'
const ASPHALT = '#191919'

const PITCH = 55
/** วาดรถใหม่ไม่เกิน ~30 ครั้ง/วินาที */
const FRAME_MS = 33
/** จังหวะกระพริบของพื้นที่ขัดแย้งกลางทางแยก (ไฟบนป้ายเตือนทางรองกระพริบตามจังหวะนี้ด้วย) */
const BLINK_MS = 400
/** ขนาดป้ายเตือนทางรองบนจอตอนจัดกรอบ (เท่าของภาพเต็มสูง 96 px) — มุมมองเริ่มต้นเห็นลำคลื่นเรดาร์
 *  ทั้งเส้น ตัวทางแยกเหลือไม่กี่สิบพิกเซล ป้ายต้องเล็กพอไม่บังทางแยก */
const SIGN_FIT_SCALE = 0.7
/** ป้ายโตตามการซูม 0.75 เท่าของแผนที่ (1 = โตเท่าถนน) — ซูมเข้า ~1.5 ระดับก็อ่านตัวอักษรบนป้ายออก */
const SIGN_ZOOM_RATE = 0.75
/** ช่วงระดับซูมที่กำหนดขนาดป้ายไว้ (นอกช่วงใช้ค่าที่ปลาย) */
const SIGN_ZOOM_RANGE: readonly [number, number] = [10, 23]
/** ความสว่างตัวรถ: 0 = แสงเงาตามไฟของแผนที่ล้วน · 1 = สีตัวรถเต็มไม่มีเงา — ไฟของแผนที่โทนมืด
 *  อ่อน รถจะทึบไปถ้าไม่เติม */
const CAR_EMISSIVE = 0.45
/** ชั้นของโมเดล 3 มิติ (รถ, ป้าย) — 'top' วาดหลังชื่อสถานที่ (POI) ของแผนที่ฐาน ชื่อจึงไม่ทับรถ/ป้าย
 *  (ถนน/ลำคลื่นเรดาร์ 2 มิติยังอยู่ 'middle') · อาคาร 3 มิติวาดก่อน แต่บังกันตามระยะจริงอยู่แล้ว */
const MODEL_SLOT = 'top'
/** รัศมีรอบฐานป้ายเตือนที่ซ่อนอาคารของแผนที่ฐาน (เมตร) — ถนนจำลองกว้างกว่าถนนจริง อาคารริมถนน
 *  จริงจึงล้ำมาถึงขอบทางจำลองและบังป้ายทั้งแผ่น (user 2026-11-23 เห็นป้ายบนถูกบัง) */
const SIGN_CLIP_RADIUS = 6

const SRC = {
  roads: 'your-speed-twin-roads',
  markings: 'your-speed-twin-markings',
  zones: 'your-speed-twin-zones',
  box: 'your-speed-twin-box',
  /** รถแบบกล่อง (fill-extrusion) — ใช้ระหว่างโหลดโมเดลรถ หรือเมื่อโหลดไม่ได้ */
  cars: 'your-speed-twin-cars',
  /** รถ 3 มิติ — จุดละคัน */
  carPoints: 'your-speed-twin-car-points',
  /** ป้ายเตือนทางรอง — model source หนึ่งโมเดลต่อป้าย */
  signs: 'your-speed-twin-signs',
  /** วงรอบฐานป้าย — พื้นที่ซ่อนอาคารของแผนที่ฐาน */
  signClip: 'your-speed-twin-sign-clip',
} as const

const LAYER = {
  casing: 'your-speed-twin-road-casing',
  surface: 'your-speed-twin-road-surface',
  zones: 'your-speed-twin-zones-fill',
  box: 'your-speed-twin-box-fill',
  center: 'your-speed-twin-marking-center',
  stop: 'your-speed-twin-marking-stop',
  cars: 'your-speed-twin-cars-3d',
  carModels: 'your-speed-twin-cars-model',
  signs: 'your-speed-twin-signs-model',
  signClip: 'your-speed-twin-sign-clip',
} as const

const CAR_MODEL_ID: Record<TwinVehicleState, string> = {
  moving: 'your-speed-twin-car-moving',
  detected: 'your-speed-twin-car-detected',
  waiting: 'your-speed-twin-car-waiting',
}

const EMPTY_FC: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] }

const ZOOM_LO = 14
const ZOOM_HI = 22

/** line-width (พิกเซล) ที่กว้างเท่ากับ `metres` บนพื้นจริงทุกระดับซูม
 *  — interpolate ฐาน 2 ระหว่างสองระดับซูมให้ค่าที่ถูกต้องพอดีตลอดช่วง */
const metreWidth = (lat: number, metres: number): ExpressionSpecification => [
  'interpolate',
  ['exponential', 2],
  ['zoom'],
  ZOOM_LO,
  metres / metresPerPixel(lat, ZOOM_LO),
  ZOOM_HI,
  metres / metresPerPixel(lat, ZOOM_HI),
]

/** เหมือน `metreWidth` แต่ความกว้างมาจาก property `w` ของแต่ละ feature (+ `extra` เมตร) */
const roadWidth = (lat: number, extra: number): ExpressionSpecification => [
  'interpolate',
  ['exponential', 2],
  ['zoom'],
  ZOOM_LO,
  ['*', ['+', ['get', 'w'], extra], 1 / metresPerPixel(lat, ZOOM_LO)],
  ZOOM_HI,
  ['*', ['+', ['get', 'w'], extra], 1 / metresPerPixel(lat, ZOOM_HI)],
]

/** มุมของขา (องศา ตามเข็มจากทิศเหนือ) มองจากกลางทางแยกออกไป */
const legBearing = (leg: TwinLeg): number => {
  const p = pointAt(leg, Math.min(60, leg.length))
  return (Math.atan2(p.x, p.y) * 180) / Math.PI
}

/** หมุนกล้องให้สายหลักทอดเฉียงจากซ้ายล่างไปขวาบนแบบในแบบ Figma */
const cameraBearing = (geom: TwinGeometry): number => {
  const main = geom.legs.find((l) => l.role === 'main') ?? geom.legs[0]
  return main ? legBearing(main) - 60 : 0
}

/** ด้านของป้ายชื่อเรดาร์ที่ยึดกับจุดบนแผนที่ — ให้ตัวป้ายยื่น "ออกจากทางแยก" ตามทิศของขาบนจอ
 *  (ขาชี้ไปทางขวาของจอ → ยึดขอบซ้าย ป้ายยื่นไปทางขวา) จะได้ไม่ทับป้ายเตือน/ป้ายของขาอื่น
 *  ที่กระจุกอยู่กลางทางแยก โดยเฉพาะบนจอมือถือที่ระยะบนจอสั้น */
const chipAnchor = (leg: TwinLeg, bearing: number): 'top' | 'bottom' | 'left' | 'right' => {
  const rad = ((legBearing(leg) - bearing) * Math.PI) / 180
  const sin = Math.sin(rad)
  if (Math.abs(sin) > 0.5) return sin > 0 ? 'left' : 'right'
  return Math.cos(rad) > 0 ? 'bottom' : 'top'
}

// ── ป้ายเตือนทางรอง (แผ่นป้ายในฉาก 3 มิติ — ดู signCard.ts) ─────────────────

/** ระดับซูมหลังจัดกรอบกล้อง — TwinCamera ตั้ง, ป้ายเตือนใช้เป็นจุดอ้างอิงขนาด */
type FitZoomRef = RefObject<number | null>

/** ตัวคูณตามความสูงกรอบแผนที่ — กรอบเตี้ย (แท็บเล็ต/มือถือ) ป้ายเล็กลง */
const signBase = (height: number) => Math.min(1, Math.max(0.75, height / 720))

/** model-scale ของแผ่นป้าย (โมเดลสูง 1 ม.) ตามระดับซูม — ขนาดบนจอ: 0.7 × 96 px ตอนจัดกรอบ
 *  (× ตัวคูณกรอบเตี้ย) โตตามการซูม 0.75 เท่าของแผนที่ คุมไว้ 0.35–2 เท่า · แปลงพิกเซลเป็นเมตร
 *  ด้วยเมตรต่อพิกเซลของแต่ละระดับซูม ต่อจุดทุก 0.25 ระดับ */
const signScaleExpression = (lat: number, fitZoom: number, base: number): ExpressionSpecification => {
  const stops: unknown[] = []
  for (let z = SIGN_ZOOM_RANGE[0]; z <= SIGN_ZOOM_RANGE[1]; z += 0.25) {
    const scale = Math.min(2, Math.max(0.35, SIGN_FIT_SCALE * base * 2 ** ((z - fitZoom) * SIGN_ZOOM_RATE)))
    const metres = ART_H * scale * metresPerPixel(lat, z)
    stops.push(z, ['literal', [metres, metres, metres]])
  }
  return ['interpolate', ['linear'], ['zoom'], ...stops] as ExpressionSpecification
}

/** แผ่นป้ายหันหน้าเข้าหากล้องเสมอ (เหมือนป้ายแบบ HTML เดิม): หมุนตามทิศกล้อง แล้วเอนไปข้างหลัง
 *  (90° − มุมเอียงกล้อง) ให้แผ่นตั้งฉากกับแนวสายตา — ฐานเสาแตะพื้นที่จุดเดิม จึงบัง/ถูกบังตาม
 *  ระยะของฐานเสา: รถที่อยู่หน้าป้ายบังป้าย ป้ายบังรถที่อยู่หลังป้าย
 *  (ลำดับหมุนของ Mapbox: เอนรอบแกน x ก่อน แล้วจึงหมุนรอบแกนตั้ง) */
const signOrientation = (map: MapboxMap): [number, number, number] => [90 - map.getPitch(), 0, map.getBearing()]

const signModelId = (i: number) => `your-speed-twin-sign-${i}`

/** ตั้งค่า config ของแผนที่ฐาน (Mapbox Standard ที่ import ชื่อ `basemap`) — สไตล์ที่ไม่มีค่านั้นข้ามไป */
const setBasemapConfig = (map: MapboxMap, name: string, value: boolean) => {
  try {
    map.setConfigProperty('basemap', name, value)
  } catch {
    // สไตล์ไม่มี import/config นี้ — ไม่มีอะไรต้องปิด
  }
}

const signModels = (uri: string, positions: LngLat[], orientation: [number, number, number]) =>
  Object.fromEntries(
    positions.map((position, i) => [
      signModelId(i),
      { uri, position, orientation, materialOverrideNames: [...SIGN_STATES] },
    ]),
  )

// ── ชั้นแผนที่ของ digital twin ──────────────────────────────────────────────
// ถนน/เส้นจราจร/ลำคลื่นเรดาร์ วาดครั้งเดียว ส่วนรถถูก `setData` ใหม่ทุก frame
// จากตัวเล่นย้อนหลัง (`playback.sample`) — ไม่ผ่าน React state เลย
//
// รถและป้ายเตือนเป็นโมเดล 3 มิติ (โหลด/สร้างหลังแผนที่พร้อม) — ระหว่างโหลดโมเดลรถ แผนที่วาด
// รถแบบกล่องไปก่อน และใช้แบบกล่องต่อถ้าโหลดไม่ได้
const TwinLayer: React.FC<{ geom: TwinGeometry; playback: TwinPlayback; fitZoomRef: FitZoomRef }> = ({
  geom,
  playback,
  fitZoomRef,
}) => {
  const { map, isLoaded } = useMap()

  useEffect(() => {
    if (!map || !isLoaded) return
    if (map.getSource(SRC.roads)) return

    const lat = geom.center[1]
    map.addSource(SRC.roads, { type: 'geojson', data: roadsGeoJSON(geom) })
    map.addSource(SRC.markings, { type: 'geojson', data: markingsGeoJSON(geom) })
    map.addSource(SRC.zones, { type: 'geojson', data: radarZonesGeoJSON(geom, {}) })
    map.addSource(SRC.box, { type: 'geojson', data: junctionBoxGeoJSON(geom) })
    map.addSource(SRC.cars, { type: 'geojson', data: EMPTY_FC })

    // ขอบถนนสีเหลือง (ตาม Figma) ใต้ผิวจราจรสีเข้ม
    map.addLayer({
      id: LAYER.casing,
      type: 'line',
      source: SRC.roads,
      slot: 'middle',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': YELLOW,
        'line-width': roadWidth(lat, 1.6),
        'line-emissive-strength': 1,
      },
    })
    map.addLayer({
      id: LAYER.surface,
      type: 'line',
      source: SRC.roads,
      slot: 'middle',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ASPHALT,
        'line-width': roadWidth(lat, 0),
        'line-emissive-strength': 1,
      },
    })
    // ลำคลื่นเรดาร์: ฟ้าจาง = ว่าง · ส้ม = สายหลักตรวจพบรถ (ป้ายเตือนทำงาน) · ฟ้าเข้ม = ทางรองตรวจพบรถ
    map.addLayer({
      id: LAYER.zones,
      type: 'fill',
      source: SRC.zones,
      slot: 'middle',
      paint: {
        'fill-color': [
          'case',
          ['all', ['==', ['get', 'active'], 1], ['==', ['get', 'role'], 'main']],
          ORANGE,
          BLUE,
        ],
        'fill-opacity': ['case', ['==', ['get', 'active'], 1], 0.45, 0.24],
        'fill-emissive-strength': 1,
      },
    })
    map.addLayer({
      id: LAYER.box,
      type: 'fill',
      source: SRC.box,
      slot: 'middle',
      paint: { 'fill-color': ORANGE, 'fill-opacity': 0, 'fill-emissive-strength': 1 },
    })
    map.addLayer({
      id: LAYER.center,
      type: 'line',
      source: SRC.markings,
      slot: 'middle',
      filter: ['==', ['get', 'kind'], 'center'],
      paint: {
        'line-color': '#ffffff',
        'line-opacity': 0.55,
        'line-width': metreWidth(lat, 0.45),
        'line-dasharray': [9, 11],
        'line-emissive-strength': 1,
      },
    })
    map.addLayer({
      id: LAYER.stop,
      type: 'line',
      source: SRC.markings,
      slot: 'middle',
      filter: ['==', ['get', 'kind'], 'stop'],
      paint: {
        'line-color': '#ffffff',
        'line-opacity': 0.9,
        'line-width': metreWidth(lat, 0.9),
        'line-emissive-strength': 1,
      },
    })
    map.addLayer({
      id: LAYER.cars,
      type: 'fill-extrusion',
      source: SRC.cars,
      slot: 'middle',
      paint: {
        'fill-extrusion-color': ['get', 'color'],
        'fill-extrusion-height': ['get', 'height'],
        'fill-extrusion-base': ['get', 'base'],
        'fill-extrusion-emissive-strength': 0.85,
      },
    })

    const abort = new AbortController()

    // ── รถ 3 มิติ: โหลดไฟล์ครั้งเดียว แตกเป็นรุ่นสีตามสถานะ (carModels.ts) ──
    let cars: CarModelSet | null = null
    let carsReady = false
    loadCarModels(abort.signal)
      .then((set) => {
        if (abort.signal.aborted || !map.style) {
          set.revoke()
          return
        }
        cars = set
        for (const state of VEHICLE_STATES) map.addModel(CAR_MODEL_ID[state], set.urls[state])
        map.addSource(SRC.carPoints, { type: 'geojson', data: EMPTY_FC })
        const scale = CAR_L / set.length
        map.addLayer({
          id: LAYER.carModels,
          type: 'model',
          source: SRC.carPoints,
          slot: MODEL_SLOT,
          layout: {
            'model-id': [
              'match',
              ['get', 'state'],
              'detected',
              CAR_MODEL_ID.detected,
              'waiting',
              CAR_MODEL_ID.waiting,
              CAR_MODEL_ID.moving,
            ],
            // ค่าเริ่มต้นของ Mapbox ลดจำนวนโมเดลเมื่อซูมออก — รถบางคันจะหายไปเฉย ๆ
            'model-allow-density-reduction': false,
          },
          paint: {
            // โมเดลหันหน้าไปทิศเหนือ หมุนตามเข็มตามทิศหัวรถ
            'model-rotation': [
              'interpolate',
              ['linear'],
              ['get', 'heading'],
              0,
              ['literal', [0, 0, 0]],
              360,
              ['literal', [0, 0, 360]],
            ],
            // ยาวเท่ารถแบบกล่องเดิม (CAR_L — ขยายเกินจริงให้เห็นที่ระดับซูมทั้งทางแยก)
            'model-scale': [scale, scale, scale],
            'model-emissive-strength': CAR_EMISSIVE,
            'model-cast-shadows': false,
            'model-receive-shadows': false,
          },
        })
      })
      .catch((err: unknown) => {
        if (!abort.signal.aborted) console.warn('[Your Speed twin] ใช้รถแบบกล่องแทนโมเดล 3 มิติ:', err)
      })

    // ── ป้ายเตือนทางรอง: แผ่นป้าย 3 มิติ ต่อขาสายรอง (signCard.ts) ──
    const signPositions = geom.legs.filter((leg) => leg.role === 'minor').map((leg) => signMarkerPos(geom, leg))
    const signIds = signPositions.map((_, i) => signModelId(i))
    // ซ่อนอาคารของแผนที่ฐานที่แตะวงรอบฐานป้าย (clip layer ไม่มี slot = อยู่บนสุด จึงคลุมอาคาร
    // ทุกชั้น · จำกัด scope ที่ basemap — รถ/ป้ายของเราไม่โดน)
    if (signPositions.length > 0) {
      map.addSource(SRC.signClip, { type: 'geojson', data: circlesGeoJSON(geom, signPositions, SIGN_CLIP_RADIUS) })
      map.addLayer({ id: LAYER.signClip, type: 'clip', source: SRC.signClip, layout: { 'clip-layer-scope': ['basemap'] } })
    }
    // ชื่อถนนของแผนที่ฐานพาดทับป้าย/รถ (ถนนจำลองวางทับถนนจริง) — ปิดเฉพาะแผนที่นี้
    setBasemapConfig(map, 'showRoadLabels', false)
    let signUri: string | null = null
    const signScale = () =>
      signScaleExpression(lat, fitZoomRef.current ?? map.getZoom(), signBase(map.getContainer().clientHeight))
    if (signPositions.length > 0) {
      buildSignCardGlb()
        .then((glb) => {
          if (abort.signal.aborted || !map.style) return
          signUri = URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' }))
          map.addSource(SRC.signs, {
            type: 'model',
            models: signModels(signUri, signPositions, signOrientation(map)),
          })
          map.addLayer({
            id: LAYER.signs,
            type: 'model',
            source: SRC.signs,
            slot: MODEL_SLOT,
            paint: {
              // ทั้งโมเดล (ไม่มี part) ทึบเสมอ · แต่ละชั้นภาพ (วัสดุ idle / warn / flash) โชว์เฉพาะชั้น
              // ที่ตรงสถานะใน feature-state — ชั้นที่ทึบ 0 ถูกข้ามทั้งชั้น ไม่เขียน depth
              'model-opacity': [
                'case',
                ['has', 'part'],
                ['case', ['==', ['get', 'part'], ['coalesce', ['feature-state', 'state'], 'idle']], 1, 0],
                1,
              ],
              'model-scale': signScale(),
              // ภาพป้ายไม่รับแสง/เงาของแผนที่ — สีตรงตามภาพ
              'model-emissive-strength': 1,
              'model-cast-shadows': false,
              'model-receive-shadows': false,
            },
          })
        })
        .catch((err: unknown) => {
          if (!abort.signal.aborted) console.warn('[Your Speed twin] วาดป้ายเตือนทางรองไม่ได้:', err)
        })
    }
    // กรอบแผนที่เปลี่ยนความสูง (เช่นหมุนแท็บเล็ต) → ตัวคูณขนาดป้ายใหม่
    const onResize = () => {
      if (map.getLayer(LAYER.signs)) map.setPaintProperty(LAYER.signs, 'model-scale', signScale())
    }
    map.on('resize', onResize)

    let raf = 0
    let lastDraw = 0
    let radarKey = ''
    let boxOpacity = 0
    let boxesCleared = false
    let signCamera = ''
    let signShown: SignState | '' = ''

    const draw = (time: number) => {
      raf = requestAnimationFrame(draw)
      if (time - lastDraw < FRAME_MS) return
      lastDraw = time
      if (!map.style) return

      // ป้ายหันตามกล้องเมื่อผู้ใช้หมุน/เอียงแผนที่
      const signs = signUri ? (map.getSource(SRC.signs) as ModelSource | undefined) : undefined
      if (signs && signUri) {
        const orientation = signOrientation(map)
        const key = orientation.map((v) => v.toFixed(1)).join()
        if (key !== signCamera) {
          signCamera = key
          signs.setModels(signModels(signUri, signPositions, orientation))
        }
      }

      const sample = playback.sample(Date.now())
      if (!sample) return

      // รถ: โมเดล 3 มิติเมื่อโหลดครบทุกสี — ก่อนหน้านั้นใช้กล่อง
      if (!carsReady && cars && VEHICLE_STATES.every((s) => map.hasModel(CAR_MODEL_ID[s]))) carsReady = true
      if (carsReady) {
        const points = map.getSource(SRC.carPoints) as GeoJSONSource | undefined
        points?.setData(vehiclePointsGeoJSON(geom, sample.vehicles))
        if (!boxesCleared) {
          boxesCleared = true
          ;(map.getSource(SRC.cars) as GeoJSONSource | undefined)?.setData(EMPTY_FC)
        }
      } else {
        const boxes = map.getSource(SRC.cars) as GeoJSONSource | undefined
        boxes?.setData(vehiclesGeoJSON(geom, sample.vehicles))
      }

      // ลำคลื่นเรดาร์เปลี่ยนสีเฉพาะตอนสถานะตรวจพบเปลี่ยน
      const active: Record<string, boolean> = {}
      let key = ''
      for (const leg of geom.legs) {
        const on = sample.radars[leg.radarId]?.detected ?? false
        active[leg.radarId] = on
        key += on ? '1' : '0'
      }
      if (key !== radarKey) {
        radarKey = key
        const zones = map.getSource(SRC.zones) as GeoJSONSource | undefined
        zones?.setData(radarZonesGeoJSON(geom, active))
      }

      // พื้นที่ขัดแย้งกลางทางแยกกระพริบสีส้มขณะป้ายเตือนทำงาน
      const flashOn = Math.floor(time / BLINK_MS) % 2 === 0
      const next = sample.warning ? (flashOn ? 0.5 : 0.18) : 0
      if (next !== boxOpacity && map.getLayer(LAYER.box)) {
        boxOpacity = next
        map.setPaintProperty(LAYER.box, 'fill-opacity', next)
      }

      // ป้ายเตือนทางรอง: ไฟกระพริบจังหวะเดียวกับพื้นที่ขัดแย้ง (เปลี่ยนชั้นภาพด้วย feature-state)
      const sign: SignState = sample.warning ? (flashOn ? 'flash' : 'warn') : 'idle'
      if (signs && sign !== signShown) {
        signShown = sign
        for (const id of signIds) map.setFeatureState({ source: SRC.signs, sourceLayer: '', id }, { state: sign })
      }
    }
    raf = requestAnimationFrame(draw)

    return () => {
      abort.abort()
      cancelAnimationFrame(raf)
      map.off('resize', onResize)
      if (map.style) {
        setBasemapConfig(map, 'showRoadLabels', true)
        for (const id of Object.values(LAYER)) if (map.getLayer(id)) map.removeLayer(id)
        for (const id of Object.values(SRC)) if (map.getSource(id)) map.removeSource(id)
        for (const id of Object.values(CAR_MODEL_ID)) if (map.hasModel(id)) map.removeModel(id)
      }
      cars?.revoke()
      if (signUri) URL.revokeObjectURL(signUri)
    }
  }, [map, isLoaded, geom, playback, fitZoomRef])

  return null
}

// ── จัดกรอบกล้องให้เห็นทั้งทางแยก ───────────────────────────────────────────
// ใช้ `map.fitBounds` ตรง ๆ (ไม่ใช้ FitBoundsEffect) เพราะต้องคงมุมหมุน/มุมเอียงไว้ด้วย
const TwinCamera: React.FC<{ geom: TwinGeometry; bearing: number; fitZoomRef: FitZoomRef }> = ({
  geom,
  bearing,
  fitZoomRef,
}) => {
  const { map, isLoaded } = useMap()

  useEffect(() => {
    if (!map || !isLoaded) return
    const el = map.getContainer()
    const width = el.clientWidth
    const height = el.clientHeight
    if (width === 0 || height === 0) return

    // จอแคบ → จัดกรอบแคบลง ไม่งั้นรถเหลือเล็กจนมองไม่เห็น
    const coords = viewCoords(geom, width < 640 ? 75 : 120)
    let minLng = Infinity
    let minLat = Infinity
    let maxLng = -Infinity
    let maxLat = -Infinity
    for (const [lng, lat] of coords) {
      minLng = Math.min(minLng, lng)
      maxLng = Math.max(maxLng, lng)
      minLat = Math.min(minLat, lat)
      maxLat = Math.max(maxLat, lat)
    }

    // จอ xl ขึ้นไป แผงสถานะสดลอยทับด้านขวาของแผนที่ (กว้าง 360px + ระยะขอบ)
    const overlay = window.matchMedia('(min-width: 1280px)').matches ? 380 : 0
    const side = Math.min(48, Math.max(12, (width - overlay) * 0.08))
    const vertical = Math.min(48, Math.max(12, height * 0.08))
    map.fitBounds(
      [
        [minLng, minLat],
        [maxLng, maxLat],
      ],
      {
        pitch: PITCH,
        bearing,
        padding: { top: vertical, bottom: vertical, left: side, right: side + overlay },
        maxZoom: 19,
        duration: 0,
      },
    )
    // จุดอ้างอิงขนาดป้ายเตือน — ขนาดเริ่มต้นเท่ากันทุกจอ (TwinLayer อ่านตอนวางป้าย)
    fitZoomRef.current = map.getZoom()
  }, [map, isLoaded, geom, bearing, fitZoomRef])

  return null
}

// ── ป้ายชื่อเรดาร์บนแผนที่ (HTML) ───────────────────────────────────────────
// แต่ละป้าย subscribe ค่า boolean ของตัวเองจาก live store — render ใหม่เฉพาะตอน
// สถานะของตัวเองเปลี่ยน ไม่ใช่ทุก frame

const getFalse = () => false

const RadarChip: React.FC<{ store: TwinLiveStore; leg: TwinLeg }> = ({ store, leg }) => {
  const detected = useSyncExternalStore(
    store.subscribe,
    () => store.get().radars[leg.radarId]?.detected ?? false,
    getFalse,
  )
  const color = detected ? (leg.role === 'main' ? ORANGE : BLUE) : GRAY
  return (
    <span
      className='inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 fs-12 whitespace-nowrap'
      style={{ background: 'rgba(0,0,0,0.78)', border: `1px solid ${color}`, color: detected ? color : '#ffffff' }}
    >
      <span className='inline-block w-2 h-2 rounded-full' style={{ background: yourSpeedPhaseColor(leg.phase) }} />
      {leg.radarId}
    </span>
  )
}

/** แผนที่ทางแยกแบบ digital twin: ฐานเป็น Mapbox (เอียง 55° เห็นอาคาร 3 มิติ) ทับด้วย
 *  ผิวจราจร ลำคลื่นเรดาร์ ป้ายเตือนทางรอง และรถ 3 มิติที่วิ่งตามข้อมูลเรดาร์ (เล่นย้อนหลัง) */
const MapDetailYourSpeed: React.FC<Props> = ({ geom, playback, store, edgeFade }) => {
  const bearing = useMemo(() => cameraBearing(geom), [geom])
  const fitZoomRef = useRef<number | null>(null)

  // ตำแหน่งป้ายคำนวณครั้งเดียว — HTMLMarker เรียก setLngLat ทุกครั้งที่ reference เปลี่ยน
  const chips = useMemo(
    () =>
      geom.legs.map((leg) => ({
        leg,
        radar: radarMarkerPos(geom, leg),
        anchor: chipAnchor(leg, bearing),
      })),
    [geom, bearing],
  )

  return (
    <div className='relative w-full h-full'>
      <BaseMap
        initialCenter={geom.center}
        initialZoom={17.3}
        initialPitch={PITCH}
        initialBearing={bearing}
        showRoads={false}
        edgeFade={edgeFade}
      >
        <TwinLayer geom={geom} playback={playback} fitZoomRef={fitZoomRef} />
        <TwinCamera geom={geom} bearing={bearing} fitZoomRef={fitZoomRef} />
        {chips.map(({ leg, radar, anchor }) => (
          <HTMLMarker
            key={`radar-${leg.radarId}`}
            lngLat={radar}
            anchor={anchor}
            title={`เรดาร์ ${leg.radarId} · Phase ${leg.phase}`}
          >
            <RadarChip store={store} leg={leg} />
          </HTMLMarker>
        ))}
      </BaseMap>
    </div>
  )
}

export default React.memo<Props>(MapDetailYourSpeed)
