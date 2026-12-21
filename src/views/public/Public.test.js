import { mount, flushPromises } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import App from '../../App.vue'
import router from '../../router.js'
import { FOOTER, PUBLIC_FORBIDDEN } from '../../boundary.rules.js'
import { amount, macroValue, publicPeriod } from '../../utils/format.js'
import { publicResponse } from '../../mocks/public.js'
import { macroChange } from './macroChange.js'

let page
afterEach(() => {
  page?.unmount()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function visit(path, data, status = 200) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status, ok: status === 200, json: async () => data }))
  await router.push(path)
  page = mount(App, { global: { plugins: [router] } })
  await flushPromises()
  expect(page.text()).toContain(FOOTER.publicSources)
  expect(page.text().replace(/\s+/g, ' ')).toContain(FOOTER.notice)
  expect(page.find('[href^="/r/"]').exists()).toBe(false)
  expect(PUBLIC_FORBIDDEN.filter(rule => rule.test(page.text()))).toEqual([])
  expect(page.text()).not.toContain(FOOTER.share)
  expect(page.text()).not.toContain('AI가')
}

it.each([
  ['/market', { series: [] }, '아직 발표된 값이 없습니다'],
  ['/companies', { companies: [] }, '검색 결과가 없습니다'],
])('%s 자료가 없는 응답도 고지와 함께 안내한다', async (path, data, message) => {
  await visit(path, data)
  expect(page.text()).toContain(message)
})

it.each(['/companies', '/companies/005930'])('%s 오류에도 공개 고지와 출처가 남는다', async path => {
  await visit(path, {}, 500)
  expect(page.get('[role=alert]').text()).toContain('데이터를 불러오지 못했습니다')
})

it('금액과 지표를 단위별로 반올림하고 결측과 0을 구별한다', () => {
  expect([1234567000000,500626123000000,52340000000,-159500000000000,0,null].map(amount))
    .toEqual(['1.2조원','500.6조원','523.4억원','-159.5조원','0.0억원','-'])
  expect(macroValue(0.025,'RATIO')).toBe('2.5%')
  expect(macroValue(1385.2,'KRW_PER_USD')).toBe('1,385.2원')
  expect(publicPeriod('2026Q3')).toBe('2026년 3분기')
  expect(publicPeriod('2026Q3','QUARTER')).toBe('2026년 3분기 단독')
  expect(publicPeriod('FY2025','FY')).toBe('2025년 사업연도')
})

it('소개에서 두 화면으로 이동할 수 있다', async () => {
  await visit('/')
  expect(page.text()).toContain('코스닥 150')
  expect(page.findAll('main a[href="/market"]')).toHaveLength(1)
  expect(page.get('.pulse-head[href="/market"]').text()).toContain('시장 흐름')
  expect(page.get('.destinations .pulse-head[href="/companies"]').text()).toContain('기업 목록')
  // 둘러보기·지표 한 줄은 공개 API만 부른다(사용자 결정 2026-12-16, 설계 §3)
  expect(fetch.mock.calls.every(([url]) => url.startsWith('/api/data/v1/public/'))).toBe(true)
})

it('관측 시점이 한 개뿐이면 추이를 만들지 않고 발표 전 지표와 최근 수집 시각을 구별한다', async () => {
  await visit('/market', { series: [
    {key:'BASE_RATE',name:'기준금리',unit:'RATIO',points:[{value:0.09},{value:0.025,period:'2026-11'}], fetchedAt:'2026-12-12T22:02:05+09:00'},
    {key:'CPI',name:'물가',points:[], fetchedAt:'2026-12-11T22:02:05+09:00'}
  ] })
  expect(fetch.mock.calls[0][0]).toBe('/api/data/v1/public/macro')
  for (const value of ['2.5%', '2026-11','아직 발표된 값이 없습니다','2026-12-12 22:02']) expect(page.text()).toContain(value)
  expect(page.text()).not.toContain('9.0%')
  expect(page.find('[role=slider]').exists()).toBe(false)
  expect(page.get('[href="https://ecos.bok.or.kr/"]').attributes('rel')).toContain('noreferrer')
})

