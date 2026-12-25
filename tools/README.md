# tools — 운영 스크립트 기준본

기준일: 2026-12-24

- deploy.sh — 코드 배포 파이프라인 (라이브 코드 대조, 검증 하네스, GitHub push, clasp 배포). 사용법은 파일 안의 주석과 SOP 5장을 따릅니다.
- snapshot.sh — 시트 스냅샷 내보내기와 정합성 검사 실행 (SOP 9-2).
- check-consistency.py — 네 곳의 핵심 숫자 대조 검사 (SOP 9-4).
- restore-drill.py — 스냅샷으로 새 스프레드시트를 복원하는 훈련 스크립트 (RESTORE.md).
- fetch_report.py — 시트에 청크로 저장된 보고서 본문을 다시 읽어 한 파일로 합칩니다 (SOP 4장).

경로와 계정은 운영자의 작업 환경을 전제로 합니다. 이어받는 사람은 자기 환경에 맞게 경로를 고쳐서 씁니다. 비밀값은 스크립트에 넣지 않습니다.

© 2026 Young Ma Studio
