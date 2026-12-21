import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import ReportView from './ReportView.vue'
import { reportDemos } from './reportDemos.js'
import { FOOTER } from '../../boundary.rules.js'

// B03 합성 응답은 architecture 원본을 읽기만 한다(복사하지 않음, 작업규칙 §2)
const example = JSON.parse(readFileSync(
  resolve(process.cwd(), '../buffett-test-architecture/docs/architecture/examples/report-response.json'), 'utf8',
))

function respond(status, body) {
  globalThis.fetch = vi.fn().mockResolvedValue({ status, ok: status < 400, json: async () => body })
}

async function open(path) {
  const router = createRouter({ history: createMemoryHistory(), routes: [
    { path: '/r/:token', component: ReportView },
    { path: '/', component: { render: () => null } },
    { path: '/companies/:stockCode', component: { render: () => null } },
  ] })
  router.push(path)
  await router.isReady()
  const wrapper = mount(ReportView, { global: { plugins: [router] }, attachTo: document.body })
  await flushPromises()
  return { wrapper, router }
}

beforeEach(() => { window.scrollTo = vi.fn() })
afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks() })

// 테스트는 클래스·태그 구조로 찾지 않는다. role·aria·글자로 찾고, 역할로 못 찾는 묶음만 data-part로 찾는다(작업규칙 §2)
const tab = (wrapper, name) => wrapper.findAll('[role=tab]').find(t => t.text().includes(name))
const panel = wrapper => wrapper.get('[role=tabpanel]')

it.each(['metrics', 'evidence'])('%s 본문에 포인터를 올려도 종이 조명이 생기지 않는다', async section => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  respond(200, example)
  const { wrapper } = await open('/r/x#005930-' + section)
  try {
    await panel(wrapper).get('h2').trigger('pointermove', { clientX: 120, clientY: 180 })
    expect(panel(wrapper).find('[style*="--light-x:"], [style*="--mx:"]').exists()).toBe(false)
  } finally {
    wrapper.unmount()
    vi.unstubAllGlobals()
  }
})

it('제목 위에는 조명을 만들지 않고 그림을 떠나면 표지의 기울기를 초기화한다', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  respond(200, example)
  const { wrapper } = await open('/r/x')
  try {
    const art = wrapper.get('[data-part=cover-art]')
    const title = wrapper.get('h1')
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 360, height: 300 })
    await art.trigger('pointermove', { clientX: 100, clientY: 100 })
    expect(wrapper.find('[style*="--mx:"]').exists()).toBe(true)
    await wrapper.find('[style*="--mx:"]').trigger('pointerleave')
    await title.trigger('pointermove', { clientX: 100, clientY: 20 })
    expect(wrapper.find('[style*="--light-x:"], [style*="--mx:"]').exists()).toBe(false)
  } finally {
    wrapper.unmount()
    vi.unstubAllGlobals()
  }
})

it('표지 장식은 읽기 대상에서 제외하고 선택 후 제거한다', async () => {
  respond(200, example)
  const { wrapper } = await open('/r/x')
  expect(wrapper.get('[data-part="cover-art"]').attributes('aria-hidden')).toBe('true')
  expect(wrapper.get('[data-part="cover-art"] [alt=""]').attributes('src')).toBe('/images/cover-omaha.webp')
  await tab(wrapper, '삼성전자').trigger('click')
  await flushPromises()
  expect(wrapper.find('[data-part="cover-art"]').exists()).toBe(false)
  wrapper.unmount()
})

it('상세 읽기 진행선은 장식이며 탭을 바꾸면 처음으로 돌아간다', async () => {
  respond(200, example)
  const { wrapper } = await open('/r/x#005930-metrics')
  const line = wrapper.get('[data-part=progress]')
  expect(line.attributes('aria-hidden')).toBe('true')
  await tab(wrapper, '근거').trigger('click')
  await flushPromises()
  expect(wrapper.get('[data-part=progress]').element.style.transform).toBe('scaleX(0)')
  wrapper.unmount()
})

