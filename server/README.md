# Server: Ad Assistant API 서버

> [Ad Assistant](../README.md)의 FastAPI 서버입니다. 네이버 데이터로 타깃을 찾고, 메타 결과 파일을 분석하고, 분석 페이지(`web/`)를 함께 띄웁니다.

- Python · FastAPI · pandas · numpy, 결과 설명 문구는 Claude API (판정은 코드)
- 크롬 확장(`extension/`)과 분석 페이지(`web/`)가 이 서버 하나에 붙습니다.

## Structure

```text
server/
├── app.py              # API 엔드포인트, 분석 페이지 서빙, 결과 저장(sqlite)
├── engine/
│   ├── market.py       # ① 찾기: 연관 키워드 → 묶음 분류 → 추천 키워드 · 누가 찾는지
│   ├── naver_api.py    # 네이버 검색광고 API · 데이터랩 호출과 저장본(캐시)
│   ├── copywriter.py   # 광고 문구 초안 (brands.py가 다른 가게 이름 등을 거름)
│   ├── ingest.py       # 결과 파일(엑셀 · CSV) 읽기와 열 검사
│   ├── meta_export.py  # 메타 결과 파일 → 일별 표 · 노출 위치별 표
│   ├── metrics.py · diagnose.py · uncertainty.py · effect.py   # 지표 · 진단 · 확실한 정도 · 효과 확인
│   └── loop/           # ③ 분석 루프 (아래)
├── specs/              # 규칙 명세 (YAML): 열 이름, 메타 · 네이버 칸, 진단 규칙, 가정값과 근거
├── data/
│   ├── cache_examples/ # 오프라인 시연용 네이버 응답 예시
│   └── demo/           # 예시 결과 파일 (베이커리 실험 · 가상 데이터)
├── tests/              # pytest
└── privacy.html        # 크롬 웹 스토어 등록용 개인정보 처리방침
```

### 분석 루프 (`engine/loop/`)

결과 파일 하나를 받아 아래 순서로 돌고, 분석 페이지 화면에 쓸 결과를 만듭니다 (`run.py`).

| 단계 | 파일 | 하는 일 |
|---|---|---|
| 0 검증 | `check.py` · `alerts.py` | 결과를 보기 전에 파일이 멀쩡한지 확인, 이상 알림(■ 차단 · ▲ 주의 · ⓘ 참고) |
| 1 실측 요약 | `summary.py` · `funnel.py` | 세트별 지출 · 노출 · 클릭 · 도착, 노출 위치별 지출, 퍼널 |
| 2 보정 | `posterior.py` | 숫자 하나 대신 가능한 범위로 |
| 3 시뮬레이션 | `simulate.py` · `backtest.py` | 실측 범위로 20만 번 가상 집행, 마지막 날을 맞히는지 백테스트 |
| 4 판정 | `verdict.py` · `baseline.py` | B가 나을 확률로 확실해요 · B 쪽이에요 · 아직 몰라요 (90 / 70% 기준) |
| 5 다음 세팅 | `next_step.py` · `matrix.py` | 막힌 퍼널 단계 → 바꿀 칸 1개 + 3줄 요약 |
| 설명 | `words.py` · `assistant.py` | 사장님 화면 표현, 어시스턴트 설명 |

## API

| 메서드 · 경로 | 하는 일 |
|---|---|
| `GET /health` | 서버 상태 |
| `POST /research` | ① 찾기: 상품 → 추천 키워드 · 타깃 |
| `POST /audience/split` | 연령 막대를 여성 · 남성으로 나누기 |
| `POST /copies` | 광고 문구 초안 |
| `GET /fields` | ② 세팅: 묻는 칸과 기본값으로 두는 칸 |
| `POST /analysis` | ③ 분석: 결과 파일 올리기 |
| `GET /analysis/example` | 예시 결과 ('베이커리 실험 1 예시') |
| `GET /analysis/result/{code}` | 새로고침해도 같은 결과를 다시 받기 |
| `POST /settings` · `GET /settings/{key}` | 확장과 분석 페이지가 세팅값 주고받기 |
| `POST /simulate` · `POST /simulate/grid` | 예산 · 기간을 바꿨을 때 예상 범위 |
| `GET /plan/{code}` | 다음 테스트 준비 내용 |
| `POST /assistant` | 분석 페이지 옆 어시스턴트 설명 |
| `GET /analysis` | 분석 페이지 (`web/dist`) |
| `GET /privacy` | 개인정보 처리방침 |

자세한 요청 · 응답 모양은 서버를 켠 뒤 `http://localhost:8000/docs`에서 볼 수 있습니다.

## Getting Started

루트에서 실행합니다.

```bash
cp .env.example .env                                   # 네이버 · Claude 키
python3 -m venv .venv && .venv/bin/pip install -r server/requirements.txt
.venv/bin/uvicorn server.app:app --port 8000
.venv/bin/python -m pytest -q server/tests             # 테스트
```

분석 페이지를 같이 보려면 먼저 `web/`을 빌드합니다 ([web/README.md](../web/README.md)).

| 환경변수 | 하는 일 |
|---|---|
| `COACH_OFFLINE=1` | 네이버를 부르지 않고 `data/cache_examples/` 저장본만 씀 (키 없이 시연) |
| `COACH_NO_LLM=1` | Claude를 부르지 않고 문장 틀로 문구를 만듦 |
| `COACH_DB` | 결과 · 세팅값 저장 위치 (기본 `server/data/cache/kept.sqlite`) |

## Notes

- 판정 · 확률 · 경고는 규칙 기반 코드가 계산합니다. Claude는 결과 JSON에 있는 숫자로 설명만 씁니다.
- 크롬 확장에서 오는 요청은 CORS로 허용합니다 (`chrome-extension://`).
- 메타 광고 관리자 원본 내보내기는 실제 계정 숫자라 저장소에 넣지 않았습니다.
