# Ad Assistant (광고 어시스턴트)

![광고 어시스턴트: 크롬 확장 프로그램과 분석 페이지](발표자료/대표이미지.png)

> 메타 광고를 처음 하는 사장님이 결과를 보고 **"다음엔 이 칸 하나만 바꿔 보세요"**를 받는 세팅·분석 서비스
> BOAZ 27기 시각화 2차 프로젝트 · 윤다정 · 황희수 · 유제명 · 2026.11 ~ 2026.12 · 최종 발표 2026.12.5

- **분석 페이지 (설치 없이 바로):** https://ad-report.gem-9ru.com/analysis → '베이커리 실험 1 예시'
- **크롬 확장 프로그램 ([zip 받기](https://github.com/gem-9ru/BOAZ_2nd_Project/releases/latest/download/ad-assistant-chrome-extension.zip) · [설치 방법](https://github.com/gem-9ru/BOAZ_2nd_Project/releases/latest)):** 광고 관리자 위에서 캐릭터 '뭉치'가 ① 찾기(네이버 검색 데이터로 타깃) → ② 세팅(핵심 칸 안내) → ③ 분석 → 다시 세팅으로 이어 줘요. 게시(결제)는 직접 눌러요.
- **발표자료:** [발표자료/광고어시스턴트_최종발표.pdf](발표자료/광고어시스턴트_최종발표.pdf)

### 핵심 결과 (직접 돌린 메타 광고 A/B 실험, 지출 한도 11,000원)
- 노출 단가(CPM): 수동 노출 위치가 자동보다 **15% 저렴** (6,342원 vs 5,389원, 95% 구간이 겹치지 않음). 메타 공식 A/B 실험 2에서는 36%.
- 방문 1명당 비용: 531원 vs 379원, B가 나을 확률 79% (방향만).
- 하루씩 쌓아 보면 "B가 나을 확률"이 26% → 65% → 79%로 뒤집혀, 며칠치로 단정하지 않도록 판정을 3단계(확실해요 · B 쪽이에요 · 아직 몰라요)로 나눴어요.

### 기술 스택
React · TypeScript (WXT 크롬 확장 · Vite 웹), Tailwind CSS, Recharts, three.js · Python FastAPI, pandas · numpy · 네이버 검색광고 API · 데이터랩, Claude API (설명만, 판정은 코드) · SQLite · 맥미니 + Cloudflare Tunnel

## 이전 버전
기획 단계의 Streamlit 버전(v0.4~v2)은 [Tags](https://github.com/gem-9ru/BOAZ_2nd_Project/tags)와 `release/*` 브랜치에 있어요.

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