describe('화면 준비 상태 data-state (게이트 READY 약속, 작업규칙 §3)', () => {
  it('응답을 기다리는 동안 loading', async () => {
    globalThis.fetch = vi.fn(() => new Promise(() => {}))
    const { wrapper } = await open('/r/x')
    expect(wrapper.attributes('data-state')).toBe('loading')
  })

  it.each([[200, example, 'ready'], [404, {}, 'missing'], [500, {}, 'failed']])('%s 응답이면 상태가 끝난 값', async (status, body, state) => {
    respond(status, body)
    const { wrapper } = await open('/r/x')
    expect(wrapper.attributes('data-state')).toBe(state)
  })
})

describe('리포트 접근 (G3)', () => {
  it('토큰 변경 전의 늦은 정상 응답이 새 토큰의 404를 덮지 않는다', async () => {
    let finish
    globalThis.fetch = vi.fn(() => new Promise(resolve => { finish = resolve }))
    const { wrapper, router } = await open('/r/first')
    respond(404, { error: 'REPORT_NOT_FOUND' })
    await router.push('/r/revoked')
    await flushPromises()
    finish({ status: 200, ok: true, json: async () => example })
    await flushPromises()
    expect(wrapper.attributes('data-state')).toBe('missing')
    expect(wrapper.text()).not.toContain(example.summary)
    wrapper.unmount()
  })

  it('404면 "열 수 없는 리포트입니다" 한 문구만 보인다', async () => {
    respond(404, { error: 'REPORT_NOT_FOUND' })
    const { wrapper } = await open('/r/nope')
    expect(wrapper.find('[role=status]').text()).toBe('열 수 없는 리포트입니다')
    expect(wrapper.find('[role=tablist]').exists()).toBe(false)
  })

  it('리포트 API에만 요청하고 Referer를 보내지 않는다', async () => {
    respond(404, {})
    await open('/r/ab_cd-12')
    const [url, options] = fetch.mock.calls[0]
    expect(url).toBe('/api/evaluation/v1/reports/ab_cd-12')
    expect(options).toMatchObject({ referrerPolicy: 'no-referrer', cache: 'no-store' })
  })

  it('서버 오류면 다시 시도할 수 있고, 누르면 다시 요청한다', async () => {
    respond(500, {})
    const { wrapper } = await open('/r/x')
    expect(wrapper.text()).toContain('리포트를 불러오지 못했습니다')
    respond(200, example)
    await wrapper.find('[role=status] button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain(example.summary)
  })

  it('후보가 없는 응답은 오류로 본다', async () => {
    respond(200, { ...example, candidates: [] })
    const { wrapper } = await open('/r/x')
    expect(wrapper.text()).toContain('리포트를 불러오지 못했습니다')
  })

  it('토큰을 콘솔에 남기지 않는다', async () => {
    const spies = ['log', 'info', 'warn', 'error', 'debug'].map(m => vi.spyOn(console, m).mockImplementation(() => {}))
    respond(500, {})
    await open('/r/secret-token-1234')
    for (const spy of spies) expect(JSON.stringify(spy.mock.calls)).not.toContain('secret-token-1234')
  })
})

describe('리포트 내용 (G2·G5)', () => {
  const first = example.candidates[0]
  const hidden = [example.selectionId, ...Object.values(first.evaluation)]

  it('처음 상태에 요약·평가 기준·AI 생성 표시·고지가 보인다', async () => {
    respond(200, example)
    const { wrapper } = await open('/r/demo')
    const text = wrapper.text()
    expect(text).toContain(example.summary)
    expect(text).toContain(example.batchId)
    expect(text).toContain('평가 기준')
    expect(text).toContain('AI가 공개 자료를 바탕으로 작성한 분석입니다. 수치와 근거는 아래 출처에서 확인할 수 있습니다.')
    expect(text).toContain('투자 권유가 아닙니다')
  })

  it('날짜는 숫자식: 부제 줄 MM-DD HH:mm, 발급은 YYYY-MM-DD HH:mm(표기_격자_규칙 7절 #1)', async () => {
    respond(200, example)
    const { wrapper } = await open('/r/demo')
    const text = wrapper.text()
    expect(text).toContain('평가 기준 12-19 09:00')
    expect(text).toContain('발급 2026-12-21 09:00')
    expect(text).not.toMatch(/\d+년 \d+월|\d{2}\.\d{2}/)
  })

  it('후보를 고른 뒤 고정 바는 서비스명 · 주간 리포트 · 기준 MM-DD(설계 §2 머리글, 명세 1-1)', async () => {
    respond(200, example)
    const { wrapper } = await open('/r/demo#' + first.companyId + '-metrics')
    const bar = wrapper.get('[data-part=bar]')
    expect(bar.text()).toMatch(/^Buffett-Test\s*주간 리포트\s*기준 12-19$/)
    expect(bar.find('time').attributes('aria-label')).toBe('평가 기준 2026-12-19 09:00')
  })

  it.each(['', '#' + first.companyId + '-metrics', '#' + first.companyId + '-evidence'])(
    '%s 머리글의 서비스명을 누르면 토큰과 해시 없이 공개 홈으로 이동한다', async hash => {
      respond(200, example)
      const { wrapper, router } = await open('/r/demo' + hash)
      const header = hash ? wrapper.get('[data-part=bar]') : wrapper
      const home = header.get('[href="/"]')
      expect(home.text()).toBe('Buffett-Test')
      await home.trigger('click')
      await flushPromises()
      expect(router.currentRoute.value.fullPath).toBe('/')
    },
  )

  it.each(['', '#' + first.companyId + '-metrics', '#' + first.companyId + '-evidence'])(
    '%s 어느 상태에서도 selectionId와 evaluation 문장이 보이지 않는다', async hash => {
      respond(200, example)
      const { wrapper } = await open('/r/demo' + hash)
      for (const value of hidden) expect(wrapper.text()).not.toContain(value.replace(/\s*\[[^\]]*\]/g, '').trim())
    })

  it('후보를 누르면 지표 탭이 열리고 주소 해시에 남는다', async () => {
    respond(200, example)
    const { wrapper, router } = await open('/r/demo')
    await tab(wrapper, first.name).trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.hash).toBe('#' + first.companyId + '-metrics')
    expect(panel(wrapper).text()).toContain(first.name)
  })

  it('해시로 새로고침하면 같은 후보·같은 탭이 열린다', async () => {
    respond(200, example)
    const { wrapper } = await open('/r/demo#' + first.companyId + '-evidence')
    expect(tab(wrapper, '근거').attributes('aria-selected')).toBe('true')
    expect(panel(wrapper).text()).toContain('출처')
  })

  it('외부 출처 링크는 noopener noreferrer로 새 탭에 연다', async () => {
    respond(200, example)
    const { wrapper } = await open('/r/demo#' + first.companyId + '-evidence')
    const links = wrapper.findAll('a[href^="http"]')
    expect(links.length).toBeGreaterThan(0)
    for (const link of links) expect(link.attributes('rel')).toBe('noopener noreferrer')
  })
})

