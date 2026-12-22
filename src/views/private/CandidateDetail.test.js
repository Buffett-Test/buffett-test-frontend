import { mount, RouterLinkStub } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CandidateDetail from './CandidateDetail.vue'

const candidate = {
  companyId: '005930', name: '삼성전자', shareSummary: '한 줄 요약',
  selectionReason: '이익 대비 12배다. [005930/E02] [005930/E01] [000660/E01]',
  priceBasis: '가격 문장 [005930/E16]', businessBasis: '사업 문장', keyRisks: null, nextChecks: '확인 문장',
  metrics: [
    { name: 'PER', value: 12, unit: '배', period: 'FY2025', scope: '연결', valueType: 'CALCULATED', method: '420조원 ÷ 35조원' },
    { name: 'FCF_YIELD', value: null, unit: '%', valueType: 'NOT_AVAILABLE', method: '자유현금흐름 자료 없음' },
  ],
  evidence: [
    { id: 'E01', source: '연결 재무', availability: 'A', periodUnit: 'P', excerpt: '발췌1', sourceIds: ['S1'] },
    { id: 'E02', source: '부문 정보', availability: 'A', periodUnit: 'P', excerpt: '발췌2', sourceIds: [] },
    { id: 'E16', source: '시세', availability: 'A', periodUnit: 'P', excerpt: '발췌3', sourceIds: ['S3'] },
  ],
  sources: [
    { sourceId: 'S1', kind: 'DART_REPORT', url: 'https://example.invalid/a', reportType: 'Q3', periodEnd: '2026-09-30', publishedAt: '2026-11-14' },
    { sourceId: 'S2', kind: 'UNKNOWN_KIND', url: 'javascript:alert(1)' },
  ],
}
const renderDetail = props => mount(CandidateDetail, { props, global: { stubs: { RouterLink: RouterLinkStub } } })
const show = tab => renderDetail({ candidate, tab })

describe('시장 대비 움직임 (A05 §4-1)', () => {
  const points = [
    { date: '2025-12-19', stock: 1, sector: 1 },
    { date: '2026-12-18', stock: 1.042, sector: 0.987, price: 71234 },
  ]
  const chart = { baseline: '시장 평균', sector: '반도체', points }
  const render = (relativeChart, tab = 'metrics') => renderDetail({ candidate: { ...candidate, relativeChart }, tab })
  const region = '[role=region][aria-label="시장 대비 움직임"]'

  it('범례는 선 하나를 강조하고 재선택하면 모두 복구한다', async () => {
    const part = render(chart).get(region)
    const keys = part.findAll('button[aria-pressed]')
    expect(keys.map(k => k.text())).toEqual(['시장 평균', '관찰 후보', '섹터 평균'])
    const pressed = () => keys.filter(k => k.attributes('aria-pressed') === 'true').map(k => k.text())
    await keys[1].trigger('click')
    expect(pressed()).toEqual(['관찰 후보'])
    await keys[2].trigger('click')
    expect(pressed()).toEqual(['섹터 평균'])
    await keys[2].trigger('click')
    expect(pressed()).toEqual([])
    expect(render({ ...chart, sector: null }).get(region).findAll('button')).toHaveLength(2)
  })

  it('굴리는 숫자는 장식이며 실제 소수와 단위, 산출 불가 사유가 한 번씩 읽힌다', () => {
    const page = render(chart)
    expect(page.findAll('[data-part="digit-strip"][aria-hidden="true"]')).toHaveLength(3)
    expect(page.text().match(/12\.0배/g)).toHaveLength(1)
    expect(page.text()).toContain('산출 불가 — 자유현금흐름 자료 없음')
  })

  it.each(['반도체', null])('섹터(%s) 유무와 관계없이 범례 아래에서 기준선의 의미를 설명한다', sector => {
    const text = render({ ...chart, sector }).get(region).text()
    expect(text).toMatch(/관찰 후보.*시작일부터 그 시점까지의 등락률.*기준선 위.*시장 평균보다 높고.*아래.*낮습니다.*한국거래소/)
  })

  it('지표와 근거 사이에 세 선의 범례·기간·출처를 표시하고 원시 수치와 툴팁을 숨긴다', () => {
    const page = render(chart)
    expect(page.text()).toMatch(/당시 지표.*시장 대비 움직임.*주석 · 근거/)
    const part = page.get(region)
    for (const label of ['최근 1년', '시장 평균', '관찰 후보', '섹터 평균', '한국거래소 통계정보를 가공해 만든 상대 움직임입니다']) {
      expect(part.text()).toContain(label)
    }
    expect(part.html()).not.toContain('71234')
    expect(part.text().replace('최근 1년','')).not.toMatch(/\d/)
    expect(part.find('[role=tooltip], [title]').exists()).toBe(false)
    expect(part.get('[role=img]').attributes('aria-label')).toContain('섹터 평균')
  })

  it.each([null, '기타'])('섹터가 %s이면 선과 범례 모두 제외한다', sector => {
    const part = render({ ...chart, sector }).get(region)
    expect(part.text()).not.toContain('섹터 평균')
    expect(part.get('[role=img]').attributes('aria-label')).not.toContain('섹터 평균')
  })

  it('근거 탭, 데이터 없음, 한 점, 기준값이 1이 아닌 시세 자료에는 차트를 만들지 않는다', () => {
    expect(render(chart, 'evidence').find(region).exists()).toBe(false)
    for (const data of [undefined, { ...chart, points: points.slice(0,1) },
      { ...chart, points: [{ ...points[0], stock: 70000 }, points[1]] }]) {
      expect(render(data).text()).not.toContain('시장 대비 움직임')
    }
  })
})

