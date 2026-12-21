import { afterEach, expect, it, vi } from 'vitest'

vi.mock('./App.vue', () => ({ default: {} }))
vi.mock('./router', () => ({ default: {} }))
vi.mock('vue', () => ({ createApp: () => ({ use: () => ({ mount() {} }) }) }))

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.body.replaceChildren()
  delete document.fonts
})

it.each([
  ['원본', '800ms', '1500ms', '3000ms', true, true, 800],
  ['압축본', '.8s', '1.5s', '3s', true, true, 800],
  ['압축본 글꼴 지연', '.8s', '1.5s', '3s', true, false, 1500],
  ['압축본 데이터 지연', '.8s', '1.5s', '3s', false, true, 3000],
])('%s에서 첫 표지의 최소 시간과 대기 한도를 지킨다', async (_, draw, font, data, ready, loaded, delay) => {
  vi.resetModules()
  vi.useFakeTimers()
  document.body.innerHTML = '<div id="imprint"><span>BUFFETT TEST</span></div><div id="app"></div>'
  const imprint = document.getElementById('imprint')
  imprint.getAnimations = () => []
  const tokens = { '--draw': draw, '--font-wait': font, '--data-wait': data }
  vi.spyOn(window, 'getComputedStyle').mockReturnValue({ getPropertyValue: key => tokens[key] ?? '' })
  document.fonts = { load: () => loaded ? Promise.resolve([]) : new Promise(() => {}) }
  await import('./main.js')
  const main = document.createElement('main')
  main.dataset.state = ready ? 'ready' : 'loading'
  document.getElementById('app').append(main)
  await vi.advanceTimersByTimeAsync(delay - 1)
  expect(imprint.isConnected).toBe(true)
  await vi.advanceTimersByTimeAsync(1)
  expect(imprint.isConnected).toBe(false)
})
