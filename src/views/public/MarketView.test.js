// 시장 흐름 지면(사용자 결정 2026-12-17): 그날의 지표판·다섯 그래프 함께 훑기·신문 지면 꾸미기.
// 기존 시장 흐름 약속(Public.test.js)은 그대로 두고, 더한 것만 여기서 본다
import { mount, flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import App from '../../App.vue'
import router from '../../router.js'
import { PUBLIC_FORBIDDEN } from '../../boundary.rules.js'

let page
afterEach(() => {
  page?.unmount()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const series = [
  { key: 'BASE_RATE', name: '기준금리', unit: 'RATIO', fetchedAt: '2026-11-21T06:00:00+09:00',
    points: [{ period: '2026-09', value: 0.03 }, { period: '2026-10', value: 0.0275 }, { period: '2026-11', value: 0.025 }] },
  { key: 'USD_KRW', name: '원/달러 환율', unit: 'KRW_PER_USD', fetchedAt: '2026-11-21T06:00:00+09:00',
    points: [{ period: '2026-09-01', value: 1300 }, { period: '2026-10-15', value: 1350 }, { period: '2026-11-20', value: 1400 }] },
]
// 지면 날짜: 2026-09-01, 2026-10-01, 2026-10-15, 2026-11-01, 2026-11-20

async function open() {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 200, ok: true, json: async () => ({ source: '한국은행 ECOS', series }) }))
  await router.push('/market')
  page = mount(App, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  expect(PUBLIC_FORBIDDEN.filter(rule => rule.test(page.text()))).toEqual([])
}
const board = () => page.get('input[type=range][aria-label="지면 날짜"]')
const section = name => page.findAll('.figures section').find(s => s.get('h2').text() === name)
const big = name => section(name).get('strong').text()
const chart = name => section(name).get('[role=slider]')

describe('그날의 지표판', () => {
  it('발행일 줄은 가장 최근 관측일, 날짜 막대는 맨 오른쪽', async () => {
    await open()
    expect(page.get('[data-part=dateline]').text()).toContain('2026년 11월 20일자')
    expect(board().attributes('max')).toBe('4')
    expect(board().element.value).toBe('4')
    expect(board().attributes('aria-valuetext')).toBe('2026년 11월 20일')
    expect(page.findAll('[data-part=change]').length).toBeGreaterThan(0)
  })

  it('날짜를 옮기면 다섯 값·관측 시점·발행일·그래프 위치·변화량이 그날 기준으로 바뀐다', async () => {
    await open()
    await board().setValue('2')
    expect(page.get('[data-part=dateline]').text()).toContain('2026년 10월 15일자')
    expect(big('기준금리')).toBe('2.8%')
    expect(big('원/달러 환율')).toBe('1,350.0원')
    expect(section('기준금리').text()).toContain('2026-10')
    expect(section('원/달러 환율').text()).toContain('2026-10-15')
    expect(chart('기준금리').attributes('aria-valuetext')).toBe('2026-10 · 2.8%')
    // 변화량도 그날까지의 관측만으로 같은 규칙(사용자 결정 2026-12-17)
    const change = name => section(name).get('[data-part=change]')
    expect(change('기준금리').attributes('data-direction')).toBe('down')
    expect(change('기준금리').text().replace(/\s+/g, ' ')).toBe('0.25%p 하락 2026-10부터')
    expect(change('원/달러 환율').attributes('data-direction')).toBe('up')
    expect(change('원/달러 환율').text().replace(/\s+/g, ' ')).toBe('3.85% 상승 전주 대비')
    await board().setValue('0')
    expect(section('기준금리').find('[data-part=change]').exists()).toBe(false) // 그날 전 관측이 없으면 비교하지 않는다
    // 막대 폭이 바뀌지 않게 따로 단추를 두지 않는다(사용자 결정 2026-12-17: 끄는 중 단추가 생겼다 사라지며 막대가 흔들림)
    expect(page.get('[data-part=dateline]').find('button').exists()).toBe(false)
    await board().setValue('4')
    expect(big('기준금리')).toBe('2.5%')
    expect(change('기준금리').text().replace(/\s+/g, ' ')).toBe('0.25%p 하락 2026-11부터')
  })

  it('그래프 선·막대 색은 오른쪽 위 변화량의 상승·하락을 따르고, 비교가 없으면 기본 잉크다 (사용자 결정 2026-12-18)', async () => {
    await open()
    const tone = name => chart(name).attributes('data-direction')
    expect(tone('기준금리')).toBe('down')
    expect(tone('원/달러 환율')).toBe('up')
    await board().setValue('0') // 그날 전 관측이 없어 변화량 줄이 없다
    expect(tone('기준금리')).toBeUndefined()
    await board().setValue('4')
    // 그래프에서 시점을 고르면(클릭·훑기) 다섯 그래프 색이 그 시점의 변화량을 따른다. 큰 값·변화량 글자는 지면 날짜 그대로
    const usd = chart('원/달러 환율')
    usd.element.getBoundingClientRect = () => ({ left: 0, width: 300 })
    await usd.trigger('pointerdown', { clientX: 0, pointerType: 'mouse' }) // 2026-09-01: 앞선 관측이 없다
    expect(tone('기준금리')).toBeUndefined()
    expect(tone('원/달러 환율')).toBeUndefined()
    expect(section('기준금리').get('[data-part=change]').attributes('data-direction')).toBe('down')
    await usd.trigger('pointerleave', { pointerType: 'mouse' })
    expect(tone('기준금리')).toBe('down')
    const css = readFileSync('src/views/public/MacroTrend.vue', 'utf8')
    expect(css).toMatch(/\[data-direction=["']?up["']?\][^{]*\{[^}]*var\(--rise\)/)
    expect(css).toMatch(/\[data-direction=["']?down["']?\][^{]*\{[^}]*var\(--fall\)/)
  })

  it('막대 그래프는 고른 시점(없으면 지면 날짜)의 막대 하나만 그 시점 변화량 색이다 (사용자 결정 2026-12-18)', async () => {
    series.push({ key: 'CPI', name: '소비자물가 상승률', unit: 'RATIO', fetchedAt: '2026-11-21T06:00:00+09:00',
      points: [{ period: '2026-09', value: 0.021 }, { period: '2026-10', value: 0.024 }, { period: '2026-11', value: 0.019 }] })
    try {
      await open()
      const cpi = () => chart('소비자물가 상승률')
      const marked = () => cpi().findAll('rect').map(r => r.attributes('data-current') !== undefined)
      expect(cpi().attributes('data-direction')).toBe('down')
      expect(marked()).toEqual([false, false, true])
      await board().setValue('2') // 2026-10-15 지면: 10월 관측까지, 전월 대비 상승
      expect(cpi().attributes('data-direction')).toBe('up')
      expect(marked()).toEqual([false, true, false])
      await board().setValue('4')
      await cpi().trigger('keydown', { key: 'ArrowLeft' }) // 10월 막대를 고른다: 전월 대비 상승
      expect(cpi().attributes('data-direction')).toBe('up')
      expect(marked()).toEqual([false, true, false])
      await cpi().trigger('blur') // 고른 시점을 놓으면 지면 날짜로
      expect(cpi().attributes('data-direction')).toBe('down')
      expect(marked()).toEqual([false, false, true])
      const css = readFileSync('src/views/public/MacroTrend.vue', 'utf8')
      expect(css).toMatch(/\[data-direction=["']?up["']?\][^{]*\[data-current\][^{]*\{[^}]*var\(--rise\)/)
    } finally {
      series.pop()
    }
  })

  it('큰 값은 활자 굴리기 면과 화면 읽기용 실제 값으로 나뉜다', async () => {
    await open()
    const strong = section('기준금리').get('strong')
    expect(strong.get('[data-part=roll-face]').attributes('aria-hidden')).toBe('true')
    expect(strong.get('.visually-hidden').text()).toBe('2.5%')
  })
})

describe('날짜 눈금자(사용자 결정 2026-12-17)', () => {
  const marks = () => page.findAll('[data-part=scale] [data-part=mark]')

  it('달 이름과 눈금을 막대와 같은 자리에 두고 화면 읽기에서는 막대만 읽힌다', async () => {
    await open()
    expect(page.get('[data-part=scale]').attributes('aria-hidden')).toBe('true')
    expect(marks().map(m => m.text())).toEqual(['9월', '', '', '10월', '', '', '11월'])
    expect(marks().find(m => m.text() === '10월').attributes('style')).toContain('25%') // 5일 중 둘째 = 1/4
  })

  it('그래프를 훑는 동안 눈금자에도 그 날짜를 표시하고 바늘은 움직이지 않는다', async () => {
    await open()
    const peek = () => page.find('[data-part=scale] [data-part=peek]')
    expect(peek().exists()).toBe(false)
    await chart('원/달러 환율').trigger('keydown', { key: 'ArrowLeft' })
    expect(peek().attributes('style')).toContain('50%') // 2026-10-15
    expect(board().element.value).toBe('4')
    await chart('원/달러 환율').trigger('blur')
    expect(peek().exists()).toBe(false)
  })
})

describe('다섯 그래프 함께 훑기', () => {
  it('한 그래프를 포인터로 훑으면 다른 그래프도 같은 날짜를 가리키고, 큰 값은 그대로, 떠나면 원래대로', async () => {
    await open()
    const usd = chart('원/달러 환율')
    usd.element.getBoundingClientRect = () => ({ left: 0, width: 300 })
    await usd.trigger('pointermove', { clientX: 0, pointerType: 'mouse' })
    expect(usd.attributes('aria-valuetext')).toBe('2026-09-01 · 1,300.0원')
    expect(chart('기준금리').attributes('aria-valuetext')).toBe('2026-09 · 3.0%')
    expect(section('기준금리').text()).toContain('2026-09 · 3.0%')
    expect(big('기준금리')).toBe('2.5%')
    await usd.trigger('pointerleave', { pointerType: 'mouse' })
    expect(chart('기준금리').attributes('aria-valuetext')).toBe('2026-11 · 2.5%')
  })

  it('키보드로 훑어도 같이 움직이고, 포커스를 떠나면 지면 날짜로 돌아간다', async () => {
    await open()
    await board().setValue('2')
    await chart('원/달러 환율').trigger('keydown', { key: 'Home' })
    expect(chart('기준금리').attributes('aria-valuetext')).toBe('2026-09 · 3.0%')
    await chart('원/달러 환율').trigger('blur')
    expect(chart('기준금리').attributes('aria-valuetext')).toBe('2026-10 · 2.8%')
  })
})

describe('신문 지면 꾸미기', () => {
  it('제호 아래 발행일 줄에 출처를 함께 적는다', async () => {
    await open()
    const line = page.get('[data-part=dateline]')
    expect(line.text()).toContain('한국은행 ECOS')
    expect(line.element.previousElementSibling.tagName).toBe('H1')
  })

  it('지표 사이 괘선은 스크롤 위치에 묶여 그어진다(움직임 줄이기·미지원은 테두리 그대로)', () => {
    const css = readFileSync('src/views/public/public.css', 'utf8')
    const block = css.slice(css.indexOf('@supports (animation-timeline: view())'))
    expect(block).toContain('.figures section + section')
  })
})
