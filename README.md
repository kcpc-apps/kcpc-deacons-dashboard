# KCPC 안수집사회 대시보드 (문지기 v0.1)

Google Apps Script 웹앱. kcpc.org 계정 + 안수집사 허용 명단 확인 후 입장, 접속 기록을 시트에 남김.

## 설치
1. Apps Script 새 프로젝트에 `Code.gs`, `appsscript.json` 내용을 붙여넣기 (Project Settings에서 manifest 표시 켜기)
2. `setup` 함수를 1회 실행 (시트 자동 생성)
3. 시트 `Allowlist` 탭 A2부터 허용 이메일 붙여넣기 (이 명단은 저장소에 두지 않음)
4. Deploy > New deployment > Web app: Execute as `Me`, Who has access `Anyone within Korean Central Presbyterian Church`

## 인수인계
- `Code.gs` 맨 위 `CONTACT_EMAIL`만 바꾸면 차단 화면의 연락처가 바뀐다.
- 허용 명단과 접속 기록 시트는 Google 드라이브에만 있다. 소유권을 공용 계정으로 이전할 것.

## 커밋 금지
이메일 명단, 명단 파일, 사진, 회계 원본 HTML (.gitignore 참고)
