"use client"
import React, { useMemo } from 'react'
import { Table } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { TbLink, TbUnlink, TbWifi, TbWifiOff } from 'react-icons/tb'
import DetailLinkText from '@/components/table/DetailLinkText'
import { ContractInfoCell, ProjectInfoIcon } from '@/components/modal'
import { SHOW_PROJECT_NAME } from '@/constants/featureFlags'
import { countDistinctProjects, projectKey } from '@/features/admin/traffic-volume/shared/utils/groupByBureau'
import type { YourSpeedOverallRow } from '../data/view'

interface Props {
  /** จุดติดตั้งที่ผ่านตัวกรอง/คำค้นแล้ว เรียงตาม สทช. → โครงการ → สายทาง */
  points: YourSpeedOverallRow[]
  onDetail: (point: YourSpeedOverallRow) => void
}

/** Outlined pill — the warranty / status / Solar Power cells, as Traffic Signal's. */
const Pill: React.FC<{ text: string; color: string; icon?: React.ReactNode }> = ({ text, color, icon }) => (
  <span
    className='inline-flex items-center gap-1 px-3 py-1 rounded-full fs-12 whitespace-nowrap'
    style={{ border: `1px solid ${color}`, color }}
  >
    {icon}
    {text}
  </span>
)

/** เลขที่สัญญา as every overall table shows it (ContractInfoCell). The mock's
 *  points have no project in the backend yet (`projectId` null): the same
 *  cell with its ⓘ grey — ContractInfoCell lights it for any contract, and it
 *  would open an empty Project Info. */
const ContractCell: React.FC<{ point: YourSpeedOverallRow }> = ({ point }) =>
  point.projectId != null ? (
    <ContractInfoCell
      contractNo={point.contractNo}
      budgetYear={point.budgetYear}
      projectId={point.projectId}
      roadId={point.roadId || null}
    />
  ) : (
    <span className='inline-flex items-center gap-1.5'>
      <span>{point.contractNo || (point.budgetYear ? `ปีงบประมาณ ${point.budgetYear}` : '-')}</span>
      <ProjectInfoIcon projectId={null} enabled={false} />
    </span>
  )

/** Single-table row — a bureau divider or an install point. `roadCodeSpan`
 *  merges consecutive rows of one road in the รหัสสายทาง column. */
type Row =
  | { kind: 'bureau'; id: string; bureau: string; count: number }
  | { kind: 'point'; id: string; point: YourSpeedOverallRow; roadCodeSpan: number }

/** The layout of Traffic Signal's table (user 2026-11-19: Your Speed's ordered and
 *  merged its cells its own way): bureau dividers, the road code merged down
 *  its install points, and every other cell — contract and warranty too —
 *  on each install point's own row. */
const buildRows = (points: YourSpeedOverallRow[]): Row[] => {
  const byBureau = new Map<string, YourSpeedOverallRow[]>()
  for (const point of points) {
    const list = byBureau.get(point.bureau) ?? []
    list.push(point)
    byBureau.set(point.bureau, list)
  }

  const rows: Row[] = []
  for (const [bureau, items] of byBureau) {
    // "โครงการ" counts contracts, not rows — install points share one.
    rows.push({ kind: 'bureau', id: `bureau-${bureau}`, bureau, count: countDistinctProjects(items, (r) => projectKey(r.projectId, r.contractNo)) })
    let i = 0
    while (i < items.length) {
      let span = 1
      while (i + span < items.length && items[i + span].roadCode === items[i].roadCode) span++
      for (let j = 0; j < span; j++) {
        rows.push({ kind: 'point', id: `point-${items[i + j].id}`, point: items[i + j], roadCodeSpan: j === 0 ? span : 0 })
      }
      i += span
    }
  }
  return rows
}

// Bureau-divider colSpan must match the number of VISIBLE columns.
const TOTAL_COLS = SHOW_PROJECT_NAME ? 9 : 8

