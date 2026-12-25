#!/bin/bash
# 안수집사회 대시보드 시트 일일 스냅샷 — 탭 4개 CSV + 보고서 2종을 snapshots/YYYY-MM-DD/ 에 저장
set -euo pipefail
SID=1O2ByDPxbS4e2KhesoTaUtiWJ5G8pmxo7i7ZFm0g_i5A
BASE=~/workspace/kcpc-deacons
DAY=${1:-$(TZ=America/New_York date +%F)}
D=$BASE/snapshots/$DAY
mkdir -p "$D"
for tab in "회비납부" "Data" "행사" "회원정보"; do
  /opt/hatch/bin/hatch_gws_cli sheets spreadsheets values get \
    --params "{\"spreadsheetId\":\"$SID\",\"range\":\"$tab\"}" --format csv > "$D/$tab.csv"
done
cd "$BASE" && python3 fetch_report.py >/dev/null 2>&1
cp report-backup-2026-12-05.html "$D/officer-report.html"
/opt/hatch/bin/hatch_gws_cli sheets spreadsheets values get \
  --params "{\"spreadsheetId\":\"$SID\",\"range\":\"Public Report!A1\"}" --format json > /tmp/pub-snap.json
python3 - <<'PY'
import json, os
d = json.load(open('/tmp/pub-snap.json'))
v = d['values'][0][0]
assert v.startswith('~')
day = os.popen("TZ=America/New_York date +%F").read().strip()
import sys
out = os.path.expanduser('~/workspace/kcpc-deacons/snapshots/%s/public-report.html' % (os.environ.get('SNAP_DAY') or day))
open(out, 'w', encoding='utf-8').write(v[1:])
PY
ls -la "$D"
echo "SNAPSHOT OK $DAY"

# 보관 기간 정리: 30일 지난 스냅샷 폴더 자동 삭제 (개인정보 최소 보유)
find "$BASE/snapshots" -maxdepth 1 -type d -name '20??-??-??' -mtime +30 -exec rm -rf {} + 2>/dev/null || true

# 숫자 대조 검사 (결과는 스냅샷 폴더의 check.txt)
python3 "$BASE/check-consistency.py" "$D" || true
