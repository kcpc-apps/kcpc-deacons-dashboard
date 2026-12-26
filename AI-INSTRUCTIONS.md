# 안수집사회 대시보드 — AI 지시 문서

기준일: 2026-12-24

이 문서는 후임 회계나 AI 도구가 대시보드 작업을 이어받을 때 먼저 읽는 문서입니다. 시스템 구성과 절대 규칙을 정리했습니다. 작업 절차는 SOP.md를 따릅니다.

## 시스템 구성

- 웹앱: Google Apps Script 프로젝트 "안수집사회 문지기" (Script ID `1kPTZR2hrMKpYFCxbLlRpi44Vvj7RBXbVfYqs5EdOguAPM1cZ11KDao5V`). 코드 파일은 Code.gs 하나. 코드는 Script Properties의 GATE_SPREADSHEET_ID로 시트를 엽니다.
- 데이터: 스프레드시트 "안수집사회 대시보드 접근 기록" (ID `1O2ByDPxbS4e2KhesoTaUtiWJ5G8pmxo7i7ZFm0g_i5A`). 탭: Allowlist, Data, 회비납부, 행사, 회원정보, Roster, 임원, 임원소개, Financial Report, Public Report, AccessLog, FormImage.
- 주소: 앱 https://tinyurl.com/kcpc-deacons · 임원 보고서 https://tinyurl.com/KCPC-OD-Budget · 공개 보고서 https://tinyurl.com/KCPC-OD-FinReport
- 코드 저장소: GitHub 조직 kcpc-apps — kcpc-deacons-dashboard (대시보드 코드와 문서), kcpc-pages (공개 페이지)
- 기준본 폴더: 공유 드라이브 안수집사회 > 2026-2027 > Dashboard (읽기용 사본 문서들). 문서의 정본은 저장소의 .md 파일입니다 (SOP 12장).
- 결제: Zeffy 캠페인 https://www.zeffy.com/en-US/ticketing/kcpc-ordained-deacons-fy2027-membership

## 절대 규칙

- 접속 허용 명단(Allowlist)은 kcpc.org 계정만 넣습니다.
- 표시 숫자는 전부 정산 완료 기준입니다. 은행 잔액은 실제 게시 잔액과 원장이 일치할 때만 동기화합니다.
- Zeffy 확정은 이중 대조(캠페인 합계와 결제 목록 집계 일치)가 통과할 때만 합니다.
- 공유 드라이브의 기존 파일은 수정하지 않습니다. 새 파일은 Dashboard 폴더에만 만듭니다.
- 코드 변경은 전체 파일 교체로만 합니다 (GitHub push → clasp 배포 순서).
- 코드 변경은 main에 직접 푸시하지 않습니다. 브랜치에서 작업해 PR로 올리고, 병합이 승인 기록입니다 (SOP 5-3장). 일상 변경은 회계(또는 위임받은 Muse)가, 구조 변경은 임원 과반 승인 뒤에 병합합니다. 병합되면 자동 배포됩니다.
- 공개 페이지(로그인 불필요)에는 회원 사진을 넣지 않습니다.
- 숫자를 바꾸면 시트, 대시보드, 공개 보고서, 임원용 보고서 네 곳을 모두 맞춥니다.
- 작업이 끝나면 CHANGELOG에 기록하고, 숫자가 바뀌었으면 STATUS.md도 갱신합니다.

## 자주 하는 작업

회비 기록, 보고서 갱신, 코드 배포, 롤백 절차는 운영 SOP를 따릅니다. 시트 값 변경은 한 번 쓰고 다시 읽어 확인하는 것이 원칙입니다.

© 2026 Young Ma Studio
