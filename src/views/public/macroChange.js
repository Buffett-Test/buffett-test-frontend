// 시장 흐름 지표의 변화량(사용자 결정 2026-12-16, 명세 3-2).
// 기준금리는 마지막으로 값이 바뀐 때부터, 국고채·환율은 전주, 소비자물가는 전월, GDP는 전분기와 비교한다.
// %인 지표는 %p 차이, 환율만 % 변화율이다. 결측은 0으로 바꾸지 않고, 비교할 값이 없으면 null.
import { publicPeriod } from '../../utils/format.js'

const decimal = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 2 })
const WEEK = 7 * 24 * 60 * 60 * 1000

function result(latest, base, unit, basis) {
  const raw = unit === 'KRW_PER_USD' ? (latest / base - 1) * 100 : (latest - base) * 100
  const change = Math.round(raw * 100) / 100
  if (!Number.isFinite(change)) return null
  if (change === 0) return { direction: 'flat', amount: null, basis }
  return {
    direction: change > 0 ? 'up' : 'down',
    amount: decimal.format(Math.abs(change)) + (unit === 'KRW_PER_USD' ? '%' : '%p'),
    basis,
  }
}

function weekly(points, unit) {
  const latest = points.at(-1)
  const limit = Date.parse(latest.period) - WEEK
  const base = points.findLast(p => Date.parse(p.period) <= limit)
  return base ? result(latest.value, base.value, unit, '전주 대비') : null
}

export function macroChange({ key, unit, points: all = [] }) {
  const points = all.filter(p => p?.period && Number.isFinite(p.value))
  if (points.length < 2) return null
  const latest = points.at(-1)
  // 전월·전분기는 바로 앞 관측이 결측이면 더 앞의 값과 비교하지 않는다.
  const previous = all[all.indexOf(latest) - 1]
  switch (key) {
    case 'BASE_RATE': {
      const same = value => Math.round((value - latest.value) * 1e6) === 0
      const i = points.findLastIndex(p => !same(p.value))
      if (i < 0) return { direction: 'flat', amount: null, basis: '최근 1년' }
      return result(latest.value, points[i].value, unit, publicPeriod(points[i + 1].period) + '부터')
    }
    case 'KTB_3Y':
    case 'USD_KRW':
      return weekly(points, unit)
    case 'CPI':
    case 'GDP_QOQ':
      if (!Number.isFinite(previous?.value)) return null
      return result(latest.value, previous.value, unit, key === 'CPI' ? '전월 대비' : '전분기 대비')
    default:
      return null
  }
}
