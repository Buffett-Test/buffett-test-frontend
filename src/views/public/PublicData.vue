<script setup>
import { onUnmounted, ref } from 'vue'

const props = defineProps({ path: {type:String, required:true}, title:String })
const state = ref('loading')
const data = ref(null)
const controller = new AbortController()
const detail = props.path.startsWith('companies/')
const market = props.path === 'macro'

async function load() {
  state.value = 'loading'
  if (detail && !/^companies\/[A-Za-z0-9]{6}$/.test(props.path)) {
    state.value = 'missing'
    return
  }
  try {
    const res = await fetch('/api/data/v1/public/' + props.path, { signal: controller.signal })
    if (detail && [404,409].includes(res.status)) {
      state.value = res.status === 404 ? 'missing' : 'empty'
      return
    }
    if (!res.ok) throw new Error()
    const body = await res.json()
    const rows = detail ? body.coreFinancials?.rows : market ? body.series : body.companies
    if (!Array.isArray(rows) || (detail && (!body.basis || !Array.isArray(body.sources)))) throw new Error()
    data.value = body
    state.value = 'ready'
  } catch {
    state.value = 'failed'
  }
}

load()
onUnmounted(() => controller.abort())
</script>

<template>
  <main :data-state="state">
    <RouterLink v-if="detail" to="/companies">← 기업 목록</RouterLink>
    <h1 v-if="title || data" :class="{ masthead: !!title }" :data-art="market ? 'market' : 'company'">{{ title || data.name }}</h1>
    <slot v-if="state === 'ready'" :data="data" />
    <div v-else-if="state === 'loading'" role="status" aria-label="불러오는 중" :class="{ figures: market }">
      <div v-for="i in 5" :key="i" class="skeleton" aria-hidden="true"></div>
    </div>
    <p v-else-if="state === 'missing'" role="status">목록에 없는 종목입니다</p>
    <p v-else-if="state === 'empty'" role="status">아직 수집하지 않은 기업입니다</p>
    <div v-else role="alert">
      <p>{{ market ? '지표를' : '데이터를' }} 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요</p>
      <button aria-label="다시 시도" @click="load">다시 시도</button>
    </div>
  </main>
</template>
