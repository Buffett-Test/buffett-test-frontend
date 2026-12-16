import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ReportTabs from './ReportTabs.vue'

const items = [{ companyId: 'A', name: '가' }, { companyId: 'B', name: '나' }, { companyId: 'C', name: '다' }]
const show = active => mount(ReportTabs, { props: { items, active, label: '관찰 후보' }, attachTo: document.body })

describe('탭 키보드 조작', () => {
  it('선택이 없으면 첫 탭만 Tab으로 들어갈 수 있다', () => {
    expect(show().findAll('[role=tab]').map(t => t.attributes('tabindex'))).toEqual(['0', '-1', '-1'])
  })

  it('선택한 탭만 tabindex 0, aria-selected true', () => {
    const tabs = show('B').findAll('[role=tab]')
    expect(tabs.map(t => t.attributes('tabindex'))).toEqual(['-1', '0', '-1'])
    expect(tabs.map(t => t.attributes('aria-selected'))).toEqual(['false', 'true', 'false'])
  })

  it.each([
    ['ArrowRight', 2, 'A'], ['ArrowLeft', 0, 'C'], ['Home', 2, 'A'], ['End', 0, 'C'],
  ])('%s: %i번째에서 %s로 옮기고 고른다(양 끝은 돌아감)', async (key, from, to) => {
    const wrapper = show(items[from].companyId)
    await wrapper.findAll('[role=tab]')[from].trigger('keydown', { key })
    expect(wrapper.emitted('choose').at(-1)).toEqual([to])
    expect(document.activeElement.id).toBe('tab-' + to)
  })

  it('다른 키는 무시한다', async () => {
    const wrapper = show('A')
    await wrapper.find('[role=tab]').trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('choose')).toBeUndefined()
  })
})
