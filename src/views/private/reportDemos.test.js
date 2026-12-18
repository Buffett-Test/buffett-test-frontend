import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { reportDemos } from './reportDemos.js'

// 합성 응답 변형(개선계획 M2): 후보 1개짜리 예시로는 360px 후보 칸·긴 이름·긴 근거를 검사할 수 없다
const source = resolve(process.cwd(), '../buffett-test-architecture/docs/architecture/examples/report-response.json')
const read = () => JSON.parse(readFileSync(source, 'utf8'))
const example = read()
const demos = reportDemos(example)
const texts = candidate => Object.values(candidate).filter(v => typeof v === 'string').join(' ')

describe('합성 리포트 변형 (개선계획 M2)', () => {
  it('demo-chart는 발급 당시 시세 기준일에 끝나는 주별 상대값과 섹터 생략 사례를 제공한다', () => {
    const [full, limited] = demos['demo-chart'].candidates
    const { baseline, from, to, points } = full.relativeChart
    expect(baseline).toBe('시장 평균')
    expect(points).toHaveLength(53)
    expect(points[0]).toEqual({ date: from, stock: 1, sector: 1 })
    expect(points.at(-1).date).toBe(to)
    expect(to).toBe('2026-12-18')
    expect(points.every((p, i) => p.stock > 0 && p.sector > 0 &&
      (!i || Date.parse(p.date) - Date.parse(points[i-1].date) === 7 * 86400000))).toBe(true)
    expect(points.some(p => p.stock < 1)).toBe(true)
    expect(points.some(p => p.stock > 1)).toBe(true)
    expect(limited.relativeChart.sector).toBeNull()
    expect(limited.relativeChart.points.every(p => !('sector' in p))).toBe(true)
  })

  it('demo-chart는 지표와 같은 단위의 중앙값(결정 41절), 표본 수, 섹터 없음과 산출 불가를 구분한다', () => {
    const [full, limited] = demos['demo-chart'].candidates
    for (const metric of full.metrics) {
      if (metric.valueType === 'NOT_AVAILABLE') {
        expect(metric.comparison).toBeUndefined()
        continue
      }
      expect(metric.comparison.statistic).toBe('MEDIAN')
      expect(metric.comparison.market.label).toBe('코스피')
      expect(metric.comparison.market.count).toBeGreaterThan(metric.comparison.sector.count)
      expect(metric.comparison.sector.count).toBeGreaterThanOrEqual(5)
      expect(limited.metrics.find(m => m.name === metric.name).comparison.sector).toBeNull()
    }
    expect(full.metrics.find(m => m.name === 'ROE').comparison.market.value).toBe(8.2)
  })

  it('demo-full은 후보 3개 모두 상대 차트와 비교 막대를 갖고, 섹터 생략 사례와 긴 근거를 함께 담는다', () => {
    const { candidates } = demos['demo-full']
    expect(candidates).toHaveLength(3)
    expect(new Set(candidates.map(c => c.companyId)).size).toBe(3)
    expect(candidates.every(c => c.relativeChart?.points.length === 53)).toBe(true)
    expect(candidates.every(c => c.metrics.some(m => m.comparison))).toBe(true)
    expect(candidates.some(c => c.relativeChart.sector === null)).toBe(true)
    expect(candidates.some(c => c.evidence.length > example.candidates[0].evidence.length)).toBe(true)
  })

  it('demo는 원본 그대로이고, 변형을 만들어도 원본은 바뀌지 않는다', () => {
    expect(demos.demo).toEqual(read())
    expect(example).toEqual(read())
  })

  it('demo-chart 두 번째 후보는 영문 포함 종목코드와 해당 근거 태그를 제공한다', () => {
    const [, candidate] = demos['demo-chart'].candidates
    expect(candidate.companyId).toBe('0009K0')
    expect(candidate.selectionReason).toContain('[0009K0/E02]')
  })

  it.each([['demo-2', 2], ['demo-3', 3]])('%s 는 후보 %i개, 종목코드가 서로 다르고 첫 후보는 원본', (name, count) => {
    const { candidates } = demos[name]
    expect(candidates).toHaveLength(count)
    expect(new Set(candidates.map(c => c.companyId)).size).toBe(count)
    expect(candidates[0]).toEqual(example.candidates[0])
  })

  it('demo-3에는 360px 세 칸에서 두 줄로 줄바꿈될 긴 기업명이 있다(명세 1-1)', () => {
    expect(demos['demo-3'].candidates.filter(c => c.name.length >= 8).length).toBeGreaterThanOrEqual(2)
  })

  it('demo-3에는 후보 머리 44px 한 줄을 넘는 가장 긴 구성종목 이름이 있다(명세 1-1 긴 기업명 두 줄 균형, 2026-12-16)', () => {
    // 360px 실측: LIG디펜스앤에어로스페이스 44px 한 줄 513px > 쓸 수 있는 폭 328px
    expect(demos['demo-3'].candidates.map(c => c.name)).toContain('LIG디펜스앤에어로스페이스')
  })

  it('복제한 후보의 근거 태그는 그 후보의 종목코드만 가리킨다', () => {
    for (const report of Object.values(demos)) {
      for (const candidate of report.candidates) {
        const codes = [...texts(candidate).matchAll(/\[([A-Za-z0-9]{6})\/E\d+\]/g)].map(m => m[1])
        expect(codes.length).toBeGreaterThan(0)
        expect(new Set(codes)).toEqual(new Set([candidate.companyId]))
      }
    }
  })

  it('demo-long: 근거 10개 이상, 긴 발췌, 빈 판단, 링크 없는 출처, 두 자리 각주 번호', () => {
    const [candidate] = demos['demo-long'].candidates
    expect(candidate.evidence.length).toBeGreaterThanOrEqual(10)
    expect(new Set(candidate.evidence.map(e => e.id)).size).toBe(candidate.evidence.length)
    expect(Math.max(...candidate.evidence.map(e => e.excerpt.length))).toBeGreaterThan(200)
    expect(candidate.keyRisks).toBeNull()
    expect(candidate.sources.some(s => !s.url)).toBe(true)
    expect(texts(candidate)).toContain(`[${candidate.companyId}/${candidate.evidence[9].id}]`)
  })

  it('앱 코드는 이 파일을 가져오지 않는다(빌드에 섞이지 않음)', () => {
    const files = []
    const walk = dir => readdirSync(dir).forEach(name => {
      const path = join(dir, name)
      if (statSync(path).isDirectory()) walk(path)
      else if (/\.(vue|js)$/.test(name) && !/\.test\.js$|reportDemos\.js$/.test(name)) files.push(path)
    })
    walk(resolve('src'))
    expect(files.filter(f => readFileSync(f, 'utf8').includes('reportDemos'))).toEqual([])
  })
})
