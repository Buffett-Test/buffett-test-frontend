import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../App.vue'
import router from '../../router.js'
import { FOOTER, PUBLIC_FORBIDDEN } from '../../boundary.rules.js'
import { publicResponse } from '../../mocks/public.js'

const prefix = '/api/data/v1/public/'
let page

// 경로마다 합성 응답(설계 §5 형식). override로 특정 경로만 바꾼다
function serve(override = {}) {
  vi.stubGlobal('fetch', vi.fn(async url => {
    const path = url.slice(prefix.length)
    const [status, data] = override[path] ?? publicResponse(path)
    return { status, ok: status === 200, json: async () => data }
  }))
}

async function open() {
  await router.push('/')
  page = mount(App, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
}

const carousel = () => page.get('[aria-roledescription="carousel"]')
const current = () => carousel().get('[aria-roledescription="slide"][aria-current="true"]')
const button = label => carousel().findAll('button').find(b => b.attributes('aria-label') === label)
const detailCalls = () => fetch.mock.calls.map(c => c[0]).filter(u => u.startsWith(prefix + 'companies/'))

beforeEach(() => {
  document.documentElement.style.setProperty('--dwell', '6000ms')
  vi.spyOn(Math, 'random').mockReturnValue(0) // 목록 순서 그대로(첫 기업 005930부터)
})
afterEach(() => {
  page?.unmount()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.documentElement.style.removeProperty('--dwell')
})

describe('공개 홈 기업 둘러보기', () => {
  it('공개 목록에서 고른 기업의 표지를 보이고, 누르면 기업 화면으로 간다', async () => {
    serve()
    await open()
    expect(page.get('main').attributes('data-state')).toBe('ready')
    expect(carousel().attributes('aria-label')).toBe('기업 카드')
    const cover = current()
    expect(cover.text()).not.toContain('가온전자')
    expect(cover.get('[data-part=card]').attributes('aria-label')).toContain('가온전자')
    expect(cover.text()).toContain('005930')
    expect(cover.text()).toContain('코스피')
    expect(cover.text()).toContain('500.6조원')
    expect(cover.text()).toContain('2026년 1~3분기 누계')
    expect(cover.text()).toContain('3분기보고서')
    // 카드 전체가 링크 하나("기업 자료 보기"는 안내 줄, 사용자 결정 2026-12-16 3차)
    const links = cover.findAll('a')
    expect(links).toHaveLength(1)
    expect(links[0].text()).toContain('기업 자료 보기')
    expect(links[0].attributes('href')).toBe('/companies/005930')
  })

  it('머리: 큰 제목과 옆 그림 대신 화면 읽기용 제목만, 안내 문구 없음', async () => {
    serve()
    await open()
    expect(page.get('h1').text()).toBe('버핏 테스트')
    expect(page.get('h1').attributes('data-part')).toBe('sr-title')
    expect(carousel().text()).not.toContain('수집된 기업 둘러보기')
    expect(carousel().get('h2').text()).toBe('가온전자')
    expect(page.text()).not.toContain('새로고침하면')
  })

  it('첫 화면은 상세 3개로 띄우고 나머지는 뒤에서 이어 받는다(8개 안), 공개 API 밖은 부르지 않는다', async () => {
    // 넷째 상세부터 응답이 오지 않아도 첫 화면은 준비된다
    let answered = 0
    vi.stubGlobal('fetch', vi.fn(async url => {
      const path = url.slice(prefix.length)
      if (path.startsWith('companies/') && ++answered > 3) return new Promise(() => {})
      const [status, data] = publicResponse(path)
      return { status, ok: status === 200, json: async () => data }
    }))
    await open()
    expect(page.get('main').attributes('data-state')).toBe('ready')
    expect(carousel().findAll('[aria-roledescription="slide"]')).toHaveLength(3)
    page.unmount()
    serve()
    await open()
    expect(carousel().findAll('[aria-roledescription="slide"]')).toHaveLength(8)
    expect(detailCalls().length).toBeLessThanOrEqual(9) // 8개 + 수집 전 1개 건너뜀
    expect(fetch.mock.calls.every(c => c[0].startsWith(prefix))).toBe(true)
  })

  it.each([false, true])('추가 응답 중 첫 화면의 왼쪽 기업이 유지된다 (미리 이동 %s)', async early => {
    serve()
    const respond = fetch.getMockImplementation()
    const pending = []
    fetch.mockImplementation(async url => {
      if (url.startsWith(prefix + 'companies/') && detailCalls().length > 3) {
        await new Promise(resolve => pending.push(resolve))
      }
      return respond(url)
    })
    await open()
    const title = () => carousel().get('h2').text()
    const left = () => button('이전 기업: 다온반도체')
    expect(left()).toBeTruthy()
    if (early) await left().trigger('click')
    for (let i = 0; i < 5; i++) {
      pending.shift()()
      await flushPromises()
      if (early) expect(title()).toBe('다온반도체')
      else {
        expect(left()).toBeTruthy()
        expect(button('다음 기업: 누리플랫폼')).toBeTruthy()
      }
    }
    if (!early) await left().trigger('click')
    expect(title()).toBe('다온반도체')
    await button('다음 기업').trigger('click')
    expect(title()).toBe('가온전자')
    expect(carousel().text()).toContain('1 / 8')
  })

  it('수집 전(409)·목록 밖(404)·실패한 기업은 건너뛴다', async () => {
    serve({ 'companies/005930': [409, {}], 'companies/035420': [500, {}] })
    await open()
    expect(carousel().get('h2').text()).toContain('다온반도체')
    const names = carousel().findAll('[aria-roledescription="slide"]').map(s => s.get('[data-part=card]').attributes('aria-label'))
    expect(names.some(t => t.includes('가온전자') || t.includes('누리플랫폼'))).toBe(false)
  })

  it('넘김 전후에 기업명과 해당 카드는 같은 위치와 깊이로 움직인다', async () => {
    serve()
    await open()
    const checkMotion = () => {
      const names = carousel().findAll('[data-part="company-name"]')
      const cards = carousel().findAll('[aria-roledescription="slide"]')
      expect(names).toHaveLength(cards.length)
      names.forEach((name, i) => {
        expect(name.attributes('aria-hidden')).toBe(cards[i].attributes('aria-hidden'))
        expect(name.attributes('style')).toBe(cards[i].attributes('style'))
      })
    }
    checkMotion()
    await button('다음 기업').trigger('click')
    checkMotion()
  })

  it('양옆 이름으로 카드와 제목을 함께 넘기고 처음과 끝을 잇는다', async () => {
    serve()
    await open()
    const title = () => carousel().get('h2').text()
    const previous = () => carousel().get('button[aria-label^="이전 기업: "]')
    const last = previous().attributes('aria-label').split(': ')[1]
    await button('다음 기업: 누리플랫폼').trigger('click')
    expect(title()).toBe('누리플랫폼')
    expect(current().get('[data-part=card]').attributes('aria-label')).toContain(title())
    await button('이전 기업: 가온전자').trigger('click')
    await previous().trigger('click')
    expect(title()).toBe(last)
    await button('다음 기업: 가온전자').trigger('click')
    expect(title()).toBe('가온전자')
  })

  it('다음·이전 단추와 좌우 화살표로 넘기고, 위치를 "n / 전체"로 알린다', async () => {
    serve()
    await open()
    // 상세는 넘기면서 이어 부르므로 전체 수는 그때그때 읽는다
    const total = () => carousel().findAll('[aria-roledescription="slide"]').length
    expect(total()).toBeGreaterThan(1)
    expect(carousel().text()).toContain(`1 / ${total()}`)
    await button('다음 기업').trigger('click')
    await flushPromises()
    expect(carousel().get('h2').text()).toContain('누리플랫폼')
    expect(carousel().text()).toContain(`2 / ${total()}`)
    await button('이전 기업').trigger('click')
    expect(carousel().get('h2').text()).toContain('가온전자')
    await button('이전 기업').trigger('click')
    expect(carousel().text()).toContain(`${total()} / ${total()}`)
    await carousel().trigger('keydown', { key: 'ArrowRight' })
    expect(carousel().text()).toContain(`1 / ${total()}`)
  })

  it('현재 표지만 Tab으로 갈 수 있다(옆 표지는 화면 읽기·Tab에서 빠짐)', async () => {
    serve()
    await open()
    for (const slide of carousel().findAll('[aria-roledescription="slide"]')) {
      const isCurrent = slide.attributes('aria-current') === 'true'
      expect(slide.attributes('aria-hidden')).toBe(isCurrent ? undefined : 'true')
      for (const link of slide.findAll('a')) expect(link.attributes('tabindex')).toBe(isCurrent ? undefined : '-1')
    }
  })

  // 마우스 환경(정밀 포인터·hover)을 흉내 낸다. 움직임 줄이기는 끈다
  const mouseDevice = () => vi.stubGlobal('matchMedia', q => ({ matches: q.includes('hover'), addEventListener() {}, removeEventListener() {} }))

  it('카드 어디를 눌러도 기업 화면으로 간다(카드 전체가 링크, 사용자 결정 2026-12-16 3차)', async () => {
    serve()
    await open()
    const card = current().get('[data-part=card]')
    expect(card.element.tagName).toBe('A')
    expect(card.attributes('href')).toBe('/companies/005930')
    await card.trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/companies/005930'))
  })

  it('마우스 포인터를 따라 카드가 기운다: 누르지 않고 움직이기만 해도, 고정된 무대 기준으로', async () => {
    mouseDevice()
    serve()
    await open()
    const stage = carousel().get('[data-part=stage]')
    stage.element.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 500 })
    await stage.trigger('pointermove', { clientX: 400, clientY: 0, pointerType: 'mouse' })
    const style = () => current().get('[data-part=card]').attributes('style') ?? ''
    expect(style()).toContain('--lean-x: 1')
    expect(style()).toContain('--lean-y: -1')
    await stage.trigger('pointermove', { clientX: 200, clientY: 250, pointerType: 'mouse' })
    expect(style()).toContain('--lean-x: 0')
    await stage.trigger('pointerleave', { pointerType: 'mouse' })
    expect(style()).not.toContain('--lean')
  })

  it('마우스는 누르고 끌어도 넘기지 않고 포인터를 붙잡지 않는다(링크 클릭이 그대로 간다)', async () => {
    mouseDevice()
    serve()
    await open()
    const stage = carousel().get('[data-part=stage]')
    const capture = vi.fn()
    stage.element.setPointerCapture = capture
    Object.defineProperty(stage.element, 'clientWidth', { value: 400, configurable: true })
    await stage.trigger('pointerdown', { clientX: 300, pointerId: 1, button: 0, pointerType: 'mouse' })
    await stage.trigger('pointermove', { clientX: 100, pointerId: 1, pointerType: 'mouse' })
    await stage.trigger('pointerup', { clientX: 100, pointerId: 1, pointerType: 'mouse' })
    expect(capture).not.toHaveBeenCalled()
    expect(carousel().get('h2').text()).toContain('가온전자')
  })

  it('움직임 줄이기면 기울지 않는다', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
    serve()
    await open()
    const stage = carousel().get('[data-part=stage]')
    stage.element.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 500 })
    await stage.trigger('pointermove', { clientX: 400, clientY: 0, pointerType: 'mouse' })
    expect(current().get('[data-part=card]').attributes('style') ?? '').not.toContain('--lean')
  })

  // 손가락: 무대 폭의 15%를 넘겨 쓸면 넘기고, 덜 쓸면 제자리. 쓸고 난 뒤의 click은 이동으로 치지 않는다
  async function swipe(from, to) {
    const stage = carousel().get('[data-part=stage]')
    Object.defineProperty(stage.element, 'clientWidth', { value: 400, configurable: true })
    await stage.trigger('pointerdown', { clientX: from, pointerId: 1, button: 0, pointerType: 'touch' })
    await stage.trigger('pointermove', { clientX: (from + to) / 2, pointerId: 1, pointerType: 'touch' })
    await stage.trigger('pointermove', { clientX: to, pointerId: 1, pointerType: 'touch' })
    await stage.trigger('pointerup', { clientX: to, pointerId: 1, pointerType: 'touch' })
    await current().get('[data-part=card]').trigger('click')
  }

  it('휴대폰에서 손가락으로 쓸면 넘기고, 조금만 쓸면 그대로, 쓴 뒤 기업 화면으로 가지 않는다', async () => {
    serve()
    await open()
    await swipe(300, 200)
    expect(carousel().get('h2').text()).toContain('누리플랫폼')
    await swipe(100, 200)
    expect(carousel().get('h2').text()).toContain('가온전자')
    await swipe(200, 170)
    expect(carousel().get('h2').text()).toContain('가온전자')
    expect(router.currentRoute.value.path).toBe('/')
  })

  it('카드는 한 장만 보인다: 현재 카드 말고는 화면 읽기에서 빠지고 링크도 Tab에서 빠진다', async () => {
    serve()
    await open()
    const others = carousel().findAll('[aria-roledescription="slide"]:not([aria-current])')
    expect(others.length).toBeGreaterThan(0)
    expect(others.every(s => s.attributes('aria-hidden') === 'true')).toBe(true)
  })

  it('배경 그림은 카드 차례대로 고정 순서(n번째 카드 → n번 그림), 현재와 다음 것만 미리 받는다', async () => {
    serve()
    await open()
    const layers = () => page.findAll('[data-part=backdrop] [data-step]')
    const active = () => page.get('[data-part=backdrop] [data-active]')
    expect(page.get('[data-part=backdrop]').attributes('aria-hidden')).toBe('true')
    expect(active().attributes('style')).toContain('showcase-01')
    expect(layers().map(l => l.attributes('data-step'))).toEqual(['1', '2'])
    await button('다음 기업').trigger('click')
    expect(active().attributes('style')).toContain('showcase-02')
    await button('이전 기업').trigger('click')
    await button('이전 기업').trigger('click')
    const total = carousel().findAll('[aria-roledescription="slide"]').length
    expect(active().attributes('style')).toContain(`showcase-0${total}`)
  })

  it('카드가 n개(<8)면 1~n번 그림만 쓴다', async () => {
    const [, list] = publicResponse('companies')
    serve({ companies: [200, { ...list, companies: list.companies.slice(0, 3) }] })
    await open()
    for (let i = 0; i < 5; i++) await button('다음 기업').trigger('click')
    const steps = page.findAll('[data-part=backdrop] [data-step]').map(l => Number(l.attributes('data-step')))
    expect(Math.max(...steps)).toBe(3)
  })

  it('--dwell마다 저절로 넘기고, 정지 단추로 멈춘다', async () => {
    vi.useFakeTimers()
    serve()
    await open()
    await vi.advanceTimersByTimeAsync(6000)
    expect(carousel().get('h2').text()).toContain('누리플랫폼')
    await button('자동 넘김 멈춤').trigger('click')
    expect(button('자동 넘김 재생')).toBeTruthy()
    await vi.advanceTimersByTimeAsync(18000)
    expect(carousel().get('h2').text()).toContain('누리플랫폼')
  })

  it('카드 무대에 마우스를 올리거나 카드에 포커스가 있으면 자동 넘김을 쉰다', async () => {
    vi.useFakeTimers()
    serve()
    await open()
    const stage = carousel().get('[data-part=stage]')
    await stage.trigger('pointerenter')
    await vi.advanceTimersByTimeAsync(12000)
    expect(carousel().get('h2').text()).toContain('가온전자')
    await stage.trigger('pointerleave')
    await vi.advanceTimersByTimeAsync(6000)
    expect(carousel().get('h2').text()).toContain('누리플랫폼')
    await current().get('[data-part=card]').trigger('focusin')
    await vi.advanceTimersByTimeAsync(12000)
    expect(carousel().get('h2').text()).toContain('누리플랫폼')
  })

  it('조작 줄에 마우스·포커스가 있어도 재생을 누르면 바로 다시 넘긴다', async () => {
    vi.useFakeTimers()
    serve()
    await open()
    await button('자동 넘김 멈춤').trigger('click')
    // 마우스로 누르면 포인터는 영역 안, 포커스는 단추에 남는다
    await carousel().trigger('pointerenter')
    await button('자동 넘김 재생').trigger('focusin')
    await button('자동 넘김 재생').trigger('click')
    await vi.advanceTimersByTimeAsync(6000)
    expect(carousel().get('h2').text()).toContain('누리플랫폼')
  })

  // 사용자 결정 2026-12-21: 움직임 줄이기여도 자동 넘김은 켜 두고, 넘기는 모양만 흐려짐으로 바꾼다(CSS 검사는 아래)
  it('움직임 줄이기 설정이어도 멈춤 단추로 시작해 --dwell마다 넘긴다', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('matchMedia', q => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {} }))
    serve()
    await open()
    expect(button('자동 넘김 멈춤')).toBeTruthy()
    await vi.advanceTimersByTimeAsync(6000)
    expect(carousel().get('h2').text()).toContain('누리플랫폼')
  })

  it('빌드가 --dwell을 초 단위(3000ms → 3s)로 줄여도 같은 간격으로 넘긴다', async () => {
    vi.useFakeTimers()
    document.documentElement.style.setProperty('--dwell', '6s')
    serve()
    await open()
    await vi.advanceTimersByTimeAsync(5900)
    expect(carousel().get('h2').text()).toContain('가온전자')
    await vi.advanceTimersByTimeAsync(100)
    expect(carousel().get('h2').text()).toContain('누리플랫폼')
  })

  it('기업 목록은 카드 8개가 아닌 전체 응답의 시장별 수와 기준일을 표시한다', async () => {
    serve()
    await open()
    const overview = page.get('.destinations')
    expect(overview.text()).toContain('11개 기업')
    expect(overview.findAll('dl div').map(row => row.text())).toEqual(['코스피7개', '코스닥4개'])
    expect(overview.text()).toContain('2026-12-08 기준')
    expect(overview.get('.market-split').element.style.gridTemplateColumns).toBe('7fr 4fr')
    expect(fetch.mock.calls.filter(([url]) => url === prefix + 'companies')).toHaveLength(1)
  })

  it('350개 목록의 구성은 화면에 들어올 때 한 번만 펼친다', async () => {
    let notify
    const disconnect = vi.fn()
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback) { notify = callback }
      observe() {}
      disconnect = disconnect
    })
    const companies = Array.from({ length: 350 }, (_, i) => ({
      market: i < 200 ? 'KOSPI' : 'KOSDAQ', name: '기업' + i, stockCode: String(i).padStart(6, '0'),
    }))
    serve({ companies: [200, { companies }] })
    await open()
    const summary = page.get('.composition')
    expect(summary.text()).toContain('350개 기업')
    expect(summary.get('.market-split').element.style.gridTemplateColumns).toBe('200fr 150fr')
    notify([{ isIntersecting: false }])
    expect(summary.classes()).toContain('pending')
    notify([{ isIntersecting: true }])
    expect(summary.classes()).not.toContain('pending')
    expect(disconnect).toHaveBeenCalledOnce()
  })

  it('목록을 못 불러오면 안내와 이동 링크가 남고 재시도 후 집계를 갱신한다', async () => {
    serve({ companies: [500, {}] })
    await open()
    expect(carousel().get('[role=alert]').text()).toContain('기업 자료를 불러오지 못했습니다')
    expect(page.get('.destinations a').text()).toContain('기업 목록')
    expect(page.get('.destinations').text()).toContain('불러오지 못했습니다')
    expect(page.text()).toContain('코스닥 150')
    serve()
    await carousel().get('[role=alert] button').trigger('click')
    await flushPromises()
    expect(carousel().get('h2').text()).toContain('가온전자')
    expect(page.get('.destinations').text()).toContain('11개 기업')
  })

  it('보일 기업이 없으면 빈 상태 문구', async () => {
    serve({ companies: [200, { companies: [] }] })
    await open()
    expect(carousel().text()).toContain('아직 수집한 기업이 없습니다')
    expect(page.get('.destinations').text()).toContain('아직 수집한 기업이 없습니다')
    expect(page.find('.market-split').exists()).toBe(false)
    expect(page.get('main').attributes('data-state')).toBe('ready')
  })

  it('불러오는 동안 data-state는 loading', async () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    await router.push('/')
    page = mount(App, { global: { plugins: [router] } })
    await flushPromises()
    expect(page.get('main').attributes('data-state')).toBe('loading')
  })
})

