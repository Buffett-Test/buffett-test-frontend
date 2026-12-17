<script setup>
// 장부 표. 좁은 화면에서는 표만 가로로 밀리고 첫 열은 고정된다(설계 §2).
// periods: 기간별 금액 표. 열 너비를 모두 같게 해 표마다 같은 기간이 같은 자리에 온다
import { computed, ref } from 'vue'

const props = defineProps({
  label: { type: String, required: true },
  columns: { type: Array, required: true },
  rows: { type: Array, required: true },
  periods: Boolean,
  limit: { type: Number, default: Infinity },
})
const open = ref(false)
const shown = computed(() => open.value ? props.rows : props.rows.slice(0, props.limit))
</script>

<template>
  <div>
    <div class="ledger" tabindex="0" role="region" :aria-label="label + (periods ? ' 기간별 값' : ' 내역')">
      <table :class="{ periods }" :aria-label="label + ' 표'" :style="{ '--columns': columns.length }">
        <thead>
          <tr><th v-for="(column, i) in columns" :key="i" scope="col">{{ column }}</th></tr>
        </thead>
        <tbody>
          <tr v-for="([head, ...cells], i) in shown" :key="i">
            <th scope="row">{{ head }}</th>
            <td v-for="(cell, j) in cells" :key="j" :class="{ text: /\s/.test(cell) }">{{ cell }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <button v-if="rows.length > limit" type="button" :aria-expanded="open" @click="open = !open">
      {{ open ? `최근 ${limit}건만 보기` : `${rows.length}건 모두 보기` }}
    </button>
  </div>
</template>

<style scoped>
table.periods {
  table-layout: fixed;
  min-width: calc(var(--columns) * (var(--metric-size) + var(--sp-5)));
}
.periods tr > :first-child { width: calc(var(--metric-size) + var(--sp-5)); white-space: normal; }
thead :is(th, td) { background: var(--paper-2); }
table :is(th, td) { padding-block: var(--sp-2); }
table th { font: var(--fw-heading) var(--fs-meta)/var(--lh-meta) var(--font-ui); }
table tbody tr:nth-child(n) > * { border-top: var(--rule-dot); }
table tbody tr:first-child > * { border-top: var(--rule); }
/* 내역 표의 글은 띄어쓰기에서 줄을 바꾸고 숫자·날짜는 끊지 않는다 */
table:not(.periods) td { white-space: normal; overflow-wrap: break-word; }
/* 띄어쓰기가 있는 글은 고정폭 글꼴에서 벌어져 보인다 */
td.text { font-family: var(--font-ui); }
button { width: 100%; border-top: 0; font: var(--fs-meta)/var(--lh-meta) var(--font-ui); }
</style>