describe('지표별 비교 막대', () => {
  const comparison = {
    statistic: 'MEDIAN', market: { label: '코스피', value: 15.3, count: 158 }, sector: { label: '반도체', value: 13.4, count: 12 },
  }
  const render = (changes = {}, tab = 'metrics') => renderDetail({
    candidate: { ...candidate, metrics: [{ ...candidate.metrics[0], comparison, ...changes }] }, tab,
  })
  const group = '[role=group][aria-label="PER 비교"]'

  it('기업과 두 중앙값을 시장·섹터 이름과 같은 단위로 읽을 수 있고 근거 탭에는 표시하지 않는다 (결정 41절)', () => {
    const part = render().get(group)
    expect(part.text()).toMatch(/해당 기업\s*12.0배\s*코스피 중앙값\s*15.3배\s*반도체 중앙값\s*13.4배/)
    expect(part.text()).not.toContain('평균')
    expect(render({}, 'evidence').find(group).exists()).toBe(false)
    expect(render({ comparison: null }).find(group).exists()).toBe(false)
    expect(render({ valueType: 'NOT_AVAILABLE' }).find(group).exists()).toBe(false)
  })

  it.each([null, { label: '반도체', value: 11, count: 4 }, { label: '기타', value: 11, count: 9 }])('섹터 없음·표본 부족·기타면 두 줄만 보인다', sector => {
    const part = render({ comparison: { ...comparison, sector } }).get(group)
    expect(part.text()).toContain('코스피 중앙값')
    expect(part.text()).not.toMatch(/반도체|기타/)
  })

  it('이름표가 없으면 시장·섹터 중앙값으로 쓰고, 중앙값이 아닌 통계는 표시하지 않는다', () => {
    const unnamed = { ...comparison, market: { value: 15.3, count: 158 }, sector: { value: 13.4, count: 12 } }
    expect(render({ comparison: unnamed }).get(group).text()).toMatch(/시장 중앙값\s*15.3배\s*섹터 중앙값\s*13.4배/)
    expect(render({ comparison: { ...comparison, statistic: 'MEAN' } }).find(group).exists()).toBe(false)
  })

  it('음수는 글자로만, 0은 결측과 구분해 표시한다', () => {
    const negative = render({ value: -3 }).get(group)
    expect(negative.text()).toContain('-3.0배')
    expect(negative.findAll('[aria-hidden=true]')).toHaveLength(2)
    const zero = render({ value: 0, comparison: { ...comparison, market: { value: 0, count: 12 }, sector: null } }).get(group)
    expect(zero.text()).toContain('0.0배')
    expect(zero.html()).not.toMatch(/NaN|Infinity/)
  })
})

