// 기업 목록 색인(사용자 결정 2026-12-17). 응답의 시장 → 기업명 순서는 그대로 두고 첫소리로 묶기만 한다(설계 §3-3)
const INITIALS = [...'ㄱㄱㄴㄷㄷㄹㅁㅂㅂㅅㅅㅇㅈㅈㅊㅋㅌㅍㅎ'] // 된소리는 예사소리에

/** 색인에 놓는 차례 */
export const LETTERS = ['#', 'A–Z', ...new Set(INITIALS)]

export function initial(name) {
  const first = (name ?? '').charAt(0)
  const syllable = first.charCodeAt(0) - 0xAC00
  if (syllable >= 0 && syllable < 11172) return INITIALS[Math.floor(syllable / 588)]
  return /[A-Za-z]/.test(first) ? 'A–Z' : '#'
}

/** [{ market, count, letters: [{ letter, companies }] }] */
export function groupCompanies(companies) {
  const markets = new Map()
  for (const company of companies) {
    if (!markets.has(company.market)) markets.set(company.market, new Map())
    const letters = markets.get(company.market)
    const letter = initial(company.name)
    if (!letters.has(letter)) letters.set(letter, [])
    letters.get(letter).push(company)
  }
  return [...markets].map(([market, letters]) => ({
    market, count: [...letters.values()].flat().length,
    letters: [...letters].map(([letter, list]) => ({ letter, companies: list })),
  }))
}
