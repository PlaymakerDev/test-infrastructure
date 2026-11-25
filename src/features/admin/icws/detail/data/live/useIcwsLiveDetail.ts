"use client"
import { useIcwsIntersection, useIcwsIntersections, useIcwsPassages, useIcwsQuality } from '@/hooks/queries/icws'
import { useSolutionDetail } from '@/hooks/queries/manage/solution'
import type { IcwsTwinSource } from '../twin/useIcwsTwin'
import {
  headerFromLive,
  passageVolumes,
  summaryFromLive,
  type IcwsDetailHeader,
  type IcwsOverviewSummary,
  type IcwsTwinPoint,
} from '../view'
import { buildLiveLegs } from './legs'
import { icwsErrorMessage } from './validate'

/** ปริมาณรถบนการ์ด = การผ่านทางแยก 24 ชม.ล่าสุด (ช่วงยาวสุดที่ API รับ) */
const VOLUME_WINDOW_MIN = 24 * 60

export type IcwsLiveDetail =
  | { status: 'loading' }
  | { status: 'not-found' }
  | { status: 'error'; message: string }
  | {
      status: 'ready'
      header: IcwsDetailHeader
      point: IcwsTwinPoint
      summary: IcwsOverviewSummary
      source: IcwsTwinSource
      twinKey: string
      radarFaults: ReadonlySet<string>
    }

/** แท็บภาพรวมจาก API จริง — `solutionId` คือ id ใน route (solution ICWS ของ manage)
 *
 *  รายการทางแยก → หาแถวที่ `solution_id` ตรง → ข้อมูลหลัก (ขา/เรดาร์) + sta จาก manage +
 *  การผ่านทางแยก 24 ชม. (ปริมาณรถ) + คุณภาพข้อมูล (heartbeat เรดาร์) — frames ดึงใน digital twin */
export const useIcwsLiveDetail = (solutionId: number): IcwsLiveDetail => {
  const valid = Number.isInteger(solutionId) && solutionId > 0
  const list = useIcwsIntersections(valid)
  const item = list.data?.find((row) => row.solution_id === solutionId) ?? null
  const intersectionId = item?.intersection_id ?? null
  const master = useIcwsIntersection(intersectionId)
  // sta (กม.) อยู่ที่ solution ของ manage — ไม่มีก็แสดงแค่ชื่อทางแยก
  const solution = useSolutionDetail(item ? solutionId : null)
  const passages = useIcwsPassages(intersectionId, VOLUME_WINDOW_MIN)
  const quality = useIcwsQuality(intersectionId)

  if (!valid) return { status: 'not-found' }
  if (list.isError) return { status: 'error', message: icwsErrorMessage(list.error) }
  if (list.isPending) return { status: 'loading' }
  if (!item) return { status: 'not-found' }
  if (master.isError) return { status: 'error', message: icwsErrorMessage(master.error) }
  if (master.isPending) return { status: 'loading' }

  const center: [number, number] | null = item.center ? [item.center.lng, item.center.lat] : null
  const legs = buildLiveLegs(master.data, center)
  if (!legs) {
    return { status: 'error', message: 'ทางแยกนี้ยังไม่มีข้อมูลหลัก (เส้นกึ่งกลางของขาทางแยก) — วาดแผนที่ไม่ได้' }
  }

  return {
    status: 'ready',
    header: headerFromLive(item, legs.center, solution.data?.sta),
    point: { id: solutionId, coord: legs.center, approaches: legs.approaches },
    summary: summaryFromLive(passages.data ? passageVolumes(passages.data, legs.roleOf) : null),
    source: { kind: 'api', intersectionId: item.intersection_id, legs },
    twinKey: `${item.intersection_id}:${master.data.master_version}`,
    radarFaults: new Set((quality.data?.radars ?? []).filter((r) => r.status === 'fault').map((r) => r.radar_id)),
  }
}
