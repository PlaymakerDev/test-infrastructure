// ICWS (ระบบแจ้งเตือนทางแยก, solution_type_id 12) API types.
// Mirrors drr_its_service:
//   web    — icws/internal/dto/intersection/dto.go + models/icws/master.go  (/icws/v1)
//   device — gateways/internal/dto/icws/dto.go                               (/gateways/icws/v1)
// `intersection_id` everywhere is the intersection's crossing_master_index.
// Timestamps are ISO 8601 UTC with milliseconds ("2026-11-20T05:01:27.619Z").

export type IcwsRole = 'major' | 'minor'
export type IcwsFacing = 'outward' | 'inward'
export type IcwsTurn = 'through' | 'left' | 'right' | 'uturn'
export type IcwsDirection = 'approaching' | 'leaving'
export type IcwsStatus = 'online' | 'offline'

export interface IcwsLatLng {
  lat: number
  lng: number
}

/** GeoJSON LineString, [lng, lat] pairs, drawn from the outer end of the
 *  approach toward the intersection. */
export interface IcwsLineString {
  type: 'LineString'
  coordinates: [number, number][]
}

// ── GET /icws/v1/intersections ───────────────────────────────────────────────

export interface APIResponseIcwsIntersection {
  intersection_id: string
  name: string
  center: IcwsLatLng | null
  last_data_ts: string | null
  /** online = a frame or heartbeat arrived in the last 5 minutes. */
  status: IcwsStatus
  solution_id: number
  project_name: string | null
  road_code: string | null
}

export interface APIResponseIcwsIntersectionList {
  intersections: APIResponseIcwsIntersection[]
}

// ── Master data ──────────────────────────────────────────────────────────────

export interface IcwsMasterApproach {
  approach_id: string
  role: IcwsRole
  road_name: string
  lanes_in: number
  lanes_out: number
  lane_width_m: number
  centerline: IcwsLineString
  /** Admin GET/PUT /master only. */
  line_len_m?: number
}

export interface IcwsMasterRadar {
  radar_id: string
  /** The key a device sends with every object and heartbeat. */
  crossing_index: string
  approach_id: string
  lat: number
  lng: number
  facing: IcwsFacing
  /** Admin GET/PUT /master only: position along the centerline, metres from its outer end. */
  radar_m?: number
  /** Admin GET/PUT /master only: distance from the centerline, metres. */
  offset_m?: number
}

export interface IcwsMasterTurn {
  from: string
  to: string
  turn: IcwsTurn
}

/** GET /icws/v1/intersections/{id} and (admin, with derived values) /master. */
export interface APIResponseIcwsMaster {
  intersection_id: string
  name: string
  center: IcwsLatLng | null
  master_version: number
  approaches: IcwsMasterApproach[]
  radars: IcwsMasterRadar[]
  turns: IcwsMasterTurn[]
}

/** PUT /icws/v1/intersections/{id}/master response. */
export interface APIResponseIcwsMasterResult extends APIResponseIcwsMaster {
  warnings: string[]
}

export interface IcwsApproachInput {
  approach_id: string
  role: IcwsRole
  road_name: string
  lanes_in: number
  lanes_out: number
  lane_width_m?: number
  centerline: IcwsLineString
}

export interface IcwsRadarInput {
  radar_id: string
  approach_id: string
  lat: number
  lng: number
  facing?: IcwsFacing
  /** Optional: an existing radar keeps its own; a new one gets sha1(uuid+"-ICWS"). */
  crossing_index?: string
}

/** PUT /icws/v1/intersections/{id}/master body — replaces the whole set. */
export interface APIRequestIcwsMaster {
  approaches: IcwsApproachInput[]
  radars: IcwsRadarInput[]
  turns: IcwsMasterTurn[]
}

// ── Frames / passages / quality ──────────────────────────────────────────────

export interface APIRequestIcwsWindow {
  from?: string
  to?: string
}

export interface IcwsFrameObject {
  track_id: string
  lat: number
  lng: number
  heading_deg: number
  speed_kmh: number
  direction: IcwsDirection
  lane: number | null
  approach_id: string
  role: IcwsRole
  origin_approach_id: string
}

export interface IcwsFrame {
  ts: string
  objects: IcwsFrameObject[]
}

export interface APIResponseIcwsFrames {
  frames: IcwsFrame[]
}

export interface IcwsPassage {
  passage_id: number
  track_id: string
  origin_approach_id: string | null
  destination_approach_id: string | null
  turn: IcwsTurn | null
  entered_at: string
  exited_at: string
}

export interface APIResponseIcwsPassages {
  passages: IcwsPassage[]
}

export interface IcwsRadarQuality {
  radar_id: string
  crossing_index: string
  approach_id: string
  objects: number
  distance_objects: number
  latlng_objects: number
  hidden: number
  hidden_ratio: number
  status: 'ok' | 'fault' | null
  status_ts: string | null
  status_received_at: string | null
}

export interface APIResponseIcwsQuality {
  from: string
  to: string
  radars: IcwsRadarQuality[]
  frames: { received: number; expected: number; missing_ratio: number }
  passages: { closed: number; without_destination: number; without_destination_ratio: number }
  latency_ms: { p50: number; p95: number; max: number } | null
  last_error_at: string | null
  last_error_code: string | null
  last_error?: unknown
  master_version: number
  unknown_radar_objects: number
}

// ── Device API (gateways) ────────────────────────────────────────────────────

/** One vehicle: exactly one of distance_m, or lat + lng. */
export interface IcwsDeviceObject {
  track_id: string
  crossing_index: string
  distance_m?: number
  lat?: number
  lng?: number
  speed_kmh: number
  direction: IcwsDirection
  lane?: number
  distance_source?: 'measured' | 'estimated'
}

export interface APIRequestIcwsDeviceFrames {
  batch_id: string
  frames: { ts: string; objects: IcwsDeviceObject[] }[]
}

/** 202 (new) or 200 (a resend of a batch_id already received). */
export interface APIResponseIcwsDeviceFrames {
  batch_id: string
  accepted_frames: number
  received_at: string
}

export interface APIRequestIcwsHeartbeat {
  ts: string
  radars: { crossing_index: string; status: 'ok' | 'fault' }[]
}

/** Error body of every ICWS endpoint (spec §7). */
export interface IcwsErrorEnvelope {
  error: {
    code: string
    message: string
    details?: Record<string, unknown> | null
  }
}