describe('공개 홈 시장 흐름 한 줄', () => {
  it('지표 5개의 최신값을 보이고 시장 흐름으로 이어진다', async () => {
    serve()
    await open()
    const strip = page.get('[aria-label="시장 흐름 최신값"]')
    for (const text of ['기준금리', '2.5%', '원/달러 환율', '1,385.2원', 'GDP 성장률']) expect(strip.text()).toContain(text)
    expect(strip.find('a[href="/market"]').exists()).toBe(true)
  })

  it('지표를 못 불러오면 그 자리만 안내한다', async () => {
    serve({ macro: [500, {}] })
    await open()
    expect(page.text()).toContain('지표를 불러오지 못했습니다')
    expect(carousel().get('h2').text()).toContain('가온전자')
  })
})

it('공개 홈 경계: 고지·출처, 금지 항목·/r/ 링크 없음', async () => {
  serve()
  await open()
  const text = page.text()
  expect(text.replace(/\s+/g, ' ')).toContain(FOOTER.notice)
  expect(text).toContain(FOOTER.publicSources)
  expect(PUBLIC_FORBIDDEN.filter(rule => rule.test(text))).toEqual([])
  expect(page.find('[href^="/r/"]').exists()).toBe(false)
})

describe('공개 홈 숫자 활자 굴리기(사용자 결정 2026-12-17)', () => {
  it('표지 금액은 화면 읽기용 실제 값과, 자릿수마다 굴러가는 활자 면으로 나뉜다', async () => {
    serve()
    await open()
    const dd = current().findAll('dd')[0]
    expect(dd.get('.visually-hidden').text()).toBe('500.6조원')
    const face = dd.get('[data-part=roll-face]')
    expect(face.attributes('aria-hidden')).toBe('true')
    expect(face.text()).toBe('') // 글자는 CSS가 그린다(화면 읽기·복사에 섞이지 않게)
    expect(face.findAll('span').map(s => s.attributes('data-c')).join('')).toBe('500.6조원')
    const digits = face.findAll('[data-part=roll]')
    expect(digits.map(s => s.attributes('style'))).toEqual([
      expect.stringContaining('--d: 5'), expect.stringContaining('--d: 0'), expect.stringContaining('--d: 0'), expect.stringContaining('--d: 6'),
    ])
  })
})

