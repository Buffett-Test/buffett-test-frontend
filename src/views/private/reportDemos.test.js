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
  it('demo는 원본 그대로이고, 변형을 만들어도 원본은 바뀌지 않는다', () => {
    expect(demos.demo).toEqual(read())
    expect(example).toEqual(read())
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
        const codes = [...texts(candidate).matchAll(/\[(\d{6})\/E\d+\]/g)].map(m => m[1])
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
