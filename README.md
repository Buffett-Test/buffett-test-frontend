# buffett-test-frontend

Vue 웹은 공개 영역(`src/views/public/`)과 비공개 리포트(`src/views/private/`)로 나뉜다.

- 웹은 설계 A, 개발 B다. 팀원 A(A05, 완료)가 화면 경로·표시 항목·고지 위치와 공개 영역용 데이터 API를 정했다.
- 팀원 B(B05)가 그 설계에 따라 두 영역의 Vue 화면을 구현하고 검증한다. 12/18 M1에 필요한 비공개 리포트를 먼저 구현하고 공개 화면을 이어서 구현한다.

화면 기준은 [웹 화면 설계](https://github.com/Buffett-Test/buffett-test-architecture/blob/main/docs/architecture/웹_화면_설계.md)다.
공개 영역에는 판단(고른 목록, "주목" 표시)을 넣지 않고, 공개 영역에서 비공개 리포트로 링크하지 않는다.

```bash
npm ci        # package-lock.json 그대로 설치
npm run dev   # http://localhost:5173, /api는 localhost:8080 Gateway로
```

전체 실행은 `buffett-test-backend`의 `docker compose up --build` (웹은 http://localhost:3000).