describe('FCF 수익률의 연결 기준 표시 (B09-01)', () => {
  const comparison = { statistic: 'MEDIAN', market: { label: '코스피', value: 5.1, count: 158 }, sector: null }
  const fcf = { name: 'FCF_YIELD', value: 14.1, unit: '%', period: 'FY2025', scope: '연결', valueType: 'PROVIDED', method: '계산식', comparison }
  const render = changes => renderDetail({ candidate: { ...candidate, metrics: [{ ...fcf, ...changes }] }, tab: 'metrics' })

  it('범위가 연결이면 지표 이름과 비교 막대 이름에 연결 기준을 붙이고 범위 줄은 그대로 둔다', () => {
    const page = render()
    expect(page.text()).toContain('FCF 수익률(연결 기준)')
    expect(page.text()).toContain('2025년 사업연도 · 연결')
    expect(page.find('[role=group][aria-label="FCF 수익률(연결 기준) 비교"]').exists()).toBe(true)
  })

  it.each([
    ['별도', { scope: '별도' }],
    ['범위 없음', { scope: null }],
    ['산출 불가', { value: null, scope: null, valueType: 'NOT_AVAILABLE' }],
    ['산출 불가인데 범위가 연결', { value: null, valueType: 'NOT_AVAILABLE' }],
  ])('%s이면 기존 이름을 쓴다', (_, changes) => {
    const text = render(changes).text()
    expect(text).toContain('FCF 수익률')
    expect(text).not.toContain('연결 기준')
  })

  it('다른 지표는 범위가 연결이어도 이름을 바꾸지 않는다', () => {
    expect(render({ name: 'PER', scope: '연결 지배주주' }).text()).not.toContain('연결 기준')
  })
})

