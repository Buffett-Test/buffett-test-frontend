import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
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
const show = tab => mount(CandidateDetail, { props: { candidate, tab } })

describe('후보 상세', () => {
  it('같은 기업의 근거 태그는 각주 번호로 바뀌고, 다른 기업 태그는 그대로 남는다', () => {
    const wrapper = show('metrics')
    expect(wrapper.text()).toContain('이익 대비 12배다.')
    expect(wrapper.text()).not.toContain('[005930/E02]')
    expect(wrapper.text()).toContain('[000660/E01]')
    // 명세 1-4 ②: 응답 태그 순서(E02 E01)와 관계없이 작은 번호부터
    const note = wrapper.get('[role=img][aria-label^="근거"]')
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
    const text = mount(CandidateDetail, { props: { candidate: withPeriod, tab: 'metrics' } }).text()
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
    expect(wrapper.findAll('a').map(a => a.attributes('href'))).toEqual(['https://example.invalid/a'])
    expect(wrapper.text()).toContain('DART 정기보고서')
    expect(wrapper.text()).toContain('UNKNOWN_KIND')
  })
})
