# tools — 운영 스크립트 기준본

기준일: 2026-12-24

- deploy.sh — 코드 배포 파이프라인 (라이브 코드 대조, 검증 하네스, GitHub push, clasp 배포). 사용법은 파일 안의 주석과 SOP 5장을 따릅니다.
  - **경고 (안전장치)**: 배포 소스(~/workspace/upload/Code.gs)가 라이브 코드와 다르면 deploy.sh가 크게 경고하고, --push 실행은 그대로 중단합니다. 차이를 전부 확인했고 의도한 변경일 때만 DEPLOY_CONFIRM_DIFF=1 을 붙여 다시 실행하세요. 미승인 파일이 라이브에 나간 사고가 실제로 있었습니다 (2026-12-26 UAT).
  - **무변경 재배포**: 라이브 백업본(backups-live/Code-live-<시각>.gs)을 배포 소스에 복사해 라이브와 동일하게 맞춘 뒤 --push 합니다. 차이가 없으면 "무변경 재배포"로 표시되고 그대로 진행됩니다.
- snapshot.sh — 시트 스냅샷 내보내기와 정합성 검사 실행 (SOP 9-2).
- check-consistency.py — 네 곳의 핵심 숫자 대조 검사 (SOP 9-4).
- restore-drill.py — 스냅샷으로 새 스프레드시트를 복원하는 훈련 스크립트 (RESTORE.md).
- fetch_report.py — 시트에 청크로 저장된 보고서 본문을 다시 읽어 한 파일로 합칩니다 (SOP 4장).

- appsscript.json, clasp.json.example — clasp 프로젝트 구성 파일 예시 (SOP 8장).
- check-example.js — 배포 전 자동 검증 하네스의 기준 예시 (최신 버전용). 새 버전을 만들 때 이 형식을 따라 해당 버전용 검사를 만듭니다.

경로와 계정은 운영자의 작업 환경을 전제로 합니다. 이어받는 사람은 자기 환경에 맞게 경로를 고쳐서 씁니다. 비밀값은 스크립트에 넣지 않습니다.

솔직한 전제 하나: 이 스크립트들은 현재 운영 환경의 도구(Google Workspace CLI, GitHub push 도구)를 호출합니다. 다른 환경에서 이어받는 사람은 그 호출 부분만 자기 환경의 Google·GitHub 접근 방법으로 바꾸면 되며, 절차와 검증 로직은 그대로 씁니다.

© 2026 Young Ma Studio
