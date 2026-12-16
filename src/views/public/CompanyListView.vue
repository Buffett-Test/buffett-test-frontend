<script setup>
import { ref } from 'vue'
import PublicData from './PublicData.vue'
import { markets } from './markets.js'

const query = ref('')
const market = ref('')
// API의 시장 → 기업명 순서를 유지한다.
function matches(company) {
  const term = query.value.trim().toLowerCase()
  return (!market.value || market.value === company.market)
    && [company.name, company.stockCode].some(value => value.toLowerCase().includes(term))
}
</script>

<template>
  <PublicData v-slot="{data}" path="companies" title="기업">
    <p>코스피 200 · 코스닥 150 근사 목록 (시가총액 기준 선정, {{ data.selectedOn ?? '-' }})</p>
    <div class="tools">
      <input v-model="query" type="search" placeholder="기업명 또는 종목코드" aria-label="기업명 또는 종목코드">
      <div role="group" aria-label="시장">
        <button v-for="(label, key) in {'':'전체', ...markets}" :key="key"
          :aria-label="label" :aria-pressed="market === key" @click="market = key">
          {{ label }}
        </button>
      </div>
    </div>
    <p role="status">{{ markets[market] }} {{ data.companies.filter(matches).length }}개 기업</p>
    <div class="directory">
      <div><span>기업명</span><span>종목코드</span><span>시장</span></div>
      <RouterLink v-for="company in data.companies.filter(matches)" :key="company.stockCode" :to="'/companies/' + company.stockCode">
        <span>{{ company.name }}</span>
        <span class="number">{{ company.stockCode }}</span>
        <span>{{ markets[company.market] }}</span>
      </RouterLink>
      <p v-if="!data.companies.some(matches)">검색 결과가 없습니다</p>
    </div>
  </PublicData>
</template>
