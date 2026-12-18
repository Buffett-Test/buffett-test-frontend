<script setup>
// 시장 흐름 지면(사용자 결정 2026-12-17). 신문 1면처럼 제호 아래 발행일 줄과 날짜 막대를 두고,
// 날짜를 옮기면 다섯 지표의 큰 값·관측 시점이 그날 기준으로 바뀐다(그날의 지표판). 최신으로는 막대를 오른쪽 끝으로.
// 그래프 하나를 훑으면 다섯 그래프가 같은 날짜를 가리킨다(함께 훑기). 큰 값은 지면 날짜만 따른다.
// 해석·예측 문구는 넣지 않는다(설계 §3).
import { computed, ref, watch } from 'vue'
import { dateTime, macroValue, publicPeriod } from '../../utils/format.js'
import MacroTrend from './MacroTrend.vue'
import RollNumber from './RollNumber.vue'
import { macroChangeAsOf } from './macroChange.js'
import { asOf, boardDays, longDate, scaleMarks } from './macroTime.js'

const props = defineProps({ series: { type: Array, required: true } })
const order = ['BASE_RATE', 'KTB_3Y', 'USD_KRW', 'CPI', 'GDP_QOQ']
const words = { up: '상승', down: '하락', flat: '변동 없음' }

const days = computed(() => boardDays(props.series))
const end = computed(() => days.value.length - 1)
const position = ref(0)
watch(end, value => { position.value = value }, { immediate: true })
// 지면 날짜: 맨 오른쪽이면 최신(null)
const date = computed(() => position.value < end.value ? days.value[position.value] : null)
const hover = ref(null)
const marks = computed(() => scaleMarks(days.value))
const place = at => at / end.value * 100 + '%'
// 그래프를 훑는 날짜를 눈금자에도 보인다(바늘은 그대로)
const peek = computed(() => hover.value ? days.value.findLastIndex(day => day <= hover.value) : -1)

const indicators = computed(() => order.map(key => {
  const item = props.series.find(s => s.key === key)
  if (!item) return null
  const at = date.value ? item.points[asOf(item.points, date.value)] : item.points.findLast(p => Number.isFinite(p.value))
  return { ...item, at, change: macroChangeAsOf(item, date.value) }
}).filter(Boolean))

// 그래프 색(사용자 결정 2026-12-18): 그래프에서 고른 시점(클릭·훑기)이 있으면 그 시점의 변화량, 없으면 지면 날짜의 변화량.
// 큰 값·변화량 글자는 지면 날짜만 따른다(12-17)
function tone(item) {
  if (!hover.value) return { direction: item.change?.direction, current: item.at.period }
  return {
    direction: macroChangeAsOf(item, hover.value)?.direction,
    current: item.points[asOf(item.points, hover.value)]?.period ?? null,
  }
}

function latestTime() {
  return dateTime(props.series.map(item => item.fetchedAt).sort().at(-1))
}
</script>

<template>
  <div v-if="days.length" data-part="dateline" class="dateline">
    <p><span class="issue">{{ longDate(days[position]) }}자</span> <span>한국은행 ECOS</span></p>
    <!-- 측량 도구의 눈금자: 주마다 짧은 눈금, 달마다 긴 눈금과 이름. 바늘은 input range의 손잡이다 -->
    <div v-if="days.length > 1" class="board" :style="{ '--at': place(position) }">
      <div data-part="scale" class="scale" aria-hidden="true">
        <span v-for="mark in marks" :key="mark.at" data-part="mark" class="mark"
          :class="{ month: mark.label, quarter: mark.quarter }" :style="{ left: place(mark.at) }">
          <span v-if="mark.label">{{ mark.label }}</span>
        </span>
        <span v-if="peek >= 0" data-part="peek" class="peek" :style="{ left: place(peek) }"></span>
      </div>
      <input v-model.number="position" type="range" min="0" :max="end" step="1"
        aria-label="지면 날짜" :aria-valuetext="longDate(days[position])">
    </div>
  </div>
  <div class="figures">
    <section v-for="item in indicators" :key="item.key">
      <!-- 변화량은 큰 값과 같은 줄 오른쪽 끝(사용자 결정 2026-12-16). 지난 지면은 그날까지의 관측으로(12-17) -->
      <div v-if="item.at" class="headline">
        <strong><RollNumber :value="macroValue(item.at.value, item.unit)" /></strong>
        <p v-if="item.change" data-part="change" :data-direction="item.change.direction">
          <span><svg v-if="item.change.direction !== 'flat'" aria-hidden="true" viewBox="0 0 10 10"><path :d="item.change.direction === 'up' ? 'M5 1 9 9H1Z' : 'M5 9 1 1h8Z'" /></svg>
            {{ item.change.amount }} {{ words[item.change.direction] }}</span>
          <span class="basis">{{ ' ' + item.change.basis }}</span>
        </p>
      </div>
      <h2>{{ item.name }}</h2>
      <template v-if="item.at">
        <span class="number">{{ publicPeriod(item.at.period) }}</span>
        <MacroTrend :item="item" :date="hover ?? date" v-bind="tone(item)"
          @inspect="hover = $event" />
      </template>
      <p v-else>아직 발표된 값이 없습니다</p>
    </section>
  </div>
  <p v-if="!series.length">아직 발표된 값이 없습니다</p>
  <p><a href="https://ecos.bok.or.kr/" target="_blank" rel="noopener noreferrer">한국은행 ECOS</a>, {{ latestTime() }} 기준</p>
</template>
