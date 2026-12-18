// 개발·테스트 전용 합성 응답 변형(개선계획 M2). 앱 코드는 이 파일을 가져오지 않는다(빌드에 섞이지 않음, reportDemos.test.js가 확인).
// 쓰는 곳: vite.config.js 개발 미들웨어(/r/demo-*), 테스트, scripts/harness/gate.mjs.
// architecture 원본 예시(report-response.json)를 받아 메모리에서만 바꾼다. 예시를 복사해 두지 않는다(작업규칙 §2).

// 근거 태그 [005930/E01]의 종목코드를 복제한 후보의 것으로 바꾼다
function retag(candidate, companyId, name) {
  const copy = structuredClone(candidate)
  for (const [key, value] of Object.entries(copy)) {
    if (typeof value === 'string') copy[key] = value.replaceAll(`[${candidate.companyId}/`, `[${companyId}/`)
  }
  return { ...copy, companyId, name }
}

// 설계 §4-1·4-2 형식(결정 41절). 공개 mock과 분리하고 실제 응답에는 합치지 않는다.
function chartCandidate(candidate, sector) {
  // 주마다 다른 합성 변동을 더해 기준선 교차와 두 선이 겹치는 구간을 확인한다.
  const changes = [0, 8, -5, 11, -3, -13, 4, 6, -8, 13, -4, 2, -9, 4, -6, 1, 5]
  const points = Array.from({ length: 53 }, (_, week) => ({
    date: new Date(Date.UTC(2025, 11, 19 + 7 * week)).toISOString().slice(0, 10),
    stock: 1 + (Math.round(48 * Math.sin(week / 5) + 21 * Math.sin(week / 2) + (sector ? 1 : -1) * week)
      + changes[week % changes.length]) / 1000,
    ...(sector ? { sector: 1 + (Math.round(31 * Math.sin(week / 6) + week)
      + changes[(week * 3) % changes.length]) / 1000 } : {}),
  }))
  candidate.relativeChart = {
    baseline: '시장 평균', market: 'KOSPI', sector,
    from: points[0].date, to: points.at(-1).date, points,
  }
  // B03의 ROE는 이미 백분율이다. 공개 거시 지표의 소수 비율과 단위가 다르다.
  // 설계 4-2(결정 41절): 중앙값, 시장 이름표는 화면에 그대로 쓰는 한글 이름
  const medians = { PER: [15.3, 13.4], PBR: [0.96, 1.3], ROE: [8.2, 10.7] }
  for (const metric of candidate.metrics) {
    if (metric.valueType === 'NOT_AVAILABLE' || !medians[metric.name]) continue
    const [marketValue, sectorValue] = medians[metric.name]
    metric.comparison = {
      statistic: 'MEDIAN',
      market: { label: '코스피', value: marketValue, count: 158 },
      sector: sector ? { label: sector, value: sectorValue, count: 12 } : null,
    }
  }
  return candidate
}

/** 토큰 이름별 합성 응답 */
export function reportDemos(example) {
  const [first] = example.candidates
  const report = candidates => ({ ...structuredClone(example), candidates })

  // 근거 10개(두 자리 각주 번호), 200자 넘는 발췌, 빈 판단(null → "-"), 링크 없는 출처
  const extra = Array.from({ length: 7 }, (_, i) => {
    const base = first.evidence[i % first.evidence.length]
    return { ...structuredClone(base), id: 'E' + (20 + i), excerpt: [base.excerpt, base.excerpt, base.excerpt].join(' ') }
  })
  const long = structuredClone(first)
  long.evidence = [...long.evidence, ...extra]
  long.selectionReason = [long.selectionReason, long.shareSummary, long.businessBasis].join(' ')
  long.nextChecks += ` [${long.companyId}/${extra.at(-1).id}] [${long.companyId}/${extra[0].id}]`
  long.keyRisks = null
  long.sources = long.sources.map((s, i) => (i === 1 ? { ...s, url: null } : s))

  return {
    demo: structuredClone(example),
    'demo-chart': report([
      chartCandidate(structuredClone(first), '반도체 장비·소재'),
      chartCandidate(retag(first, '0009K0', '합성기업'), null),
    ]),
    'demo-2': report([structuredClone(first), retag(first, '000660', 'SK하이닉스')]),
    // 360px 세 칸에서 두 줄로 줄바꿈될 긴 이름 둘(명세 1-1: 말줄임 없이 줄바꿈).
    // 셋째는 구성종목 중 가장 긴 이름이라 후보 머리 44px 한 줄도 넘는다(두 줄 균형, 사용자 결정 2026-12-16)
    'demo-3': report([structuredClone(first), retag(first, '207940', '삼성바이오로직스'), retag(first, '079550', 'LIG디펜스앤에어로스페이스')]),
    'demo-long': report([long]),
    // 모든 표시 요소를 한 화면에: 후보 3개, 상대 차트·비교 막대, 섹터 없음, 긴 근거·빈 판단·링크 없는 출처
    'demo-full': report([
      chartCandidate(structuredClone(first), '반도체 장비·소재'),
      chartCandidate(retag(long, '000660', 'SK하이닉스'), '반도체'),
      chartCandidate(retag(first, '0009K0', '합성기업'), null),
    ]),
  }
}
