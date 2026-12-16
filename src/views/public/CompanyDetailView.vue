<script setup>
import PublicData from './PublicData.vue'
import { markets } from './markets.js'
import { amount, baseDate, publicPeriod } from '../../utils/format.js'

defineProps({ stockCode: {type:String, required:true} })
const fields = {
  revenue:'매출', operatingIncome:'영업이익', netIncomeControlling:'순이익(지배)',
  totalAssets:'자산', totalLiabilities:'부채', totalEquity:'자본',
  cfo:'영업현금흐름', cfi:'투자현금흐름', cff:'재무현금흐름', capex:'설비투자',
}
const reports = { FY:'사업보고서', Q1:'1분기보고서', H1:'반기보고서', Q3:'3분기보고서' }
const basis = { CONSOLIDATED:'연결', SEPARATE:'별도' }
</script>

<template>
  <PublicData v-slot="{data}" :path="'companies/' + stockCode">
    <p>
      <span class="number">{{ data.stockCode }}</span> · {{ markets[data.market] }} ·
      {{ basis[data.basis.consolidation] }} 기준 · {{ baseDate(data.baseDate) }} 기준
    </p>
    <h2>핵심 재무</h2>
    <div v-if="data.coreFinancials.rows.length" class="ledger" tabindex="0" role="region" aria-label="기간별 핵심 재무">
      <table aria-label="핵심 재무">
        <thead>
          <tr>
            <th scope="col">항목</th>
            <th v-for="(row,i) in data.coreFinancials.rows" :key="i" scope="col">{{ publicPeriod(row.period,row.periodType) }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(label,key) in fields" :key="key">
            <th scope="row">{{ label }}</th>
            <td v-for="(row,i) in data.coreFinancials.rows" :key="i">{{ amount(row[key]) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-else>-</p>
    <h2>출처 · 금융감독원 전자공시(OpenDART)</h2>
    <div v-for="source in data.sources" :key="source.sourceId" class="source">
      <div>
        {{ reports[source.reportType] ?? source.reportType }}
        <div>기간 {{ source.periodEnd }} · 접수일 {{ source.publishedAt }}</div>
      </div>
      <a v-if="/^https:\/\/dart\.fss\.or\.kr\//.test(source.url)" :href="source.url" target="_blank" rel="noopener noreferrer">DART에서 보기 ↗</a>
    </div>
    <p v-if="!data.sources.length">-</p>
  </PublicData>
</template>
