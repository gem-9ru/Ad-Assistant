# Extension: Ad Assistant 크롬 확장 프로그램

> [Ad Assistant](../README.md)의 크롬 확장 프로그램입니다. 메타 광고 관리자 위에서 캐릭터 '뭉치'가 ① 찾기 → ② 세팅 → ③ 분석을 칸마다 안내합니다.

- WXT · React · TypeScript · Tailwind CSS, 캐릭터는 three.js
- 설치용 zip은 [Releases](https://github.com/gem-9ru/Ad-Assistant/releases/latest)에 있습니다.

## Structure

```text
extension/
├── entrypoints/
│   ├── sidepanel/            # 사이드 패널: 찾기 · 세팅 · 분석 단계 화면
│   ├── adsmanager.content/   # 광고 관리자 페이지 위 오버레이: 뭉치 캐릭터, 칸 위치 찾기, 안내 실행
│   └── background.ts         # 아이콘 누르면 사이드 패널 열기, 패널이 닫혀 있어도 안내 진행 저장
├── guide/meta_traffic.json   # 칸별 안내 데이터 (트래픽 캠페인 기준)
├── public/guide/             # 안내 카드에 쓰는 광고 관리자 화면 캡처
├── lib/                      # 서버 API, 진행 상태, 문구 규칙, 저장소 등 공용 코드
├── assets/                   # 디자인 토큰 CSS (../design-system에서 생성), 캐릭터 리소스
└── tests/                    # Vitest 테스트
```

## Getting Started

Node 버전은 루트 `mise.toml`(Node 22)을 따릅니다.

```bash
npm install
npx wxt build        # .output/chrome-mv3 생성
```

크롬 `chrome://extensions` → 개발자 모드 → **압축해제된 확장 프로그램을 로드** → `extension/.output/chrome-mv3` 선택

| 명령 | 하는 일 |
|---|---|
| `npx wxt` | 개발 모드 (코드를 고치면 바로 다시 빌드) |
| `npx wxt zip` | 배포용 zip 만들기 |
| `npx vitest run` | 테스트 |
| `npx tsc --noEmit` | 타입 검사 |

## Server

확장은 기본으로 내 컴퓨터 서버(`http://localhost:8000`)에 연결합니다. 서버 실행은 루트 README의 [Getting Started](../README.md#getting-started)를 참고하세요.
다른 서버에 연결하려면 빌드할 때 주소를 넘깁니다.

```bash
WXT_API_BASE=https://example.com npx wxt build
```

## Permissions

| 권한 | 이유 |
|---|---|
| `sidePanel` · `tabs` | 사이드 패널을 열고 지금 탭이 광고 관리자인지 확인 |
| `storage` | 진행 단계와 세팅값 저장 |
| `adsmanager.facebook.com` · `business.facebook.com` | 광고 관리자 화면 위에 안내 표시 |

게시(결제) 버튼은 확장이 누르지 않습니다. 사장님이 직접 누릅니다.
