import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import router from './router.js'
import { PUBLIC_API_ONLY, PUBLIC_FORBIDDEN } from './boundary.rules.js'

// G4 noindex와 G7 공개 영역 경계를 브라우저 없이 확인한다(작업규칙 §7 정적 검사 후보 → 도입)
describe('검색 차단 (G4)', () => {
  afterEach(() => document.head.querySelectorAll('meta[name=robots]').forEach(m => m.remove()))

  it('/r/ 경로에서 robots noindex, nofollow를 붙이고 공개 경로로 가면 뗀다', async () => {
    await router.push('/r/abcd')
    expect(document.querySelector('meta[name=robots]')?.content).toBe('noindex, nofollow')
    await router.push('/')
    expect(document.querySelector('meta[name=robots]')).toBeNull()
  })

  it('index.html은 Referer를 보내지 않고, robots.txt는 /r/를 막는다', () => {
    expect(readFileSync('index.html', 'utf8')).toMatch(/<meta name="referrer" content="no-referrer"/)
    expect(readFileSync('public/robots.txt', 'utf8')).toMatch(/^Disallow: \/r\/$/m)
  })
})

describe('공개 영역 경계 (G7)', () => {
  const files = []
  const walk = dir => existsSync(dir) && readdirSync(dir).forEach(name => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path)
    else if (/\.(vue|js|json)$/.test(name) && !name.endsWith('.test.js')) files.push(path)
  })
  walk(resolve('src/views/public'))
  walk(resolve('src/mocks'))

  // 금지 항목은 boundary.rules.js 한 곳에 있고, 게이트(G7)가 화면 글자에 같은 목록을 쓴다
  const forbidden = [...PUBLIC_FORBIDDEN, PUBLIC_API_ONLY]

  it('기업 목록 안내 "시가총액 기준 선정"만 허용하고 시가총액 값은 막는다(설계 §3-3)', () => {
    const hits = text => PUBLIC_FORBIDDEN.filter(rule => rule.test(text))
    expect(hits('코스피 200 (시가총액 기준 선정, 2026-12-01)')).toEqual([])
    expect(hits('시가총액 500.6조원')).toHaveLength(1)
    expect(hits('PER 12.0배')).toHaveLength(1)
  })

  it.each(files.length ? files : ['(공개 파일 없음)'])('%s 에 금지 항목이 없다', file => {
    if (!existsSync(file)) return
    const text = readFileSync(file, 'utf8')
    expect(forbidden.filter(rule => rule.test(text)).map(String)).toEqual([])
  })
})

describe('검색 노출 범위 (G4, 시스템구조 4-3)', () => {
  // 공개 영역은 검색 노출 가능, 비공개 리포트(/r/)만 막는다(사용자 결정 2026-12-15)
  const conf = readFileSync('nginx.conf', 'utf8').replace(/#.*$/gm, '')
  const block = path => conf.split('location ' + path + ' {')[1]?.split('}')[0] ?? ''
  const page = block('~* ^/r(?:/|$)')
  const api = block('~* ^/api/evaluation/v1/reports/')

  it('검색 차단과 주소 없는 로그를 비공개 화면과 조회 API에만 적용한다', () => {
    expect(conf).toContain("log_format report_safe 'status=$status duration=$request_time';")
    for (const section of [page, api]) {
      expect(section).toContain('add_header X-Robots-Tag "noindex, nofollow" always;')
      expect(section).toContain('access_log /var/log/nginx/access.log report_safe;')
      expect(section).toContain('error_log /dev/null;')
    }
    expect(conf.match(/add_header X-Robots-Tag/g)).toHaveLength(2)
    expect(conf.match(/access_log /g)).toHaveLength(2)
    expect(api).toContain('proxy_hide_header X-Robots-Tag;')
    expect(api).toContain('proxy_pass http://gateway:8080;')
  })

  it('/r/도 SPA로 index.html을 주고 매번 새 버전을 확인한다', () => {
    expect(page).toContain('try_files /index.html =404;')
    expect(page).toMatch(/Cache-Control "no-cache"/)
  })
})

describe('날짜 표기 한곳 (표기_격자_규칙 7절)', () => {
  // 화면마다 날짜를 따로 조립하면 형식이 다시 어긋난다. 날짜는 src/utils/format.js로만 만든다
  const files = []
  const walk = dir => readdirSync(dir).forEach(name => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path)
    else if (/\.(vue|js)$/.test(name) && !name.endsWith('.test.js')) files.push(path)
  })
  walk(resolve('src'))
  const own = files.filter(f => !f.endsWith(join('utils', 'format.js')))
  const assembling = [/'년 '|'월 '|'일 '/, /toLocale(Date|Time)?String/, /replace\(\s*'-'\s*,\s*'\.'\s*\)/, /slice\(\s*(5|11)\s*,\s*(10|16)\s*\)/]

  it.each(own)('%s 는 날짜를 직접 조립하지 않는다', file => {
    const text = readFileSync(file, 'utf8')
    expect(assembling.filter(rule => rule.test(text)).map(String)).toEqual([])
  })
})
