import { beforeEach, expect, it, vi } from 'vitest'
import { openFresh } from './utils/openFresh.js'
import router from './router.js'

vi.mock('./utils/openFresh.js', () => ({ openFresh: vi.fn() }))

// 배포로 파일 이름이 바뀌면 열어 둔 화면은 다음 화면의 파일을 받지 못한다(B10-09)
const missing = path => router.addRoute({ path, component: () => Promise.reject(new TypeError('Failed to fetch dynamically imported module')) })

beforeEach(() => {
  sessionStorage.clear()
  openFresh.mockClear()
  vi.restoreAllMocks()
})

it('화면 파일을 받지 못하면 가려던 주소를 새로 연다', async () => {
  missing('/gone')
  await router.push('/gone?a=1#b').catch(() => {})
  expect(openFresh.mock.calls).toEqual([['/gone?a=1#b']])
})

it('새로 열어도 실패하면 되풀이하지 않고, 이동에 성공한 뒤에는 다시 한 번 연다', async () => {
  missing('/gone')
  await router.push('/gone').catch(() => {})
  await router.push('/gone').catch(() => {})
  expect(openFresh).toHaveBeenCalledTimes(1)
  router.addRoute({ path: '/fine', component: {} })
  await router.push('/fine')
  await router.push('/gone').catch(() => {})
  expect(openFresh).toHaveBeenCalledTimes(2)
})

it('리포트 토큰을 저장소에 남기지 않는다', async () => {
  missing('/r/secret-token')
  await router.push('/r/secret-token').catch(() => {})
  expect(openFresh).toHaveBeenCalledTimes(1)
  expect(JSON.stringify({ ...sessionStorage })).not.toContain('secret-token')
})

it('저장소를 쓸 수 없으면 되풀이를 막을 수 없으므로 새로 열지 않는다', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
  missing('/gone')
  await router.push('/gone').catch(() => {})
  expect(openFresh).not.toHaveBeenCalled()
})
