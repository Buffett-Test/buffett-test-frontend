<script setup>
// 괘선 머리를 눌러 내용을 접고 펴는 영역(주석 · 근거, 출처 — 사용자 요청 2026-12-22). 처음엔 접힘(사용자 결정 2026-12-22), 접으면 inert
defineProps({ title: String, bodyId: String })
const open = defineModel('open', { type: Boolean, default: false })
</script>

<template>
  <h3 class="notes-head">
    <button type="button" class="notes-toggle" :aria-expanded="open" :aria-controls="bodyId" @click="open = !open">
      <span>{{ title }}</span>
      <span class="notes-line" aria-hidden="true"></span>
      <span class="notes-label">{{ open ? '접기' : '펼치기' }}</span>
      <svg class="notes-mark" viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="10" cy="10" r="9" />
        <path d="M5.5 10h9" />
        <path class="notes-stem" d="M10 5.5v9" />
      </svg>
    </button>
  </h3>
  <div :id="bodyId" class="notes-body" :data-open="open" :inert="open ? undefined : ''">
    <div><slot /></div>
  </div>
</template>
