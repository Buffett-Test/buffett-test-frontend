<script setup>
import { computed } from 'vue'
import { extent, group, max } from 'd3-array'
import { scaleBand, scaleLinear } from 'd3-scale'
import { line } from 'd3-shape'

const props = defineProps({
  label: { type: String, required: true },
  fields: { type: Array, required: true },
  rows: { type: Array, required: true },
  baseDate: String,
  balance: Boolean,
  // 탭마다 막대 수가 달라도 굵기를 같게: 가장 많은 탭의 막대 수만큼 자리를 나누고 가운데에 놓는다
  slots: Number,
})
const tickLabel = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 })
const marks = ['점과 실선', '채운 막대', '빗금 막대', '테두리 막대']

function chartPeriods() {
  const currentYear = props.baseDate?.slice(0, 4)
  const annual = []
  const quarters = new Map()
  for (const row of props.rows) {
    const year = /^FY(\d{4})$/.exec(row.period)?.[1]
    if (row.periodType === 'FY' && year && year < currentYear) {
      annual.push({ row, year, term: '연간', type: 'FY' })
      continue
    }
    const quarter = /^(\d{4})Q([1-4])$/.exec(row.period)
    if (!quarter || quarter[1] !== currentYear) continue
    const number = Number(quarter[2])
    // Elements.coreRows는 분기 말 잔액과 1분기 단독 실적을 누계 행에만 담는다.
    const fallback = row.periodType === 'CUMULATIVE' && (props.balance || number === 1)
    if (row.periodType !== 'QUARTER' && !fallback) continue
    if (!props.fields.some(([key]) => Number.isFinite(row[key]))) continue
    if (fallback && quarters.has(number)) continue
    const term = number + (props.balance ? '분기 말' : '분기')
    quarters.set(number, { row, year: currentYear, term, type: 'QUARTER' })
  }
  annual.sort((a, b) => a.year.localeCompare(b.year))
  const quarterly = [...quarters.values()].sort((a, b) => a.row.period.localeCompare(b.row.period))
  return [...annual, ...quarterly].map((period, index) => ({ ...period, index }))
}

const plot = computed(() => {
  const [primary, ...secondary] = props.fields.map(([key]) => key)
  const ordered = chartPeriods()
  const values = ordered.flatMap(({ row }) => props.fields.map(([key]) => row[key])).filter(Number.isFinite)
  if (!values.length) return null

  const magnitude = max(values, value => Math.abs(value))
  const [unit, divisor] = magnitude >= 1e12 ? ['조원', 1e12] : magnitude >= 1e8 ? ['억원', 1e8] : ['원', 1]
  const [low, high] = extent([0, ...values.map(value => value / divisor)])
  const y = scaleLinear(low === high ? [0, 1] : [low, high], [96, 4]).nice(4)
  const zero = y(0)
  const ticks = y.ticks(4).map(value => ({ label: tickLabel.format(value), y: y(value), zero: value === 0 }))

  const comparable = group(ordered, period => period.type)
  const x = scaleBand(ordered.map(p => p.index), [0, 100])
  const slots = Math.max(props.slots ?? 0, secondary.length)
  const barsX = scaleBand([...Array(slots).keys()], [0, x.bandwidth()]).padding(0.25)
  const shift = (slots - secondary.length) * barsX.step() / 2
  const centers = p => x(p.index) + x.bandwidth() / 2
  const validPrimary = p => Number.isFinite(p.row[primary])
  const draw = line().defined(validPrimary).x(centers).y(p => y(p.row[primary] / divisor))

  return {
    unit, ticks, zero, periods: ordered, barWidth: barsX.bandwidth(),
    lines: [...comparable.values()].map(draw).filter(Boolean),
    points: ordered.filter(validPrimary).map(p => ({ x: centers(p), y: y(p.row[primary] / divisor) })),
    bars: ordered.flatMap(p => secondary.flatMap((key, series) => Number.isFinite(p.row[key]) ? [{
      key: `${p.index}-${key}`, series: series + 1, x: x(p.index) + shift + barsX(series), y: y(p.row[key] / divisor),
    }] : [])),
  }
})
</script>

