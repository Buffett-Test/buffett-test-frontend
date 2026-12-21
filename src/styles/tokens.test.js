// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// 디자인 값의 원본은 tokens.css 한 곳이다(AGENTS.md 문서 지도). 이 테스트는 그 약속과 대비 기준을 지킨다.
// 화면 파일에 값을 직접 쓰지 않았는지는 raw-values.test.js 한 곳에서 본다(개선계획 R5, 중복 제거 2026-12-16).
const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8')
const tokens = Object.fromEntries([...css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(m => [m[1], m[2].trim()]))

it('첫 표지의 영문 명조를 미리 불러온다', () => {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8')
  const imprint = readFileSync(new URL('./imprint.css', import.meta.url), 'utf8')
  expect(imprint).toContain('var(--font-figure)')
  const file = css.match(/font-family: InstrumentSerif;\s+src: url\('([^']+)'/)[1]
  expect(html).toContain(`rel="preload" href="${file}"`)
})

it('첫 표지는 활자가 찍히는 동안 두 괘선을 차례로 시작하고 준비된 화면을 1초 안에 연다', () => {
  const ms = key => parseFloat(tokens[key])
  expect(ms('--imprint-rule-start')).toBeLessThan(ms('--imprint-fine-start'))
  expect(ms('--imprint-fine-start')).toBeLessThan(ms('--turn'))
  expect(ms('--imprint-fine-start') + ms('--imprint-stroke')).toBeLessThanOrEqual(ms('--draw'))
  expect(ms('--draw') + ms('--slide')).toBeLessThanOrEqual(1000)
})

it('소개 기업 카드의 모바일 크기는 기본의 80%로 제한한다', () => {
  expect(tokens['--cover-mobile-scale']).toBe('0.8')
  expect(tokens['--fs-cover-mobile']).toBe('13px')
  expect(tokens['--cover-max']).toBe('300px')
})

it('소개 시장 흐름의 최신값은 26px로 표시한다', () => {
  expect(tokens['--fs-pulse-value']).toBe('26px')
})

it('소개 기업명에만 Regular 서브셋을 쓰고 첫 로딩에서 기다리지 않는다', () => {
  const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
  const home = read('../views/public/public.css')
  expect(tokens['--font-company']).toMatch(/InstrumentSerif.*LedgerHan.*MaruBuri/)
  expect(tokens['--fw-company']).toBe('400')
  expect(tokens['--fs-company']).toBe('36px')
  expect(tokens['--fs-company-wide']).toBe('60px')
  expect(tokens['--company-scale-x']).toBe('1')
  expect(tokens['--company-scale-y']).toBe('1')
  expect(home.match(/\.name-slot\s*\{([^}]+)/)?.[1]).toMatch(/var\(--fw-company\).*var\(--font-company\)/)
  const face = css.match(/@font-face\s*\{\s*font-family: LedgerHan;([^}]+)/)?.[1]
  expect(face).toContain('font-display: swap')
  expect(face).toContain('font-weight: 400')
  const url = face.match(/url\('([^']+)'\)/)[1]
  expect(readFileSync(new URL('../../public' + url, import.meta.url)).length).toBeLessThan(150000)
  expect(read('../../index.html')).not.toContain(url)
  expect(read('../main.js')).not.toContain('--font-company')
})

function luminance(hex) {
  const [r, g, b] = hex.match(/\w\w/g).map(h => {
    const c = parseInt(h, 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

// tokens.css의 값은 본격 개발 때 채운다(사용자 결정 2026-12-15). :root가 생기면 아래 검사가 자동으로 켜진다.
const filled = /:root\s*\{/.test(css)

describe.skipIf(!filled)('디자인 토큰 (tokens.css 작성 후 활성)', () => {
  it('디자인_체계_융합 3절의 토큰이 모두 있다', () => {
    const required = [
      '--fs-meta', '--fs-body', '--fs-lead', '--fs-head', '--fs-display',
      '--lh-meta', '--lh-body', '--lh-lead', '--lh-head', '--lh-display',
      '--ls-body', '--ls-lead', '--ls-head', '--ls-display',
      '--sp-1', '--sp-2', '--sp-3', '--sp-4', '--sp-5', '--sp-6', '--sp-7', '--gutter',
      '--rule', '--rule-dot', '--rule-strong', '--band',
      '--paper', '--paper-2', '--ink', '--ink-body', '--ink-2', '--blue', '--rise', '--fall',
      '--font-title', '--font-label', '--font-sub', '--font-body', '--font-figure', '--font-ui',
      '--radius', '--radius-circle', '--shadow', '--min-text', '--min-target',
      '--fw-regular', '--fw-strong', '--measure', '--tab-rule',
      '--grain', '--grain-size', '--grain-opacity', '--stain', '--stain-size', '--stain-opacity',
      '--vignette', '--press-scale', '--press-frequency', '--press-blur',
      '--art-side-opacity', '--art-footer-opacity', '--art-under-text-max',
    ]
    expect(required.filter(name => !(name in tokens))).toEqual([])
  })

  it('버튼·보조 정보 글꼴(--font-ui)은 Pretendard가 맨 앞이다(장치_정리 2절, 고정폭이 영문·숫자에 섞이지 않게)', () => {
    expect(tokens['--font-ui']?.split(',')[0].trim()).toBe('Pretendard')
  })

  it('글꼴 목록은 각 웹 글꼴 바로 뒤에 크기 맞춘 대체 글꼴을 둔다(InterTight 제외)', () => {
    const fonts = Object.entries(tokens).filter(([name]) => name.startsWith('--font-'))
    for (const [name, list] of fonts) {
      for (const face of ['MaruBuri', 'Pretendard', 'FragmentMono', 'InstrumentSerif']) {
        const items = list.split(',').map(s => s.trim().replace(/'/g, ''))
        const i = items.indexOf(face)
        if (i >= 0) expect(items[i + 1], name).toBe(face + ' Fallback')
      }
    }
  })

  it('종이 질감은 융합 3-8 시안 값 그대로다(사용자 선택 ③ 아주 고운 입자 + 얼룩)', () => {
    const svg = name => decodeURIComponent(tokens[name])
    expect(svg('--grain')).toMatch(/feTurbulence type='fractalNoise' baseFrequency='1.6' numOctaves='1'/)
    expect(svg('--grain')).toMatch(/-1.1 0 0 0 0.62'/) // 알파 = 0.62 − 1.1 × 노이즈
    expect(tokens['--grain-opacity']).toBe('0.3')
    expect(svg('--stain')).toMatch(/baseFrequency='0.011' numOctaves='3'/)
    expect(svg('--stain')).toMatch(/0.9 0 0 0 -0.35'/) // 알파 = 0.9 × 노이즈 − 0.35
    expect(tokens['--stain-opacity']).toBe('0.5')
  })

  it('종이 층은 화면에 고정된 한 장이고, 누름을 막지 않고, 인쇄에서 빠진다', () => {
    const paper = readFileSync(new URL('./paper.css', import.meta.url), 'utf8')
    const screen = paper.split('@media print')[0]
    const blocks = screen.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map(chunk => chunk.split('{'))
    for (const layer of ['body::before', 'body::after']) {
      // 이 층에 걸리는 모든 규칙(묶은 선택자 포함)을 합쳐서 본다
      const rule = blocks.filter(([selectors]) => selectors?.split(',').some(s => s.trim() === layer)).map(([, body]) => body).join(';')
      expect(rule, layer).toMatch(/position:\s*fixed/)
      expect(rule, layer).toMatch(/pointer-events:\s*none/)
    }
    expect(paper).not.toMatch(/background-attachment:\s*fixed/) // iOS에서 다르게 동작
    expect(paper).toMatch(/@media print[^{]*\{[^@]*body::before[^@]*display:\s*none/)
  })

  it('대제목은 PER 표기의 라벨 글꼴을 굵게 쓴다(사용자 결정 2026-12-16)', () => {
    expect(tokens['--font-heading']).toBe(tokens['--font-label'])
    const rule = (file, selector) => {
      const source = readFileSync(new URL(file, import.meta.url), 'utf8')
      return source.slice(source.indexOf(selector)).split('}')[0]
    }
    for (const [file, selector] of [
      ['../views/private/report.css', '& .identity h2 {'],
      ['../views/public/public.css', '& h1 {'],
    ]) {
      expect(rule(file, selector), file + ' ' + selector).toMatch(/font:\s*var\(--fw-heading\)\s+var\(--fs-[a-z]+\)\/var\(--lh-[a-z]+\)\s+var\(--font-heading\)/)
    }
    // 제호 "주간 리포트"·"버핏 테스트"는 원래 제목 글꼴을 SemiBold로(사용자 결정 2026-12-16)
    expect(rule('../views/private/report.css', '& h1 {')).toMatch(/font:\s*var\(--fw-heading\)\s+var\(--fs-display\)\/var\(--lh-display\)\s+var\(--font-title\)/)
    // 공개 h1의 굵기·크기(넓은 화면 확대 포함)는 그대로 두고 글꼴만 바꾼다
    expect(rule('../views/public/public.css', '& h1.masthead {')).toMatch(/font-family:\s*var\(--font-title\)/)
    expect(tokens['--fw-heading']).toBe(tokens['--fw-strong'])
  })

  it('리포트 장 본문(근거 문단)은 주석 메타(가용 시점 줄)와 같은 글꼴이다(사용자 결정 2026-12-16)', () => {
    const css = readFileSync(new URL('../views/private/report.css', import.meta.url), 'utf8')
    expect(css).toMatch(/& \.meta[^{]*\{\s*font:[^;]*var\(--font-ui\)/)
    expect(css.slice(css.indexOf('& .grounds {')).split('}')[0]).toMatch(/font-family:\s*var\(--font-ui\)/)
  })

  it('공개 제목 그림은 시장 흐름과 기업이 다르고 리포트의 옆 그림을 쓰지 않는다(사용자 결정 2026-12-17)', () => {
    const css = readFileSync(new URL('../views/public/public.css', import.meta.url), 'utf8')
    for (const name of ['head-market.webp', 'head-company.webp']) {
      expect(css).toContain('/images/' + name)
      expect(readFileSync(new URL('../../public/images/' + name, import.meta.url)).length).toBeLessThan(80 * 1024)
    }
    expect(css).not.toContain('side.webp')
    expect(tokens['--art-title-opacity']).toBeTruthy()
  })

  it('일반 글자 16px, 당시 지표의 비교·기간·범위·계산식 14px, 누름 44px', () => {
    expect(tokens['--fs-metric-note']).toBe('14px')
    expect(tokens['--fs-meta']).toBe('16px')
    expect(tokens['--min-text']).toBe('16px')
    expect(tokens['--min-target']).toBe('44px')
  })

  it.each([
    ['--ink', '--paper'], ['--ink', '--paper-2'],
    ['--ink-body', '--paper'], ['--ink-body', '--paper-2'],
    ['--ink-2', '--paper'], ['--ink-2', '--paper-2'],
    ['--blue', '--paper'], ['--blue', '--paper-2'],
    ['--rise', '--paper'], ['--rise', '--paper-2'], ['--fall', '--paper'], ['--fall', '--paper-2'],
  ])('%s 글자가 %s 바탕에서 4.5:1 이상', (fg, bg) => {
    expect(contrast(tokens[fg], tokens[bg])).toBeGreaterThanOrEqual(4.5)
  })
  it('가장자리 그늘은 8% 이하다 (바탕 B 질감 위 --ink-2 대비 4.5:1, 사용자 결정 2026-12-16)', () => {
    // 14%에서 게이트 G6 종이 대비가 4.37:1(360px)·4.29:1(1280px)로 모자랐고 8%에서 4.58:1이었다(개선계획 M6).
    const alpha = Number(tokens['--vignette'].match(/(\d+(?:\.\d+)?)%,\s*transparent\)/)[1])
    expect(alpha).toBeLessThanOrEqual(8)
  })
})

describe('공개 홈 둘러보기 자동 넘김', () => {
  it('3초마다 다음 기업으로 넘긴다(사용자 결정 2026-12-17)', () => {
    expect(tokens['--dwell']).toBe('3000ms')
  })
})

describe('공개 홈 활자 굴리기·잉크 시간', () => {
  it('토큰이 있다(사용자 결정 2026-12-17)', () => {
    for (const name of ['--roll', '--roll-step']) expect(tokens[name], name).toMatch(/^\d+ms$/)
    expect(tokens['--ink-reach']).toMatch(/^\d+vh$/)
  })
})
