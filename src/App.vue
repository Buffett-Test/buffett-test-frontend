<template>
  <RouterView />
  <!-- 모든 페이지에 고정 고지 (법적가이드라인 4절) -->
  <footer v-if="!$route.params.token">
    이 정보는 공개 자료를 바탕으로 한 참고용 분석이며, 투자 권유가 아닙니다.
    투자 판단과 그 결과의 책임은 본인에게 있으며, 원금 손실이 발생할 수 있습니다.
    <div>자료: OpenDART(금융감독원), 한국은행 ECOS</div>
  </footer>
</template>
