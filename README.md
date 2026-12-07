# Ad Assistant: 초보 광고주를 위한 메타 광고 세팅·분석 서비스

> 메타 광고를 처음 하는 사장님이 결과 파일 하나로 **"다음엔 이 칸 하나만 바꿔 보세요"**를 받는 서비스
> BOAZ 27기 데이터 시각화 부문 2차 프로젝트 · 윤다정 · 황희수 · 유제명 · 2026.11 ~ 2026.12

<p align="center">
  <img src="docs/images/ad_assistant_hero.png" width="90%" alt="광고 어시스턴트: 크롬 확장 프로그램과 분석 페이지">
</p>
<p align="center"><sub>크롬 확장 프로그램이 광고 관리자 위에서 칸마다 안내하고(① 찾기 · ② 세팅), 분석 페이지가 결과 파일 하나로 바꿀 칸 1개를 알려 줌(③ 분석). 캐릭터 '뭉치'가 전 과정을 안내함.</sub></p>

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=flat&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![three.js](https://img.shields.io/badge/three.js-000000?style=flat&logo=threedotjs&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?style=flat&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat&logo=fastapi&logoColor=white)
![pandas](https://img.shields.io/badge/pandas-150458?style=flat&logo=pandas&logoColor=white)
![Claude](https://img.shields.io/badge/Claude%20API-D97757?style=flat&logo=anthropic&logoColor=white)

| 바로가기 | |
|---|---|
| 발표자료 | [광고어시스턴트_최종발표.pdf](발표자료/광고어시스턴트_최종발표.pdf) |
| 크롬 확장 프로그램 | [zip 받기](https://github.com/gem-9ru/Ad-Assistant/releases/latest/download/ad-assistant-chrome-extension.zip) · [설치 방법](https://github.com/gem-9ru/Ad-Assistant/releases/latest) |
| 분석 페이지 | 공개 서버는 발표 뒤 종료. [Getting Started](#getting-started)로 서버를 띄운 뒤 `localhost:8000/analysis` → '베이커리 실험 1 예시' |

## TL;DR

- 지출 한도 **11,000원**으로 메타 광고 A/B 실험을 직접 두 차례 집행
- 노출 위치를 수동으로 고르면 자동보다 노출 단가(CPM)가 **15% 저렴** (95% 구간이 겹치지 않음, 메타 공식 A/B에서는 36%)
- "B가 나을 확률"이 하루씩 쌓을 때 **26% → 65% → 79%**로 뒤집혀, 판정을 3단계(확실해요 · B 쪽이에요 · 아직 몰라요)로 나누고 최소 4일 유지를 안내

## Overview

네이버 검색 데이터로 타깃을 찾고(① 찾기), 메타 광고 관리자 위에서 칸마다 안내하고(② 세팅), 결과 파일로 바꿀 칸 1개를 알려 주는(③ 분석) 흐름을 한 서비스로 이음. 실험은 가상 상점 '수제 쿠키'로 진행함 (결제 · 개인정보 수집 없음).

| 분석 질문 | 내용 |
|---|---|
| Q1 | 누구에게 보여 줄 것인가 (검색 수요로 타깃 찾기) |
| Q2 | 광고비가 어디로 갔는가 (노출 위치별 지출) |
| Q3 | 어느 세팅이 나은가 (같은 기간 A/B 비교) |
| Q4 | 다음 테스트에 얼마를 써야 하는가 (예상 방문자 범위) |

### Service Workflow

```mermaid
flowchart LR
    N[네이버 검색광고 API<br/>데이터랩] --> F[① 찾기<br/>타깃 · 키워드]
    F --> S[② 세팅<br/>광고 관리자 위 칸별 안내]
    S --> M[메타 광고 집행]
    M -- 결과 파일 CSV --> A[③ 분석<br/>결론 · 왜 그런지 · 준비하기]
    A -- 바꿀 칸 1개 --> S
```

## Data

| 자료 | 기간 | 대상, 단위 | 쓰는 곳 |
|---|---|---|---|
| 네이버 검색광고 API | 조회 시점 | 연관 키워드 · 월 검색량 | ① 찾기 · 키워드 |
| 네이버 데이터랩 (API HUB) | 조회 시점 | 키워드별 연령 · 성별 비중 | ① 찾기 · 타깃 |
| 메타 광고 관리자 결과 파일 (CSV) | 집행 기간 | 일별 · 노출 위치별 지출 · 노출 · 클릭 · 도착 | ③ 분석 입력 |
| 베이커리 실험 1 (직접 집행) | 2026-11-16 ~ 11-20 | A/B 2세트, 픽셀로 클릭 뒤 행동까지 | 가정 보정 · 예시 데이터 |
| 베이커리 실험 2 (메타 공식 A/B) | 2026-11-17 ~ 11-20 | 타깃 + 노출 위치 묶음 비교 | 같은 방향인지 교차 확인 |
| 가상 가게 데이터 | - | 디저트 가게 6케이스, 200회 반복 시뮬레이션 | 진단 규칙 검증 |

- 메타 광고 관리자 원본 내보내기는 실제 계정 숫자라 저장소에 포함하지 않음. 예시 화면에는 집계값만 사용
- 클릭 이후 행동은 직접 만든 '오픈 전 상품 페이지'(GitHub Pages)에 메타 픽셀을 달아 측정 (도착 → 관심 → 선호 → 오픈 알림 신청)
- 네이버 API 응답은 서버에서만 호출하고, 예시용 응답만 `server/data/cache_examples/`에 저장

## Research Design

1. **광고 실험 설계**
   - **노출 위치만** 다르게: A 어드밴티지+ 자동 / B 수동(페이스북·인스타그램 피드 · 스토리 · 릴스, Audience Network 제외)
   - 목표 · 입찰 · 예산 · 기간 · 타깃(여성 20~39세) · 소재 · 랜딩은 동일하게 맞춤
   - 결과를 보기 전에 예측치와 판정 기준을 기록해 결과에 맞춰 해석을 바꾸지 않도록 함(HARKing 방지)
   - 1차(11/16)는 A 지출 100%가 Audience Network, B 노출 0건이라 중단하고, 측정 장치를 만든 뒤 2차(11/17~20)를 집행

2. **결과 파일 전처리**
   - 205행 × 8열, 8개 구역이 섞인 메타 원본을 일별 표(4일 × 2세트)와 노출 위치 표(11칸)로 정리
   - 예외 규칙 7개를 두고, 이 규칙이 그대로 분석 페이지의 '이상 알림'이 됨
     <details><summary>예외 규칙 7개 보기</summary>

     UTF-8 · CP949 둘 다 읽기, 영문·한글 머리글 통일, 합계 행 제외, 도달은 더하지 않기, 링크 클릭 열 확인, 일자별 합과 기간 합이 1% 넘게 다르면 분석 중단, 노출 0인 날은 판정에서 제외
     </details>

3. **판정 방법**
   - 노출 단가(CPM): 감마-포아송 사후분포 **40만 번** 샘플링으로 95% 구간 계산
   - "B가 나을 확률": 하루씩 데이터를 쌓아 다시 계산해 며칠치만 보고 판단할 때의 위험을 재현 (Scott 2010)
   - 노출이 적은 칸의 클릭률은 전체 평균(1.65%) 쪽으로 당겨서 봄 (경험적 베이즈 축소, Efron & Morris 1975)
   - 판정 말은 3단계: 구간이 안 겹치거나 나을 확률 90% 이상 **확실해요**, 70~90% **B 쪽이에요**, 70% 미만 **아직 몰라요**

4. **서비스 설계 원칙**
   - 판단은 코드, 설명은 LLM: 결론 · 확률 · 경고는 규칙 기반 코드가 계산해 같은 파일이면 결론도 같음
   - LLM은 결과 JSON에 있는 숫자만 쓰고, 예측은 늘 범위로 보여 줌
   - 효과는 같은 기간에 함께 돌린 A/B로만 판단 (단순 전후 비교 금지, Gordon et al. 2019)
   - 돌려 본 적 없는 선택지는 숫자를 예측하지 않고 가설로 표시
   - 색 말고 모양으로도 구분 (■ 차단 · ▲ 주의 · ● 참고 · ✓ 정상, WCAG 1.4.1)
   - 게시(결제)는 서비스가 누르지 않고 사장님이 직접 누름

## Key Results

### Q1. 누구에게 보여 줄 것인가

- '수제 쿠키' 한 단어로 연관 키워드 **571개**를 뜻으로 6묶음으로 나눠 추천 10개 · 뺄 키워드 20개로 정리
- 추천 키워드 검색자는 30~40대, 여성 **76~82%**. 찾기 결과가 ② 세팅의 타깃 값으로 바로 이어짐

### Q2. 광고비가 어디로 갔는가

- 1차 집행에서 자동(A)은 지출 **100%**가 Audience Network로 갔고, 2차에서는 **0%**. 같은 '자동' 세팅이 회차마다 정반대로 움직임
- 2차에서는 자동 · 수동 모두 지출의 **70% 이상**이 인스타 릴스(A 73%, B 70%)였지만 세로(9:16) 소재가 없었음 → 다음 테스트로 '세로 소재 세트 추가'를 제안

### Q3. 어느 세팅이 나은가

| 지표 (베이커리 실험 1, 2차 집행) | A 자동 | B 수동 | 판정 |
|---|---:|---:|---|
| 노출 단가 CPM (95% 구간) | 6,342원 (5,925~6,788) | **5,389원** (5,064~5,736) | 확실해요 (**15%** 저렴) |
| 방문 1명당 비용 | 531원 | **379원** | B 쪽이에요 (나을 확률 79%) |
| 오픈 알림 신청 | 0건 | 1건 | 아직 몰라요 |

- 메타 공식 A/B로 돌린 실험 2에서도 수동이 **36%** 저렴 (7,507원 → 4,784원). 다만 타깃과 노출 위치가 함께 달라 원인을 한 칸으로 단정하지 않음
- "B가 나을 확률"은 하루씩 쌓으면 **26% → 65% → 79%**로 뒤집힘. 하루 이틀치로 골랐다면 반대쪽을 골랐음 → 서비스는 '최소 4일 유지 · 클릭 30건 미만이면 하루 연장'을 안내
- 메타가 "자동으로 바꾸면 비용 14.8% 절감"을 권했지만, 직접 비교에서는 수동이 두 번 모두 저렴했음

### Q4. 다음 테스트에 얼마를 써야 하는가

- 통계적으로 확실히 가리려면 세트당 약 **45만 원**(이번 실험의 약 85배)이 필요해 초보 사장님에게는 비현실적
- 그래서 확실함 대신 손해를 줄이는 기준(Test & Roll, Feit & Berman 2019)으로 월 예산의 일부만 테스트에 쓰도록 제안
- 다음 테스트 예: 세트당 6,000원 · 4일 → 예상 방문자 **16명** (80% 구간 11~22명). 11/20 실측값은 미리 기록한 예측 범위 안에 들어왔음

## Screenshots

<p align="center">
  <img src="docs/images/extension_setting.jpg" width="85%" alt="광고 관리자 위에서 뭉치가 예산 칸을 안내하는 화면">
</p>
<p align="center"><sub>확장 프로그램 ② 세팅. 메타 광고 관리자 화면 위에서 뭉치가 입력할 칸(예산 및 일정)을 가리키고, 안내 카드가 넣을 값을 알려 줌.</sub></p>

<p align="center">
  <img src="docs/images/analysis_conclusion.jpg" width="49%" alt="분석 페이지 결론 화면">
  <img src="docs/images/analysis_why.jpg" width="49%" alt="분석 페이지 왜 그런지 화면">
</p>
<p align="center"><sub>분석 페이지 ① 결론(왼쪽, 베이커리 실험 1)과 ② 왜 그런지(오른쪽, 베이커리 실험 2). 결론은 첫 화면에 바꿀 칸 1개로, 근거는 확실한 정도에 따라 배지로 나눠 보여 줌.</sub></p>

<p align="center">
  <img src="docs/images/analysis_prep.jpg" width="70%" alt="분석 페이지 준비하기 화면">
</p>
<p align="center"><sub>분석 페이지 ③ 준비하기. 다음 테스트의 예산 · 기간 · 예상 방문자 범위와 광고 관리자에서 할 일을 정리하고, 확장 프로그램으로 보내 다시 ② 세팅으로 이어짐.</sub></p>

## Limitations

- 클릭이 13건 vs 17건으로 작아 CPM 외의 지표는 방향만 확인함
- CPM 차이가 노출 위치 때문인지는 아직 모름. 실험 1은 공식 A/B가 아닌 동시 집행이라 같은 타깃을 두고 경쟁했을 수 있고, 실험 2는 타깃과 노출 위치가 함께 다름
- 전환은 결제 대신 '오픈 알림 신청'으로 측정함. 스마트스토어에는 메타 픽셀을 달 수 없어 실제 구매(ROAS)까지는 잇지 못함
- 검색량이 거의 없는 상품, 인지도 · 판매 목표 캠페인, 메타 계정 직접 연결은 다루지 않음
- 실제 사장님 대상 사용성 검증은 팀 내부 시연 수준에 그침

## Repository Structure

```text
.
├── extension/       # 크롬 확장 프로그램 (WXT · React): 사이드 패널, 광고 관리자 위 뭉치 안내, 칸별 안내 데이터(guide/)
├── web/             # 분석 페이지 (Vite · React): 결론 · 왜 그런지 · 준비하기
├── server/          # FastAPI 서버: 네이버 조회, 문구, 진단 · 예상 범위 (engine/), 규칙 명세 (specs/), 테스트
├── design-system/   # 색 · 글자 크기 토큰 (tokens.json → build.cjs로 확장 · 웹에 내보냄)
├── scripts/         # 예시 데이터 만들기
├── docs/images/     # README 그림
└── 발표자료/          # 최종 발표 PDF
```

| 폴더 | 자세히 |
|---|---|
| `extension/` | [extension/README.md](extension/README.md): 폴더 구성, 빌드 · 크롬에 로드, 서버 연결, 권한 |
| `web/` | [web/README.md](web/README.md): 화면 구성, 빌드 · 개발 서버 |
| `server/` | [server/README.md](server/README.md): 분석 루프 단계, API 목록, 환경변수 |
| `design-system/` | [design-system/README.md](design-system/README.md): 토큰 구조, 색 표, 대비 검사 |

## Getting Started

```bash
cp .env.example .env                                   # 네이버 · Claude 키 넣기 (없으면 COACH_OFFLINE=1로 예시만)
python3 -m venv .venv && .venv/bin/pip install -r server/requirements.txt
(cd web && npm install && npm run build)               # 분석 페이지 빌드 → 서버가 /analysis로 띄움
(cd extension && npm install && npx wxt build)         # 크롬 확장 관리에서 extension/.output/chrome-mv3 로드
.venv/bin/uvicorn server.app:app --port 8000           # 서버 실행 (마지막에, 터미널을 계속 씀)
```

- Node 버전은 `mise.toml`을 따름 (`mise install`)
- 테스트: 서버 `.venv/bin/python -m pytest -q` (336개), 확장 `cd extension && npx vitest run` (592개), 웹 `cd web && npx vitest run` (41개)
- 폴더별 자세한 실행 방법은 [Repository Structure](#repository-structure)의 하위 README 참고
- 기획 단계의 Streamlit 버전은 [Tags](https://github.com/gem-9ru/Ad-Assistant/tags)의 v0.3 ~ v1.1에 있음

## Team

BOAZ 27기 데이터 시각화 부문 2차 프로젝트 (2026.11 ~ 2026.12, 최종 발표 2026.12.5)

팀원: 윤다정 · 황희수 · 유제명
