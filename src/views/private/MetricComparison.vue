<script setup>
import { computed } from 'vue'
import { metricBasis, metricName } from '../../utils/format.js'

const props = defineProps({ metric: { type: Object, required: true } })
const rows = computed(() => {
  const { value, comparison: { statistic, market, sector } } = props.metric
  // 결정 기록 41절·설계 4-2: 중앙값만, 이름표는 "코스피 중앙값 / 반도체 중앙값"
  if (statistic !== 'MEDIAN' || !Number.isFinite(value)) return []
  const items = [{ label: '해당 기업', value }]
  if (Number.isFinite(market?.value) && market.count > 0) {
    items.push({ label: `${market.label || '시장'} 중앙값`, value: market.value })
  }
  if (Number.isFinite(sector?.value) && sector.count >= 5 && sector.label !== '기타') {
    items.push({ label: `${sector.label || '섹터'} 중앙값`, value: sector.value })
  }
  if (items.length === 1) return []
  const max = Math.max(0, ...items.map(item => item.value))
  return items.map(item => ({ ...item, width: max ? item.value / max * 100 : 0 }))
})
</script>

<template>
  <div v-if="rows.length" role="group" class="comparison meta"
    :aria-label="metricName(metric) + metricBasis(metric) + ' 비교'">
    <div v-for="(row, index) in rows" :key="row.label" :style="{ '--row': index }">
      <span>{{ row.label }}</span>
      <span><i v-if="row.value >= 0" aria-hidden="true" :style="{ width: row.width + '%' }"></i></span>
      <span class="mono">{{ row.value.toFixed(1) }}{{ metric.unit }}</span>
    </div>
  </div>
</template>

<style scoped>
.comparison {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr) max-content;
  gap: var(--sp-1) var(--sp-3);
  margin-block: var(--sp-4) var(--sp-2);
}
.comparison > div {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: subgrid;
  align-items: center;
}
.comparison > div:first-child { color: var(--ink); }
@media (hover: hover) {
  .comparison > div:hover { color: var(--blue); }
  .comparison:has(> div:hover) > div:not(:hover) i { opacity: .55; }
}
.mono { text-align: right; }
@media (width < 720px) {
  .comparison { grid-template-columns: minmax(0, 1fr) auto; column-gap: var(--sp-1); }
  .comparison > div > :nth-child(2) { grid-area: 2 / 1 / 3 / -1; }
}
i {
  display: block;
  background: currentColor;
  height: var(--comparison-mean);
  transform-origin: left;
}
.comparison > div:first-child i { height: var(--comparison-company); }
</style>
