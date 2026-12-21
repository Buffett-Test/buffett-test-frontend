<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import './report.css'
import { useRoute, useRouter } from 'vue-router'
import HomeLink from '../../components/HomeLink.vue'
import CandidateDetail from './CandidateDetail.vue'
import ReportTabs from './ReportTabs.vue'
import ReportCoverArt from './ReportCoverArt.vue'
import { dateTime, monthDay, monthDayTime } from '../../utils/format.js'

const route = useRoute()
const router = useRouter()
const report = ref(null)
const status = ref('loading')
const retry = ref(0)

watch([() => route.params.token, retry], async ([token], _, cleanup) => {
  report.value = null
  // B03 URL 안전 문자만 허용한다. 길이와 유효성은 서버에서 확인한다.
  if (!token || !/^[A-Za-z0-9_-]+$/.test(token)) {
    status.value = 'missing'
    return
  }
  const controller = new AbortController()
  cleanup(() => controller.abort())
  status.value = 'loading'
  try {
    const response = await fetch('/api/evaluation/v1/reports/' + encodeURIComponent(token), {
      signal: controller.signal, cache: 'no-store', referrerPolicy: 'no-referrer',
    })
    if (controller.signal.aborted) return
    if (response.status === 404) {
      status.value = 'missing'
      return
    }
    if (!response.ok) throw new Error()
    const data = await response.json()
    if (controller.signal.aborted) return
    if (!data.candidates?.length) throw new Error()
    report.value = data
    status.value = 'ready'
  } catch {
    if (!controller.signal.aborted) status.value = 'failed'
  }
}, { immediate: true })

