// 공개 홈 둘러보기 배경 그림(사용자 결정 2026-12-16). n번째 카드 → n번 그림, 고정 순서. 카드가 n개면 1~n번만.
// 원본은 docs/design/그림/원본, 장면·검사는 그림_배치_계획 3절. 그림은 카드 차례에 붙고 기업에는 붙지 않는다
export const BACKDROPS = Array.from({ length: 8 }, (_, i) => `/images/showcase-0${i + 1}.webp`)
