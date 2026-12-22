import { describe, expect, it } from 'vitest'
import { asOf, boardDays, longDate, scaleMarks, startOf } from './macroTime.js'

describe('시장 흐름 날짜 계산(그날의 지표판, 사용자 결정 2026-12-17)', () => {
  it('관측 시점의 시작일: 일별은 그날, 월별은 1일, 분기는 첫 달 1일', () => {
    expect(startOf('2026-10-15')).toBe('2026-10-15')
    expect(startOf('2026-10')).toBe('2026-10-01')
    expect(startOf('2026Q3')).toBe('2026-07-01')
    expect(startOf('FY2025')).toBe(null)
  })

  it('그날 기준 값: 시작일이 그날 이하인 마지막 관측(결측 제외), 없으면 -1', () => {
    const points = [{ period: '2026-09', value: 1 }, { period: '2026-10', value: null }, { period: '2026-11', value: 3 }]
    expect(asOf(points, '2026-10-20')).toBe(0)
    expect(asOf(points, '2026-11-01')).toBe(2)
    expect(asOf(points, '2026-08-31')).toBe(-1)
  })

  it('지면 날짜는 모든 지표에 값이 생긴 날부터, 각 관측 시작일을 모아 오래된 것부터', () => {
    const series = [
      { points: [{ period: '2026-09', value: 1 }, { period: '2026-10', value: 2 }, { period: '2026-11', value: 3 }] },
      { points: [{ period: '2026-08-20', value: 1 }, { period: '2026-09-03', value: 2 }, { period: '2026-10-15', value: 3 }] },
      { points: [] },
    ]
    expect(boardDays(series)).toEqual(['2026-09-01', '2026-09-03', '2026-10-01', '2026-10-15', '2026-11-01'])
  })

  it('월 눈금 사이에만 짧은 눈금을 두 개씩 등간격으로 둔다', () => {
    // 2025-12-29 월 · 30 화 · 2026-01-01 목 · 02 금 · 05 월 · 06 화 · 02-02 월
    const days = ['2025-12-29', '2025-12-30', '2026-01-01', '2026-01-02', '2026-01-05', '2026-01-06', '2026-02-02']
    expect(scaleMarks(days)).toEqual([
      { at: 2, label: '2026년', quarter: true },
      { at: 2 + 4 / 3, label: null, quarter: false },
      { at: 2 + 8 / 3, label: null, quarter: false },
      { at: 6, label: '2월', quarter: false },
    ])
    expect(scaleMarks(['2026-04-01', '2026-04-02'])).toEqual([{ at: 0, label: '4월', quarter: true }])
    expect(scaleMarks([])).toEqual([])
  })

  it('지면 날짜 표기', () => {
    expect(longDate('2026-04-05')).toBe('2026년 4월 5일')
  })
})
