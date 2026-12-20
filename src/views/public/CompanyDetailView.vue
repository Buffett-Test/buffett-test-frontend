<script setup>
import { ref } from 'vue'
import CompanyChapter from './CompanyChapter.vue'
import CompanyDisclosures from './CompanyDisclosures.vue'
import CompanyFigures from './CompanyFigures.vue'
import CompanyFinancialChart from './CompanyFinancialChart.vue'
import LedgerTable from './LedgerTable.vue'
import PublicData from './PublicData.vue'
import { markets } from './markets.js'
import { shownPeriods } from './shownPeriods.js'
import { amount, baseDate, publicPeriod } from '../../utils/format.js'

defineProps({ stockCode: {type:String, required:true} })
const groups = [
  { id: 'income', label: '손익', fields: [['revenue', '매출'], ['operatingIncome', '영업이익'], ['netIncomeControlling', '순이익(지배)']] },
  { id: 'balance', label: '재무상태', fields: [['totalAssets', '자산'], ['totalLiabilities', '부채'], ['totalEquity', '자본']] },
  { id: 'cash', label: '현금흐름', fields: [['cfo', '영업현금흐름'], ['cfi', '투자현금흐름'], ['cff', '재무현금흐름'], ['capex', '설비투자']] },
]
// 탭을 바꿔도 그래프·표 크기가 같도록 가장 많은 항목 수에 맞춘다
const most = Math.max(...groups.map(group => group.fields.length))
const active = ref(0)
const reports = { FY:'사업보고서', Q1:'1분기보고서', H1:'반기보고서', Q3:'3분기보고서' }
const basis = { CONSOLIDATED:'연결', SEPARATE:'별도' }
const tableRows = data => shownPeriods(data.coreFinancials.rows, data.baseDate)

function navigate(event) {
  const last = groups.length - 1
  const next = { ArrowLeft: (active.value + last) % groups.length, ArrowRight: (active.value + 1) % groups.length, Home: 0, End: last }
  if (!Object.hasOwn(next, event.key)) return
  event.preventDefault()
  active.value = next[event.key]
  event.currentTarget.querySelectorAll('[role=tab]')[active.value].focus()
}
</script>

<template>
  <PublicData v-slot="{data}" class="company-detail" :path="'companies/' + stockCode">
    <p class="company-meta">
      <span class="number">{{ data.stockCode }}</span> · {{ markets[data.market] }} ·
      {{ basis[data.basis.consolidation] }} 기준 · {{ baseDate(data.baseDate) }} 기준
    </p>
    <CompanyFigures :data="data" />
    <CompanyChapter :number="1" title="핵심 재무">
      <template v-if="data.coreFinancials.rows.length">
        <div class="financial-tabs" role="tablist" aria-label="핵심 재무" @keydown="navigate">
          <button v-for="(group, i) in groups" :id="'tab-' + group.id" :key="group.id" type="button" role="tab"
            :aria-controls="'panel-' + group.id" :aria-selected="active === i" :tabindex="active === i ? 0 : -1" @click="active = i">
            {{ group.label }}
          </button>
        </div>
        <div v-for="(group, i) in groups" :id="'panel-' + group.id" :key="group.id" class="financial-panel" role="tabpanel"
          :aria-labelledby="'tab-' + group.id" :hidden="active !== i">
          <template v-if="active === i">
            <CompanyFinancialChart :label="group.label" :fields="group.fields" :rows="data.coreFinancials.rows"
              :base-date="data.baseDate" :balance="group.id === 'balance'" :slots="most - 1" />
            <LedgerTable class="financial-ledger" :label="group.label" periods :style="{ '--spare-rows': most - group.fields.length }"
              :columns="['항목', ...tableRows(data).map(row => publicPeriod(row.period, row.periodType))]"
              :rows="group.fields.map(([key, label]) => [label, ...tableRows(data).map(row => amount(row[key]))])" />
          </template>
        </div>
      </template>
      <p v-else>-</p>
    </CompanyChapter>
    <CompanyDisclosures :data="data" />
    <CompanyChapter :number="6" title="출처 · 금융감독원 전자공시(OpenDART)">
      <div v-for="source in data.sources" :key="source.sourceId" class="source">
        <div>
          {{ reports[source.reportType] ?? source.reportType }}
          <div>기간 {{ source.periodEnd }} · 접수일 {{ source.publishedAt }}</div>
        </div>
        <a v-if="/^https:\/\/dart\.fss\.or\.kr\//.test(source.url)" :href="source.url" target="_blank" rel="noopener noreferrer">DART에서 보기 ↗</a>
      </div>
      <p v-if="!data.sources.length">-</p>
    </CompanyChapter>
  </PublicData>
</template>

<style scoped>
/* 이름 길이가 제각각이라 그림을 흐름 안에 둔다. 짧으면 이름 옆, 길면 이름 위("← 기업 목록" 줄의 오른쪽)로 올라가 겹치지 않는다 */
.company-detail :deep(h1) {
  --art-height: var(--art-name-height);
  display: flex;
  flex-wrap: wrap-reverse;
  align-items: flex-start; /* 뒤집힌 줄에서는 아래 끝 */
  gap: var(--sp-3);
  padding-block: var(--sp-3);
}
.company-detail :deep(h1)::after {
  position: static;
  flex: 1 0 calc(2.6 * var(--art-height)); /* 그림에서 물건이 차지하는 폭 */
  height: var(--art-height);
  margin-block: calc(-1 * var(--min-target)) calc(-1 * var(--sp-3));
  aspect-ratio: auto;
}
@media (min-width: 720px) {
  .company-detail :deep(h1) { --art-height: var(--art-name-height-wide); }
}
.company-meta { font: var(--fs-meta)/var(--lh-meta) var(--font-ui); color: var(--ink-2); }
.financial-tabs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
.financial-tabs button { font: var(--fw-heading) var(--fs-meta)/var(--lh-meta) var(--font-ui); }
.financial-tabs button[aria-selected=true] { background: var(--ink); color: var(--paper); }
/* 항목이 적은 탭은 빈 행 높이만큼 아래를 비워 다음 장이 밀리지 않게 한다(행은 한 줄: 글 높이 + 위아래 여백 + 괘선) */
.financial-ledger {
  margin-top: var(--sp-4);
  padding-bottom: calc(var(--spare-rows) * (var(--fs-meta) * var(--lh-meta) + 2 * var(--sp-2) + var(--hairline)));
}
</style>
