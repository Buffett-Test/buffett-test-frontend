import { expect, it } from 'vitest'
import { publicResponse } from './public.js'

it.each([
  ['BASE_RATE', '2025-12', '2026-11', 12, 0.025],
  ['KTB_3Y', '2025-12-12', '2026-12-11', 261, 0.029],
  ['USD_KRW', '2025-12-12', '2026-12-11', 261, 1385.2],
  ['CPI', '2025-12', '2026-11', 12, 0.021],
  ['GDP_QOQ', '2025Q4', '2026Q3', 4, 0.006],
])('%s 합성 관측은 주기별로 1년을 채우고 기존 최신값을 유지한다', (key, start, end, length, value) => {
  const [status, { series }] = publicResponse('macro')
  expect(status).toBe(200)
  const { points, unit } = series.find(item => item.key === key)
  expect(unit).toBe(key === 'USD_KRW' ? 'KRW_PER_USD' : 'RATIO')
  expect(points).toHaveLength(length)
  expect(points[0].period).toBe(start)
  expect(points.at(-1)).toEqual({ period: end, value })
  expect(points.every((p, i) => Number.isFinite(p.value) && (!i || p.period > points[i-1].period))).toBe(true)
  expect(new Set(points.map(p => p.value)).size).toBeGreaterThan(1)
})
