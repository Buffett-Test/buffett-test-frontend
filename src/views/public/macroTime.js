// 시장 흐름 날짜 계산(사용자 결정 2026-12-17, 그날의 지표판·함께 훑기).
// 관측 시점(일별 YYYY-MM-DD, 월별 YYYY-MM, 분기 YYYYQn)을 그 기간의 시작일로 바꿔 한 시간축에 놓는다.
// "그날 기준 값"은 그날을 포함하는 기간의 관측이다(발표일이 아니라 관측 기간 기준, 관측 시점을 함께 적는다).

/** 관측 시점의 시작일(YYYY-MM-DD). 알 수 없으면 null */
export function startOf(period) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(period ?? '')) return period
  if (/^\d{4}-\d{2}$/.test(period ?? '')) return period + '-01'
  const q = /^(\d{4})Q([1-4])$/.exec(period ?? '')
  return q ? `${q[1]}-${String(q[2] * 3 - 2).padStart(2, '0')}-01` : null
}

const valid = p => Number.isFinite(p?.value) && startOf(p.period)

/** 그날(date) 기준 관측의 위치: 시작일이 그날 이하인 마지막 유효 관측. 없으면 -1 */
export function asOf(points, date) {
  let found = -1
  points.forEach((p, i) => { if (valid(p) && startOf(p.period) <= date) found = i })
  return found
}

/** 지면 날짜 목록: 모든 지표에 값이 생긴 날부터, 각 관측 시작일을 모아 오래된 것부터 */
export function boardDays(series) {
  const lists = series.map(s => (s.points ?? []).filter(valid).map(p => startOf(p.period))).filter(l => l.length)
  if (!lists.length) return []
  const from = lists.map(l => l.reduce((a, b) => a < b ? a : b)).reduce((a, b) => a > b ? a : b)
  return [...new Set(lists.flat())].filter(d => d >= from).sort()
}

/** 날짜 눈금자의 눈금. at은 지면 날짜 목록에서의 위치(막대와 같은 자리).
 *  달이 시작하는 날은 이름 있는 긴 눈금(1월은 연도를 적는다), 그 밖에 주가 바뀌는 첫 날은 짧은 눈금 */
export function scaleMarks(days) {
  const week = d => Math.floor((Date.parse(d) / 864e5 + 3) / 7) // 1970-01-01은 목요일, 월요일에 넘어간다
  return days.flatMap((day, at) => {
    const before = days[at - 1]
    const [year, month, date] = day.split('-').map(Number)
    if (before ? before.slice(0, 7) !== day.slice(0, 7) : date === 1)
      return [{ at, label: month === 1 ? year + '년' : month + '월', quarter: month % 3 === 1 }]
    return before && week(before) !== week(day) ? [{ at, label: null, quarter: false }] : []
  })
}

/** 2026-04-05 → 2026년 4월 5일 */
export function longDate(date) {
  const [y, m, d] = date.split('-').map(Number)
  return `${y}년 ${m}월 ${d}일`
}