it.each([
  ['/', '버핏 테스트', false], ['/market', '시장 흐름', true], ['/companies', '기업', true],
])('%s 제목 %s: 제호형(원래 제목 글꼴 SemiBold)은 소개·시장 흐름·기업(사용자 결정 2026-12-16)', async (path, title, masthead) => {
  await visit(path, path === '/market' ? publicResponse('macro')[1] : publicResponse('companies')[1])
  expect(page.get('h1').text()).toBe(title)
  expect(page.get('h1').classes('masthead')).toBe(masthead)
})

it('시장 흐름은 공개 API 하나로 다섯 추이와 최신값을 표시한다', async () => {
  const [, data] = publicResponse('macro')
  await visit('/market', data)
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fetch.mock.calls[0][0]).toBe('/api/data/v1/public/macro')
  const plots = page.findAll('[role=slider]')
  expect(plots).toHaveLength(5)
  data.series.forEach((item, i) => {
    const last = item.points.at(-1)
    expect(plots[i].attributes('aria-label')).toContain(item.name)
    expect(plots[i].attributes('aria-valuetext')).toBe(publicPeriod(last.period) + ' · ' + macroValue(last.value, item.unit))
    expect(page.text()).toContain(macroValue(last.value, item.unit))
  })
  expect(page.text()).toContain('최근 1년')
  expect(page.text()).not.toContain(' ~ ')
  expect(plots[4].findAll('[data-part="zero"]')).toHaveLength(1)
})

it('지표마다 변화량을 화살표·상승/하락 글자와 함께 보이고 방향을 색 토큰으로 나눈다', async () => {
  const [, data] = publicResponse('macro')
  await visit('/market', data)
  const changes = page.findAll('[data-part=change]')
  expect(changes).toHaveLength(5)
  data.series.forEach((item, i) => {
    const change = macroChange(item)
    const word = { up: '상승', down: '하락', flat: '변동 없음' }[change.direction]
    expect(changes[i].attributes('data-direction')).toBe(change.direction)
    expect(changes[i].text()).toContain(word)
    if (change.amount) expect(changes[i].text()).toContain(change.amount)
    expect(changes[i].text()).toContain(change.basis)
  })
  expect(changes[0].text().replace(/\s+/g, ' ')).toBe('0.25%p 하락 2026-08부터')
  // 큰 값과 같은 줄(머리 줄) 안에 있다
  expect(changes[0].element.parentElement.querySelector('strong').textContent).toBe('2.5%')
  expect(changes[0].find('svg').attributes('aria-hidden')).toBe('true')
})

it('변화량을 만들 수 없는 지표는 변화 줄을 두지 않는다', async () => {
  await visit('/market', { series: [{ key:'CPI', name:'소비자물가 상승률', unit:'RATIO', points:[{period:'2026-11',value:0.021}] }] })
  expect(page.text()).toContain('2.1%')
  expect(page.find('[data-part=change]').exists()).toBe(false)
})

it('세로축에 높은 값부터 낮은 값 순으로 표시하고 막대의 0 기준을 포함한다', async () => {
  await visit('/market', publicResponse('macro')[1])
  const axes = page.findAll('[data-part=y-axis]')
  expect(axes).toHaveLength(5)
  const ticks = i => axes[i].findAll('[data-part=tick]').map(t => t.text())
  expect(ticks(0)).toEqual(['3.3%', '2.5%'])
  expect(ticks(2)).toEqual(['1,385.2원', '1,332.2원'])
  expect(ticks(3)).toEqual(['2.4%', '0.0%'])
  expect(ticks(4)).toEqual(['0.6%', '0.0%', '-0.2%'])
  await page.get('[role=slider][aria-label^="GDP"]').trigger('keydown', { key:'Home' })
  expect(ticks(4)).toEqual(['0.6%', '0.0%', '-0.2%'])
})

it('화살표와 Home·End로 과거 분기의 0과 음수를 확인해도 최신값은 유지한다', async () => {
  await visit('/market', publicResponse('macro')[1])
  const plot = page.get('[role=slider][aria-label^="GDP"]')
  for (const [key, label] of [
    ['ArrowLeft','2026년 2분기 · 0.0%'], ['ArrowLeft','2026년 1분기 · -0.2%'],
    ['Home','2025년 4분기 · 0.3%'], ['End','2026년 3분기 · 0.6%'],
  ]) {
    await plot.trigger('keydown', { key })
    expect(plot.attributes('aria-valuetext')).toBe(label)
    expect(page.text()).toContain(label)
    expect(page.text()).toContain('0.6%')
  }
})

