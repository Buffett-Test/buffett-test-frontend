import { describe, expect, it } from 'vitest'
import { dateTime, monthDay, monthDayTime, period } from './format.js'

// 표기_격자_규칙 7절 #1(사용자 결정 2026-12-15): 모든 화면의 날짜는 숫자식, KST라 시간대는 붙이지 않는다
describe('날짜·시각 표기', () => {
  const asOf = '2026-12-19T09:00:00+09:00'

  it('긴 자리는 YYYY-MM-DD HH:mm', () => {
    expect(dateTime(asOf)).toBe('2026-12-19 09:00')
  })

  it('부제 줄은 MM-DD HH:mm, 고정 바는 MM-DD', () => {
    expect(monthDayTime(asOf)).toBe('12-19 09:00')
    expect(monthDay(asOf)).toBe('12-19')
  })

  it('값이 없으면 "-"', () => {
    expect(dateTime(null)).toBe('-')
    expect(monthDay(undefined)).toBe('-')
  })
})

// 표기_격자_규칙 2절·7절 #3: 당시 지표의 기간만 한글로
describe('기간 표기', () => {
  it('FY2025는 "2025년 사업연도"', () => {
    expect(period('FY2025')).toBe('2025년 사업연도')
  })

  it('누계·단독 구분이 없는 그 밖의 값은 응답 그대로, 없으면 "-"', () => {
    expect(period('2026Q3')).toBe('2026Q3')
    expect(period(null)).toBe('-')
  })
})