describe('후보 상세', () => {
  it('당시 지표에 값·기간·범위·계산 방법을 모두 보이고, 산출 불가는 값 대신 사유를 보인다 (A05 §4)', () => {
    const text = show('metrics').text()
    expect(text).toMatch(/12.0배.*2025년 사업연도 · 연결.*420조원 ÷ 35조원/)
    expect(text).toContain('산출 불가 — 자유현금흐름 자료 없음')
    expect(text.split(candidate.metrics[1].method).length - 1).toBe(1)
  })

  it('같은 기업의 근거 태그는 각주 번호로 바뀌고, 다른 기업 태그는 그대로 남는다', () => {
    const wrapper = show('metrics')
    expect(wrapper.text()).toContain('이익 대비 12배다.')
    expect(wrapper.text()).not.toContain('[005930/E02]')
    expect(wrapper.text()).toContain('[000660/E01]')
    // 명세 1-4 ②: 응답 태그 순서(E02 E01)와 관계없이 작은 번호부터
    const note = wrapper.get('[role=group][aria-label^="근거"]')
    expect(note.text()).toBe('1,2')
    expect(note.attributes('aria-label')).toBe('근거 E01, E02')
  })

  it('지표 탭: 선정 이유와 당시 지표만, 근거는 선정 이유가 가리키는 것만', () => {
    const wrapper = show('metrics')
    const text = wrapper.text()
    expect(text).toContain('당시 지표')
    expect(text).not.toContain('가격 문장')
    expect(wrapper.findAll('h4').map(h => h.text())).toEqual(['1 E01 연결 재무', '2 E02 부문 정보'])
  })

  it.each(['0009K0', '0126Z0', '0158S0', '0009k0'])('%s의 등록 근거만 각주와 근거 목록으로 표시한다', companyId => {
    const untouched = ['[000660/E01]', '[0009K/E01]', '[0009K00/E01]', `[${companyId}/E99]`]
    const wrapper = renderDetail({
      candidate: {
        ...candidate, companyId,
        selectionReason: `선정 문장 [${companyId}/E02] [${companyId}/E01] ${untouched.join(' ')}`,
      },
      tab: 'metrics',
    })
    const text = wrapper.text()
    expect(text).not.toContain(`[${companyId}/E01]`)
    expect(text).not.toContain(`[${companyId}/E02]`)
    for (const tag of untouched) expect(text).toContain(tag)
    expect(wrapper.get('[role=group][aria-label="근거 E01, E02"]').text()).toBe('1,2')
    expect(text).toContain('1 E01 연결 재무')
    expect(text).toContain('2 E02 부문 정보')
    expect(text).not.toContain('3 E16 시세')
  })

  it('산출할 수 없는 지표는 값 대신 사유를 보인다', () => {
    const text = show('metrics').text()
    expect(text).toContain('FCF 수익률')
    expect(text).toContain('산출 불가 — 자유현금흐름 자료 없음')
    expect(text).toContain('12.0배')
  })

  // 사용자 결정 2026-12-16: 산출 불가 지표도 기간·범위 줄을 다른 칸과 같이 둔다. 값이 있으면 그대로, 없으면(null) "-"
  it('산출 불가 지표도 기간·범위를 보이고, 없으면 "-"(명세 1-4 ③ 예시, 표기 규칙 null → -)', () => {
    expect(show('metrics').text()).toMatch(/산출 불가 — 자유현금흐름 자료 없음\s*-\s*·\s*-/)
    const withPeriod = { ...candidate, metrics: [{ ...candidate.metrics[1], period: 'FY2024', scope: '연결 지배주주' }] }
    const text = renderDetail({ candidate: withPeriod, tab: 'metrics' }).text()
    expect(text).toContain('2024년 사업연도 · 연결 지배주주')
  })

  it('당시 지표의 기간은 한글로 보인다(표기_격자_규칙 7절 #3)', () => {
    const text = show('metrics').text()
    expect(text).toContain('2025년 사업연도')
    expect(text).not.toContain('FY2025')
  })

  it('근거 탭: 판단 4개가 순서대로, 빈 값은 "-"', () => {
    const titles = show('evidence').findAll('h3').map(h => h.text())
    expect(titles.slice(0, 5)).toEqual(['선정 이유', '1 가격', '2 사업', '3 위험', '4 확인 조건'])
    expect(show('evidence').text()).toMatch(/3 위험\s*-\s*4 확인 조건/)
  })

  it('http(s) 출처만 링크로 만들고 알 수 없는 종류는 원래 이름을 보인다', () => {
    const wrapper = show('evidence')
    expect(wrapper.findAll('a[href]').map(a => a.attributes('href'))).toEqual(['https://example.invalid/a'])
    expect(wrapper.text()).toContain('DART 정기보고서')
    expect(wrapper.text()).toContain('UNKNOWN_KIND')
  })
})

describe('장 본문 글꼴 (사용자 결정 2026-12-16)', () => {
  it.each(['metrics', 'evidence'])('%s 탭의 소제목 아래 근거 문단은 grounds로 표시해 주석 메타와 같은 글꼴을 쓴다', tab => {
    const page = show(tab)
    const parts = page.findAll('section.part').filter(s => s.find('h3').exists() && ['선정 이유', '가격', '사업', '위험', '확인 조건'].some(t => s.get('h3').text().endsWith(t)))
    expect(parts).toHaveLength(tab === 'metrics' ? 1 : 5)
    for (const part of parts) {
      expect(part.get('h3').classes('grounds')).toBe(false)
      expect(part.get('p').classes('grounds')).toBe(true)
    }
  })
})

