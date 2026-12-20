<script setup>
// 공개 홈 기업 둘러보기(사용자 결정 2026-12-16). 공개 기업 목록에서 무작위로 8개를 골라 표지로 돌려 보인다.
// 판단 없음(설계 §3): 고른 이유나 강조를 붙이지 않고, 표지 색은 내용이 아니라 놓인 순서로만 바꾼다.
// 첫 화면은 상세 FIRST개로 띄우고 나머지는 뒤에서 이어 받는다. 수집 전(409)·목록 밖(404)·실패는 다음 기업으로 대신한다.
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { markets } from './markets.js'
import { coverFacts, pickRandom } from './showcase.js'
import { getPublic } from './publicApi.js'
import { BACKDROPS } from './backdrops.js'
import RollNumber from './RollNumber.vue'

const DECK = 8
const FIRST = 3
const tones = ['paper-2', 'ink', 'paper']
const emit = defineEmits(['settle', 'directory'])

const state = ref('loading')
const slides = ref([])
const waiting = []
const index = ref(0)
const playing = ref(true)
const hovered = ref(false)
const focused = ref(false)
let queue = []
let controller
let timer
let dwell = 0
let reduced = false
let hover = false

const total = computed(() => slides.value.length)
// 쉬는 조건(마우스·포커스)은 카드 무대에만 둔다. 조작 줄까지 넣으면 재생 단추를 누른 마우스와 포커스가
// 그대로 쉬게 만들어, 바깥을 한 번 더 눌러야 넘김이 다시 시작된다
const running = computed(() => playing.value && !hovered.value && !focused.value && total.value > 1)

// 첫 화면에서 왼쪽에 보인 세 번째 기업은 항상 맨 끝에 둔다.
// 마지막 두 카드 사이가 보이는 동안은 응답만 모아 두고 그 자리가 가려지면 끼운다.
function insertWaiting() {
  if (!waiting.length || index.value >= total.value - 2) return
  slides.value.splice(total.value - 1, 0, ...waiting)
  waiting.length = 0
}

// 다시 시도하면 앞선 요청은 중단되고, 그 결과는 새 목록에 섞이지 않는다
async function fill(count) {
  const { signal } = controller
  const pending = queue
  while (!signal.aborted && slides.value.length + waiting.length < count && pending.length) {
    const company = pending.shift()
    try {
      const { status, body } = await getPublic('companies/' + company.stockCode, signal)
      if (signal.aborted || status !== 200 || !Array.isArray(body?.coreFinancials?.rows)) continue
      const slide = { company, facts: coverFacts(body) }
      if (slides.value.length < FIRST) slides.value.push(slide)
      else {
        waiting.push(slide)
        insertWaiting()
      }
    } catch (error) {
      if (signal.aborted) throw error
    }
  }
}

async function load() {
  controller?.abort()
  controller = new AbortController()
  state.value = 'loading'
  emit('directory', undefined)
  slides.value = []
  waiting.length = 0
  index.value = 0
  seen.value = new Set([1])
  try {
    const { status, body } = await getPublic('companies', controller.signal)
    if (status !== 200 || !Array.isArray(body?.companies)) throw new Error()
    emit('directory', body)
    queue = pickRandom(body.companies, body.companies.length)
    await fill(FIRST)
    state.value = slides.value.length ? 'ready' : 'empty'
    fill(DECK).catch(() => {}) // 화면을 떠나면 중단
  } catch {
    if (controller.signal.aborted) return
    state.value = 'failed'
    emit('directory', null)
  }
  emit('settle', state.value)
}

// 순환 경계에서도 같은 이름이 옆 칸으로 이동하도록 누적 위치를 키로 쓴다.
const position = ref(0)
const nameAt = step => slides.value[(index.value + step + total.value) % total.value].company.name

function go(next) {
  if (!total.value) return
  position.value += next - index.value
  index.value = (next + total.value) % total.value
  insertWaiting()
}

// 현재에서 가장 가까운 쪽으로 센 거리(양 끝은 이어진다)
function offset(i) {
  let o = ((i - index.value) % total.value + total.value) % total.value
  if (o > total.value / 2) o -= total.value
  return o
}

// 카드 전체가 기업 화면 링크(사용자 결정 2026-12-16 3차). 손가락으로 쓸고 난 뒤 따라오는 click만 이동으로 치지 않는다
let dragged = false
function press(event) {
  if (!dragged) return
  dragged = false
  event.preventDefault()
  event.stopPropagation()
}

