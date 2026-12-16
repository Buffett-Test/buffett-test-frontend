// @vitest-environment node
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// 디자인 값(색·글꼴·크기·간격·반경·그림자)의 원본은 tokens.css 한 곳이다(AGENTS.md 문서 지도, 작업규칙 §2 시각 작업).
// 화면 파일은 var(--…)만 쓴다. 이 검사는 화면 파일에 값이 직접 적혔는지 찾는다.
const COLOR = [/#[0-9a-fA-F]{3,8}\b/, /\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/]
const STYLE = [
  // 길이 값(px·rem·em·pt). 0·%·단위 없는 수(불투명도, 줄 간격 배수 등)·vw·vh는 허용
  /(?<![\w-])\d*\.?\d+(px|rem|em|pt)\b/,
  /font-family\s*:(?!\s*(?:var\(|inherit))/,
  /box-shadow\s*:\s*(?!var\(|none)/,
]

// 중단점: @media 조건에는 var()를 못 쓰므로 tokens.css의 --bp-* 값을 그대로 적는다. 그 값만 조건 안에서 허용한다
const TOKENS = readFileSync(resolve('src/styles/tokens.css'), 'utf8')
const BREAKPOINTS = [...TOKENS.matchAll(/--bp-[\w-]+\s*:\s*(\d*\.?\d+px)/g)].map(m => m[1])

// .vue는 <script>를 뺀 부분에서 색을, <style>과 style 속성 안에서 길이·글꼴·그림자를 찾는다
function rawValues(text, isVue, breakpoints = BREAKPOINTS) {
  const body = isVue ? text.replace(/<script[\s\S]*?<\/script>/g, '') : text
  const allowBreakpoints = s => s.replace(/@media[^{]*/g, query =>
    query.replace(/(?<![\w-])\d*\.?\d+px\b/g, v => breakpoints.includes(v) ? 'var(--bp)' : v))
  const styles = allowBreakpoints(isVue
    ? [...body.matchAll(/<style[^>]*>([\s\S]*?)<\/style>|:?style="([^"]*)"/g)].map(m => m[1] ?? m[2]).join('\n')
    : body)
  const clean = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '')
  return [...COLOR.filter(r => r.test(clean(body))), ...STYLE.filter(r => r.test(clean(styles)))].map(String)
}

// 스크립트(.js, .vue의 <script>)에서: 문자열 안의 색·길이, 연출 시간·곡선 숫자/이름. 주석은 뺀다
const SCRIPT = [
  /['"`]#[0-9a-fA-F]{3,8}['"`]/,
  /['"`][^'"`\n]*\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/,
  /['"`][^'"`\n]*(?<![\w-])\d*\.?\d+(px|rem|em|pt)\b/,
  /\b(duration|delay|stagger)\s*:\s*\.?\d/,
  /\bease\s*:\s*['"`]/,
]
function scriptValues(text, isVue) {
  const code = isVue ? [...text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n') : text
  const clean = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1')
  return SCRIPT.filter(r => r.test(clean)).map(String)
}

describe('화면 파일은 디자인 값을 직접 쓰지 않는다', () => {
  it('검사 규칙이 직접 쓴 값을 잡고 토큰은 통과시킨다', () => {
    const vue = style => `<template><p>x</p></template><style>${style}</style>`
    expect(rawValues(vue('p { color: #3A352F }'), true)).toHaveLength(1)
    expect(rawValues(vue('p { padding: 12px }'), true)).toHaveLength(1)
    expect(rawValues(vue('p { font-family: Arial }'), true)).toHaveLength(1)
    expect(rawValues(vue('p { font-family: var(--font-title) }'), true)).toEqual([])
    expect(rawValues(vue('p { box-shadow: 0 1px var(--ink) }'), true)).not.toHaveLength(0)
    expect(rawValues('<template><svg><path fill="#000" /></svg></template>', true)).toHaveLength(1)
    expect(rawValues('<template><p style="margin: 4px">x</p></template>', true)).toHaveLength(1)
    expect(rawValues(vue('p { padding: var(--sp-2); width: 100%; opacity: .5; line-height: var(--lh-body) }'), true)).toEqual([])
    expect(rawValues('<script>const id = "#005930"; const w = "12px"</script><template><p>x</p></template>', true)).toEqual([])
    expect(rawValues('<template><svg width="44" fill="currentColor" /></template>', true)).toEqual([])
  })

  // @media 조건 안에는 var()를 쓸 수 없다. 그래서 중단점만 tokens.css의 --bp-* 값과 같으면 허용한다(하네스 검증 필수 4, 2026-12-16)
  it('@media 조건의 중단점은 --bp-* 값이면 통과하고, 다른 값이나 블록 안의 직접 쓴 값은 잡는다', () => {
    const css = style => rawValues(style, false, ['720px'])
    expect(css('@media (min-width: 720px) { .cells { grid-template-columns: 1fr 1fr } }')).toEqual([])
    expect(css('@media print { body::before { display: none } }')).toEqual([])
    expect(css('@media (min-width: 600px) { .cells { gap: var(--sp-3) } }')).toHaveLength(1)
    expect(css('@media (min-width: 720px) { .cells { padding: 12px } }')).toHaveLength(1)
    expect(css('.cells { width: 720px }')).toHaveLength(1)
    expect(rawValues('<template><p>x</p></template><style>@media (min-width: 720px) { p { columns: 2 } }</style>', true, ['720px'])).toEqual([])
  })

  it('중단점 토큰(--bp-*)은 tokens.css에 있고, 넓은 화면 중단점은 본문 최대 폭(--measure)과 같다(명세 1-4 ③ 720px 이상 2열)', () => {
    expect(BREAKPOINTS.length).toBeGreaterThan(0)
    expect(TOKENS).toMatch(new RegExp(`--bp-wide:\\s*${BREAKPOINTS[0]}`))
    expect(TOKENS).toMatch(new RegExp(`--measure:\\s*${BREAKPOINTS[0]}`))
  })

  const files = []
  const walk = dir => readdirSync(dir).forEach(name => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path)
    else if (/\.(vue|css)$/.test(name) && name !== 'tokens.css') files.push(path)
  })
  walk(resolve('src'))

  it.each(files)('%s', file => {
    expect(rawValues(readFileSync(file, 'utf8'), file.endsWith('.vue'))).toEqual([])
  })
})

// R5(2026-12-16): <script>·.js 안의 디자인 값. d3·GSAP 연출의 색·길이·시간·곡선도 토큰(tokens.css)에서 읽는다
// (예: getComputedStyle(document.documentElement).getPropertyValue('--dur-…')). 문자열에 적힌 값과 연출 숫자를 찾는다.
// 뺀 파일: 테스트, 합성 데이터(reportDemos.js, 화면 코드가 가져오지 않음), 경계 규칙(boundary.rules.js, 정규식 모음)
describe('스크립트도 디자인 값을 직접 쓰지 않는다', () => {
  it('검사 규칙이 직접 쓴 값을 잡고 토큰 읽기·해시·일반 숫자는 통과시킨다', () => {
    const js = code => scriptValues(code, false)
    expect(js(`const c = '#23406D'`)).toHaveLength(1)
    expect(js(`el.style.width = '12px'`)).toHaveLength(1)
    expect(js(`gsap.to(x, { duration: 0.4 })`)).toHaveLength(1)
    expect(js(`gsap.to(x, { ease: 'power2.out' })`)).toHaveLength(1)
    expect(js(`path.attr('fill', 'rgb(0, 0, 0)')`)).toHaveLength(1)
    expect(scriptValues(`<script setup>const t = { delay: 0.2 }</script><template><p>x</p></template>`, true)).toHaveLength(1)
    expect(js(`const d = parseFloat(getComputedStyle(root).getPropertyValue('--dur-1'))`)).toEqual([])
    expect(js(`router.replace({ hash: '#' + id + '-metrics' })`)).toEqual([])
    expect(js(`const n = 12; el.style.width = 'var(--sp-2)' // 12px 주석`)).toEqual([])
    expect(scriptValues(`<template><p style="color: var(--ink)">#1</p></template>`, true)).toEqual([])
  })

  const skip = /\.test\.js$|reportDemos\.js$|boundary\.rules\.js$/
  const files = []
  const walk = dir => readdirSync(dir).forEach(name => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path)
    else if (/\.(vue|js)$/.test(name) && !skip.test(name)) files.push(path)
  })
  walk(resolve('src'))

  it.each(files)('%s', file => {
    expect(scriptValues(readFileSync(file, 'utf8'), file.endsWith('.vue'))).toEqual([])
  })
})