describe('주석 · 근거 접기 (사용자 요청 2026-12-22)', () => {
  it.each(['metrics', 'evidence'])('%s 탭에서 처음엔 접혀 있고, 머리를 누르면 폈다 다시 접는다', async tab => {
    const page = show(tab)
    const toggle = page.get('button[aria-controls="candidate-notes"]')
    const body = page.get('#candidate-notes')
    expect(toggle.text()).toMatch(/^주석 · 근거/)
    expect(toggle.get('[data-on=true]').text()).toBe('펼치기')
    expect(toggle.find('svg').exists()).toBe(false)
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(body.attributes('inert')).toBeDefined()
    expect(body.attributes('data-open')).toBe('false')

    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(toggle.get('[data-on=true]').text()).toBe('접기')
    // 두 글은 한 칸에 겹쳐 두고 안 쓰는 쪽만 숨겨, 글자 수가 바뀌어도 괘선 길이가 같다
    expect(toggle.findAll('.notes-label > span').map(s => s.text())).toEqual(['펼치기', '접기'])
    expect(body.attributes('inert')).toBeUndefined()
    expect(body.text()).toContain('연결 재무')

    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(body.attributes('inert')).toBeDefined()
  })

  it('근거 탭의 출처도 처음엔 접혀 있고 주석과 따로 펴고 접는다', async () => {
    const page = show('evidence')
    const notes = page.get('button[aria-controls="candidate-notes"]')
    const toggle = page.get('button[aria-controls="candidate-sources"]')
    const body = page.get('#candidate-sources')
    expect(toggle.text()).toMatch(/^출처/)
    expect(toggle.get('[data-on=true]').text()).toBe('펼치기')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(body.attributes('inert')).toBeDefined()
    expect(body.text()).toContain('원문 보기')
    expect(page.find('#candidate-notes').text()).not.toContain('원문 보기')

    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(body.attributes('inert')).toBeUndefined()
    expect(notes.attributes('aria-expanded')).toBe('false')

    await notes.trigger('click')
    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(body.attributes('inert')).toBeDefined()
    expect(notes.attributes('aria-expanded')).toBe('true')
  })

  it('지표 탭에는 출처 머리가 없다', () => {
    expect(show('metrics').find('#candidate-sources').exists()).toBe(false)
  })
})

describe('각주 누르면 주석·출처로 이동 (A와 협의, 사용자 요청 2026-12-22)', () => {
  const pages = []
  const attach = tab => {
    const page = mount(CandidateDetail, { props: { candidate, tab }, attachTo: document.body, global: { stubs: { RouterLink: RouterLinkStub } } })
    pages.push(page)
    return page
  }
  const scrolled = []
  Element.prototype.scrollIntoView = function () { scrolled.push(this.id) }
  afterEach(() => { pages.splice(0).forEach(p => p.unmount()); scrolled.length = 0 })

  it.each(['metrics', 'evidence'])('%s 탭: 각주 번호마다 버튼이고, 누르면 주석 · 근거를 펴고 그 주석으로 옮겨 간다', async tab => {
    const page = attach(tab)
    const jumps = page.get('[role=group][aria-label="근거 E01, E02"]').findAll('button')
    expect(jumps.map(b => b.text())).toEqual(['1', '2'])
    expect(jumps.map(b => b.attributes('aria-label'))).toEqual(['근거 1 E01 주석으로 이동', '근거 2 E02 주석으로 이동'])
    expect(page.find('sup a').exists()).toBe(false)

    await jumps[1].trigger('click')
    await vi.waitFor(() => expect(scrolled).toEqual(['candidate-note-E02']))
    expect(page.get('button[aria-controls="candidate-notes"]').attributes('aria-expanded')).toBe('true')
    expect(document.activeElement.id).toBe('candidate-note-E02')
  })

  it('근거 탭: 주석의 연결 출처를 누르면 출처를 펴고 그 출처로 옮겨 간다. 출처 목록에 없는 ID는 글자로 남는다', async () => {
    const page = attach('evidence')
    const notes = page.get('#candidate-notes')
    const links = notes.findAll('button')
    expect(links.map(b => b.text())).toEqual(['S1'])
    expect(links[0].attributes('aria-label')).toBe('출처 S1으로 이동')
    expect(notes.text()).toContain('S3')

    await page.get('button[aria-controls="candidate-notes"]').trigger('click')
    await links[0].trigger('click')
    await vi.waitFor(() => expect(scrolled).toEqual(['candidate-source-S1']))
    expect(page.get('button[aria-controls="candidate-sources"]').attributes('aria-expanded')).toBe('true')
    expect(document.activeElement.id).toBe('candidate-source-S1')
  })
})
