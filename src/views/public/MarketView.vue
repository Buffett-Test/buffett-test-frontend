<script setup>
import { dateTime, macroValue, publicPeriod } from '../../utils/format.js'
import PublicData from './PublicData.vue'
import MacroTrend from './MacroTrend.vue'

const order = ['BASE_RATE','KTB_3Y','USD_KRW','CPI','GDP_QOQ']
function indicators(series) {
  return order.map(key => {
    const item = series.find(s => s.key === key)
    return item && { ...item, latest: item.points.findLast(p => Number.isFinite(p.value)) }
  }).filter(Boolean)
}

function latestTime(series) {
  return dateTime(series.map(item => item.fetchedAt).sort().at(-1))
}
</script>

<template>
  <PublicData v-slot="{data}" path="macro" title="시장 흐름">
    <div class="figures">
      <section v-for="item in indicators(data.series)" :key="item.key">
        <strong v-if="item.latest">{{ macroValue(item.latest.value, item.unit) }}</strong>
        <h2>{{ item.name }}</h2>
        <template v-if="item.latest">
          <span class="number">{{ publicPeriod(item.latest.period) }}</span>
          <MacroTrend :item="item" />
        </template>
        <p v-else>아직 발표된 값이 없습니다</p>
      </section>
    </div>
    <p v-if="!data.series.length">아직 발표된 값이 없습니다</p>
    <p><a href="https://ecos.bok.or.kr/" target="_blank" rel="noopener noreferrer">한국은행 ECOS</a>, {{ latestTime(data.series) }} 기준</p>
  </PublicData>
</template>