describe('영문 포함 종목코드 (G2)', () => {
  it.each(['0009K0', '0126Z0', '0158S0', '0009k0'])('%s 후보 선택, 탭 전환, 지표 해시 직접 진입', async code => {
    const report = JSON.parse(JSON.stringify(example).replaceAll('005930', code))
    const [candidate] = report.candidates
    respond(200, report)
    const { wrapper, router } = await open('/r/demo')
    const expectMetrics = view => {
      expect(panel(view).isVisible()).toBe(true)
      for (const text of [candidate.name, code, '당시 지표']) expect(panel(view).text()).toContain(text)
    }

    await tab(wrapper, candidate.name).trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.hash).toBe(`#${code}-metrics`)
    expectMetrics(wrapper)

    await tab(wrapper, '근거').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.hash).toBe(`#${code}-evidence`)
    expect(panel(wrapper).isVisible()).toBe(true)
    for (const text of [candidate.name, code, '출처']) expect(panel(wrapper).text()).toContain(text)

    await tab(wrapper, '지표').trigger('click')
    await flushPromises()
    expectMetrics(wrapper)
    wrapper.unmount()

    const { wrapper: direct } = await open(`/r/demo#${code}-metrics`)
    expectMetrics(direct)
    direct.unmount()
  })

  it.each(['0009K', '0009K00', '0009_0', '0126Z0', '0009k0'])('미등록 또는 잘못된 코드 %s의 상세는 닫혀 있다', async code => {
    respond(200, JSON.parse(JSON.stringify(example).replaceAll('005930', '0009K0')))
    const { wrapper } = await open(`/r/demo#${code}-metrics`)
    expect(panel(wrapper).isVisible()).toBe(false)
    wrapper.unmount()
  })

  it('허용 목록 밖의 탭은 열리지 않는다', async () => {
    respond(200, JSON.parse(JSON.stringify(example).replaceAll('005930', '0009K0')))
    const { wrapper } = await open('/r/demo#0009K0-sources')
    expect(panel(wrapper).isVisible()).toBe(false)
    wrapper.unmount()
  })
})

