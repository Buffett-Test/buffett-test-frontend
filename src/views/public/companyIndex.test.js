import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { groupCompanies, initial } from './companyIndex.js'
import CompanyFigures from './CompanyFigures.vue'
import CompanyIndex from './CompanyIndex.vue'
import HolderShare from './HolderShare.vue'

const company = (name, market, stockCode) => ({ name, market, stockCode })
const companies = [
  company('BNK금융지주', 'KOSPI', '138930'), company('가온', 'KOSPI', '000001'), company('까치', 'KOSPI', '000002'),
  company('쌍용', 'KOSPI', '000003'), company('3S', 'KOSDAQ', '060310'), company('iM', 'KOSDAQ', '000004'), company('나래', 'KOSDAQ', '000005'),
]

it('첫소리로 묶고 된소리는 예사소리에, 영문은 A–Z, 그 밖은 #에 넣는다', () => {
  expect(['가온', '까치', '똘똘', '빵', '쌍용', '짜임', '하이브', 'SK', 'iM금융지주', '3S', '', null].map(initial))
    .toEqual(['ㄱ', 'ㄱ', 'ㄷ', 'ㅂ', 'ㅅ', 'ㅈ', 'ㅎ', 'A–Z', 'A–Z', '#', '#', '#'])
})

it('응답의 시장 → 기업명 순서를 바꾸지 않고 빠뜨리지 않는다', () => {
  const groups = groupCompanies(companies)
  expect(groups.map(g => [g.market, g.letters.map(l => l.letter)])).toEqual([['KOSPI', ['A–Z', 'ㄱ', 'ㅅ']], ['KOSDAQ', ['#', 'A–Z', 'ㄴ']]])
  expect(groups.flatMap(g => g.letters.flatMap(l => l.companies))).toEqual(companies)
})

const open = (list = companies, scope = '') => mount(CompanyIndex, { props: { companies: list, scope }, global: { stubs: { RouterLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } } })
const names = page => page.findAll('a').map(a => a.text().replace(/\d{6}$/, ''))
const press = (page, letter) => page.get('[aria-label="첫소리"]').findAll('button').find(b => b.text() === letter).trigger('click')
const pressed = page => page.findAll('[aria-pressed=true]').map(b => b.text())

it('첫소리를 고르면 두 시장에서 그 글자의 기업만 남고 전체로 되돌린다', async () => {
  const page = open()
  expect(page.findAll('[aria-label="첫소리"] button').map(b => b.text())).toEqual(['전체', '#', 'A–Z', 'ㄱ', 'ㄴ', 'ㅅ'])
  expect(pressed(page)).toEqual(['전체'])
  await press(page, 'ㄱ')
  expect(names(page)).toEqual(['가온', '까치'])
  expect(pressed(page)).toEqual(['ㄱ'])
  expect(page.get('[role=status]').text()).toBe('ㄱ 2개 기업')
  await press(page, 'A–Z')
  expect(names(page)).toEqual(['BNK금융지주', 'iM'])
  expect(page.findAll('h2').map(h => h.text())).toEqual(['코스피', '코스닥'])
  await press(page, '전체')
  expect(names(page)).toEqual(companies.map(c => c.name))
})

it('검색이나 시장을 바꿔 고른 글자가 없어지면 남은 기업을 숨기지 않는다', async () => {
  const page = open()
  await press(page, 'ㄱ')
  await page.setProps({ companies: companies.filter(c => c.market === 'KOSDAQ'), scope: '코스닥' })
  expect(names(page)).toEqual(['3S', 'iM', '나래'])
  expect(pressed(page)).toEqual(['전체'])
  expect(page.get('[role=status]').text()).toBe('코스닥 3개 기업')
  await page.setProps({ companies: [] })
  expect(page.get('[role=status]').text()).toBe('코스닥 0개 기업')
  expect(page.find('button').exists()).toBe(false)
  expect(page.text()).toContain('검색 결과가 없습니다')
})

it('첫 화면 숫자는 최근 기간과 함께 보이고 결측·음수를 지어내지 않는다', () => {
  const page = mount(CompanyFigures, { props: { data: { coreFinancials: { rows: [
    { period: '2026Q3', periodType: 'CUMULATIVE', revenue: null, operatingIncome: -774400000000, netIncomeControlling: 5640000000000 },
  ] } } } })
  expect(page.text()).toContain('2026년 1~3분기 누계')
  expect(page.findAll('dd').map(d => d.text())).toEqual(['-', '-7,744.0억원', '5.6조원'])
  expect(mount(CompanyFigures, { props: { data: { coreFinancials: { rows: [] } } } }).text()).toBe('')
})

it('지분 막대는 전체 100%에 대한 폭이고 특수관계인 몫은 본인 지분을 뺀다', () => {
  const widths = props => mount(HolderShare, { props }).findAll('[data-part=share]').map(i => Number.parseFloat(i.element.style.width))
  expect(widths({ ratio: 0.0851, withRelated: 0.1969 })).toEqual([8.51, expect.closeTo(11.18)])
  expect(widths({ ratio: 0.0918, withRelated: null })).toEqual([9.18])
  expect(widths({ ratio: 0.3, withRelated: 0.2 })).toEqual([30])
  expect(widths({ ratio: null, withRelated: null })).toEqual([])
})
