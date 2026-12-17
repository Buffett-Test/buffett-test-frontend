<script setup>
// 책 뒤쪽의 찾아보기처럼 시장마다 첫소리로 묶는다. 첫소리를 고르면 그 글자의 기업만 남는다(사용자 결정 2026-12-17)
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { groupCompanies, initial, LETTERS } from './companyIndex.js'
import { markets } from './markets.js'

// companies: 검색·시장으로 거른 목록, scope: 결과 수 앞에 붙는 시장 이름
const props = defineProps({ companies: { type: Array, required: true }, scope: { type: String, default: '' } })
const root = useTemplateRef('root')
const picked = ref('')
const letters = computed(() => {
  const found = new Set(props.companies.map(company => initial(company.name)))
  return LETTERS.filter(letter => found.has(letter))
})
// 검색·시장을 바꿔 고른 글자가 없어지면 전체로 본다
const letter = computed(() => letters.value.includes(picked.value) ? picked.value : '')
const shown = computed(() => letter.value ? props.companies.filter(company => initial(company.name) === letter.value) : props.companies)
const groups = computed(() => groupCompanies(shown.value))

async function pick(value) {
  picked.value = value
  await nextTick()
  // 긴 목록을 읽다가 고르면 걸러진 목록의 처음을 보인다
  if (root.value.getBoundingClientRect().top < 0) root.value.scrollIntoView()
}
</script>

<template>
  <p role="status">{{ [scope, letter, shown.length + '개 기업'].filter(Boolean).join(' ') }}</p>
  <div v-if="companies.length" ref="root">
    <div class="letters" role="group" aria-label="첫소리">
      <button v-for="value in ['', ...letters]" :key="value" type="button" :aria-pressed="letter === value" @click="pick(value)">
        {{ value || '전체' }}
      </button>
    </div>
    <div v-for="group in groups" :key="group.market" class="market">
      <div class="market-head">
        <h2 class="market-name">{{ markets[group.market] }}</h2>
        <span class="number">{{ group.count }}</span>
      </div>
      <div v-for="item in group.letters" :key="item.letter" class="letter">
        <h3>{{ item.letter }}</h3>
        <div class="entries">
          <RouterLink v-for="company in item.companies" :key="company.stockCode" :to="'/companies/' + company.stockCode">
            <span class="name">{{ company.name }}</span>
            <span class="number">{{ company.stockCode }}</span>
          </RouterLink>
        </div>
      </div>
    </div>
  </div>
  <p v-else>검색 결과가 없습니다</p>
</template>

<style scoped>
.letters { margin-top: var(--sp-2); }
.market + .market { margin-top: var(--sp-5); border-top: var(--rule-strong); }
.market-head { display: flex; align-items: baseline; justify-content: space-between; padding-block: var(--sp-3) var(--sp-2); }
.market .market-name { margin: 0; }
.letters {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  /* 좁은 화면에서는 한 줄로 두고 옆으로 민다: 여러 줄이 붙어 있으면 읽을 자리를 가린다 */
  flex-wrap: nowrap;
  overflow-x: auto;
  justify-content: flex-start;
  gap: 0;
  background: var(--paper-2);
  border-block: var(--rule);
}
.letters[role=group] button { flex: none; padding: 0 var(--sp-1); border: 0; font: var(--fs-meta)/var(--lh-meta) var(--font-ui); white-space: nowrap; }
.letters button:hover, .letters button[aria-pressed=true] { background: var(--ink); color: var(--paper); }
.letter { display: grid; grid-template-columns: var(--min-target) minmax(0, 1fr); column-gap: var(--sp-3); padding-block: var(--sp-3); }
.letter + .letter { border-top: var(--rule); }
.letter h3 {
  margin: 0;
  font: var(--fs-lead)/var(--lh-lead) var(--font-title);
  white-space: nowrap;
}
.entries a {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-3);
  color: inherit;
  text-decoration: none;
  break-inside: avoid;
  padding-block: var(--sp-1);
  border-bottom: var(--rule-dot);
}
.entries a:hover { background: var(--ink); color: var(--paper); }
.entries a:hover .number { color: inherit; }
.name { font: var(--fs-body)/var(--lh-body) var(--font-body); }
.number { color: var(--ink-2); }
@media (min-width: 720px) {
  .letter { grid-template-columns: var(--metric-size) minmax(0, 1fr); }
  .letter h3 { font-size: var(--fs-head); line-height: var(--lh-head); }
  .entries { columns: 2; column-gap: var(--sp-5); }
}
</style>
