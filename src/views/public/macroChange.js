// 시장 흐름 지표의 변화량(사용자 결정 2026-12-16, 명세 3-2).
// 기준금리는 마지막으로 값이 바뀐 때부터, 국고채·환율은 전주, 소비자물가는 전월, GDP는 전분기와 비교한다.
// %인 지표는 %p 차이, 환율만 % 변화율이다. 결측은 0으로 바꾸지 않고, 비교할 값이 없으면 null.
import { publicPeriod } from '../../utils/format.js'
import { startOf } from './macroTime.js'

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

/** 지면 날짜(date)까지의 관측만으로 같은 규칙의 변화량(사용자 결정 2026-12-17). date가 없으면 최신.
 *  자른 구간에서 기준금리가 그대로면 기준은 "최근 1년"이 아니라 남은 첫 관측부터다. 새 요청 없이 받은 1년치만 자른다 */
export function macroChangeAsOf(item, date) {
  if (!date) return macroChange(item)
  const points = (item.points ?? []).filter(p => (startOf(p?.period) ?? '9999') <= date)
  const change = macroChange({ ...item, points })
  if (change?.basis === '최근 1년') {
    const first = points.find(p => p?.period && Number.isFinite(p.value))
    return { ...change, basis: publicPeriod(first.period) + '부터' }
  }
  return change
}
