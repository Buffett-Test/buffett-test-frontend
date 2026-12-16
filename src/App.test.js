import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App.vue'
import router from './router.js'
import { FOOTER, PUBLIC_FORBIDDEN } from './boundary.rules.js'

let wrapper
afterEach(() => {
  wrapper?.unmount()
  vi.unstubAllGlobals()
})

async function show(path) {
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
  await router.push(path)
  wrapper = mount(App, { global: { plugins: [router] } })
  await flushPromises()
  return wrapper.text().replace(/\s+/g, ' ')
}

it.each(['/', '/market', '/companies', '/companies/005930'])('%s 첫 렌더부터 공개 고지와 출처만 표시한다', async path => {
  const text = await show(path)
  expect(wrapper.findAll('[href="/"]').map(link => link.text())).toContain('Buffett-Test')
  expect(text).toContain(FOOTER.notice)
  expect(text).toContain(FOOTER.publicSources)
  expect(text).not.toContain(FOOTER.share)
  expect(PUBLIC_FORBIDDEN.filter(rule => rule.test(text))).toEqual([])
  expect(wrapper.find('[href^="/r/"]').exists()).toBe(false)
})

it('리포트 링크 끝의 슬래시는 토큰에 포함하지 않는다', async () => {
  await show('/r/demo/')
  expect(fetch.mock.calls[0]?.[0]).toBe('/api/evaluation/v1/reports/demo')
})

it.each(['/r', '/r/', '/r/a/b', '/r/ab%2Fcd', '/r/%20'])('%s 잘못된 링크도 비공개 오류와 고지만 보인다', async path => {
  const text = await show(path)
  expect(fetch).not.toHaveBeenCalled()
  expect(wrapper.get('[role=status]').text()).toBe('열 수 없는 리포트입니다')
  expect(text).toContain(FOOTER.notice)
  expect(text).toContain(FOOTER.reportSources)
  expect(text).toContain(FOOTER.share)
  expect(text).not.toContain('AI가')
  expect(wrapper.find('[aria-label="주 메뉴"]').exists()).toBe(false)
  expect(document.querySelector('meta[name=robots]')?.content).toBe('noindex, nofollow')
})
