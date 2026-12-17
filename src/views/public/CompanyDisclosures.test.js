import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { publicResponse } from '../../mocks/public.js'
import { PUBLIC_FORBIDDEN } from '../../boundary.rules.js'
import { count, percent } from '../../utils/format.js'
import CompanyDisclosures from './CompanyDisclosures.vue'

const company = code => publicResponse('companies/' + code)[1]
const show = data => mount(CompanyDisclosures, { props: { data } })
const cells = (page, name) => page.get(`table[aria-label="${name}"]`).findAll('tr').map(tr => tr.findAll('th,td').map(c => c.text()))

it('비율·원·주를 표시하고 결측과 0을 구별한다', () => {
  expect([0.108483, 0, -0.025, null, undefined].map(v => percent(v))).toEqual(['10.8%', '0.0%', '-2.5%', '-', '-'])
  expect(percent(0.0851, 2)).toBe('8.51%')
  expect([count(18162721, '주'), count(0, '원'), count(null, '원')]).toEqual(['18,162,721주', '0원', '-'])
})

it('재무 비율을 재무표와 같은 기간으로 계산 방법과 함께 보인다', () => {
  const data = company('005930')
  data.ratios = [
    { period: '2026Q3', periodType: 'CUMULATIVE', roe: null, operatingMargin: 0.5078, debtRatio: 0.289 },
    { period: '2025Q3', periodType: 'CUMULATIVE', roe: null, operatingMargin: 0.9, debtRatio: null },
    { period: 'FY2025', periodType: 'FY', roe: 0.108483, operatingMargin: 0.130696, debtRatio: 0.299371 },
  ]
  const page = show(data)
  expect(cells(page, '재무 비율 표')).toEqual([
    ['항목', '2026년 1~3분기 누계', '2025년 사업연도'],
    ['ROE', '-', '10.8%'],
    ['영업이익률', '50.8%', '13.1%'],
    ['부채비율', '28.9%', '29.9%'],
  ])
  for (const text of ['영업이익 ÷ 매출', '부채 ÷ 자본', '평균 자본']) expect(page.text()).toContain(text)
})

it('배당을 기간별로 보이고 시세가 들어간 배당수익률은 빼며 수집하지 않은 전환사채를 없다고 하지 않는다', () => {
  const page = show(company('005930'))
  const rows = cells(page, '배당 표')
  expect(rows[0]).toEqual(['항목', '2026년 1~3분기 누계', '2025년 사업연도', '2024년 사업연도'])
  expect(rows.slice(1).map(r => r[0])).toEqual(['주당 배당금(보통주)', '배당금 총액', '배당성향'])
  expect(rows[1][1]).toBe('1,083원')
  expect(rows[3][1]).toBe('18.0%')
  expect(page.text()).not.toMatch(/수익률|7\.8%|전환사채/)
  expect(page.text()).toContain('회사채 미상환 잔액')
  expect(page.text()).toContain('최근 3년 안에 확인된 증자·감자 내역이 없습니다')
})

it('유형이 비어 있는 증자·감자는 어느 쪽인지 지어내지 않는다', () => {
  const rows = cells(show(company('105560')), '증자·감자 표')
  expect(rows[1]).toEqual(['2026-05-15', '-', '보통주', '18,162,721주', '-'])
  expect(rows[4]).toEqual(['2024-08-14', '유상증자(제3자배정)', '보통주', '10,662,721주', '48,500원'])
})

it('최대주주 변동은 최신 5건부터 보이고 누르면 모두 보인다', async () => {
  const page = show(company('105560'))
  expect(cells(page, '최대주주 변동 표').map(r => r[0])).toEqual(['날짜', '2026-09-15', '2026-08-15', '2026-07-15', '2026-06-15', '2026-05-15'])
  const button = page.findAll('button').find(b => b.text().includes('12건 모두 보기'))
  expect(button.attributes('aria-expanded')).toBe('false')
  await button.trigger('click')
  expect(button.attributes('aria-expanded')).toBe('true')
  expect(cells(page, '최대주주 변동 표')).toHaveLength(13)
  expect(page.text()).toContain('8.51%')
})

it('감사의견은 사업보고서 기준으로 보이고 계속기업 문구가 있으면 알린다', () => {
  const normal = show(company('005930')).text()
  for (const text of ['적정', '가람회계법인', '2025-12-31', '건설중인자산의 감가상각 개시 시점 평가', '확인된 문구 없음']) expect(normal).toContain(text)
  expect(show(company('196170')).text()).toContain('불확실성 문구 있음')
})

it('절이 없거나 찾지 못한 기업은 없음으로 단정하지 않는다', () => {
  for (const data of [company('0009K0'), { sources: [] }]) {
    const text = show(data).text()
    expect(text.match(/공시에서 확인하지 못했습니다/g).length).toBeGreaterThanOrEqual(2)
    expect(text).not.toMatch(/undefined|null|NaN/)
  }
})

it('공개 영역 금지 항목이 없다', () => {
  for (const code of ['005930', '105560', '196170', '0009K0']) {
    expect(PUBLIC_FORBIDDEN.filter(rule => rule.test(show(company(code)).text()))).toEqual([])
  }
})
