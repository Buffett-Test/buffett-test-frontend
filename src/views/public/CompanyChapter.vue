<script setup>
// 기업 상세의 장: 로마 숫자 + 제목 + 이어지는 괘선. 바탕은 내용이 아니라 순서로만 번갈아 놓는다(그림_배치_계획 2-1)
defineProps({ number: { type: Number, required: true }, title: { type: String, required: true } })
const numerals = ['I', 'II', 'III', 'IV', 'V', 'VI']
</script>

<template>
  <div class="chapter" :class="{ shaded: number % 2 === 0 }">
    <div class="chapter-head">
      <span aria-hidden="true">{{ numerals[number - 1] }}</span>
      <h2 class="chapter-title">{{ title }}</h2>
    </div>
    <slot />
  </div>
</template>

<style scoped>
.chapter { position: relative; isolation: isolate; padding-block: var(--sp-5); }
/* 본문 칸을 넘어 화면 가로 전체. #app이 폭의 기준(public.css) */
.shaded::before { content: ''; position: absolute; inset-block: 0; left: calc(50% - 50cqw); width: 100cqw; z-index: -1; background: var(--paper-2); opacity: 0.75; /* 종이 질감이 비친다 */ }
.chapter-head { display: flex; align-items: baseline; gap: var(--sp-3); margin-bottom: var(--sp-4); }
.chapter-head::after { content: ''; flex: 1; border-top: var(--rule-strong); transform: translateY(calc(-1 * var(--sp-2))); }
.chapter-head > span { min-width: var(--min-target); font: var(--fs-head)/var(--lh-head) var(--font-figure); }
.chapter-head .chapter-title { margin: 0; }
</style>
