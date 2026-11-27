"use client"
import React, { useCallback, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Alert, Button, Input, Skeleton } from 'antd'
import { TbSearch } from 'react-icons/tb'
import SearchBar, { type FilterConfig, type FilterStats, type ViewMode } from '@/components/searchable/SearchBar'
import ProjectCardGrid, { type ProjectCardItem } from '@/components/table/ProjectCardGrid'
import ExportFileModal from '@/components/export/ExportFileModal'
import { hideProjectNameColumns } from '@/constants/featureFlags'
import { matchesSearchTerm } from '@/utils/searchMatch'
import { useYourSpeedOverallData } from '../data/useYourSpeedOverallData'
import type { YourSpeedOverallRow } from '../data/view'
import LocationYourSpeed from './sections/overall/LocationYourSpeed'
import TableYourSpeed from './TableYourSpeed'

// ตัวกรอง 5 ตัว สีเดียวกับเมนู overall อื่น (cctv, crosswalk, traffic-lighting …)
const YOUR_SPEED_FILTERS: FilterConfig[] = [
  { key: 'all', label: 'ทั้งหมด', colorPrimary: '#FCD116', colorTextLightSolid: '#212121', badgeActiveClass: 'bg-[#8a7000] text-white', badgeIdleClass: 'bg-[#FCD116]/20 text-[#FCD116]' },
  { key: 'online', label: 'ออนไลน์', colorPrimary: '#66AEFF', colorTextLightSolid: '#212121', badgeActiveClass: 'bg-[#1B3F8B] text-white', badgeIdleClass: 'bg-[#66AEFF]/20 text-[#66AEFF]' },
  { key: 'offline', label: 'ออฟไลน์', colorPrimary: '#E94C4C', colorTextLightSolid: '#ffffff', badgeActiveClass: 'bg-red-800 text-white', badgeIdleClass: 'bg-red-500/20 text-red-400' },
  { key: 'in-warranty', label: 'ในค้ำ', colorPrimary: '#05F2DB', colorTextLightSolid: '#212121', badgeActiveClass: 'bg-[#016f64] text-white', badgeIdleClass: 'bg-[#05F2DB]/20 text-[#05F2DB]' },
  { key: 'expired', label: 'หมดค้ำ', colorPrimary: '#979797', colorTextLightSolid: '#212121', badgeActiveClass: 'bg-[#4a4a4a] text-white', badgeIdleClass: 'bg-[#979797]/20 text-[#979797]' },
]

const EXPORT_FILENAME = 'YourSpeed_Overview_Report'
const EXPORT_TITLE = 'รายงานสรุปภาพรวมระบบแสดงความเร็วยานพาหนะ (Your Speed Overview)'

// คอลัมน์ export = คอลัมน์เดียวกับตารางบนจอ เรียงเหมือนกัน + ลำดับ/หน่วยงานนำหน้า
// (export แบนแถวหัวหน่วยงานของตารางลงมาเป็นคอลัมน์) — `width` = ตัวอักษรใน Excel,
// `widthPct` = % ความกว้างตาราง PDF (รวม 100)
const YOUR_SPEED_EXPORT_COLUMNS: {
  header: string
  width: number
  widthPct: number
  align?: 'left' | 'center' | 'right'
  value: (row: YourSpeedOverallRow, index: number) => string | number
}[] = [
    { header: 'ลำดับ', width: 7, widthPct: 5, value: (_r, i) => i + 1 },
    { header: 'หน่วยงาน', width: 18, widthPct: 11, value: (r) => r.bureau || '-' },
    { header: 'รหัสสายทาง', width: 13, widthPct: 8, value: (r) => r.roadCode || '-' },
    { header: 'ชื่อโครงการ', width: 40, widthPct: 21, align: 'left', value: (r) => r.projectName || '-' },
    { header: 'จุดติดตั้ง', width: 32, widthPct: 15, align: 'left', value: (r) => r.installPoint || '-' },
    // Same fallback as the on-screen cell (contract → budget year), as Traffic Signal's export.
    { header: 'เลขที่สัญญา', width: 20, widthPct: 11, value: (r) => r.contractNo || (r.budgetYear ? `ปีงบประมาณ ${r.budgetYear}` : '-') },
    { header: 'การค้ำประกัน', width: 13, widthPct: 7, value: (r) => (r.warranty === 'in-warranty' ? 'ในค้ำ' : 'หมดค้ำ') },
    { header: 'Phase', width: 8, widthPct: 5, value: (r) => (r.phaseCount > 0 ? r.phaseCount : '-') },
    { header: 'เรดาร์', width: 8, widthPct: 5, value: (r) => (r.radarCount > 0 ? r.radarCount : '-') },
    { header: 'สถานะ', width: 12, widthPct: 6, value: (r) => (r.connection === 'online' ? 'ออนไลน์' : 'ออฟไลน์') },
    { header: 'สถานะ Solar Power', width: 18, widthPct: 6, value: (r) => (r.solar === null ? '-' : r.solar === 'connected' ? 'เชื่อมต่อ' : 'ไม่เชื่อมต่อ') },
  ]

const matchesFilter = (point: YourSpeedOverallRow, filter: string): boolean => {
  switch (filter) {
    case 'online':
    case 'offline':
      return point.connection === filter
    case 'in-warranty':
    case 'expired':
      return point.warranty === filter
    default:
      return true
  }
}

