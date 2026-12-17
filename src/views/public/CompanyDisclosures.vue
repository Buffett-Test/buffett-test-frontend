<script setup>
// 기업 상세의 재무 비율·주주환원·감사의견·최대주주(사용자 결정 2026-12-17, A 동의). 이미 받은 응답만 쓴다.
// 공시에 적힌 사실과 계산 방법만 보이고 좋다·나쁘다를 붙이지 않는다(설계 §3).
// 배당의 yield는 주가가 들어간 값이라, convertibles는 API가 아직 채우지 않아(항상 null) 보이지 않는다.
import { computed } from 'vue'
import CompanyChapter from './CompanyChapter.vue'
import HolderShare from './HolderShare.vue'
import LedgerTable from './LedgerTable.vue'
import { shownPeriods } from './shownPeriods.js'
import { amount, count, dateTime, percent, publicPeriod } from '../../utils/format.js'

const props = defineProps({ data: { type: Object, required: true } })
const NOT_FOUND = '공시에서 확인하지 못했습니다'
const RECENT = 5

const ratios = computed(() => shownPeriods(props.data.ratios ?? [], props.data.baseDate))
const ratioFields = [['roe', 'ROE'], ['operatingMargin', '영업이익률'], ['debtRatio', '부채비율']]

const returns = computed(() => props.data.shareholderReturns ?? {})
const dividends = computed(() => returns.value.dividends ?? [])
const dividendFields = [
  ['주당 배당금(보통주)', row => count(row.perShare, '원')],
  ['배당금 총액', row => amount(row.total)],
  ['배당성향', row => percent(row.payoutRatio)],
]
// 배당의 사업연도는 'FY' 없이 연도만 온다
const dividendPeriod = row => publicPeriod(row.periodType === 'FY' ? 'FY' + row.period.replace(/^FY/, '') : row.period, row.periodType)

const audit = computed(() => props.data.audit?.presence === 'PRESENT' ? props.data.audit : null)
const holder = computed(() => props.data.governance?.largestHolder)
const changes = computed(() => [...(props.data.governance?.changes ?? [])].sort((a, b) => b.date.localeCompare(a.date)))

const lastPeriod = type => props.data.sources.filter(s => !type || s.reportType === type).map(s => s.periodEnd).sort().at(-1)
</script>