const candidates = computed(() => report.value?.candidates ?? [])
const hash = ref(route.hash)
const selection = computed(() => /^#([A-Za-z0-9]{6})-(metrics|evidence)$/.exec(hash.value))
const current = computed(() => candidates.value.find(c => c.companyId === selection.value?.[1]))
const tab = computed(() => current.value && selection.value[2])
const issue = computed(() => report.value?.batchId.split('W').at(-1))

function select(companyId, section) {
  const hash = '#' + companyId + '-' + section
  if (current.value) router.replace({ hash })
  else router.push({ hash, state: { fromCover: true } })
}

function openCover() {
  if (history.state?.fromCover) router.back()
  else router.replace({ hash: '' })
}

const panel = ref(null)
const motion = window.matchMedia?.('(prefers-reduced-motion: no-preference)')
const choices = ref(null)
function clearLight() {
  choices.value?.style.removeProperty('--mx')
  choices.value?.style.removeProperty('--my')
}
function light(event) {
  if (current.value || !motion?.matches || event.pointerType === 'touch') return
  const area = event.currentTarget
  const box = area.getBoundingClientRect()
  const tab = event.target.closest('[role=tab]')
  const cell = tab?.getBoundingClientRect()
  if (!cell && event.type === 'focusin') return
  const x = ((cell ? cell.left + cell.width / 2 : event.clientX) - box.left) / box.width
  const y = cell ? .5 : (event.clientY - box.top) / box.height
  area.style.setProperty('--mx', x * 2 - 1)
  area.style.setProperty('--my', y * 2 - 1)
}

function ink(event) {
  const button = event.target.closest('button')
  if (!button || !motion?.matches || !button.animate) return
  const rect = button.getBoundingClientRect()
  button.style.setProperty('--ink-x', event.detail ? (event.clientX - rect.left) / rect.width * 100 + '%' : '50%')
  button.style.setProperty('--ink-y', event.detail ? (event.clientY - rect.top) / rect.height * 100 + '%' : '50%')
  button.getAnimations().filter(a => a.id === 'ink').forEach(a => a.cancel())
  button.animate([{ scale: '0', opacity: 1 }, { scale: '1', opacity: 0 }], {
    id: 'ink', pseudoElement: '::after', duration: parseFloat(getComputedStyle(button).getPropertyValue('--turn')),
  })
}
const compact = ref(false)
const progress = ref(0)
let peak = 0
let step
function read() {
  if (!current.value) return
  const y = Math.max(0, window.scrollY)
  const remaining = panel.value.getBoundingClientRect().bottom - window.innerHeight
  progress.value = y ? y / (y + Math.max(0, remaining)) : 0
  if (!y || peak - y >= step) compact.value = false
  else if (y - peak >= step) compact.value = true
  peak = compact.value ? Math.max(peak, y) : Math.min(peak, y)
}
onMounted(() => {
  step = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--read-step'))
  window.addEventListener('scroll', read)
  window.addEventListener('resize', read)
})
onUnmounted(() => {
  window.removeEventListener('scroll', read)
  window.removeEventListener('resize', read)
})

let transition
watch(() => route.hash, async value => {
  clearLight()
  const id = current.value?.companyId || value.slice(1, 7)
  const change = async () => {
    hash.value = route.hash
    peak = progress.value = 0
    compact.value = false
    await nextTick()
    window.scrollTo(0, 0)
  }
  transition?.skipTransition()
  if (!document.startViewTransition || !!current.value === !!value ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches) return change()

  const name = document.getElementById('tab-' + id)?.firstElementChild
  if (!name) return change()
  if (!current.value) name.style.viewTransitionName = 'company'
  const effect = transition = document.startViewTransition(async () => {
    await change()
    name.style.viewTransitionName = current.value ? '' : 'company'
  })
  await effect.finished
  if (transition === effect) name.style.viewTransitionName = ''
})
</script>

<template>
  <main class="letter" :class="{ reading: current }" :data-state="status" @click.capture="ink">
    <header :class="{ compact }" @focusin="compact = false">
      <div class="fold" :inert="!!current">
        <div>
          <div class="column cover">
            <div class="mast"><HomeLink /><span v-if="report" class="mono">No. {{ issue }}</span></div>
            <h1>주간 리포트</h1>
            <template v-if="report">
              <p class="date">+ <i>{{ report.batchId }}</i> · <span>평가 기준</span> <time :datetime="report.asOf" :aria-label="dateTime(report.asOf)">{{ monthDayTime(report.asOf) }}</time> +</p>
              <h2 class="rule">이번 주 요약</h2>
              <p>{{ report.summary }}</p>
              <div class="meta">AI가 공개 자료를 바탕으로 작성한 분석입니다. 수치와 근거는 아래 출처에서 확인할 수 있습니다.</div>
              <div class="meta">발급 <time :datetime="report.issuedAt">{{ dateTime(report.issuedAt) }}</time></div>
            </template>
            <div v-else role="status" class="state">
              <template v-if="status === 'missing'">열 수 없는 리포트입니다</template>
              <template v-else-if="status === 'failed'">
                리포트를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요
                <button @click="retry++">다시 시도</button>
              </template>
              <template v-else>불러오는 중<div class="skeleton" aria-hidden="true"></div></template>
            </div>
          </div>
        </div>
      </div>
      <template v-if="report">
        <div v-if="current" class="mini column" data-part="bar">
          <span class="mono"><HomeLink /></span>
          <button aria-label="주간 리포트, 처음 화면으로" @click="openCover">주간 리포트</button>
          <time :datetime="report.asOf" :aria-label="'평가 기준 ' + dateTime(report.asOf)">기준 {{ monthDay(report.asOf) }}</time>
        </div>
        <div ref="choices" class="choices" @pointermove="light" @pointerleave="clearLight"
          @focusin="light" @focusout="clearLight">
          <ReportCoverArt v-if="!current" />
          <ReportTabs label="관찰 후보" :items="candidates" :active="current?.companyId"
            @choose="select($event, tab || 'metrics')" />
        </div>
        <div data-part="band"></div>
        <div class="sections">
          <ReportTabs label="상세 항목" :items="[{companyId:'metrics', name:'지표'}, {companyId:'evidence', name:'근거'}]"
            :active="tab" @choose="select(current?.companyId ?? candidates[0].companyId, $event)" />
          <div v-if="current" data-part="progress" aria-hidden="true" :style="{ transform: 'scaleX(' + progress + ')' }"></div>
        </div>
      </template>
    </header>
    <div ref="panel" id="detail" role="tabpanel" :hidden="!current" :aria-labelledby="current && 'tab-' + current.companyId + ' tab-' + tab" tabindex="0">
      <CandidateDetail v-if="current" :key="current.companyId" :candidate="current" :tab="tab" />
    </div>
    <footer>
      <div class="column">
        <p>이 정보는 공개 자료를 바탕으로 한 참고용 분석이며, 투자 권유가 아닙니다. 투자 판단과 그 결과의 책임은 본인에게 있으며, 원금 손실이 발생할 수 있습니다.</p>
        <div class="meta">자료: OpenDART(금융감독원), 한국은행 ECOS, 한국거래소 통계정보</div>
        <div class="meta">외부 공유는 삼가 주세요</div>
      </div>
    </footer>
  </main>
</template>