function keydown(event) {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
  if (!step) return
  event.preventDefault()
  go(index.value + step)
}

function focusout(event) {
  if (!event.currentTarget.contains(event.relatedTarget)) focused.value = false
}

// 마우스: 누르지 않아도 포인터를 따라 카드가 기울고 살짝 따라온다(사용자 결정 2026-12-16 3차).
// 위치는 움직이지 않는 무대를 기준으로 잰다: 기우는 카드 자신을 기준으로 재면 카드가 기울며 포인터가 경계를 넘나들어 떨린다
const lean = ref(null)
function follow(event) {
  if (event.pointerType !== 'mouse' || !hover || reduced) return
  const box = event.currentTarget.getBoundingClientRect()
  const unit = (value, start, size) => Math.round(Math.max(-1, Math.min(1, (value - start) / size * 2 - 1)) * 1000) / 1000
  lean.value = { x: unit(event.clientX, box.left, box.width), y: unit(event.clientY, box.top, box.height) }
}

// 손가락(마우스 아닌 포인터): 카드가 손을 따라오다가, 무대 폭의 15%를 넘겨 놓으면 그쪽으로 넘기고 덜 쓸면 제자리.
// 누를 때의 작은 떨림(무대 폭의 2% 이하)은 쓸기로 보지 않는다. 포인터는 쓸기가 시작된 뒤에만 붙잡는다
// (누르자마자 붙잡으면 click이 무대로 가서 카드 링크가 눌리지 않는다)
const pull = ref(0)
let startX = null
let width = 0
function down(event) {
  if (event.pointerType === 'mouse' || event.button > 0 || total.value < 2) return
  startX = event.clientX
  width = event.currentTarget.clientWidth || 1
  dragged = false
}
function move(event) {
  follow(event)
  if (startX === null) return
  const ratio = (event.clientX - startX) / width
  if (!dragged && Math.abs(ratio) <= 0.02) return
  if (!dragged) {
    dragged = true
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }
  pull.value = ratio
}
function up() {
  if (startX === null) return
  const ratio = pull.value
  startX = null
  pull.value = 0
  if (Math.abs(ratio) > 0.15) go(index.value + (ratio < 0 ? 1 : -1))
}
function cancel() {
  startX = null
  pull.value = 0
}
function leave() {
  hovered.value = false
  lean.value = null
  cancel()
}

// 배경: 지금 카드와 다음 카드의 그림만 미리 받고, 한 번 본 그림은 남겨 둔다
const seen = ref(new Set([1]))
const steps = computed(() => {
  const count = Math.min(total.value, BACKDROPS.length)
  if (!count) return []
  const now = index.value + 1
  const wanted = new Set([...seen.value, now, now % count + 1])
  return [...wanted].filter(step => step <= count).sort((a, b) => a - b)
})

function schedule() {
  clearTimeout(timer)
  if (running.value && dwell > 0) timer = setTimeout(() => go(index.value + 1), dwell)
}

watch(index, i => {
  seen.value = new Set([...seen.value, i + 1])
  schedule()
})
watch(running, schedule)

onMounted(() => {
  reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  hover = !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches
  // 빌드의 CSS 압축이 3000ms를 3s로 줄이므로 단위를 보고 ms로 맞춘다(그냥 parseFloat면 3ms가 된다)
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--dwell').trim()
  dwell = parseFloat(raw) * (raw.endsWith('ms') ? 1 : 1000)
  // 움직임 줄이기여도 자동 넘김은 켠다. 넘기는 모양만 CSS가 흐려짐으로 바꾼다(사용자 결정 2026-12-21)
  load().then(schedule)
})
onUnmounted(() => {
  clearTimeout(timer)
  controller?.abort()
})
</script>