<template>
  <CompanyChapter :number="2" title="재무 비율">
    <template v-if="ratios.length">
      <LedgerTable label="재무 비율" periods
        :columns="['항목', ...ratios.map(row => publicPeriod(row.period, row.periodType))]"
        :rows="ratioFields.map(([key, label]) => [label, ...ratios.map(row => percent(row[key]))])" />
      <ul class="note" aria-label="계산 방법">
        <li>ROE = 순이익(지배) ÷ 직전 사업연도 말과 해당 연도 말의 평균 자본(지배). 사업연도만 계산</li>
        <li>영업이익률 = 영업이익 ÷ 매출</li>
        <li>부채비율 = 부채 ÷ 자본</li>
      </ul>
    </template>
    <p v-else>{{ NOT_FOUND }}</p>
  </CompanyChapter>
  <CompanyChapter :number="3" title="주주환원·자금조달">
    <h3>배당</h3>
    <LedgerTable v-if="dividends.length" label="배당" periods
      :columns="['항목', ...dividends.map(dividendPeriod)]"
      :rows="dividendFields.map(([label, show]) => [label, ...dividends.map(show)])" />
    <p v-else>{{ NOT_FOUND }}</p>
    <h3>증자·감자</h3>
    <LedgerTable v-if="returns.capitalChanges?.length" label="증자·감자" :limit="RECENT"
      :columns="['날짜', '유형', '주식 종류', '수량', '주당 가액']"
      :rows="returns.capitalChanges.map(row => [row.date, row.type ?? '-', row.stockKind ?? '-', count(row.shares, '주'), count(row.pricePerShare, '원')])" />
    <p v-else>{{ returns.capitalChanges ? '최근 3년 안에 확인된 증자·감자 내역이 없습니다' : NOT_FOUND }}</p>
    <dl>
      <div><dt>회사채 미상환 잔액<small v-if="lastPeriod()">{{ dateTime(lastPeriod()) }} 기준</small></dt><dd>{{ amount(returns.bondsOutstanding) }}</dd></div>
    </dl>
  </CompanyChapter>
  <CompanyChapter :number="4" title="감사의견">
    <template v-if="audit">
      <dl>
        <div><dt>의견<small v-if="lastPeriod('FY')">사업보고서 {{ dateTime(lastPeriod('FY')) }} 기준</small></dt><dd>{{ audit.opinion ?? '-' }}</dd></div>
        <div><dt>감사인</dt><dd class="text">{{ audit.auditor ?? '-' }}</dd></div>
        <div><dt>계속기업 관련 기재</dt><dd class="text">{{ audit.goingConcern ? '불확실성 문구 있음' : '확인된 문구 없음' }}</dd></div>
      </dl>
      <template v-if="audit.emphasis">
        <h3>강조사항</h3>
        <p class="prose">{{ audit.emphasis }}</p>
      </template>
      <template v-if="audit.keyAuditMatters?.length">
        <h3>핵심 감사사항</h3>
        <ul class="prose"><li v-for="(matter, i) in audit.keyAuditMatters" :key="i">{{ matter }}</li></ul>
      </template>
    </template>
    <p v-else>{{ NOT_FOUND }}</p>
  </CompanyChapter>
  <CompanyChapter :number="5" title="최대주주">
    <HolderShare v-if="holder" :ratio="holder.ratio" :with-related="holder.ratioWithRelated" />
    <dl v-if="holder">
      <div><dt>최대주주</dt><dd class="text">{{ holder.name ?? '-' }}</dd></div>
      <div><dt><i aria-hidden="true"></i>지분율(보통주)</dt><dd>{{ percent(holder.ratio, 2) }}</dd></div>
      <div><dt><i aria-hidden="true"></i><i aria-hidden="true"></i>특수관계인 포함</dt><dd>{{ percent(holder.ratioWithRelated, 2) }}</dd></div>
    </dl>
    <p v-else>{{ NOT_FOUND }}</p>
    <template v-if="changes.length">
      <h3>최근 3년 변동</h3>
      <LedgerTable label="최대주주 변동" :limit="RECENT" :columns="['날짜', '최대주주', '지분율', '사유']"
        :rows="changes.map(row => [row.date, row.holder ?? '-', percent(row.ratio, 2), row.cause ?? '-'])" />
    </template>
  </CompanyChapter>
</template>

<style scoped>
h3 { margin: var(--sp-4) 0 var(--sp-2); font: var(--fw-heading) var(--fs-meta)/var(--lh-meta) var(--font-ui); }
dl { margin: var(--sp-4) 0 0; border-block: var(--rule-strong); }
.chapter-head + dl, .holder-share + dl { margin-top: 0; }
dl div { display: flex; justify-content: space-between; align-items: baseline; gap: var(--sp-3); padding-block: var(--sp-2); }
dl div + div { border-top: var(--rule-dot); }
dt, dd { font: var(--fs-meta)/var(--lh-meta) var(--font-ui); }
dt i { display: inline-block; width: var(--sp-3); height: var(--sp-3); margin-right: var(--sp-1); border: var(--rule-strong); box-sizing: border-box; background: var(--ink); vertical-align: middle; }
dt i + i { background: repeating-linear-gradient(135deg, var(--ink) 0 var(--hairline), transparent var(--hairline) var(--sp-1)); }
dt small { display: block; font-size: inherit; color: var(--ink-2); }
dd { margin: 0; text-align: right; font-family: var(--font-label); }
dd.text { font-family: var(--font-ui); }
ul { margin: 0; padding-left: var(--sp-4); }
.note { margin-top: var(--sp-3); font: var(--fs-meta)/var(--lh-meta) var(--font-ui); color: var(--ink-2); }
.prose { font: var(--fs-meta)/var(--lh-body) var(--font-body); color: var(--ink-body); }
</style>
