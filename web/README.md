# Web: Ad Assistant 분석 페이지

> [Ad Assistant](../README.md)의 분석 페이지입니다. 메타 결과 파일을 올리면 ① 결론 → ② 왜 그런지 → ③ 준비하기 순서로 바꿀 칸 1개를 알려 줍니다.

- React · TypeScript · Vite · Tailwind CSS, 차트는 Recharts
- 빌드 결과(`dist/`)를 서버(`server/`)가 `/analysis` 주소로 띄웁니다.

## Structure

```text
web/
├── src/
│   ├── App.tsx        # 업로드 → ① 결론 → ② 왜 그런지 → ③ 준비하기 흐름
│   ├── api.ts         # 서버 호출 (분석 · 예시 · 세팅값 · 시뮬레이션)
│   ├── steps/         # 단계 화면: Conclusion · Why(비교 · 퍼널 · 세팅) · Prep(근거 · 백테스트)
│   ├── blocks/        # 화면 조각: 시작 · 핵심 숫자 · 퍼널 · 내 세팅 · 시뮬레이터 · 믿을 만한 정도
│   ├── ui/            # 공용 부품 (카드 · 버튼 · 알림 모양), 캐릭터 뭉치
│   ├── tokens.css     # 디자인 토큰 (../design-system에서 생성, 직접 고치지 않음)
│   └── styles.css     # Tailwind 설정
└── tests/             # Vitest 테스트
```

## Getting Started

Node 버전은 루트 `mise.toml`(Node 22)을 따릅니다.

```bash
npm install
npm run build        # dist/ 생성 → 서버를 켜면 http://localhost:8000/analysis
```

| 명령 | 하는 일 |
|---|---|
| `npm run dev` | 개발 서버 (`http://localhost:5173/analysis/`) |
| `npm test` | 테스트 |
| `npm run compile` | 타입 검사 |

개발 서버는 API 요청을 `http://localhost:8000`으로 넘기므로, 서버를 먼저 켜 둡니다 ([server/README.md](../server/README.md)).

## Notes

- 색 · 글자 크기는 `tokens.css` 변수만 씁니다. 바꾸려면 [design-system](../design-system/README.md)의 `tokens.json`을 고친 뒤 빌드합니다.
- 주소 `#` 뒤 코드로 결과를 다시 받아서, 새로고침해도 같은 결과와 단계가 유지됩니다.
