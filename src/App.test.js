import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from './App.vue'
import HomeView from './views/public/HomeView.vue'
import { FOOTER } from './boundary.rules.js'

// 공개 영역 바닥글(G5·G7, 설계 §2, 개선계획 M3). 공개 화면이 늘어나면 경로를 더한다
async function show(path) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: HomeView }] })
  router.push(path)
  await router.isReady()
  const wrapper = mount(App, { global: { plugins: [router] } })
  await flushPromises()
  return wrapper.text().replace(/\s+/g, ' ')
}

describe('공개 바닥글', () => {
  it.each(['/'])('%s 에 고지 전문과 공개 출처가 글자 그대로 보이고, 한국거래소·공유 안내는 없다', async path => {
    const text = await show(path)
    expect(text).toContain(FOOTER.notice)
    expect(text).toContain(FOOTER.publicSources)
    expect(text).not.toContain('한국거래소')
    expect(text).not.toContain(FOOTER.share)
  })
})