const TableYourSpeed: React.FC<Props> = ({ points, onDetail }) => {
  const data = useMemo(() => buildRows(points), [points])

  // AntD leaves a stale `rowSpan` behind when a row keeps its rowKey but its
  // span changes across a filter toggle — merged cells then overlap. Remount
  // whenever the merged-row structure changes (as Traffic Signal's table).
  const tableKey = useMemo(
    () => data.map((row) => (row.kind === 'point' ? `${row.id}:${row.roadCodeSpan}` : row.id)).join('|'),
    [data],
  )

  const columns = useMemo<ColumnsType<Row>>(() => {
    const hiddenOnBureau = (row: Row) => (row.kind === 'bureau' ? { colSpan: 0 } : {})

    const all: ColumnsType<Row> = [
      {
        title: 'รหัสสายทาง',
        key: 'roadCode',
        className: 'col-road-code',
        width: 160,
        onCell: (row) =>
          row.kind === 'bureau'
            ? { colSpan: TOTAL_COLS, style: { background: '#2a2a2a', padding: '10px 16px' } }
            : { rowSpan: row.roadCodeSpan },
        render: (_, row) =>
          row.kind === 'bureau' ? (
            <div className='flex items-center gap-3'>
              <span className='text-white font-bold'>{row.bureau}</span>
              <span
                className='inline-flex items-center justify-center px-3 py-0.5 rounded-full fs-12'
                style={{ border: '1px solid #fff', color: '#fff' }}
              >
                {row.count} โครงการ
              </span>
            </div>
          ) : (
            <DetailLinkText onClick={() => onDetail(row.point)}>{row.point.roadCode}</DetailLinkText>
          ),
      },
      {
        title: 'ชื่อโครงการ',
        key: 'projectName',
        className: 'col-project-name',
        ellipsis: true,
        onCell: hiddenOnBureau,
        render: (_, row) =>
          row.kind === 'bureau' ? null : (
            <DetailLinkText onClick={() => onDetail(row.point)}>{row.point.projectName}</DetailLinkText>
          ),
      },
      {
        title: 'จุดติดตั้ง',
        key: 'installPoint',
        width: 280,
        onCell: hiddenOnBureau,
        render: (_, row) =>
          row.kind === 'bureau' ? null : (
            <DetailLinkText onClick={() => onDetail(row.point)}>{row.point.installPoint}</DetailLinkText>
          ),
      },
      {
        title: 'เลขที่สัญญา',
        key: 'contractNo',
        width: 180,
        onCell: hiddenOnBureau,
        render: (_, row) => (row.kind === 'bureau' ? null : <ContractCell point={row.point} />),
      },
      {
        title: 'การค้ำประกัน',
        key: 'warranty',
        width: 130,
        onCell: hiddenOnBureau,
        render: (_, row) =>
          row.kind === 'bureau' ? null : row.point.warranty === 'in-warranty' ? (
            <Pill text='ในค้ำ' color='#05F2DB' />
          ) : (
            <Pill text='หมดค้ำ' color='#979797' />
          ),
      },
      {
        title: 'Phase',
        key: 'phase',
        width: 90,
        onCell: hiddenOnBureau,
        // 0 = no legs configured; a literal "0" reads as a measurement — a dash, as Traffic Signal.
        render: (_, row) =>
          row.kind === 'bureau' ? null : <span className='text-white'>{row.point.phaseCount > 0 ? row.point.phaseCount : '-'}</span>,
      },
      {
        title: 'เรดาร์',
        key: 'radar',
        width: 90,
        onCell: hiddenOnBureau,
        render: (_, row) =>
          row.kind === 'bureau' ? null : <span className='text-white'>{row.point.radarCount > 0 ? row.point.radarCount : '-'}</span>,
      },
      {
        title: 'สถานะ',
        key: 'connection',
        width: 120,
        onCell: hiddenOnBureau,
        render: (_, row) =>
          row.kind === 'bureau' ? null : row.point.connection === 'online' ? (
            <Pill text='ออนไลน์' color='#66AEFF' icon={<TbWifi size={14} />} />
          ) : (
            <Pill text='ออฟไลน์' color='#E94C4C' icon={<TbWifiOff size={14} />} />
          ),
      },
      {
        title: 'สถานะ Solar Power',
        key: 'solar',
        width: 170,
        onCell: hiddenOnBureau,
        // null = แหล่งข้อมูลยังไม่ส่งสถานะโซลาร์ — ขีด ไม่เดาว่าไม่เชื่อมต่อ
        render: (_, row) =>
          row.kind === 'bureau' ? null : row.point.solar === null ? (
            <span className='text-white'>-</span>
          ) : row.point.solar === 'connected' ? (
            <Pill text='เชื่อมต่อ' color='#66AEFF' icon={<TbLink size={14} />} />
          ) : (
            <Pill text='ไม่เชื่อมต่อ' color='#E94C4C' icon={<TbUnlink size={14} />} />
          ),
      },
    ]

    // ชื่อโครงการ hidden behind the app-wide flag — flip SHOW_PROJECT_NAME to restore.
    return SHOW_PROJECT_NAME ? all : all.filter((col) => col.key !== 'projectName')
  }, [onDetail])

  return (
    <Table<Row>
      // antd's default empty text is English ("No data") — no global Thai locale.
      locale={{ emptyText: 'ไม่พบข้อมูล' }}
      key={tableKey}
      rowKey='id'
      columns={columns}
      dataSource={data}
      pagination={false}
      size='middle'
      // Stay inside the table on narrow viewports — Traffic Signal's width.
      scroll={{ x: 1400 }}
      // Yellow row dividers shared with bridge-lighting / traffic-signal
      // (`src/styles/antd.css`, `.bridge-projects-table`).
      className='bridge-projects-table'
      rowClassName={(row) => (row.kind === 'point' ? 'project-row' : '')}
    />
  )
}

export default React.memo(TableYourSpeed)
