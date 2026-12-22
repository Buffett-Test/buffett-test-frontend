<script setup>
import { computed, nextTick, onUnmounted, ref } from 'vue'
import { metricBasis, metricName, period } from '../../utils/format.js'
import RelativeChart from './RelativeChart.vue'
import MetricComparison from './MetricComparison.vue'
import FoldPart from './FoldPart.vue'

const observer = typeof IntersectionObserver === 'function' && new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue
    entry.target.classList.add('draw')
    observer.unobserve(entry.target)
  }
})
const vDraw = {
  mounted: el => observer && observer.observe(el),
  unmounted: el => observer && observer.unobserve(el),
}
onUnmounted(() => observer && observer.disconnect())

const props = defineProps({ candidate: Object, tab: String })
// 주석 · 근거와 출처는 처음엔 접혀 있고 머리를 눌러 편다(사용자 결정 2026-12-22). 탭을 오가도 상태 유지
const notesOpen = ref(false)
const sourcesOpen = ref(false)
const chapters = [
  ['priceBasis', '가격'], ['businessBasis', '사업'],
  ['keyRisks', '위험'], ['nextChecks', '확인 조건'],
]
const kinds = {
  DART_REPORT: 'DART 정기보고서', DART_DISCLOSURE: 'DART 공시', KRX_PRICE: '한국거래소 시세',
  FSC_PRICE: '금융위원회 시세', ECOS: '한국은행 ECOS', NEWS: '뉴스', DERIVED: '계산값',
}
const types = { Q1: '1분기보고서', H1: '반기보고서', Q3: '3분기보고서', FY: '사업보고서', ANNUAL: '사업보고서' }

const notes = computed(() => props.candidate.evidence.map((item, i) => ({ ...item, number: i + 1 })))
const sections = computed(() => {
  const fields = props.tab === 'metrics' ? [] : chapters
  return [['selectionReason', '선정 이유'], ...fields].map(([key, title]) => {
    const references = []
    const body = (props.candidate[key] ?? '-').replace(/\[([A-Za-z0-9]{6})\/(E\d+)\]/g, (tag, code, id) => {
      const note = notes.value.find(n => n.id === id)
      if (!note || code !== props.candidate.companyId) return tag
      if (!references.includes(note)) references.push(note)
      return ''
    }).trim()
    // 명세 1-4 ②: 한 문장의 각주는 작은 번호부터(응답 태그 순서와 무관)
    return { title, body, references: references.sort((a, b) => a.number - b.number) }
  })
})
// 각주 번호·연결 출처를 누르면 접힌 칸을 펴고 그 항목으로 옮겨 간다(A와 협의, 사용자 요청 2026-12-22).
// 상세는 URL 해시로 열리므로 앵커(#) 대신 버튼으로 옮긴다
const sourceIds = computed(() => new Set(props.candidate.sources?.map(s => s.sourceId)))
const folds = { notes: notesOpen, sources: sourcesOpen }
async function jump(fold, id) {
  const closed = !folds[fold].value
  folds[fold].value = true
  await nextTick()
  const target = document.getElementById(id)
  if (!target) return
  // 접혀 있던 칸은 다 펼쳐진 뒤 옮긴다(펼치는 도중엔 문서가 짧아 끝까지 못 내려감)
  const body = document.getElementById('candidate-' + fold)
  const wait = closed && body ? Math.max(0, ...getComputedStyle(body).transitionDuration.split(',').map(parseFloat)) : 0
  // 전환 시작이 늦을 수 있어 시간 대신 끝 이벤트를 기다린다. 이벤트가 없으면 두 배 시간 뒤 옮긴다
  if (wait) await new Promise(done => {
    const end = e => { if (e.target === body && e.propertyName === 'grid-template-rows') finish() }
    const finish = () => { body.removeEventListener('transitionend', end); done() }
    body.addEventListener('transitionend', end)
    setTimeout(finish, wait * 2000)
  })
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
  target.focus({ preventScroll: true })
}
const visibleNotes = computed(() => props.tab === 'metrics'
  ? notes.value.filter(n => sections.value[0].references.includes(n))
  : notes.value)
</script>

