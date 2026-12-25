# KCPC 안수집사회 대시보드

Google Apps Script 웹앱입니다. 교회 계정(kcpc.org) 로그인과 허용 명단(Allowlist) 확인 후 입장하고, 회비 현황과 회계 보고서를 보여줍니다.

- 라이브 주소: https://tinyurl.com/kcpc-deacons
- 두 대시보드를 함께 다룬다면: 먼저 [START-HERE-ALL.md](START-HERE-ALL.md) (전체 시작 안내)
- 이 앱만 이어받는다면: [START-HERE.md](START-HERE.md) (이어받기 안내)

## 문서

기준일: 2026-12-24. 문서의 정본은 이 저장소의 .md 파일입니다. 공유 드라이브 03_SOP의 Google 문서들은 임원이 읽는 사본입니다 (동기화 규칙은 SOP 12장).

- START-HERE-ALL.md — KCPC 대시보드 전체(안수집사회 + 순장 앱) 시작 안내와 공통 규칙
- START-HERE.md — 이 앱의 이어받기 안내 (계정, 접근, 시작 순서)
- STATUS.md — 라이브 버전과 현재 숫자 (정본)
- SOP.md — 일상 운영, 배포, 백업, 정기 자동 작업 절차
- AI-INSTRUCTIONS.md — AI 도구로 작업할 때 지켜야 할 결정과 규칙
- CHANGELOG.md — 변경 기록 (Drive의 CHANGELOG 문서와 함께 갱신)
- RESTORE.md — 사고 시 복원 절차
- BACKLOG.md — 남은 일과 결정이 필요한 항목
- tools/ — 배포, 스냅샷, 정합성 검사, 복원 스크립트 기준본

## 식별자

- Apps Script 프로젝트: "안수집사회 문지기", Script ID `1kPTZR2hrMKpYFCxbLlRpi44Vvj7RBXbVfYqs5EdOguAPM1cZ11KDao5V`
- 스프레드시트: "안수집사회 대시보드 접근 기록", ID `1O2ByDPxbS4e2KhesoTaUtiWJ5G8pmxo7i7ZFm0g_i5A` (공유 드라이브 Dashboard 폴더 안)
- 배포 주소: https://script.google.com/a/macros/kcpc.org/s/AKfycbzMUCrTfNQR0q-i2N0QZE5n5cRuhImGLzmbISsvNsCbfly3lgFaRyY6h0-KDH9b0yxr/exec

## 배포

교회 계정(youngmin.ma@kcpc.org)으로 로그인된 clasp 환경에서 합니다. 절차 요약: 코드 수정 → 로컬 검증 → GitHub push → clasp push → 새 버전 생성 → 기존 배포에 재배포. 자세한 절차와 주의사항은 SOP.md를 따릅니다. 명단과 개인정보는 저장소에 두지 않습니다.

© 2026 Young Ma Studio
