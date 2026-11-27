"use client"
import { useCallback, useMemo } from 'react'
import { useYourSpeedOverview } from '@/hooks/queries/your-speed'
import { YOUR_SPEED_FEATURED_POINT_ID } from '@/mock/your-speed'
import type { YourSpeedSummary } from '@/types/your-speed'
import {
  featuredFromPoint,
  mapPointFromPoint,
  rowFromPoint,
  type YourSpeedFeaturedView,
  type YourSpeedMapPoint,
  type YourSpeedOverallRow,
} from './view'

export interface YourSpeedOverallData {
  rows: YourSpeedOverallRow[]
  mapPoints: YourSpeedMapPoint[]
  summary: YourSpeedSummary | undefined
  featured: YourSpeedFeaturedView | null
  isLoading: boolean
  /** ข้อความ error ของตาราง (null = ปกติ) */
  error: string | null
  mapLoading: boolean
  mapError: string | null
  refetch: () => void
  detailHref: (id: number) => string
}

const EMPTY_ROWS: YourSpeedOverallRow[] = []

const detailHref = (id: number) => `/admin/your-speed/detail/${id}`

/** ข้อมูลทั้งหน้า overall (ตอนนี้เป็นข้อมูลจำลอง) */
export const useYourSpeedOverallData = (): YourSpeedOverallData => {
  const { data, isLoading, isError, refetch: refetchOverview } = useYourSpeedOverview()

  const rows = useMemo(() => data?.points.map(rowFromPoint) ?? EMPTY_ROWS, [data])
  const mapPoints = useMemo(() => data?.points.map(mapPointFromPoint) ?? [], [data])

  // ตู้ที่ยกมาแสดงทาง rail ซ้าย: จุดตัวอย่างตามแบบ
  const featured = useMemo<YourSpeedFeaturedView | null>(() => {
    const points = data?.points ?? []
    const point =
      points.find((p) => p.id === YOUR_SPEED_FEATURED_POINT_ID) ?? points.find((p) => p.connection === 'online') ?? points[0]
    return point ? featuredFromPoint(point) : null
  }, [data])

  const refetch = useCallback(() => {
    void refetchOverview()
  }, [refetchOverview])

  return {
    rows,
    mapPoints,
    summary: data?.summary,
    featured,
    isLoading,
    error: isError ? 'ไม่สามารถโหลดข้อมูล Your Speed ได้' : null,
    mapLoading: isLoading,
    mapError: isError ? 'ไม่สามารถโหลดข้อมูลแผนที่ได้' : null,
    refetch,
    detailHref,
  }
}
