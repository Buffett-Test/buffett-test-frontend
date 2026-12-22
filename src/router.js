import { createRouter, createWebHistory } from 'vue-router'
import { openFresh } from './utils/openFresh.js'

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

// 배포 전에 열어 둔 화면은 이름이 바뀐 파일을 받지 못해 눌러도 반응이 없다. 가려던 주소를 한 번만 새로 연다.
// 주소에 리포트 토큰이 있을 수 있어 저장소에는 시도했다는 표시만 남긴다.
const RETRIED = 'fresh-load'
router.onError((_, to) => {
  try {
    if (sessionStorage.getItem(RETRIED)) return
    sessionStorage.setItem(RETRIED, '1')
  } catch {
    return // 표시를 남길 수 없으면 끝없이 새로 열 수 있다
  }
  openFresh(to.fullPath)
})

router.afterEach(to => {
  try { sessionStorage.removeItem(RETRIED) } catch { /* 저장소를 쓸 수 없는 브라우저 */ }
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
