// Vite 개발 서버 전용 합성 응답. 화면에서 사용하지 않는 비율 등은 결측으로 둔다.
// 설계 §3 기본 정렬(시장 → 기업명). 넷째 값은 합성 재무의 규모, null은 수집 전(409).
// 둘러보기용 가상 기업을 더했다(2026-12-16). 0009K0은 영숫자 종목코드
const roster = [
  ['KOSPI','005930','가온전자',100], ['KOSPI','035420','누리플랫폼',6.5], ['KOSPI','000660','다온반도체',12],
  ['KOSPI','012330','바름모빌리티',9], ['KOSPI','051910','온새화학',4.2], ['KOSPI','0009K0','한결에너지솔루션',0.7],
  ['KOSPI','105560','한빛금융지주',1],
  ['KOSDAQ','403870','나래정밀',0.1], ['KOSDAQ','196170','다솜제약',2.4], ['KOSDAQ','058470','새봄바이오',null],
  ['KOSDAQ','086520','푸른소재',0.35],
]
const companies = roster.map(([market, stockCode, name]) => ({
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

// 비율은 공개 API와 같은 산식(PublicCompany.ratios): ROE는 직전 사업연도가 있는 사업연도 행에만, 분모가 0 이하면 결측
function ratios(rows) {
  const div = (a, b) => a == null || b == null || b <= 0 ? null : Number((a / b).toFixed(6))
  return rows.map(r => {
    const before = r.periodType === 'FY' && rows.find(x => x.period === 'FY' + (r.period.slice(2) - 1))
    return {
      period: r.period, periodType: r.periodType,
      roe: before ? div(r.netIncomeControlling, (r.totalEquity + before.totalEquity) / 2) : null,
      operatingMargin: div(r.operatingIncome, r.revenue), debtRatio: div(r.totalLiabilities, r.totalEquity),
    }
  })
}

// 배당·증자·사채, 감사의견, 최대주주. 배당의 사업연도는 API처럼 'FY' 없이 연도만 온다.
// 105560은 변동이 많은 기업(유형 결측), 196170은 계속기업 문구, 0009K0은 감사의견·최대주주를 찾지 못한 기업을 흉내 낸다
function disclosures(stockCode, scale) {
  const won = n => Math.round(n * scale * 1e9)
  const busy = stockCode === '105560'
  const missing = stockCode === '0009K0'
  return {
    shareholderReturns: {
      presence: 'PRESENT',
      dividends: [
        { period:'2026Q3', periodType:'CUMULATIVE', perShare:1083, total:won(73.5), payoutRatio:0.18, yield:0.0777 },
        { period:'2025', periodType:'FY', perShare:1444, total:won(98.1), payoutRatio:0.251, yield:0.0777 },
        { period:'2024', periodType:'FY', perShare:missing ? null : 1444, total:missing ? null : won(98), payoutRatio:missing ? null : 0.292, yield:null },
      ],
      capitalChanges: busy ? ['2026-05-15', '2026-01-15', '2025-05-15', '2024-08-14'].map((date, i) => ({
        date, type: i === 3 ? '유상증자(제3자배정)' : null, stockKind:'보통주',
        shares:18162721 - i * 2500000, faceValue:5000, pricePerShare: i === 3 ? 48500 : null,
      })) : [],
      convertibles: null, bondsOutstanding: missing ? null : won(10),
    },
    audit: missing ? { presence:'NOT_FOUND' } : {
      presence:'PRESENT', opinion:'적정', auditor:'가람회계법인', emphasis:null,
      keyAuditMatters: busy ? [] : ['건설중인자산의 감가상각 개시 시점 평가', '판매장려활동에 대한 매출 차감의 정확성과 완전성'],
      goingConcern: stockCode === '196170', internalControlOpinion:null,
    },
    governance: missing ? { presence:'NOT_FOUND', largestHolder:null, changes:[], relatedTransactions:null } : {
      presence:'PRESENT',
      largestHolder: { name: busy ? '한빛연금' : '가온홀딩스', ratio:0.0851, ratioWithRelated: busy ? null : 0.1969 },
      // API는 오래된 것부터 준다
      changes: busy ? Array.from({ length: 12 }, (_, i) => ({
        date: new Date(Date.UTC(2025, 9 + i, 15)).toISOString().slice(0, 10), holder:'한빛연금',
        ratio:Number((0.083 + i * 0.0007).toFixed(4)), cause: i === 11 ? '장내 취득에 따른 지분율 변동' : null,
      })) : [],
      relatedTransactions: null,
    },
  }
}

export function publicResponse(path) {
  if (path === 'macro') return [200, { source:'한국은행 ECOS', series }]
  if (path === 'companies') return [200, { basis:'시가총액 기준 선정', selectedOn:'2026-12-08', companies }]
  const index = companies.findIndex(c => path === 'companies/' + c.stockCode)
  if (index < 0) return [404, {}]
  const [market, stockCode, name, scale] = roster[index]
  if (scale === null) return [409, {}]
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
    basis:{ consolidation:stockCode === '403870' ? 'SEPARATE' : 'CONSOLIDATED', currency:'KRW', amountUnit:'WON' },
    coreFinancials:{rows}, sources, ratios:ratios(rows), ...disclosures(stockCode, scale),
  }]
}
