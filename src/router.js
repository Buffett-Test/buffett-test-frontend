import { createRouter, createWebHistory } from 'vue-router'

export default createRouter({
  history: createWebHistory(),
  routes: [
    // 공개 영역 (팀원 A): 판단(고른 목록, "주목" 표시)을 넣지 않는다
    { path: '/', component: () => import('./views/public/HomeView.vue') },
    // 비공개 영역 (팀원 B): 토큰 링크로만 접근
    { path: '/r/:token', component: () => import('./views/private/ReportView.vue') },
  ],
})
