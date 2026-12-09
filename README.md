# buffett-test-frontend

Vue 웹. 공개 영역(`src/views/public/`, 팀원 A)과 비공개 리포트(`src/views/private/`, 팀원 B)를 나눈다.
공개 영역에는 판단(고른 목록, "주목" 표시)을 넣지 않고, 공개 영역에서 비공개 리포트로 링크하지 않는다.

```bash
npm install
npm run dev   # http://localhost:5173, /api는 localhost:8080 Gateway로
```

전체 실행은 `buffett-test-backend`의 `docker compose up --build` (웹은 http://localhost:3000).
