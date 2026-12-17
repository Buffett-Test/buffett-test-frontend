// 공개 홈의 기업 둘러보기(사용자 결정 2026-12-16). 공개 기업 목록에서 무작위로 고른다.
// 무작위는 판단이 아니다: 고른 이유·강조 문구 없이 새로고침마다 다른 기업을 보인다(설계 §3).
import { amount, dateTime, publicPeriod } from '../../utils/format.js'

/** 겹치지 않게 n개를 고른다(부분 Fisher–Yates). 원본은 바꾸지 않는다 */
export function pickRandom(list, n, random = Math.random) {
  const pool = [...list]
  const count = Math.min(n, pool.length)
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(random() * (pool.length - i))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, count)
}

const reports = { FY: '사업보고서', Q1: '1분기보고서', H1: '반기보고서', Q3: '3분기보고서' }
const basis = { CONSOLIDATED: '연결', SEPARATE: '별도' }
const fields = [['revenue', '매출'], ['operatingIncome', '영업이익'], ['netIncomeControlling', '순이익(지배)']]

/** 표지에 싣는 사실: API가 준 첫 기간의 핵심 재무 3개와 가장 최근 접수 보고서 */
export function coverFacts(detail) {
  const row = detail.coreFinancials?.rows?.[0]
  const latest = [...(detail.sources ?? [])].sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))[0]
  return {
    period: row ? publicPeriod(row.period, row.periodType) : '-',
    figures: fields.map(([key, label]) => ({ label, value: amount(row?.[key]) })),
    report: latest ? reports[latest.reportType] ?? latest.reportType : '-',
    publishedAt: dateTime(latest?.publishedAt),
    basis: basis[detail.basis?.consolidation] ?? '-',
  }
}
