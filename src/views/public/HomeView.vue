<template>
  <main data-state="ready">
    <h1 class="masthead">버핏 테스트</h1>
    <p class="intro">
      코스피 200과 코스닥 150 기업의 정기보고서에서 주요 재무 정보를 모았습니다.
      금리와 환율, 물가 등 거시 지표도 함께 살펴보세요.
    </p>
    <div class="destinations">
      <RouterLink to="/market">시장 흐름 보기 <span aria-hidden="true">→</span></RouterLink>
      <RouterLink to="/companies">기업 목록 보기 <span aria-hidden="true">→</span></RouterLink>
    </div>
  </main>
</template>
