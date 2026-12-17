<script setup>
// 전체 주식 중 최대주주 몫. 값은 바로 아래 목록에 글로 있으므로 막대는 화면 읽기에서 뺀다
import { computed } from 'vue'

const props = defineProps({ ratio: { type: Number, default: null }, withRelated: { type: Number, default: null } })
const shares = computed(() => {
  if (props.ratio == null) return []
  const related = (props.withRelated ?? 0) - props.ratio
  return [props.ratio, ...(related > 0 ? [related] : [])].map(value => Math.min(value, 1) * 100)
})
</script>

<template>
  <div v-if="shares.length" class="holder-share" aria-hidden="true">
    <i v-for="(share, i) in shares" :key="i" data-part="share" :style="{ width: share + '%' }"></i>
  </div>
</template>

<style scoped>
.holder-share { display: flex; height: var(--sp-4); margin-bottom: var(--sp-4); border: var(--rule-strong); }
i { box-sizing: border-box; background: var(--ink); }
i + i { border-right: var(--rule-strong); background: repeating-linear-gradient(135deg, var(--ink) 0 var(--hairline), transparent var(--hairline) var(--sp-1)); }
</style>
