<template>
  <div class="landscape" data-part="cover-art" aria-hidden="true">
    <img class="desk" :src="'/images/cover-omaha.webp'" alt="" width="1914" height="822" />
    <div class="rays">
      <i v-for="i in 18" :key="i" :style="{ left: (i * 37 % 97) + '%', top: (i * 53 % 83) + '%', '--phase': i % 5 }"></i>
    </div>
  </div>
</template>

<style scoped>
.landscape {
  position: absolute;
  z-index: -1;
  inset: 0;
  overflow: hidden;
  background: var(--paper);
  pointer-events: none;
}
.desk {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  /* 세로 화면에서도 창문과 장부 위 안경이 함께 보이도록 한다. */
  object-position: 76% 55%;
}
@media (min-width: 720px) {
  .desk { object-position: center 55%; }
}
.landscape::after {
  content: '';
  position: absolute;
  inset: auto 0 0;
  height: calc(var(--choice-height) + var(--sp-6));
  background: linear-gradient(transparent, var(--ink) var(--sp-6));
}
.rays { display: none; }
@media (prefers-reduced-motion: no-preference) {
  .desk {
    scale: 1.04;
    translate: calc(var(--mx, 0) * -1.6%) calc(var(--my, 0) * -1.6%);
    transition: translate var(--turn) var(--curve);
    animation: approach var(--report-sunrise) var(--curve);
  }
  .rays {
    display: block;
    position: absolute;
    /* 그림 두 배 너비의 빛을 움직여 양끝에서도 빛의 경계가 잘리지 않게 한다. */
    inset: 0 -50% var(--choice-height);
    background: linear-gradient(115deg, transparent 38%, var(--paper-light) 48%, transparent 49% 50%, var(--beam) 51%, transparent 60%);
    translate: calc(var(--mx, 0) * 22%) 0;
    transition: translate var(--draw) var(--curve);
    animation: sunrise var(--report-sunrise) var(--curve);
  }
  .rays i {
    position: absolute;
    width: var(--tab-rule);
    aspect-ratio: 1;
    background: var(--ink-2);
    opacity: 0;
    animation: float var(--report-sunrise) ease-in-out calc(var(--phase) * var(--roll-step));
  }
}
@keyframes approach { from { scale: 1.12; } }
@keyframes sunrise {
  from { opacity: 0; transform: translateX(12%); }
  to { opacity: 1; transform: translateX(0); }
}
@keyframes float {
  40% { opacity: .7; }
  to { transform: translate(var(--sp-5), calc(-1 * var(--sp-7))); }
}
</style>
