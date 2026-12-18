<script setup>
import { computed, ref } from 'vue'
import { bisectCenter, extent } from 'd3-array'
import { scaleLinear } from 'd3-scale'
import { curveLinear, curveStepAfter, line } from 'd3-shape'
import { macroValue, publicPeriod } from '../../utils/format.js'
import { asOf, startOf } from './macroTime.js'

// date: 지면 날짜 또는 다른 그래프가 훑는 날짜(함께 훑기, 사용자 결정 2026-12-17). 없으면 최신.
// 이 그래프를 직접 훑으면 그 시작일을 inspect로 알리고, 떠나면 null을 알린다
// direction: 고른 시점(없으면 지면 날짜)의 변화량 up·down·flat, current: 그 시점 관측의 기간(MarketBoard가 정한다).
// 선은 전체를, 막대는 current 막대 하나만 그 색으로 칠한다(사용자 결정 2026-12-18)
const props = defineProps({
  item: { type: Object, required: true }, date: { type: String, default: null },
  direction: { type: String, default: null }, current: { type: String, default: null },
})
const emit = defineEmits(['inspect'])
const selected = ref(null)
const plot = computed(() => {
  const { key, points } = props.item
  const bars = key === 'CPI' || key === 'GDP_QOQ'
  const daily = key === 'KTB_3Y' || key === 'USD_KRW'
  const step = key === 'BASE_RATE'
  const valid = points.filter(p => p.period && Number.isFinite(p.value))
  if (valid.length < 2) return null

  // 일별은 휴장일 간격을 보존하고 월·분기 막대는 각 기간의 중앙에 놓는다.
  const times = valid.map((p, i) => daily ? Date.parse(p.period) : i)
  if (times.some((t, i) => !Number.isFinite(t) || (i && t <= times[i-1]))) return null
  const width = 300 / valid.length
  const pad = bars ? width / 2 : 0
  const x = scaleLinear(extent(times), [pad, 300 - pad])
  const [low, high] = extent(valid, p => p.value)
  // 양수와 음수가 함께 있으면 0 눈금 양쪽에 최소 한 줄의 공간을 남긴다.
  const crossesZero = bars && low < 0 && high > 0
  const domain = bars ? [Math.min(low, 0), Math.max(high, 0)] : [low, high]
  if (crossesZero) {
    domain[0] = Math.min(low, -high / 3)
    domain[1] = Math.max(high, -low / 3)
  }
  const y = scaleLinear(domain, [94, 6])
  const values = crossesZero ? [domain[1], 0, domain[0]] : [domain[1], domain[0]]
  const ticks = [...new Set(values)].map(value => ({ label: macroValue(value, props.item.unit), y: y(value) }))
  const samples = valid.map((p, i) => ({ ...p, x: x(times[i]), y: y(p.value) }))
  const draw = line().x(p => p.x).y(p => p.y).curve(step ? curveStepAfter : curveLinear)
  return {
    samples, positions: samples.map(p => p.x), width: width * 0.46,
    ticks,
    zero: bars ? y(0) : null, path: bars ? null : draw(samples),
    cycle: daily ? '일별' : key === 'GDP_QOQ' ? '분기별' : '월별',
  }
})
const last = computed(() => plot.value.samples.length - 1)
const synced = computed(() => {
  if (!props.date) return null
  const i = asOf(plot.value.samples, props.date)
  return i < 0 ? null : i
})
const index = computed(() => selected.value ?? synced.value ?? last.value)
const shown = computed(() => selected.value !== null || synced.value !== null)

function choose(i) {
  selected.value = i
  emit('inspect', i === null ? null : startOf(plot.value.samples[i].period))
}
const point = computed(() => plot.value.samples[index.value])
const readout = computed(() => publicPeriod(point.value.period) + ' · ' + macroValue(point.value.value, props.item.unit))

function inspect(event) {
  const { left, width } = event.currentTarget.getBoundingClientRect()
  choose(bisectCenter(plot.value.positions, (event.clientX - left) / width * 300))
}
function leave(event) {
  if (event.pointerType === 'mouse') choose(null)
}
function navigate(event) {
  const i = index.value
  const next = { Home: 0, End: last.value, ArrowLeft: i-1, ArrowDown: i-1, ArrowRight: i+1, ArrowUp: i+1 }
  if (!Object.hasOwn(next, event.key)) return
  event.preventDefault()
  choose(Math.max(0, Math.min(next[event.key], last.value)))
}
</script>

