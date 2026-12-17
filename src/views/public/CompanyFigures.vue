<script setup>
// 기업 상세 첫 화면: API가 준 최근 기간의 핵심 재무 3개(홈 표지와 같은 사실). 평가하는 말이나 색은 붙이지 않는다
import { computed } from 'vue'
import { coverFacts } from './showcase.js'

const props = defineProps({ data: { type: Object, required: true } })
const facts = computed(() => props.data.coreFinancials.rows.length ? coverFacts(props.data) : null)
const split = value => /^(-?[\d,.]+)(\D+)$/.exec(value)?.slice(1) ?? [value, '']
</script>

<template>
  <div v-if="facts" class="company-figures">
    <p>{{ facts.period }}</p>
    <dl>
      <div v-for="figure in facts.figures" :key="figure.label">
        <dt>{{ figure.label }}</dt>
        <dd>{{ split(figure.value)[0] }}<small>{{ split(figure.value)[1] }}</small></dd>
      </div>
    </dl>
  </div>
</template>

<style scoped>
.company-figures { margin-top: var(--sp-4); border-block: var(--rule-strong); }
.company-figures p, dt { font: var(--fs-meta)/var(--lh-meta) var(--font-ui); color: var(--ink-2); }
.company-figures p { padding-block: var(--sp-2); border-bottom: var(--rule); }
dl { margin: 0; }
dl div { display: flex; align-items: baseline; justify-content: space-between; gap: var(--sp-2); padding-block: var(--sp-1); }
dl div + div { border-top: var(--rule-dot); }
dd { margin: 0; white-space: nowrap; font: var(--fs-head)/var(--lh-head) var(--font-title); letter-spacing: var(--ls-head); }
small { margin-left: var(--sp-1); font: var(--fs-meta)/var(--lh-meta) var(--font-ui); letter-spacing: 0; }
@media (min-width: 720px) {
  dl { display: grid; grid-template-columns: repeat(3, 1fr); }
  dl div { display: block; padding-block: var(--sp-3); }
  dl div + div { border-top: 0; border-left: var(--rule); padding-left: var(--sp-3); }
}
</style>
