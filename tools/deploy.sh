#!/bin/bash
# 안수집사회 대시보드 배포 스크립트
# 사용법: ./deploy.sh vNN "변경 설명"          → 1단계: 라이브 백업 + diff + 하네스까지만
#         ./deploy.sh vNN "변경 설명" --push   → 2단계까지: GitHub push + clasp 배포
#
# 안전장치: 배포 소스(~/workspace/upload/Code.gs)가 라이브 코드와 다르면 크게 경고하고,
#           --push 실행은 그대로 중단합니다. 차이를 전부 확인했고 의도한 변경일 때만
#           DEPLOY_CONFIRM_DIFF=1 을 붙여 다시 실행하세요.
# 무변경 재배포: 라이브 백업본을 배포 소스에 복사해 라이브와 동일하게 맞춘 뒤 --push 합니다.
#           cp ~/workspace/kcpc-deacons/backups-live/Code-live-<시각>.gs ~/workspace/upload/Code.gs
set -euo pipefail
V=${1:?버전 라벨 필요 (예: v80)}
DESC=${2:?변경 설명 필요}
PUSH=${3:-}
UP=~/workspace/upload
WORK=~/workspace/kcpc-deacons
CLASP_DIR=~/workspace/clasp-deacons
CLASP=$CLASP_DIR/node_modules/.bin/clasp
DEPLOY_ID=AKfycbzMUCrTfNQR0q-i2N0QZE5n5cRuhImGLzmbISsvNsCbfly3lgFaRyY6h0-KDH9b0yxr
STAMP=$(TZ=America/New_York date +%Y%m%d-%H%M)

echo "== 1단계: 라이브 코드 백업 =="
TMP=$(mktemp -d)
cp "$CLASP_DIR/.clasp.json" "$CLASP_DIR/appsscript.json" "$TMP/"
(cd "$TMP" && "$CLASP" pull >/dev/null)
mkdir -p "$WORK/backups-live"
cp "$TMP/Code.js" "$WORK/backups-live/Code-live-$STAMP.gs"
echo "백업 저장: backups-live/Code-live-$STAMP.gs"

echo "== 라이브 vs 배포 소스 diff =="
if diff -q "$TMP/Code.js" "$UP/Code.gs" >/dev/null; then
  echo "차이 없음 — 무변경 재배포입니다 (배포 소스가 라이브와 동일)."
else
  CHANGED=$(diff "$TMP/Code.js" "$UP/Code.gs" | grep -c '^[<>]' || true)
  echo "변경 줄 수: ${CHANGED:-0}"
  echo "************************************************************"
  echo "** 경고: 배포 소스가 라이브 코드와 다릅니다."
  echo "** 의도한 변경이 아니면 배포하지 마세요. 미승인 파일이"
  echo "** 그대로 라이브에 나간 사고가 있었습니다 (2026-12-26 UAT)."
  echo "** 전체 차이 확인: diff \"$WORK/backups-live/Code-live-$STAMP.gs\" \"$UP/Code.gs\""
  echo "************************************************************"
  if [ "$PUSH" = "--push" ] && [ "${DEPLOY_CONFIRM_DIFF:-}" != "1" ]; then
    echo "중단: 차이가 있는 상태에서는 --push 배포를 진행하지 않습니다."
    echo "차이를 전부 확인했고 의도한 변경일 때만 다시 실행하세요:"
    echo "  DEPLOY_CONFIRM_DIFF=1 ./deploy.sh $V \"$DESC\" --push"
    echo "무변경 재배포가 목적이면 백업본을 소스에 복사해 맞춘 뒤 다시 실행하세요:"
    echo "  cp \"$WORK/backups-live/Code-live-$STAMP.gs\" \"$UP/Code.gs\""
    exit 1
  fi
fi

if [ -f "$WORK/build/check-$V.js" ]; then
  echo "== 하네스 검증: check-$V.js =="
  (cd "$WORK/build" && node "check-$V.js")
else
  echo "== 하네스 없음 (build/check-$V.js) — 검증 단계 건너뜀 =="
fi

if [ "$PUSH" != "--push" ]; then
  echo "1단계 완료. 실제 배포는 승인 후 --push 를 붙여 다시 실행하세요."
  exit 0
fi

echo "== 2단계: GitHub push (승인 지점) =="
printf 'Code.gs\0' > /tmp/manifest-deploy.bin
/opt/hatch/bin/github push-files --owner kcpc-apps --repo kcpc-deacons-dashboard \
  --branch main --message "$V: $DESC" \
  --source-dir "$UP" --paths-file /tmp/manifest-deploy.bin

echo "== clasp push + version + redeploy =="
cp "$UP/Code.gs" "$CLASP_DIR/Code.gs"
(cd "$CLASP_DIR" && "$CLASP" push --force)
VEROUT=$(cd "$CLASP_DIR" && "$CLASP" version "$V $DESC")
echo "$VEROUT"
VERNUM=$(echo "$VEROUT" | grep -oE 'version [0-9]+' | grep -oE '[0-9]+' | tail -1)
(cd "$CLASP_DIR" && "$CLASP" redeploy "$DEPLOY_ID" -V "$VERNUM" -d "$V $DESC")
echo "== 배포 완료: 코드 $V / Apps Script Version $VERNUM =="
echo "CHANGELOG 초안: $(TZ=America/New_York date +%F) | $V 배포 (Version $VERNUM) | $DESC"
echo "남은 확인: 교회 계정으로 라이브 화면을 열어 숫자와 표시를 확인하세요."
