// 기간별 표에 보일 행: 기준일 연도는 누계·단독 분기까지, 지난 연도는 사업연도 합계만(사용자 결정 2026-12-17).
export function shownPeriods(rows, baseDate) {
  const year = baseDate?.slice(0, 4)
  return rows.filter(row => !year || row.periodType === 'FY' || row.period.startsWith(year))
}