<template>
  <div v-if="plot" class="financial-chart">
    <div class="chart-grid" role="img" :aria-label="`${label} 그래프. ${fields.map(([, name]) => name).join(', ')}. 단위 ${plot.unit}. 정확한 수치는 아래 표에서 확인할 수 있습니다.`">
      <p class="unit">{{ plot.unit }}</p>
      <div class="scale">
        <span v-for="tick in plot.ticks" :key="tick.y" :style="{ top: tick.y + '%' }">{{ tick.label }}</span>
      </div>
      <div class="plot">
        <span v-for="tick in plot.ticks" :key="tick.y" class="guide" :class="{ baseline: tick.zero }" :style="{ top: tick.y + '%' }"></span>
        <i v-for="bar in plot.bars" :key="bar.key" class="bar" :data-series="bar.series"
          :data-part="bar.y === plot.zero ? 'zero-bar' : 'bar'"
          :style="{ left: bar.x + '%', width: plot.barWidth + '%',
            top: Math.min(bar.y, plot.zero) + '%', height: Math.abs(bar.y - plot.zero) + '%' }"></i>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path v-for="(path, i) in plot.lines" :key="'halo-' + i" class="halo" :d="path" />
          <path v-for="(path, i) in plot.lines" :key="i" class="primary-line" :d="path" />
        </svg>
        <i v-for="point in plot.points" :key="point.x" data-part="point" class="point" :style="{ left: point.x + '%', top: point.y + '%' }"></i>
      </div>
      <div class="periods" :style="{ '--period-count': plot.periods.length }">
        <div v-for="p in plot.periods" :key="p.index" data-part="period">
          <span v-if="p.year">{{ p.year }}</span>
          <span>{{ p.term }}</span>
        </div>
      </div>
    </div>
    <ul class="legend" aria-label="그래프 범례">
      <li v-for="([key, name], i) in fields" :key="key">
        <i role="img" :aria-label="marks[i]" :data-series="i"></i>
        {{ name }}
      </li>
    </ul>
  </div>
  <p v-else class="chart-empty">그래프로 표시할 값이 없습니다</p>
</template>

<style scoped>
.financial-chart, .chart-empty {
  padding-top: var(--sp-3);
  font: var(--fs-meta)/var(--lh-meta) var(--font-ui);
}
.legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-content: center;
  /* 좁은 화면에서 현금흐름 범례가 두 줄이 되어도 표 시작선을 맞춘다. */
  min-height: calc(2 * var(--fs-meta) * var(--lh-meta) + var(--sp-2) + var(--sp-3) + var(--hairline));
  gap: var(--sp-2) var(--sp-4);
  list-style: none;
  margin: var(--sp-3) 0 0;
  padding: var(--sp-3) 0 0;
  border-top: var(--rule-dot);
}
@media (min-width: 720px) {
  .legend { min-height: 0; }
}
.legend li { display: flex; align-items: center; gap: var(--sp-2); }
.legend i { width: var(--sp-4); height: var(--sp-3); }
.legend [data-series='0'] { position: relative; height: var(--tab-rule); background: var(--ink); }
.legend [data-series='0']::after { content: ''; position: absolute; top: 50%; left: 50%; }
/* 눈금 숫자 길이(1,000 · 300 · -200)와 상관없이 그래프 시작선을 탭마다 같게 */
.chart-grid { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: var(--sp-2); }
.unit { grid-column: 1 / -1; color: var(--ink-2); padding-bottom: var(--sp-1); }
.scale, .plot { position: relative; height: calc(var(--metric-size) + var(--sp-7) + var(--sp-6)); }
.scale { display: grid; min-width: var(--chart-scale-width); text-align: right; color: var(--ink-2); font-variant-numeric: tabular-nums; }
.scale span { grid-area: 1 / 1; position: relative; align-self: start; transform: translateY(-50%); }
.guide { position: absolute; inset-inline: 0; border-top: var(--rule-dot); }
.baseline { border-top: var(--rule-strong); }
.plot svg { position: relative; display: block; width: 100%; height: 100%; }
.bar { position: absolute; }
[data-series='1'] { background: var(--ink-body); }
[data-series='2'] {
  border: var(--rule-strong);
  background: repeating-linear-gradient(135deg, var(--ink) 0 var(--hairline), transparent var(--hairline) var(--sp-1));
}
[data-series='3'] { border: var(--tab-rule) solid var(--ink); }
.bar[data-part='zero-bar'] { border: 0; border-top: var(--sp-1) solid var(--ink); transform: translateY(-50%); }
path { fill: none; vector-effect: non-scaling-stroke; stroke-linejoin: round; }
.halo { stroke: var(--paper); stroke-width: calc(var(--tab-rule) + var(--sp-1)); }
.primary-line { stroke: var(--ink); stroke-width: var(--tab-rule); }
.point, .legend [data-series='0']::after {
  position: absolute;
  width: var(--sp-2);
  aspect-ratio: 1;
  border-radius: var(--radius-circle);
  background: var(--ink);
  transform: translate(-50%, -50%);
}
.point { outline: var(--tab-rule) solid var(--paper); }
.periods { grid-column: 2; display: grid; grid-template-columns: repeat(var(--period-count), minmax(0, 1fr)); text-align: center; margin-top: var(--sp-2); }
.periods span + span { color: var(--ink-2); }
.periods span:first-child, .scale { font-family: var(--font-label); }
.periods span { display: block; }
</style>
