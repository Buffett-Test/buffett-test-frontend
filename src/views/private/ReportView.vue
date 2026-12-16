<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CandidateDetail from './CandidateDetail.vue'
import ReportTabs from './ReportTabs.vue'
import { dateTime, monthDay, monthDayTime } from '../../utils/format.js'

const route = useRoute()
const router = useRouter()
const report = ref(null)
const status = ref('loading')
const retry = ref(0)

watch([() => route.params.token, retry], async ([token], _, cleanup) => {
  const controller = new AbortController()
  cleanup(() => controller.abort())
  report.value = null
  status.value = 'loading'
  try {
    const response = await fetch('/api/evaluation/v1/reports/' + encodeURIComponent(token), {
      signal: controller.signal, cache: 'no-store', referrerPolicy: 'no-referrer',
    })
    if (response.status === 404) {
      status.value = 'missing'
      return
    }
    if (!response.ok) throw new Error()
    const data = await response.json()
    if (!data.candidates?.length) throw new Error()
    report.value = data
    status.value = 'ready'
  } catch {
    if (!controller.signal.aborted) status.value = 'failed'
  }
}, { immediate: true })

const candidates = computed(() => report.value?.candidates ?? [])
const selection = computed(() => /^#(\d{6})-(metrics|evidence)$/.exec(route.hash))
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

watch(() => route.hash, () => window.scrollTo(0, 0), { flush: 'post' })
</script>

<template>
  <main class="letter" :class="{ reading: current }" :data-state="status">
    <header>
      <div class="fold" :inert="!!current">
        <div>
          <div class="column cover">
            <div class="mast"><strong>BUFFETT TEST</strong><span v-if="report" class="mono">No. {{ issue }}</span></div>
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
              <template v-else>불러오는 중</template>
            </div>
          </div>
        </div>
      </div>
      <template v-if="report">
        <div v-if="current" class="mini column" data-part="bar">
          <span class="mono">BUFFETT TEST</span>
          <button aria-label="주간 리포트, 처음 화면으로" @click="openCover">주간 리포트</button>
          <time :datetime="report.asOf" :aria-label="'평가 기준 ' + dateTime(report.asOf)">기준 {{ monthDay(report.asOf) }}</time>
        </div>
        <div class="choices">
          <ReportTabs label="관찰 후보" :items="candidates" :active="current?.companyId"
            @choose="select($event, tab || 'metrics')" />
        </div>
        <div class="sections">
          <ReportTabs label="상세 항목" :items="[{companyId:'metrics', name:'지표'}, {companyId:'evidence', name:'근거'}]"
            :active="tab" @choose="select(current?.companyId ?? candidates[0].companyId, $event)" />
        </div>
      </template>
    </header>
    <div id="detail" role="tabpanel" :hidden="!current" :aria-labelledby="current && 'tab-' + current.companyId + ' tab-' + tab" tabindex="0">
      <CandidateDetail v-if="current" :candidate="current" :tab="tab" />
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