const OverallSection: React.FC = () => {
  const router = useRouter()
  const { rows: points, isLoading, error, refetch, detailHref } = useYourSpeedOverallData()
  const [activeFilter, setActiveFilter] = useState('all')
  const [viewMode, setViewMode] = useState<ViewMode>('TABLE')
  const [exportOpen, setExportOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const goToDetail = useCallback((point: YourSpeedOverallRow) => router.push(detailHref(point.id)), [router, detailHref])

  // ค้นหาก่อน แล้วค่อยกรองสถานะ — ตัวเลขบนชิปจึงนับตามคำค้น (เหมือนเมนูอื่น)
  const searched = useMemo(
    () =>
      points.filter((p) =>
        matchesSearchTerm(searchQuery, {
          codes: [p.roadCode, p.installPoint],
          text: [p.bureau, p.province, p.roadName, p.projectName, p.contractNo],
        }),
      ),
    [points, searchQuery],
  )

  const filterStats: FilterStats = useMemo(
    () => ({
      all: searched.length,
      online: searched.filter((p) => p.connection === 'online').length,
      offline: searched.filter((p) => p.connection === 'offline').length,
      'in-warranty': searched.filter((p) => p.warranty === 'in-warranty').length,
      expired: searched.filter((p) => p.warranty === 'expired').length,
    }),
    [searched],
  )

  const displayed = useMemo(
    () => (activeFilter === 'all' ? searched : searched.filter((p) => matchesFilter(p, activeFilter))),
    [searched, activeFilter],
  )

  const exportFilterNote = useMemo(() => {
    const parts: string[] = []
    if (activeFilter !== 'all') {
      const label = YOUR_SPEED_FILTERS.find((f) => f.key === activeFilter)?.label
      if (label) parts.push(`สถานะ ${label}`)
    }
    const q = searchQuery.trim()
    if (q) parts.push(`ค้นหา "${q}"`)
    return parts.length > 0 ? parts.join(' · ') : undefined
  }, [activeFilter, searchQuery])

  const cardItems = useMemo<ProjectCardItem[]>(
    () =>
      displayed.map((p) => ({
        key: String(p.id),
        roadId: p.roadId,
        projectId: p.projectId,
        roadCode: p.roadCode,
        projectName: p.projectName,
        installPoint: p.installPoint,
        contractNo: p.contractNo,
        budgetYear: p.budgetYear,
        isWarranty: p.warranty === 'in-warranty',
        bureau: p.bureau,
        // หนึ่งการ์ด = หนึ่งจุดติดตั้ง — ตัวนับทั้งสามใช้หน่วยเดียวกัน
        total: 1,
        online: p.connection === 'online' ? 1 : 0,
        offline: p.connection === 'offline' ? 1 : 0,
        onDetail: () => goToDetail(p),
      })),
    [displayed, goToDetail],
  )

  const renderDisplayMode = useMemo(() => {
    switch (viewMode) {
      case 'GRID':
        return <ProjectCardGrid items={cardItems} totalLabel='จุดติดตั้ง' />
      case 'TABLE':
        return <TableYourSpeed points={displayed} onDetail={goToDetail} />
      default:
        return null
    }
  }, [cardItems, displayed, goToDetail, viewMode])

  const renderContent = useMemo(() => {
    if (isLoading) return <Skeleton loading={isLoading} active paragraph={{ rows: 10 }} />
    if (error) {
      return (
        <Alert
          type='error'
          showIcon
          // AntD 6: `message` → `title` (the old name logs a deprecation error)
          title={error}
          action={<Button size='small' onClick={refetch}>ลองใหม่</Button>}
        />
      )
    }
    return renderDisplayMode
  }, [error, isLoading, renderDisplayMode, refetch])

  return (
    <>
      <section>
        <LocationYourSpeed />
      </section>

      <div className='mt-4'>
        <SearchBar
          filters={YOUR_SPEED_FILTERS}
          stats={filterStats}
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
          defaultViewMode={viewMode}
          onViewModeChange={setViewMode}
          onExport={() => setExportOpen(true)}
          formSearch={
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder='ค้นหาหน่วยงาน สายทาง หรือชื่อโครงการ...'
              className='rounded-lg app-search-input'
              suffix={<TbSearch className='text-(--yellow)' />}
              size='large'
              allowClear
            />
          }
        />
      </div>

      {/* นำออกเอกสาร — ส่งออกแถวที่ตารางแสดงอยู่ตอนนี้ (ตามตัวกรอง + คำค้น) */}
      <ExportFileModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        count={displayed.length}
        onExportPdf={async () => {
          const { exportTablePdf } = await import('@/utils/export/pdf')
          await exportTablePdf({
            filenameBase: EXPORT_FILENAME,
            title: EXPORT_TITLE,
            filterNote: exportFilterNote,
            columns: hideProjectNameColumns(YOUR_SPEED_EXPORT_COLUMNS).map(({ header, widthPct, align, value }) => ({ header, widthPct, align, value })),
            rows: displayed,
          })
        }}
        onExportExcel={async () => {
          const { exportExcel } = await import('@/utils/export/excel')
          exportExcel({
            filenameBase: EXPORT_FILENAME,
            sheetName: 'Your Speed Overview',
            title: EXPORT_TITLE,
            filterNote: exportFilterNote,
            columns: hideProjectNameColumns(YOUR_SPEED_EXPORT_COLUMNS).map(({ header, width, value }) => ({ header, width, value })),
            rows: displayed,
          })
        }}
      />

      <section className='mt-4'>
        {renderContent}
      </section>
    </>
  )
}

export default React.memo(OverallSection)