<template>
  <section class="part identity">
    <div class="column">
      <div class="meta">관찰 후보 · <span class="mono">{{ candidate.companyId }}</span></div>
      <div class="candidate-title">
        <h2 :class="{ 'long-name': candidate.name.length > 12 }">{{ candidate.name }}</h2>
        <RouterLink :to="'/companies/' + candidate.companyId" :aria-label="candidate.name + ' 상세보기'">
          상세보기 ↗
        </RouterLink>
      </div>
      <p>{{ candidate.shareSummary }}</p>
    </div>
  </section>
  <section v-for="({ title, body, references }, i) in sections" :key="title" class="part">
    <div class="column">
      <h3 v-if="i"><span class="figure">{{ i }}</span> {{ title }}</h3>
      <h3 v-else class="rule">{{ title }}</h3>
      <p class="grounds">{{ body }}<sup v-if="references.length" role="group" :aria-label="'근거 ' + references.map(n => n.id).join(', ')"><template v-for="(n, k) in references" :key="n.id"><span v-if="k" aria-hidden="true">,</span><button type="button" class="jump" :aria-label="'근거 ' + n.number + ' ' + n.id + ' 주석으로 이동'" @click="jump('notes', 'candidate-note-' + n.id)">{{ n.number }}</button></template></sup></p>
    </div>
  </section>
  <section v-if="tab === 'metrics'" class="part">
    <div class="column">
      <h3 class="rule">당시 지표</h3>
      <div class="ledger">
        <div v-for="m in candidate.metrics" :key="m.name" v-draw class="metric">
          <div class="amount">
            <span class="circle mono">
              <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49" pathLength="1" /></svg>
              {{ metricName(m) }}</span><span v-if="metricBasis(m)" class="basis">{{ metricBasis(m) }}</span>
            <span v-if="m.valueType === 'NOT_AVAILABLE'">산출 불가 — {{ m.method }}</span>
            <span v-else><span class="figure">
              <template v-for="(c, i) in (m.value?.toFixed(1) ?? '-')" :key="i">
                <span v-if="/[0-9]/.test(c)" class="digit">
                  <span class="type" :style="{ '--place': i }"><span aria-hidden="true" data-part="digit-strip"></span>{{ c }}</span>
                </span>
                <template v-else>{{ c }}</template>
              </template>
            </span>{{ m.unit }}</span>
          </div>
          <MetricComparison v-if="m.comparison && m.valueType !== 'NOT_AVAILABLE'" :metric="m" />
          <div class="meta" data-part="metric-period">{{ period(m.period) }} · {{ m.scope ?? '-' }}</div>
          <div v-if="m.method && m.valueType !== 'NOT_AVAILABLE'" class="meta" data-part="metric-method">{{ m.method }}</div>
        </div>
      </div>
    </div>
  </section>
  <RelativeChart v-if="tab === 'metrics' && candidate.relativeChart" :chart="candidate.relativeChart" v-draw />
  <section v-if="visibleNotes.length" class="part">
    <div class="column">
      <FoldPart v-model:open="notesOpen" title="주석 · 근거" body-id="candidate-notes">
        <article v-for="n in visibleNotes" :id="'candidate-note-' + n.id" :key="n.id" tabindex="-1">
          <h4><span class="mono"><b>{{ n.number }}</b> {{ n.id }}</span> {{ n.source }}</h4>
          <template v-if="tab === 'evidence'">
            <div class="meta">가용 시점 · {{ n.availability }}</div>
            <div class="meta">기간·단위 · {{ n.periodUnit }}</div>
            <div class="meta">연결 출처 · <span class="mono"><template v-for="(id, k) in n.sourceIds" :key="id"><span v-if="k" class="sep">·</span><button v-if="sourceIds.has(id)" type="button" class="jump" :aria-label="'출처 ' + id + '으로 이동'" @click="jump('sources', 'candidate-source-' + id)">{{ id }}</button><template v-else>{{ id }}</template></template>{{ n.sourceIds?.length ? '' : '-' }}</span></div>
            <blockquote>{{ n.excerpt }}</blockquote>
          </template>
        </article>
      </FoldPart>
    </div>
  </section>
  <section v-if="tab === 'evidence'" class="part">
    <div class="column">
      <FoldPart v-model:open="sourcesOpen" title="출처" body-id="candidate-sources">
        <article v-for="s in candidate.sources" :id="'candidate-source-' + s.sourceId" :key="s.sourceId" tabindex="-1">
          <h4><span class="mono">{{ s.sourceId }}</span> {{ kinds[s.kind] ?? s.kind }}</h4>
          <div class="meta">
            <span v-if="s.reportType">{{ types[s.reportType] ?? s.reportType }} · </span>
            <span v-if="s.periodEnd">{{ s.periodEnd }} 기준 </span>
            <span v-if="s.publishedAt">· {{ s.publishedAt }} 접수</span>
            <span v-if="s.observationDate">{{ s.observationDate }} 관측</span>
          </div>
          <a v-if="/^https?:\/\//i.test(s.url)" :href="s.url" target="_blank" rel="noopener noreferrer"
            :aria-label="s.sourceId + ' 원문 보기, 새 탭'">원문 보기 ↗</a>
        </article>
      </FoldPart>
    </div>
  </section>
</template>
