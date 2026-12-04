import { describe, expect, it } from 'vitest'
import {
  findPiece,
  interpolateColor,
  readableTextColor,
  resolveRange,
  toHeatmapCells,
} from './heatmapUtils'

describe('toHeatmapCells', () => {
  it('maps labels to grid indexes and keeps zero', () => {
    const cells = toHeatmapCells([{ x: 'b', y: 'd', value: 0 }], ['a', 'b'], ['c', 'd'])
    expect(cells.map((c) => c.value)).toEqual([[1, 1, 0]])
  })

  it('skips missing values and unknown labels', () => {
    const cells = toHeatmapCells(
      [
        { x: 'a', y: 'c', value: null },
        { x: 'zz', y: 'c', value: 1 },
        { x: 'a', y: 'zz', value: 1 },
        { x: 'a', y: 'c', value: NaN },
      ],
      ['a'],
      ['c'],
    )
    expect(cells).toEqual([])
  })
})

describe('resolveRange', () => {
  it('starts at 0 and ends at the data maximum', () => {
    expect(resolveRange([5, 20])).toEqual({ min: 0, max: 20 })
  })

  it('follows negative data and explicit bounds', () => {
    expect(resolveRange([-4, 2])).toEqual({ min: -4, max: 2 })
    expect(resolveRange([5], 1, 100)).toEqual({ min: 1, max: 100 })
  })

  it('never returns an empty range', () => {
    expect(resolveRange([])).toEqual({ min: 0, max: 1 })
    expect(resolveRange([0, 0])).toEqual({ min: 0, max: 1 })
  })
})

describe('cell colors', () => {
  it('interpolates across color stops and clamps', () => {
    const colors = ['#000000', '#808080', '#ffffff']
    expect(interpolateColor(colors, 0)).toBe('#000000')
    expect(interpolateColor(colors, 0.5)).toBe('#808080')
    expect(interpolateColor(colors, 2)).toBe('#ffffff')
  })

  it('finds the matching piece at its boundaries', () => {
    const pieces = [
      { lte: 50, color: 'low' },
      { gt: 50, color: 'high' },
    ]
    expect(findPiece(pieces, 50)?.color).toBe('low')
    expect(findPiece(pieces, 51)?.color).toBe('high')
  })

  it('picks a readable text color', () => {
    expect(readableTextColor('#FCD116')).toBe('#0d0d0d')
    expect(readableTextColor('#7a6717')).toBe('#ffffff')
    expect(readableTextColor('not-a-color')).toBe('#ffffff')
  })
})
