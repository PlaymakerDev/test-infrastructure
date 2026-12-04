import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { fn } from 'storybook/test'
import { TbFlame } from 'react-icons/tb'
import HeatmapChart, { HeatmapDataPoint, HeatmapPiece } from './HeatmapChart'

// ── Sample data ───────────────────────────────────────────────────────────────

const HOURS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`)
const DAYS = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์', 'อาทิตย์']

// ค่าจำลองแบบคงที่ (ไม่สุ่ม) ให้ภาพเหมือนเดิมทุกครั้งสำหรับ visual test
const sampleValue = (day: number, hour: number) =>
  Math.round(
    10 +
    180 * Math.exp(-((hour - 8) ** 2) / 6) +
    210 * Math.exp(-((hour - 17) ** 2) / 8) +
    ((day * 7 + hour * 3) % 23),
  )

const weekData: HeatmapDataPoint[] = DAYS.flatMap((y, day) =>
  HOURS.map((x, hour) => ({ x, y, value: sampleValue(day, hour) })),
)

// ช่วงสีเดียวกับตาราง matrix ของ traffic-volume
const volumePieces: HeatmapPiece[] = [
  { lte: 50, color: '#66AEFF', label: '≤ 50' },
  { gt: 50, lte: 80, color: '#22D3EE', label: '51–80' },
  { gt: 80, lte: 100, color: '#4ADE80', label: '81–100' },
  { gt: 100, lte: 200, color: '#F5A623', label: '101–200' },
  { gt: 200, color: '#FF6B6B', label: '> 200' },
]

// ── Meta ──────────────────────────────────────────────────────────────────────

const meta = {
  title: 'Components/Chart/HeatmapChart',
  component: HeatmapChart,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div style={{ background: '#0f172a', padding: 32, borderRadius: 12, minHeight: 420 }}>
        <Story />
      </div>
    ),
  ],
  args: {
    title: 'ปริมาณจราจรรายชั่วโมง',
    subtitle: 'ข้อมูล 7 วันล่าสุด',
    icon: <TbFlame size={20} />,
    xLabels: HOURS,
    yLabels: DAYS,
    data: weekData,
    tooltipUnit: 'คัน',
    onPeriodChange: fn(),
  },
} satisfies Meta<typeof HeatmapChart>

export default meta
type Story = StoryObj<typeof meta>

// ── Stories ───────────────────────────────────────────────────────────────────

/** ไล่สีต่อเนื่อง — ลากแถบสีด้านล่างเพื่อกรองช่วงค่าได้ */
export const Default: Story = {}

/** แบ่งสีเป็นช่วง — คลิก legend เพื่อซ่อน/แสดงแต่ละช่วง */
export const Piecewise: Story = {
  args: { pieces: volumePieces },
}

/** ข้อมูลถี่ — ปิดตัวเลขในช่อง */
export const NoValueLabel: Story = {
  args: { showValueLabel: false },
}

/** ช่องที่ยังไม่มีข้อมูล (ไม่ส่ง หรือ value = null) จะเว้นว่าง */
export const MissingData: Story = {
  args: {
    data: weekData.map((d) =>
      d.y === 'อาทิตย์' && d.x >= '12:00' ? { ...d, value: null } : d,
    ),
    periods: ['สัปดาห์นี้', 'สัปดาห์ก่อน'],
  },
}