<template>
  <div v-if="plot" class="trend">
    <div class="caption">
      <span>최근 1년 · {{ plot.cycle }}</span>
      <span v-if="shown">{{ readout }}</span>
    </div>
    <div data-part="y-axis" class="axis">
      <span v-for="tick in plot.ticks" :key="tick.y" data-part="tick" :style="{ top: tick.y + '%' }">{{ tick.label }}</span>
    </div>
    <div class="graph" role="slider" tabindex="0" :data-direction="direction || undefined"
      :aria-label="item.name + ' 최근 1년 추이'" :aria-valuemin="1" :aria-valuemax="last + 1"
      :aria-valuenow="index + 1" :aria-valuetext="readout"
      @pointerdown="inspect" @pointermove="inspect" @pointerleave="leave"
      @keydown="navigate" @blur="choose(null)">
      <span v-for="tick in plot.ticks" :key="tick.y" class="guide" :style="{ top: tick.y + '%' }"></span>
      <svg aria-hidden="true" viewBox="0 0 300 100" preserveAspectRatio="none">
        <path v-if="plot.path" :d="plot.path" />
        <template v-else>
          <line data-part="baseline" x1="0" x2="300" :y1="plot.zero" :y2="plot.zero" />
          <template v-for="p in plot.samples" :key="p.period">
            <line v-if="p.value === 0" data-part="zero" :data-current="p.period === current || undefined" :x1="p.x - plot.width / 2" :x2="p.x + plot.width / 2"
              :y1="plot.zero" :y2="plot.zero" />
            <rect v-else :data-current="p.period === current || undefined" :x="p.x - plot.width / 2" :width="plot.width"
              :y="Math.min(p.y, plot.zero)" :height="Math.abs(p.y - plot.zero)" />
          </template>
        </template>
      </svg>
      <span v-if="plot.path || shown" class="cursor" :class="{ active: shown }" :style="{ left: point.x / 3 + '%' }">
        <i :style="{ top: point.y + '%' }"></i>
      </span>
    </div>
    <div class="periods">
      <span>{{ publicPeriod(plot.samples[0].period) }}</span>
      <span>{{ publicPeriod(plot.samples[last].period) }}</span>
    </div>
  </div>
</template>

<style scoped>
.trend {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: var(--sp-3);
  margin-top: auto;
  padding-top: var(--sp-4);
  font: var(--fs-meta)/var(--lh-meta) var(--font-ui);
  color: var(--ink-2);
}
.caption { grid-column: 1 / -1; display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--sp-1); }
.caption span + span { color: var(--ink); font-variant-numeric: tabular-nums; }
.axis { display: grid; text-align: right; font-variant-numeric: tabular-nums; }
.axis span {
  grid-area: 1 / 1;
  position: relative;
  align-self: start;
  transform: translateY(-50%);
}
.guide { position: absolute; inset-inline: 0; border-top: var(--rule-dot); }
.graph {
  position: relative;
  cursor: crosshair;
  touch-action: pan-y;
  height: calc(var(--metric-size) + var(--sp-5));
  color: var(--ink);
}
/* 선 전체와 지면 날짜의 막대 하나만 변화량 색. 다른 막대·기준선·눈금·커서는 잉크 그대로 */
.graph[data-direction="up"] :is(path, [data-current]) { color: var(--rise); }
.graph[data-direction="down"] :is(path, [data-current]) { color: var(--fall); }
svg { position: relative; display: block; width: 100%; height: 100%; fill: currentColor; }
path, line { vector-effect: non-scaling-stroke; stroke: currentColor; stroke-width: var(--hairline); }
path { fill: none; stroke-width: var(--tab-rule); stroke-linejoin: round; }
[data-part="zero"] { stroke-width: var(--sp-1); }
.cursor { position: absolute; inset-block: 0; }
.active { border-left: var(--rule); }
.cursor i {
  position: absolute;
  width: var(--sp-2);
  aspect-ratio: 1;
  border-radius: var(--radius-circle);
  background: var(--ink);
  transform: translate(-50%,-50%);
}
.active i { outline: var(--tab-rule) solid var(--paper); }
.periods { grid-column: 2; display: flex; justify-content: space-between; font: var(--fs-meta)/var(--lh-meta) var(--font-label); }
</style>
