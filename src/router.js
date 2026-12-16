import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    // 공개 영역: A05 요구사항·공개 API는 A, B05 시각 디자인·화면 구현은 B
    // 판단(고른 목록, "주목" 표시)을 넣지 않는다
    { path: '/', component: () => import('./views/public/HomeView.vue') },
    { path: '/market', component: () => import('./views/public/MarketView.vue') },
    { path: '/companies', component: () => import('./views/public/CompanyListView.vue') },
    { path: '/companies/:stockCode', component: () => import('./views/public/CompanyDetailView.vue'), props: true },
    // 비공개 영역: A05 요구사항은 A, B05 시각 디자인·우선 구현은 B. 토큰 링크로만 접근
    // 빈 링크와 잘못 나뉜 링크도 동일한 비공개 오류 화면에서 처리한다.
    { path: '/r/:token(.*?)?', name: 'report', component: () => import('./views/private/ReportView.vue') },
  ],
})

router.afterEach(to => {
  const robots = document.querySelector('meta[name="robots"]')
  if (to.name !== 'report') robots?.remove()
  else if (!robots) {
    const tag = document.createElement('meta')
    tag.name = 'robots'
    tag.content = 'noindex, nofollow'
    document.head.append(tag)
  }
})

export default router