<template>
  <section class="showcase" aria-roledescription="carousel" aria-label="기업 카드"
    :data-running="running || undefined"
    @keydown="keydown">
    <!-- 화면 가로 전체 배경. 그림은 카드 차례에 붙고 기업에는 붙지 않는다(그림_배치_계획 1-3 취지) -->
    <div v-if="steps.length" data-part="backdrop" class="backdrop" aria-hidden="true">
      <div v-for="step in steps" :key="step" :data-step="step" :data-active="step === index + 1 || undefined"
        :style="{ backgroundImage: `url(${BACKDROPS[step - 1]})` }"></div>
    </div>

    <div v-if="state === 'loading'" class="stage" role="status" aria-label="불러오는 중">
      <div class="slide" aria-hidden="true"><div class="cover skeleton"></div></div>
    </div>
    <div v-else-if="state === 'failed'" role="alert">
      <p>기업 자료를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요</p>
      <button aria-label="다시 시도" @click="load">다시 시도</button>
    </div>
    <p v-else-if="state === 'empty'" role="status">아직 수집한 기업이 없습니다</p>

    <template v-else>
      <!-- 카드의 원근과 포인터 기울기 밖에서 수평으로만 이동한다. -->
      <div class="company-names" :data-dragging="pull !== 0 || undefined">
        <div class="name-strip">
          <div v-for="step in total > 1 ? [-2, -1, 0, 1, 2] : [0]" :key="position + step"
            class="name-slot" :aria-hidden="step ? 'true' : undefined"
            :style="{ '--step': step + pull, '--chars': nameAt(step).length }">
            <h2 v-if="!step">{{ nameAt(step) }}</h2>
            <span v-else>{{ nameAt(step) }}</span>
          </div>
        </div>
        <template v-if="total > 1">
          <button :aria-label="'이전 기업: ' + nameAt(-1)" @click="go(index - 1)"></button>
          <button :aria-label="'다음 기업: ' + nameAt(1)" @click="go(index + 1)"></button>
        </template>
      </div>
      <!-- 카드는 한 장만 보인다. 나머지는 원근 자리에 투명하게 두어 넘길 때 돌아 나가고 들어온다 -->
      <div data-part="stage" class="stage" :data-dragging="pull !== 0 || undefined"
        @pointerenter="hovered = true" @pointerleave="leave" @focusin="focused = true" @focusout="focusout"
        @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="cancel" @lostpointercapture="cancel">
        <div v-for="(slide, i) in slides" :key="slide.company.stockCode" class="slide"
          aria-roledescription="slide" :aria-label="`${i + 1} / ${total}`"
          :aria-current="i === index ? 'true' : undefined" :aria-hidden="i === index ? undefined : 'true'"
          :data-depth="Math.min(Math.abs(offset(i)), 2)"
          :style="{ '--offset': offset(i), '--depth': Math.abs(offset(i)), '--pull': i === index ? pull : 0, zIndex: 10 - Math.abs(offset(i)) }">
          <RouterLink data-part="card" class="cover" :data-tone="tones[i % tones.length]" :aria-label="slide.company.name + ' 기업 자료 보기'"
            :to="'/companies/' + slide.company.stockCode" :tabindex="i === index ? undefined : -1" draggable="false"
            :style="i === index && lean ? { '--lean-x': lean.x, '--lean-y': lean.y } : undefined"
            @click.capture="press">
            <span class="number cover-mark">{{ markets[slide.company.market] }} · {{ slide.company.stockCode }}</span>
            <span class="cover-period">{{ slide.facts.period }} · {{ slide.facts.basis }}</span>
            <dl>
              <div v-for="figure in slide.facts.figures" :key="figure.label">
                <dt>{{ figure.label }}</dt>
                <dd class="number"><RollNumber :value="figure.value" /></dd>
              </div>
            </dl>
            <span class="cover-foot">{{ slide.facts.report }} · 접수 {{ slide.facts.publishedAt }}</span>
            <span class="cover-go">기업 자료 보기 <span aria-hidden="true">→</span></span>
          </RouterLink>
        </div>
      </div>

      <div v-if="total > 1" class="controls">
        <button aria-label="이전 기업" @click="go(index - 1)"><span aria-hidden="true">←</span></button>
        <span class="number" :aria-live="running ? 'off' : 'polite'">{{ index + 1 }} / {{ total }}</span>
        <span class="progress" aria-hidden="true"><span :key="index"></span></span>
        <button :aria-label="playing ? '자동 넘김 멈춤' : '자동 넘김 재생'" @click="playing = !playing">
          {{ playing ? '멈춤' : '재생' }}
        </button>
        <button aria-label="다음 기업" @click="go(index + 1)"><span aria-hidden="true">→</span></button>
      </div>
    </template>
  </section>
</template>