describe('여러 후보 동작 (명세 1-1-1, 합성 변형 demo-3)', () => {
  const three = reportDemos(example)['demo-3']
  const [a, b] = three.candidates

  it.each(['metrics', 'evidence'])('%s 상세보기는 선택한 기업의 공개 상세 화면으로 이동한다', async section => {
    respond(200, three)
    const { wrapper, router } = await open('/r/demo-3#' + a.companyId + '-' + section)
    const detail = company => panel(wrapper).get('[href="/companies/' + company.companyId + '"]')
    expect(detail(a).text()).toContain('상세보기')
    await tab(wrapper, b.name).trigger('click')
    await flushPromises()
    expect(detail(b).text()).toMatch(/상세보기\s*↗/)
    expect(detail(b).text()).not.toContain(b.name)
    const heading = panel(wrapper).get('h2')
    expect(heading.text()).toBe(b.name)
    expect(heading.element.compareDocumentPosition(detail(b).element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await detail(b).trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/companies/' + b.companyId)
  })

  it('후보 이름을 모두 탭으로 보인다', async () => {
    respond(200, three)
    const { wrapper } = await open('/r/demo-3')
    for (const c of three.candidates) expect(tab(wrapper, c.name)?.exists()).toBe(true)
  })

  it('다른 후보를 누르면 보던 탭(근거)은 그대로 두고 내용만 그 후보로 바꾼다', async () => {
    respond(200, three)
    const { wrapper, router } = await open('/r/demo-3#' + a.companyId + '-evidence')
    await tab(wrapper, b.name).trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.hash).toBe('#' + b.companyId + '-evidence')
    expect(panel(wrapper).text()).toContain(b.name)
    expect(panel(wrapper).text()).not.toContain(a.name)
  })

  it('처음 상태에서 근거를 누르면 첫 번째 후보의 근거가 열린다', async () => {
    respond(200, three)
    const { wrapper, router } = await open('/r/demo-3')
    await tab(wrapper, '근거').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.hash).toBe('#' + a.companyId + '-evidence')
  })

  it('첫 선택만 기록을 남기고 후보 전환은 바꿔 써서, 뒤로가기 한 번에 처음 상태로 돌아간다', async () => {
    respond(200, three)
    const { wrapper, router } = await open('/r/demo-3')
    await tab(wrapper, a.name).trigger('click')
    await flushPromises()
    await tab(wrapper, b.name).trigger('click')
    await flushPromises()
    router.back()
    await flushPromises()
    await new Promise(r => setTimeout(r))
    expect(router.currentRoute.value.hash).toBe('')
    expect(panel(wrapper).attributes('hidden')).toBeDefined()
  })
})

describe('바닥글 필수 문구 (G5, 설계 §2·명세 0-3, 개선계획 M3)', () => {
  const flat = wrapper => wrapper.text().replace(/\s+/g, ' ')
  it.each([
    ['ready', 200, example],
    ['missing', 404, { error: 'REPORT_NOT_FOUND' }],
    ['failed', 500, {}],
  ])('%s 상태에서도 고지 전문·리포트 출처(한국거래소 포함)·공유 안내가 글자 그대로 보인다', async (_state, status, body) => {
    respond(status, body)
    const { wrapper } = await open('/r/x')
    const text = flat(wrapper)
    expect(text).toContain(FOOTER.notice)
    expect(text).toContain(FOOTER.reportSources)
    expect(text).toContain(FOOTER.share)
  })

  it('불러오는 중에도 고지가 보인다(명세 1-5)', async () => {
    globalThis.fetch = vi.fn(() => new Promise(() => {}))
    const { wrapper } = await open('/r/x')
    expect(flat(wrapper)).toContain(FOOTER.notice)
    expect(flat(wrapper)).toContain(FOOTER.reportSources)
    expect(flat(wrapper)).toContain(FOOTER.share)
    expect(flat(wrapper)).not.toContain('AI가')
  })
})
