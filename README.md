# Ad Assistant (광고 어시스턴트)

**광고를 처음 하는 사장님**이 메타 광고를 작게 A/B로 돌려 보고, 다음에 바꿀 칸 1개를 고르게 돕는 서비스입니다 (BOAZ 2차 프로젝트, Track 3).
이 브랜치(`feat/v3-extension`)는 크롬 확장(옆 패널 + 광고 관리자 위 뭉치 안내) · 분석 페이지 · 파이썬 서버만 담고 있어요.
예전 Streamlit 버전(v0.4~v2)의 코드는 아래 표의 브랜치·태그에 있어요.

## 버전별 주소
| 버전 | 앱 | 코드 |
|---|---|---|
| **v3 (개발 중, 크롬 확장)**: 사이드 패널 챗봇 하나로 ① 찾기(네이버 연령·키워드) → ② 세팅(문구 3안, 질문 9개, 광고 관리자 위 캐릭터 안내) → ③ 분석(결과 파일 → 문제·바꿀 칸·예상 범위, 보고서 탭). 설계 [docs/superpowers/specs/2026-11-22-광고코치-크롬확장-design.md](docs/superpowers/specs/2026-11-22-광고코치-크롬확장-design.md), 시연 [docs/superpowers/demo-checklist.md](docs/superpowers/demo-checklist.md) | 로컬 (`server/` + `extension/`) | `feat/v3-extension` |
| **v2.0.0 (프로토타입, 새로 개발)**: 세팅 → 실행 → 진단 → 다음 달 세팅 루프. ① 가게 정보 → 내 손님 찾기(네이버 검색어 묶음·연령·성별) → 예산·예측 → 질문 하나씩 → 세팅값 시트 ② 측정 체크리스트 ③ 결과 올리기 → 진단 카드 → 효과 확인(시즌 보정) → 다음 달 바뀐 칸. 칸·컬럼·규칙은 `v2/specs/*.yaml`, 설계는 [v2/DEV_CONTRACT.md](v2/DEV_CONTRACT.md)·[plans/개발_티켓.md](plans/개발_티켓.md) | https://ad-budget-simulator-v2.streamlit.app/ (`feat/v2-prototype` 브랜치, Main file `v2/app/main.py`, Python 3.12) | [feat/v2-prototype](https://github.com/gem-9ru/BOAZ_2nd_Project/tree/feat/v2-prototype) |
| v1.1 (현재, main): ① 세팅을 한 번에 한 질문으로(질문 5개 → 결과 → 예산 고르기 → 광고 관리자에 넣을 값), 지난 답 칩으로 고치기, 진행 표시 분리 (챗봇 시안 3개 중 C, 시안 기록은 `prototype/chat-ui-variants` 브랜치) | https://ad-budget-simulator.streamlit.app/ · 고정: https://ad-budget-simulator-v11.streamlit.app/ (`release/v1.1` 브랜치) | [v1.1](https://github.com/gem-9ru/BOAZ_2nd_Project/tree/v1.1) |
| v1.0: 세팅 → 실행 → 최적화 스테퍼, 첫 화면 들어가는 길 두 개(처음부터 / 계획 파일·리포트만), 세팅값 복사 칸, 매체별 단계 비율 막대, 상태 배지, 다크 모드 ([기획안_개정본_세팅코치.md](기획안_개정본_세팅코치.md) 5장) | https://ad-budget-simulator-v10.streamlit.app/ (`release/v1.0` 브랜치) | [v1.0](https://github.com/gem-9ru/BOAZ_2nd_Project/tree/v1.0) |
| v0.9: 코치 4단계 화면(내 가게 → 답 보기 → 광고 준비 → 한 달 뒤), 예시 체험, 시험 예산 3안, 손해 금액 | (main에 덮어씀) | [v0.9.2](https://github.com/gem-9ru/BOAZ_2nd_Project/tree/v0.9.2) |
| v0.8: 코치 + 측정 키트(광고 링크·쿠폰, 판매처 통계 파일) | (main에 덮어씀) | [v0.8](https://github.com/gem-9ru/BOAZ_2nd_Project/tree/v0.8) |
| v0.7: 초보자 광고 코치 (고정) | https://ad-budget-simulator-v07.streamlit.app/ (`release/v0.7` 브랜치, Python 3.12) | [v0.7](https://github.com/gem-9ru/BOAZ_2nd_Project/tree/v0.7) |
| v0.6.1 (밸류체인·공동구매, 코치 전) | — | [v0.6.1](https://github.com/gem-9ru/BOAZ_2nd_Project/tree/v0.6.1) |
| v0.5.1 (11/5 밸류체인 반영 전) | — | [v0.5.1](https://github.com/gem-9ru/BOAZ_2nd_Project/tree/v0.5.1) |
| v0.4 (11/5 기획 반영 전) | https://ad-budget-simulator-v04.streamlit.app/ (`release/v0.4` 브랜치) | [v0.4](https://github.com/gem-9ru/BOAZ_2nd_Project/tree/v0.4) |

전체 버전 목록은 [Tags](https://github.com/gem-9ru/BOAZ_2nd_Project/tags), v0.4 → v0.5.1 변경은 [비교](https://github.com/gem-9ru/BOAZ_2nd_Project/compare/v0.4...v0.5.1), v0.5.1 → v0.6.1은 [비교](https://github.com/gem-9ru/BOAZ_2nd_Project/compare/v0.5.1...v0.6.1).


## 로컬 실행
```bash
python3 -m venv .venv
.venv/bin/pip install -r server/requirements.txt
.venv/bin/uvicorn server.app:app --port 8000          # COACH_OFFLINE=1 이면 네이버 저장본만
.venv/bin/python -m pytest -q                         # server/tests
cd web && npm install && npm run build && npx vitest run       # 분석 페이지 (서버가 /analysis로 띄움)
cd extension && mise exec -- npm install && mise exec -- npx wxt build   # 크롬에서 .output/chrome-mv3 로드
```
네이버 API 키와 Claude 키는 프로젝트 루트 `.env`에 둡니다.

## 배포
`bash scripts/deploy_mini.sh`: 맥미니에 올리고 서버를 다시 켭니다. 분석 결과·세팅값은 `server/data/cache/kept.sqlite`에 남아 다시 켜도 이어집니다.

## 구조
- `server/`: FastAPI 서버 (`app.py`) · 계산 (`engine/`, 분석은 `engine/loop/`) · 규칙 (`specs/`) · 테스트 (`tests/`)
- `web/`: 분석 페이지 (React + Vite)
- `extension/`: 크롬 확장 (WXT + React)
- `design-system/`: 색·글자 크기 토큰 (`tokens.json` → `build.cjs`)
- `scripts/`: 배포·예시 만들기
