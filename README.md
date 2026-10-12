# KCPC 안수집사회 대시보드 (v0.2)

Google Apps Script 웹앱. kcpc.org 계정 + 안수집사 허용 명단 확인 후 입장, 접속 기록을 시트에 남김.
화면: 회비 현황(숫자만), 회계 보고서 열람. 모든 방문은 AccessLog 시트에 기록된다.

## 설치 / 갱신
1. Apps Script에 `Code.gs`, `appsscript.json` 내용을 붙여넣기 (Project Settings에서 manifest 표시 켜기)
2. `setup` 함수 실행 (시트 생성 또는 누락된 탭 추가, 여러 번 실행해도 안전)
3. 시트 `Allowlist` 탭 A2부터 허용 이메일 붙여넣기 (명단은 저장소에 두지 않음)
4. Deploy > Manage deployments에서 New version으로 배포. Execute as `Me`, Access `Anyone within Korean Central Presbyterian Church`
5. 회계 보고서는 담당자(ADMIN_EMAIL)만 `?page=upload` 에서 올림. 같은 시트의 Report 탭에 조각으로 저장되며 Drive 권한은 쓰지 않음 (분기마다 재업로드)

## 운영
- 숫자 갱신: 시트 `Data` 탭 (paid_count, paid_total, as_of)
- "회비 납부하기" 버튼: `pay_link_enabled`를 TRUE로 바꾸면 켜짐 (기본 FALSE)
- 연락처 이메일: `Code.gs` 맨 위 `CONTACT_EMAIL` (화면 표시), 관리 권한: `ADMIN_EMAIL`

## 인수인계
시트와 스크립트 소유권을 공용 계정으로 이전할 것.

## 커밋 금지
이메일 명단, 명단 파일, 사진, 회계 원본 HTML (.gitignore 참고)