describe('공개 홈 스크롤 잉크(사용자 결정 2026-12-17: 로딩이 아니라 스크롤에 따라)', async () => {
  // 선 길이는 스크롤 위치에 묶인다(CSS animation-timeline: view()). jsdom은 스크롤 연동을 그리지 못하므로 CSS 약속을 읽어 본다.
  // 실제 그어짐은 Chrome 스크롤 실측(실행기록 12-17)
  const { readFileSync } = await import('node:fs')
  const css = readFileSync('src/views/public/public.css', 'utf8')
  const block = css.slice(css.indexOf('@supports (animation-timeline: view())'))

  it('지원하는 브라우저에서 움직임을 줄이지 않았을 때만, 세 구역의 괘선이 스크롤 위치에 묶인다', () => {
    expect(block.length).toBeGreaterThan(40)
    for (const part of ['.showcase', '.pulse', '.destinations']) expect(block).toContain(part)
    expect(block).toMatch(/animation-timeline:\s*view\(\)/)
    expect(block).toMatch(/animation-range:[^;]*var\(--ink-reach\)/)
    expect(css.slice(0, css.indexOf('@supports (animation-timeline: view())'))).toMatch(/prefers-reduced-motion: no-preference\)\s*\{\s*$/)
  })

  it('로딩 때 긋는 방식(data-ink)은 쓰지 않는다', async () => {
    serve()
    await open()
    expect(page.find('[data-ink]').exists()).toBe(false)
  })
})

