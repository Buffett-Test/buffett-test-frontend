import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import HomeView from './HomeView.vue'

describe('공개 홈', () => {
  it('화면 준비 상태 data-state를 남긴다(게이트 READY 약속, 작업규칙 §3)', () => {
    const page = mount(HomeView, { global: { stubs: { RouterLink: true } } })
    expect(page.attributes('data-state')).toBe('ready')
  })
})
