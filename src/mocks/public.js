// Vite 개발 서버 전용 합성 응답. 화면에서 사용하지 않는 비율 등은 결측으로 둔다.
const companies = [
  ['KOSPI','005930','가온전자'], ['KOSPI','000660','다온반도체'],
  ['KOSPI','105560','한빛금융지주'], ['KOSDAQ','403870','나래정밀'],
  ['KOSDAQ','058470','새봄바이오'],
].map(([market, stockCode, name]) => ({
  market, stockCode, name, period: null, roe: null, operatingMargin: null, debtRatio: null,
}))

// 2026-12-12 기준 합성 관측. 일별 자료는 주말만 제외하고 공휴일은 모사하지 않는다.
const monthly = values => values.map((value, i) => ({
  period: new Date(Date.UTC(2025, 11 + i, 1)).toISOString().slice(0, 7), value,
}))

// 고정 시드로 최신값부터 역순으로 생성해 테스트와 새로고침에서 같은 흐름을 유지한다.
function daily(latest, step, seed, precision) {
  const points = []
  let value = latest
  for (let i = 0; i < 365; i++) {
    const date = new Date(Date.UTC(2026, 11, 11 - i))
    if ([0, 6].includes(date.getUTCDay())) continue
    points.push({ period: date.toISOString().slice(0, 10), value: Number(value.toFixed(precision)) })
    seed = seed * 16807 % 2147483647
    value += (seed / 2147483647 - 0.5) * step
  }
  return points.reverse()
}

const series = [
  ['BASE_RATE','기준금리',monthly([0.0325,0.0325,0.03,0.03,0.03,0.0275,0.0275,0.0275,0.025,0.025,0.025,0.025])],
  ['KTB_3Y','국고채 3년 금리',daily(0.029, 0.0008, 73, 5)],
  ['USD_KRW','원/달러 환율',daily(1385.2, 12, 157, 1)],
  ['CPI','소비자물가 상승률(전년 동월 대비)',monthly([0.024,0.023,0.021,0.019,0.018,0.02,0.021,0.022,0.024,0.023,0.02,0.021])],
  ['GDP_QOQ','GDP 성장률(실질, 계절조정 전기비)',[
    {period:'2025Q4',value:0.003}, {period:'2026Q1',value:-0.002},
    {period:'2026Q2',value:0}, {period:'2026Q3',value:0.006},
  ]],
].map(([key,name,points]) => ({
  key, name, unit: key === 'USD_KRW' ? 'KRW_PER_USD' : 'RATIO',
  fetchedAt: '2026-12-12T22:02:05+09:00', points,
}))

function row(period, periodType, scale, balance) {
  const won = n => Math.round(n * scale * 1e9)
  return {
    period, periodType, revenue: won(5006), operatingIncome: won(2542), netIncomeControlling: won(1936),
    totalAssets: balance ? won(7918) : null, totalLiabilities: balance ? won(1777) : null,
    totalEquity: balance ? won(6141) : null, cfo: won(2439), cfi: won(-1595), cff: won(-473), capex: won(582),
  }
}

export function publicResponse(path) {
  if (path === 'macro') return [200, { source:'한국은행 ECOS', series }]
  if (path === 'companies') return [200, { basis:'시가총액 기준 선정', selectedOn:'2026-12-08', companies }]
  const index = companies.findIndex(c => path === 'companies/' + c.stockCode)
  if (index < 0) return [404, {}]
  if (index === 4) return [409, {}]
  const { market, stockCode, name } = companies[index]
  const scale = [100, 12, 1, 0.1][index]
  const rows = [
    row('2026Q3','CUMULATIVE',scale,true), row('2026Q3','QUARTER',scale * 0.4,false),
    row('2025Q3','CUMULATIVE',scale * 0.8,false), row('FY2025','FY',scale * 1.1,true),
    row('FY2024','FY',scale * 0.9,true),
  ]
  const sources = [
    ['Q3','2026-09-30','2026-11-16'], ['H1','2026-06-30','2026-08-14'],
    ['Q1','2026-03-31','2026-05-15'], ['FY','2025-12-31','2026-03-10'],
    ['Q3','2025-09-30','2025-11-14'], ['FY','2024-12-31','2025-03-10'],
  ].map(([reportType,periodEnd,publishedAt], i) => ({
    sourceId:'S'+(i+1), reportType, periodEnd, publishedAt, url:'https://dart.fss.or.kr/',
  }))
  return [200, {
    market, stockCode, name, baseDate:'20261212',
    basis:{ consolidation:index === 3 ? 'SEPARATE' : 'CONSOLIDATED', currency:'KRW', amountUnit:'WON' },
    coreFinancials:{rows}, sources, ratios:[], shareholderReturns:{dividends:[],capitalChanges:[],convertibles:null,bondsOutstanding:[]},
    audit:{presence:'ABSENT'}, governance:{presence:'ABSENT'},
  }]
}
