<script setup>
// 숫자 활자 굴리기(사용자 결정 2026-12-17). 옛 계수기처럼 자릿수마다 0~9 띠가 굴러 제 숫자에 멈춘다.
// 화면 읽기·복사에는 실제 값(visually-hidden)만 쓰이고, 보이는 면의 글자는 CSS가 data-c로 그린다.
// 언제 구르는지는 감싸는 쪽 CSS가 정한다(둘러보기: 표지가 현재 카드가 될 때).
import { computed } from 'vue'

const props = defineProps({ value: { type: String, required: true } })
const chars = computed(() => [...props.value].map(c => ({ c, digit: /[0-9]/.test(c) ? Number(c) : null })))
</script>

<template>
  <span class="roll-value"><span class="visually-hidden">{{ value }}</span><span data-part="roll-face" class="roll-face" aria-hidden="true"><template v-for="(ch, i) in chars" :key="i"><span v-if="ch.digit !== null" data-part="roll" class="roll" :data-c="ch.c" :style="{ '--d': ch.digit, '--i': i }"></span><span v-else class="glyph" :data-c="ch.c"></span></template></span></span>
</template>
