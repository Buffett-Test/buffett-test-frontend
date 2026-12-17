<script setup>
// 시장 흐름(설계 §3-2). 지면 구성은 MarketBoard(사용자 결정 2026-12-16·17)
import PublicData from './PublicData.vue'
import MarketBoard from './MarketBoard.vue'
</script>

<template>
  <PublicData v-slot="{data}" path="macro" title="시장 흐름">
    <MarketBoard :series="data.series" />
  </PublicData>
</template>
