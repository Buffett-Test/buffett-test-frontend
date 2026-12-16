import { mount, flushPromises } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import App from '../../App.vue'
import router from '../../router.js'
import { FOOTER, PUBLIC_FORBIDDEN } from '../../boundary.rules.js'
import { amount, macroValue, publicPeriod } from '../../utils/format.js'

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
  for (const [path, label] of [['/market','시장 흐름 보기'],['/companies','기업 목록 보기']]) {
    expect(page.findAll('[href="'+path+'"]').some(link => link.text().includes(label))).toBe(true)
  }
  expect(fetch).not.toHaveBeenCalled()
})

it('최신 관측값만 보이고 발표 전 지표와 최근 수집 시각을 구별한다', async () => {
  await visit('/market', { series: [
    {key:'BASE_RATE',name:'기준금리',unit:'RATIO',points:[{value:0.09},{value:0.025,period:'2026-11'}], fetchedAt:'2026-12-12T22:02:05+09:00'},
    {key:'CPI',name:'물가',points:[], fetchedAt:'2026-12-11T22:02:05+09:00'}
  ] })
  expect(fetch.mock.calls[0][0]).toBe('/api/data/v1/public/macro')
  for (const value of ['2.5%', '2026-11','아직 발표된 값이 없습니다','2026-12-12 22:02']) expect(page.text()).toContain(value)
  expect(page.text()).not.toContain('9.0%')
  expect(page.get('[href="https://ecos.bok.or.kr/"]').attributes('rel')).toContain('noreferrer')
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
  for (const value of ['별도 기준','2026-12-12 기준','2026년 1~3분기 누계','523.4억원','순이익(지배)','설비투자','3분기보고서','2026-11-16']) expect(page.text()).toContain(value)
  expect(page.text()).not.toContain('5.5억원')
  expect(page.get('[href^="https://dart.fss.or.kr/"]').attributes('rel')).toContain('noreferrer')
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

it('잘못된 기업 경로는 API로 전달하지 않는다', async () => {
  await visit('/companies/a%2Fb')
  expect(fetch).not.toHaveBeenCalled()
  expect(page.text()).toContain('목록에 없는 종목입니다')
})
