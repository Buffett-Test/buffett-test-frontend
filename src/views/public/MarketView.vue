<script setup>
import { dateTime, macroValue, publicPeriod } from '../../utils/format.js'
import PublicData from './PublicData.vue'
import MacroTrend from './MacroTrend.vue'
import { macroChange } from './macroChange.js'

const order = ['BASE_RATE','KTB_3Y','USD_KRW','CPI','GDP_QOQ']
const words = { up: '상승', down: '하락', flat: '변동 없음' }
function indicators(series) {
  return order.map(key => {
    const item = series.find(s => s.key === key)
    return item && { ...item, latest: item.points.findLast(p => Number.isFinite(p.value)), change: macroChange(item) }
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
        <!-- 변화량은 큰 값과 같은 줄 오른쪽 끝(사용자 결정 2026-12-16) -->
        <div v-if="item.latest" class="headline">
          <strong>{{ macroValue(item.latest.value, item.unit) }}</strong>
          <p v-if="item.change" data-part="change" :data-direction="item.change.direction">
            <span><svg v-if="item.change.direction !== 'flat'" aria-hidden="true" viewBox="0 0 10 10"><path :d="item.change.direction === 'up' ? 'M5 1 9 9H1Z' : 'M5 9 1 1h8Z'" /></svg>
              {{ item.change.amount }} {{ words[item.change.direction] }}</span>
            <span class="basis">{{ ' ' + item.change.basis }}</span>
          </p>
        </div>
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