it('관측값이 모두 같아도 좌표가 유효하고 결측값은 0으로 채우지 않는다', async () => {
  await visit('/market', { series: [{ key:'BASE_RATE', name:'기준금리', unit:'RATIO', points:[
    {period:'2026-09',value:0.025}, {period:'2026-10',value:null}, {period:'2026-11',value:0.025},
  ] }] })
  const plot = page.get('[role=slider]')
  expect(plot.html()).not.toMatch(/NaN|Infinity/)
  expect(page.get('[data-part=y-axis]').text()).toBe('2.5%')
  await plot.trigger('keydown', { key:'ArrowLeft' })
  expect(plot.attributes('aria-valuetext')).toBe('2026-09 · 2.5%')
})

it('일별 자료의 관측일 간격에 맞춰 가장 가까운 값을 고르고 포인터가 나가면 최신으로 돌아간다', async () => {
  await visit('/market', { series: [{key:'USD_KRW', name:'환율', unit:'KRW_PER_USD', points:[
    {period:'2026-12-04',value:1350}, {period:'2026-12-07',value:1320}, {period:'2026-12-08',value:1330},
  ]}] })
  const plot = page.get('[role=slider]')
  vi.spyOn(plot.element,'getBoundingClientRect').mockReturnValue({left:20,width:300})
  await plot.trigger('pointermove', { clientX:110, pointerType:'mouse' })
  expect(plot.attributes('aria-valuetext')).toBe('2026-12-04 · 1,350.0원')
  await plot.trigger('pointerdown', { clientX:245, pointerType:'touch' })
  expect(plot.attributes('aria-valuetext')).toBe('2026-12-07 · 1,320.0원')
  await plot.trigger('pointerleave', { pointerType:'mouse' })
  expect(plot.attributes('aria-valuetext')).toBe('2026-12-08 · 1,330.0원')
})

it('시장과 검색어를 함께 적용하고 코드의 앞자리 0을 유지한다', async () => {
  await visit('/companies', {selectedOn:'2026-12-08',companies:[
    {name:'가전자',stockCode:'005930',market:'KOSPI',roe:123.45},
    {name:'나전자',stockCode:'001234',market:'KOSDAQ'}
  ]})
  expect(fetch.mock.calls[0][0]).toBe('/api/data/v1/public/companies')
  expect(page.get('[href="/companies/005930"]').text()).toContain('가전자')
  expect(page.text()).not.toContain('123.45')
  const search = page.get('[placeholder="기업명 또는 종목코드"]')
  await search.setValue('0059')
  expect(page.text()).not.toContain('나전자')
  await page.get('[aria-label="코스닥"]').trigger('click')
  expect(page.text()).toContain('검색 결과가 없습니다')
  await search.setValue('나전')
  expect(page.text()).toContain('나전자')
})

it('기업별 재무와 원문을 표시하고 결측 지배순이익을 대체하지 않는다', async () => {
  await visit('/companies/005930',{stockCode:'005930',name:'가전자',market:'KOSPI',baseDate:'20261212',
    basis:{consolidation:'SEPARATE'},coreFinancials:{rows:[{period:'2026Q3',periodType:'CUMULATIVE',revenue:52340000000,netIncome:550000000,netIncomeControlling:null}]},
    sources:[{reportType:'Q3',periodEnd:'2026-09-30',publishedAt:'2026-11-16',url:'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=1'}]})
  expect(fetch.mock.calls[0][0]).toBe('/api/data/v1/public/companies/005930')
  for (const value of ['별도 기준','2026-12-12 기준','2026년 1~3분기 누계','523.4억원','순이익(지배)','3분기보고서','2026-11-16']) expect(page.text()).toContain(value)
  expect(page.text()).not.toContain('5.5억원')
  expect(page.get('[href^="https://dart.fss.or.kr/"]').attributes('rel')).toContain('noreferrer')
})

