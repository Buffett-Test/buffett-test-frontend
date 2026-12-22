// 화면에 보이는 날짜·기간은 모두 여기서 만든다(표기_격자_규칙 2절·7절, 사용자 결정 2026-12-15).
// 응답 시각은 KST 오프셋이 붙은 ISO 문자열(2026-12-19T09:00:00+09:00)이라 시간대 변환 없이 자리만 자른다.

const parts = value => /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(value ?? '')

/** 2026-12-19 09:00 (시각이 없으면 2026-12-19) */
export function dateTime(value) {
  const p = parts(value)
  if (!p) return '-'
  return `${p[1]}-${p[2]}-${p[3]}` + (p[4] ? ` ${p[4]}:${p[5]}` : '')
}

/** 12-19 09:00 — 부제 줄처럼 한 줄에 넣어야 하는 자리 */
export function monthDayTime(value) {
  const p = parts(value)
  return p ? `${p[2]}-${p[3]}` + (p[4] ? ` ${p[4]}:${p[5]}` : '') : '-'
}

/** 12-19 — 고정 바처럼 짧은 자리 */
export function monthDay(value) {
  const p = parts(value)
  return p ? `${p[2]}-${p[3]}` : '-'
}

/** FY2025 → 2025년 사업연도. 누계·단독 구분이 없는 그 밖의 값은 그대로 */
export function period(value) {
  if (value == null) return '-'
  const fy = /^FY(\d{4})$/.exec(value)
  return fy ? `${fy[1]}년 사업연도` : value
}

/** FCF_YIELD → FCF 수익률. 그 밖의 지표는 이름 그대로 */
export const metricName = metric => metric.name === 'FCF_YIELD' ? 'FCF 수익률' : metric.name

/** 연결 FCF에는 비지배주주 몫이 섞여 있어 이름 뒤에 밝힌다(B09-01). 산출 불가는 기존 이름 그대로 */
export const metricBasis = metric => metric.name === 'FCF_YIELD' && metric.valueType !== 'NOT_AVAILABLE'
  && metric.scope?.startsWith('연결') ? '(연결 기준)' : ''

const decimal = new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

export function amount(value) {
  if (value == null) return '-'
  return Math.abs(value) >= 1e12 ? decimal.format(value / 1e12) + '조원' : decimal.format(value / 1e8) + '억원'
}

export function macroValue(value, unit) {
  if (value == null) return '-'
  return unit === 'KRW_PER_USD' ? decimal.format(value) + '원' : decimal.format(value * 100) + '%'
}

export function publicPeriod(value, type) {
  const q = /^(\d{4})Q([1-4])$/.exec(value)
  if (!q) return period(value)
  const prefix = type === 'CUMULATIVE' && q[2] !== '1' ? '1~' : ''
  const suffix = { CUMULATIVE: ' 누계', QUARTER: ' 단독' }[type] ?? ''
  return q[1] + '년 ' + prefix + q[2] + '분기' + suffix
}

export function baseDate(value) {
  return dateTime(value?.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3'))
}

/** 0.108483 → 10.8%. 지분율처럼 작은 변동이 의미 있는 값은 digits 2 */
export function percent(value, digits = 1) {
  if (value == null) return '-'
  return new Intl.NumberFormat('ko-KR', { style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value)
}

/** 18162721, '주' → 18,162,721주 */
export function count(value, unit) {
  return value == null ? '-' : value.toLocaleString('ko-KR') + unit
}
