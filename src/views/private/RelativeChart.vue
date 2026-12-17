<script setup>
import { computed, ref } from 'vue'
import { scaleLinear } from 'd3-scale'
import { line } from 'd3-shape'
import { extent } from 'd3-array'

const props = defineProps({ chart: { type: Object, required: true } })
const active = ref(null)
const labels = { market: '시장 평균', stock: '관찰 후보', sector: '섹터 평균' }
const plot = computed(() => {
  const { baseline, sector, points } = props.chart
  // A05 §4-1. 발급 시점에 고정된 상대값만 받는다. 원시 시세로 대체하거나 다시 나누지 않는다.
  if (baseline !== '시장 평균' || !Array.isArray(points) || points.length < 2) return null
  const dates = points.map(p => Date.parse(p?.date))
  if (dates.some((d, i) => !Number.isFinite(d) || (i && d <= dates[i - 1]))) return null
  const normalized = key => points[0][key] === 1 && points.every(p => Number.isFinite(p[key]) && p[key] > 0)
  if (!normalized('stock')) return null
  const hasSector = sector && sector !== '기타' && normalized('sector')
  const domain = extent(points.flatMap(p => hasSector ? [p.stock, p.sector] : [p.stock]))
  const x = scaleLinear([dates[0], dates.at(-1)], [0, 600])
  const y = scaleLinear(domain, [212, 28])
  const path = line().x((_, i) => x(dates[i]))
  return {
    market: y(1),
    stock: path.y(p => y(p.stock))(points),
    sector: hasSector ? path.y(p => y(p.sector))(points) : null,
  }
})
</script>

<template>
  <section v-if="plot" class="part relative" role="region" aria-label="시장 대비 움직임">
    <div class="column">
      <h3 class="rule">시장 대비 움직임 <span class="meta">최근 1년</span></h3>
      <svg role="img" :data-highlight="active" :aria-label="plot.sector ? '시장 평균 대비 관찰 후보와 섹터 평균의 상대 움직임' : '시장 평균 대비 관찰 후보의 상대 움직임'"
        viewBox="0 0 600 240" preserveAspectRatio="none">
        <line class="market" x1="0" x2="600" :y1="plot.market" :y2="plot.market" />
        <path v-if="plot.sector" class="sector" :d="plot.sector" />
        <path class="stock" :d="plot.stock" />
      </svg>
      <div class="legend meta">
        <button v-for="key in (plot.sector ? ['market', 'stock', 'sector'] : ['market', 'stock'])"
          :key="key" :class="key" :aria-pressed="active === key"
          @click="active = active === key ? null : key">
          {{ labels[key] }}
        </button>
      </div>
      <p class="meta">시작일부터 그 시점까지의 등락률을 비교합니다. 선이 기준선 위에 있으면 시장 평균보다 높고, 아래에 있으면 낮습니다.</p>
      <p class="meta">한국거래소 통계정보를 가공해 만든 상대 움직임입니다</p>
    </div>
  </section>
</template>

<style scoped>
.relative p + p { margin-top: var(--sp-2); }
.relative svg {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 5 / 2;
  min-height: calc(2 * var(--metric-size));
  border: var(--rule-strong);
  fill: none;
}
.relative :is(path,line) {
  vector-effect: non-scaling-stroke;
  stroke: currentColor;
  stroke-width: var(--weight);
  stroke-linejoin: round;
}
.market { --weight: var(--hairline); color: var(--ink-2); }
.stock { --weight: var(--tab-rule); color: var(--ink); }
.sector { --weight: var(--tab-rule); color: var(--ink-2); stroke-dasharray: var(--sp-2) var(--sp-1); }
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2) var(--sp-3);
  margin-block: var(--sp-3);
}
.legend button { display: flex; align-items: center; gap: var(--sp-1); }
.legend button::before { content: ''; width: var(--sp-4); border-top: var(--weight) solid; }
.legend .sector::before { border-top-style: dashed; }
.legend button[aria-pressed=true] { color: var(--blue); text-decoration: underline; text-underline-offset: var(--sp-1); }
svg[data-highlight] > * { opacity: .32; }
svg[data-highlight=market] .market,
svg[data-highlight=stock] .stock,
svg[data-highlight=sector] .sector {
  opacity: 1;
  stroke: var(--blue);
  stroke-width: calc(var(--weight) + var(--hairline));
}
@media (prefers-reduced-motion: no-preference) {
  .draw svg path { animation: reveal-line var(--draw) var(--curve) backwards; }
  .draw svg path.sector { animation-delay: var(--slide); }
  svg > * { transition: opacity var(--slide), stroke-width var(--slide); }
}
@keyframes reveal-line { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0); } }
</style>
