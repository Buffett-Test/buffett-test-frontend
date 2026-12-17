<script setup>
// 공개 홈(설계 §3-1, 명세 2절). 구성은 사용자 결정 2026-12-16: (화면 읽기용 제목) → 기업 둘러보기 → 소개 → 시장 흐름 한 줄 → 이동 버튼.
// 소개 문단과 이동 버튼은 그대로 두고, 둘러보기와 지표 한 줄을 더했다. 차트·주가 그림은 넣지 않는다(명세 2절).
// 12-17 사용자 결정: 표지 금액 활자 굴리기(RollNumber), 굵은 괘선 스크롤 잉크(public.css, 스크롤 위치에 묶임).
import { computed, onUnmounted, ref } from 'vue'
import CompanyShowcase from './CompanyShowcase.vue'
import { getPublic } from './publicApi.js'
import { macroValue, publicPeriod } from '../../utils/format.js'

const order = ['BASE_RATE', 'KTB_3Y', 'USD_KRW', 'CPI', 'GDP_QOQ']
// 한 줄에 넣으려고 괄호 속 기준은 뺀다. 전체 이름은 시장 흐름 화면에 있다
const short = { CPI: '소비자물가 상승률', GDP_QOQ: 'GDP 성장률' }

const showcase = ref(false)
const macro = ref('loading')
const indicators = ref([])
const state = computed(() => showcase.value && macro.value !== 'loading' ? 'ready' : 'loading')
const controller = new AbortController()

async function loadMacro() {
  try {
    const { status, body } = await getPublic('macro', controller.signal)
    if (status !== 200 || !Array.isArray(body?.series)) throw new Error()
    indicators.value = order.map(key => {
      const item = body.series.find(s => s.key === key)
      const latest = item?.points?.findLast(p => Number.isFinite(p.value))
      return item && { key, name: short[key] ?? item.name, value: latest ? macroValue(latest.value, item.unit) : '-', period: latest ? publicPeriod(latest.period) : '아직 발표된 값이 없습니다' }
    }).filter(Boolean)
    macro.value = 'ready'
  } catch {
    if (!controller.signal.aborted) macro.value = 'failed'
  }
}

loadMacro()
onUnmounted(() => controller.abort())
</script>

<template>
  <main :data-state="state" class="home">
    <!-- 큰 제목과 옆 그림은 빼고 화면 읽기용 제목만 남긴다(사용자 결정 2026-12-16 2차) -->
    <h1 data-part="sr-title" class="visually-hidden">버핏 테스트</h1>
    <CompanyShowcase @settle="showcase = true" />
    <p class="intro">
      코스피 200과 코스닥 150 기업의 정기보고서에서 주요 재무 정보를 모았습니다.
      금리와 환율, 물가 등 거시 지표도 함께 살펴보세요.
    </p>
    <section class="pulse" aria-label="시장 흐름 최신값">
      <RouterLink to="/market" class="pulse-head">시장 흐름 <span aria-hidden="true">→</span></RouterLink>
      <p v-if="macro === 'failed'" role="alert">지표를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요</p>
      <p v-else-if="macro === 'ready' && !indicators.length">아직 발표된 값이 없습니다</p>
      <dl v-else-if="macro === 'ready'">
        <div v-for="item in indicators" :key="item.key">
          <dt>{{ item.name }}</dt>
          <dd><strong>{{ item.value }}</strong><span class="number">{{ item.period }}</span></dd>
        </div>
      </dl>
    </section>
    <div class="destinations">
      <RouterLink to="/market">시장 흐름 보기 <span aria-hidden="true">→</span></RouterLink>
      <RouterLink to="/companies">기업 목록 보기 <span aria-hidden="true">→</span></RouterLink>
    </div>
  </main>
</template>