describe('공개 홈 둘러보기의 움직임 줄이기(사용자 결정 2026-12-21)', async () => {
  // 자동 넘김은 그대로 두고, 카드가 돌아 나가는 움직임(transform)만 제자리 흐려짐(opacity)으로 바꾼다.
  // 움직임 줄이기를 켜지 않은 컴퓨터의 규칙은 이 블록 밖이라 바뀌지 않는다
  const { readFileSync } = await import('node:fs')
  const css = readFileSync('src/views/public/public.css', 'utf8')
  const start = css.indexOf('@media (prefers-reduced-motion: reduce)')
  const reduce = css.slice(start, css.indexOf('@media (min-width: 720px)', start))

  it('카드는 옆으로 돌지 않고 제자리에서 흐려지며 바뀐다(손가락으로 끄는 만큼만 따라온다)', () => {
    expect(reduce).toMatch(/\.slide\s*\{[^}]*transform:\s*translateX\(calc\(var\(--pull, 0\) \* 100%\)\)/)
    expect(reduce).toMatch(/\.slide\s*\{[^}]*transition:\s*opacity var\(--turn\) var\(--curve\)/)
  })

  it('배경 그림은 흐려지며 바뀌고, 진행 선은 넘김 간격을 보인다. 숫자 굴리기와 이름 띠 이동은 끈다', () => {
    expect(reduce).not.toMatch(/\.backdrop > \*/)
    expect(reduce).not.toMatch(/progress span\s*\{\s*animation:\s*none/)
    expect(reduce).not.toMatch(/\.name-slot[^{]*\{\s*transition:\s*none/)
    expect(reduce).toMatch(/\.roll::before\s*\{\s*transition:\s*none/)
  })
})