it('기업 상세 탭은 선택한 재무 항목만 그래프와 표로 표시한다', async () => {
  const [, data] = publicResponse('companies/005930')
  await visit('/companies/005930', data)

  const groups = [
    ['손익', ['매출', '영업이익', '순이익(지배)']],
    ['재무상태', ['자산', '부채', '자본']],
    ['현금흐름', ['영업현금흐름', '투자현금흐름', '재무현금흐름', '설비투자']],
  ]
  for (const [index, [label, fields]] of groups.entries()) {
    const tab = page.findAll('[role=tab]')[index]
    expect(tab.text()).toBe(label)
    if (index) await tab.trigger('click')
    expect(tab.attributes('aria-selected')).toBe('true')
    const panel = page.get('[id="' + tab.attributes('aria-controls') + '"]')
    const chart = panel.get('[role=img]')
    const legend = panel.get('[aria-label="그래프 범례"]')
    expect(legend.findAll('[role=img]').map(mark => mark.attributes('aria-label')))
      .toEqual(['점과 실선', '채운 막대', '빗금 막대', '테두리 막대'].slice(0, fields.length))
    expect(chart.attributes('aria-label')).toContain(label)
    expect(chart.findAll('[data-part=period]').map(period => period.text()))
      .toEqual(['2024연간', '2025연간', index === 1 ? '20263분기 말' : '20263분기'])
    expect(chart.findAll('[data-part=point]')).toHaveLength(3)
    expect(panel.text()).toContain('2026년 1~3분기 누계')
    expect(chart.text()).not.toMatch(/\de[+-]\d/)
    expect(panel.get('[aria-label="' + label + ' 표"]').findAll('[scope=row]').map(row => row.text())).toEqual(fields)
    expect(page.findAll('[role=img][aria-label*="그래프"]')).toHaveLength(1)
    expect(page.findAll('[role=tab]').filter(item => item.attributes('tabindex') === '0')).toHaveLength(1)
  }
  await page.get('[role=tab][aria-selected=true]').trigger('keydown', { key: 'ArrowRight' })
  expect(page.get('[role=tab][aria-selected=true]').text()).toBe('손익')
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('핵심 재무 세 탭은 막대 굵기와 표 높이 자리를 같게 둔다', async () => {
  const [, data] = publicResponse('companies/005930')
  await visit('/companies/005930', data)
  const widths = []
  const spare = []
  for (const index of [0, 1, 2]) {
    await page.findAll('[role=tab]')[index].trigger('click')
    const panel = page.get('[role=tabpanel]:not([hidden])')
    widths.push(new Set(panel.findAll('[role=img] i[data-series]').map(bar => bar.attributes('style').match(/width: ([\d.]+)%/)[1])))
    spare.push(panel.get('[aria-label$=" 기간별 값"]').element.parentElement.style.getPropertyValue('--spare-rows'))
  }
  expect(widths.map(set => [...set])).toEqual([[...widths[2]], [...widths[2]], [...widths[2]]])
  expect(widths[2].size).toBe(1)
  expect(spare).toEqual(['1', '1', '0'])
})

it('기준일의 연도로 연간과 분기를 나누고 누계는 축 범위에서 제외한다', async () => {
  const [, data] = publicResponse('companies/005930')
  data.baseDate = '20250930'
  data.coreFinancials.rows = [
    { period: '2025Q2', periodType: 'CUMULATIVE', revenue: 9e12 },
    { period: '2025Q2', periodType: 'QUARTER', revenue: 3e8 },
    { period: '2024Q2', periodType: 'QUARTER', revenue: 9e12 },
    { period: 'FY2025', periodType: 'FY', revenue: 9e12 },
    { period: 'FY2024', periodType: 'FY', revenue: 4e8 },
    { period: '2025Q1', periodType: 'CUMULATIVE', revenue: 2e8 },
  ]
  await visit('/companies/005930', data)
  const chart = page.get('[role=img]')
  expect(chart.findAll('[data-part=period]').map(period => period.text()))
    .toEqual(['2024연간', '20251분기', '20252분기'])
  expect(chart.text()).toContain('억원')
  expect(page.get('[aria-label="손익 표"]').text()).toContain('9.0조원')
})

it('재무표는 기준 연도만 분기를 보이고 지난 연도는 사업연도만 보인다', async () => {
  const [, data] = publicResponse('companies/005930')
  data.baseDate = '20261212'
  data.coreFinancials.rows = [
    { period: '2026Q3', periodType: 'CUMULATIVE', revenue: 3e12 },
    { period: '2026Q3', periodType: 'QUARTER', revenue: 1e12 },
    { period: '2025Q3', periodType: 'CUMULATIVE', revenue: 2e12 },
    { period: '2025Q2', periodType: 'QUARTER', revenue: 5e11 },
    { period: 'FY2025', periodType: 'FY', revenue: 4e12 },
    { period: 'FY2024', periodType: 'FY', revenue: 3.5e12 },
  ]
  await visit('/companies/005930', data)
  const heads = page.get('[aria-label="손익 표"]').findAll('thead th').map(th => th.text())
  expect(heads).toEqual(['항목', '2026년 1~3분기 누계', '2026년 3분기 단독', '2025년 사업연도', '2024년 사업연도'])
  expect(page.get('[aria-label="손익 표"]').text()).not.toContain('2.0조원')
})

it('기업 상세는 핵심 재무 다음에 비율·주주환원·감사·지배구조를 두고 출처로 끝낸다', async () => {
  await visit('/companies/005930', publicResponse('companies/005930')[1])
  expect(page.findAll('main h2').map(h => h.text())).toEqual(
    ['핵심 재무', '재무 비율', '주주환원·자금조달', '감사의견', '최대주주', '출처 · 금융감독원 전자공시(OpenDART)'])
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('그래프는 음수·0을 표시하고 결측은 건너뛴다', async () => {
  const [, data] = publicResponse('companies/005930')
  data.coreFinancials.rows = [{ period: 'FY2025', periodType: 'FY',
    cfo: -200000000, cfi: -100000000, cff: 0, capex: null }]
  await visit('/companies/005930', data)
  await page.findAll('[role=tab]')[2].trigger('click')

  const chart = page.get('[role=img]')
  expect(chart.findAll('[data-part=point]')).toHaveLength(1)
  expect(chart.findAll('[data-part=bar]')).toHaveLength(1)
  expect(chart.findAll('[data-part=zero-bar]')).toHaveLength(1)
  expect(chart.html()).not.toMatch(/NaN|Infinity/)
  expect(page.get('[aria-label="현금흐름 표"]').text()).toContain('-2.0억원')
  expect(page.get('[aria-label="현금흐름 표"]').text()).toContain('0.0억원')
})

it.each([[404,'목록에 없는 종목입니다'],[409,'아직 수집하지 않은 기업입니다']])('기업 %i',async (status,message)=>{
  await visit('/companies/000000',{},status)
  expect(page.text()).toContain(message)
})

it('실패한 요청을 다시 시도한다', async () => {
  await visit('/market',{},502)
  expect(page.text()).toContain('지표를 불러오지 못했습니다')
  await page.get('[aria-label="다시 시도"]').trigger('click')
  expect(fetch).toHaveBeenCalledTimes(2)
})

it('긴 목록에서 기업을 열면 상세를 위에서부터 보여 준다', async () => {
  await visit('/companies', {companies:[{name:'가전자',stockCode:'005930',market:'KOSPI'}]})
  const scroll = vi.spyOn(window,'scrollTo').mockImplementation(() => {})
  await page.get('[href="/companies/005930"]').trigger('click')
  await flushPromises()
  expect(scroll).toHaveBeenCalledWith(0, 0)
})

it('제목 그림은 시장 흐름만 다르고 기업 목록과 모든 기업 상세는 같다', async () => {
  const art = []
  for (const path of ['macro', 'companies', 'companies/005930', 'companies/105560']) {
    await visit(path === 'macro' ? '/market' : '/' + path, publicResponse(path)[1])
    art.push(page.get('h1').attributes('data-art'))
    page.unmount()
  }
  expect(art).toEqual(['market', 'company', 'company', 'company'])
})

it('잘못된 기업 경로는 API로 전달하지 않는다', async () => {
  await visit('/companies/a%2Fb')
  expect(fetch).not.toHaveBeenCalled()
  expect(page.text()).toContain('목록에 없는 종목입니다')
})
