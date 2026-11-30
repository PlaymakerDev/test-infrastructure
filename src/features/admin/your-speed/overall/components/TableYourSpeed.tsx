"use client"
import React, { useMemo } from 'react'
import { Table } from 'antd'
import type { ColumnsType } from 'antd/es/table'
import { TbLink, TbUnlink, TbWifi, TbWifiOff } from 'react-icons/tb'
import DetailLinkText from '@/components/table/DetailLinkText'
import { SHOW_PROJECT_NAME } from '@/constants/featureFlags'
import { countDistinctProjects, projectKey } from '@/features/admin/traffic-volume/shared/utils/groupByBureau'
import type { YourSpeedOverallRow } from '../data/view'
import { ContractCell, Pill } from '../components'

interface Props {
  points: YourSpeedOverallRow[]
  onDetail: (point: YourSpeedOverallRow) => void
}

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
        render: (_, row) => {
          if (row.kind === 'bureau') {
            return (
              <div className='flex items-center gap-3'>
                <h5>{row.bureau}</h5>
                <span
                  className='inline-flex items-center justify-center px-3 py-0.5 rounded-full fs-12'
                  style={{ border: '1px solid #fff', color: '#fff' }}
                >
                  {row.count} โครงการ
                </span>
              </div>
            )
          } else {
            return (
              <DetailLinkText
                onClick={() => onDetail(row.point)}
              >
                {row.point.roadCode}
              </DetailLinkText>
            )
          }
        }
      },
      {
        title: 'ชื่อโครงการ',
        key: 'projectName',
        className: 'col-project-name',
        ellipsis: true,
        onCell: hiddenOnBureau,
        render: (_, row) => {
          if (row.kind === 'bureau') {
            return null
          } else {
            return (
              <DetailLinkText
                onClick={() => onDetail(row.point)}
              >
                {row.point.projectName}
              </DetailLinkText>
            )
          }
        },
      },
      {
        title: 'จุดติดตั้ง',
        key: 'installPoint',
        width: 280,
        onCell: hiddenOnBureau,
        render: (_, row) => {
          if (row.kind === 'bureau') {
            return null
          } else {
            return (
              <DetailLinkText
                onClick={() => onDetail(row.point)}
              >
                {row.point.installPoint}
              </DetailLinkText>
            )
          }
        },
      },
      {
        title: 'เลขที่สัญญา',
        key: 'contractNo',
        width: 180,
        onCell: hiddenOnBureau,
        render: (_, row) => {
          if (row.kind === 'bureau') return
          return <ContractCell point={row.point} />
        },
      },
      {
        title: 'การค้ำประกัน',
        key: 'warranty',
        width: 130,
        onCell: hiddenOnBureau,
        render: (_, row) => {
          if (row.kind === 'bureau') return null
          return (
            <Pill
              text={row.point.warranty === 'in-warranty' ? 'ในค้ำ' : 'หมดค้ำ'}
              color={row.point.warranty === 'in-warranty' ? '#05F2DB' : '#979797'}
            />
          )
        },
      },
      {
        title: 'เรดาร์',
        key: 'radar',
        width: 90,
        onCell: hiddenOnBureau,
        render: (_, row) => {
          if (row.kind === 'bureau') return
          return row.point.radarCount > 0 ? row.point.radarCount : '-'
        },
      },
      {
        title: 'สถานะ',
        key: 'connection',
        width: 120,
        onCell: hiddenOnBureau,
        render: (_, row) => {
          if (row.kind === 'bureau') return
          return (
            <Pill
              text={row.point.connection === 'online' ? 'ออนไลน์' : 'ออฟไลน์'}
              color={row.point.connection === 'online' ? '#66AEFF' : '#E94C4C'}
              icon={row.point.connection === 'online' ?
                <TbWifi className='fs-14' /> :
                <TbWifiOff className='fs-14' />
              }
            />
          )
        }
      },
      {
        title: 'สถานะ Solar Power',
        key: 'solar',
        width: 170,
        onCell: hiddenOnBureau,
        render: (_, row) => {
          if (row.kind === 'bureau') return
          if (!row.point.solar) return '-'
          return (
            <Pill
              text={row.point.solar === 'connected' ? 'เชื่อมต่อ' : 'ไม่เชื่อมต่อ'}
              color={row.point.solar === 'connected' ? '#66AEFF' : '#E94C4C'}
              icon={row.point.solar === 'connected' ?
                <TbLink className='fs-14' /> :
                <TbUnlink className='fs-14' />
              }
            />
          )
        }
      },
    ]

    return SHOW_PROJECT_NAME ? all : all.filter((col) => col.key !== 'projectName')
  }, [onDetail])

  return (
    <Table<Row>
      key={tableKey}
      rowKey='id'
      columns={columns}
      dataSource={data}
      pagination={false}
      size='middle'
      scroll={{ x: 'max-content' }}
      className='bridge-projects-table'
      rowClassName={(row) => (row.kind === 'point' ? 'project-row' : '')}
      locale={{ emptyText: 'ไม่พบข้อมูล' }}
    />
  )
}

export default React.memo(TableYourSpeed)
