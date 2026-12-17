import { describe, expect, it } from 'vitest'
import { coverFacts, pickRandom } from './showcase.js'
import { publicResponse } from '../../mocks/public.js'

describe('기업 둘러보기 무작위 추출', () => {
  const list = Array.from({ length: 20 }, (_, i) => ({ stockCode: String(i).padStart(6, '0') }))

  it('목록에서 겹치지 않게 n개를 고르고 원본은 바꾸지 않는다', () => {
    const before = list.map(c => c.stockCode)
    const picked = pickRandom(list, 8)
    expect(picked).toHaveLength(8)
    expect(new Set(picked.map(c => c.stockCode)).size).toBe(8)
    expect(picked.every(c => list.includes(c))).toBe(true)
    expect(list.map(c => c.stockCode)).toEqual(before)
  })

  it('목록이 n보다 짧으면 전부, 비었으면 빈 배열', () => {
    expect(pickRandom(list.slice(0, 3), 8)).toHaveLength(3)
    expect(pickRandom([], 8)).toEqual([])
  })

  it('난수에 따라 순서가 달라진다(새로고침마다 다른 기업)', () => {
    let seed = 1
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
    const a = pickRandom(list, 8, random).map(c => c.stockCode)
    const b = pickRandom(list, 8, random).map(c => c.stockCode)
    expect(a).not.toEqual(b)
  })
})

describe('표지 내용', () => {
  const [, detail] = publicResponse('companies/005930')

  it('첫 기간의 매출·영업이익·순이익(지배)과 가장 최근 접수 보고서를 싣는다', () => {
    const facts = coverFacts(detail)
    expect(facts.period).toBe('2026년 1~3분기 누계')
    expect(facts.figures.map(f => f.label)).toEqual(['매출', '영업이익', '순이익(지배)'])
    expect(facts.figures[0].value).toBe('500.6조원')
    expect(facts.report).toBe('3분기보고서')
    expect(facts.publishedAt).toBe('2026-11-16')
    expect(facts.basis).toBe('연결')
  })

  it('재무·출처가 비어 있으면 값 대신 "-"', () => {
    const facts = coverFacts({ ...detail, coreFinancials: { rows: [] }, sources: [] })
    expect(facts.period).toBe('-')
    expect(facts.figures.every(f => f.value === '-')).toBe(true)
    expect(facts.report).toBe('-')
    expect(facts.publishedAt).toBe('-')
  })
})

describe('둘러보기 배경 그림(그림_배치_계획 3절)', async () => {
  const { BACKDROPS } = await import('./backdrops.js')
  const { statSync } = await import('node:fs')
  const { fileURLToPath } = await import('node:url')
  const file = path => fileURLToPath(new URL('../../../public' + path, import.meta.url))

  it('카드 차례 1~8에 고정 순서로 showcase-01~08을 붙인다', () => {
    expect(BACKDROPS).toEqual(Array.from({ length: 8 }, (_, i) => `/images/showcase-0${i + 1}.webp`))
  })

  it('파일이 배포 폴더에 있고 한 장 약 80KB 이하다', () => {
    for (const path of BACKDROPS) expect(statSync(file(path)).size, path).toBeLessThanOrEqual(84 * 1024)
  })
})
