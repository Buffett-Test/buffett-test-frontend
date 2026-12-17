import { describe, expect, it } from 'vitest'
import { macroChange } from './macroChange.js'
import { publicResponse } from '../../mocks/public.js'

const monthly = values => values.map((value, i) => ({ period: '2026-' + String(i + 1).padStart(2, '0'), value }))
const item = (key, points) => ({ key, unit: key === 'USD_KRW' ? 'KRW_PER_USD' : 'RATIO', points })

describe('시장 흐름 변화량 (사용자 결정 2026-12-16)', () => {
  it('기준금리는 마지막으로 값이 바뀐 시점과 비교해 %p로 보인다', () => {
    expect(macroChange(item('BASE_RATE', monthly([0.03, 0.0275, 0.0275, 0.025, 0.025, 0.025]))))
      .toEqual({ direction: 'down', amount: '0.25%p', basis: '2026-04부터' })
    expect(macroChange(item('BASE_RATE', monthly([0.025, 0.0275]))))
      .toEqual({ direction: 'up', amount: '0.25%p', basis: '2026-02부터' })
  })

  it('기준금리가 1년 동안 그대로면 변동 없음이다', () => {
    expect(macroChange(item('BASE_RATE', monthly([0.025, 0.025, 0.025]))))
      .toEqual({ direction: 'flat', amount: null, basis: '최근 1년' })
  })

  it('국고채 3년 금리는 7일 전 이전의 마지막 관측과 비교해 %p로 보인다', () => {
    const points = [
      { period: '2026-12-01', value: 0.03 },
      { period: '2026-12-04', value: 0.0291 }, // 12-11의 7일 전 이하 마지막 값
      { period: '2026-12-08', value: 0.0280 },
      { period: '2026-12-11', value: 0.0296 },
    ]
    expect(macroChange(item('KTB_3Y', points))).toEqual({ direction: 'up', amount: '0.05%p', basis: '전주 대비' })
  })

  it('원/달러 환율은 주간 변화율(%)로 보인다', () => {
    const points = [{ period: '2026-12-04', value: 1400 }, { period: '2026-12-11', value: 1386 }]
    expect(macroChange(item('USD_KRW', points))).toEqual({ direction: 'down', amount: '1.0%', basis: '전주 대비' })
  })

  it('소비자물가는 전월, GDP는 전분기와 비교한다', () => {
    expect(macroChange(item('CPI', monthly([0.02, 0.021]))))
      .toEqual({ direction: 'up', amount: '0.1%p', basis: '전월 대비' })
    expect(macroChange(item('GDP_QOQ', [{ period: '2026Q2', value: 0 }, { period: '2026Q3', value: 0.006 }])))
      .toEqual({ direction: 'up', amount: '0.6%p', basis: '전분기 대비' })
    expect(macroChange(item('CPI', monthly([0.021, 0.021]))))
      .toEqual({ direction: 'flat', amount: null, basis: '전월 대비' })
  })

  it('비교할 값이 없거나 결측이면 변화량을 만들지 않는다', () => {
    expect(macroChange(item('CPI', monthly([0.02])))).toBeNull()
    expect(macroChange(item('CPI', []))).toBeNull()
    expect(macroChange(item('USD_KRW', [{ period: '2026-12-08', value: 1400 }, { period: '2026-12-11', value: 1386 }]))).toBeNull()
    expect(macroChange(item('CPI', [{ period: '2026-01', value: null }, { period: '2026-02', value: 0.02 }]))).toBeNull()
    expect(macroChange(item('UNKNOWN', monthly([0.01, 0.02])))).toBeNull()
  })

  it('중간 결측은 건너뛰되 비교 대상이 결측이면 만들지 않는다', () => {
    expect(macroChange(item('BASE_RATE', monthly([0.0275, null, 0.025, 0.025]))))
      .toEqual({ direction: 'down', amount: '0.25%p', basis: '2026-03부터' })
    expect(macroChange(item('CPI', monthly([0.02, null, 0.021])))).toBeNull()
    expect(macroChange(item('CPI', monthly([0.02, 0.021, null]))))
      .toEqual({ direction: 'up', amount: '0.1%p', basis: '전월 대비' })
  })

  it('부동소수 오차로 0을 오르내림으로 보지 않는다', () => {
    expect(macroChange(item('CPI', monthly([0.1 + 0.2, 0.3])))).toEqual({ direction: 'flat', amount: null, basis: '전월 대비' })
  })

  it('합성 응답의 다섯 지표 모두 변화량을 만든다', () => {
    const [, data] = publicResponse('macro')
    for (const series of data.series) expect(macroChange(series), series.key).not.toBeNull()
  })
})

describe('지난 지면의 변화량(사용자 결정 2026-12-17)', async () => {
  const { macroChangeAsOf } = await import('./macroChange.js')
  it('그날까지의 관측만으로 같은 규칙을 쓰고, 기준금리 변동 없음의 기준은 남은 첫 관측부터', () => {
    const base = item('BASE_RATE', monthly([0.03, 0.03, 0.0275, 0.0275]))
    expect(macroChangeAsOf(base, '2026-02-15')).toEqual({ direction: 'flat', amount: null, basis: '2026-01부터' })
    expect(macroChangeAsOf(base, '2026-04-02')).toEqual({ direction: 'down', amount: '0.25%p', basis: '2026-03부터' })
    expect(macroChangeAsOf(base, '2025-12-31')).toBe(null)
    expect(macroChangeAsOf(base, null)).toEqual(macroChange(base))
  })
})
