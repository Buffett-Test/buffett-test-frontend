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

/** { demo, demo-2, demo-3, demo-long } — 토큰 이름별 응답 */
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
    'demo-2': report([structuredClone(first), retag(first, '000660', 'SK하이닉스')]),
    // 360px 세 칸에서 두 줄로 줄바꿈될 긴 이름 둘(명세 1-1: 말줄임 없이 줄바꿈).
    // 셋째는 구성종목 중 가장 긴 이름이라 후보 머리 44px 한 줄도 넘는다(두 줄 균형, 사용자 결정 2026-12-16)
    'demo-3': report([structuredClone(first), retag(first, '207940', '삼성바이오로직스'), retag(first, '079550', 'LIG디펜스앤에어로스페이스')]),
    'demo-long': report([long]),
  }
}
