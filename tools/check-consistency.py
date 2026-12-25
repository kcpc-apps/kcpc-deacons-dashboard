#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""안수집사회 대시보드 숫자 대조 검사.
스냅샷 폴더(또는 지정 폴더)의 Data.csv, 회비납부.csv, public-report.html,
officer-report.html을 서로 대조한다. 사용법: check-consistency.py <폴더>
결과는 표준출력 + 같은 폴더의 check.txt 로 남긴다. 어긋나면 종료코드 2."""
import csv, re, sys, os

folder = sys.argv[1]
out = []
def line(s):
    out.append(s)
    print(s)

def money(s):
    return float(str(s).replace(',', '').replace('$', '').strip() or 0)

# Data 탭
data = {}
with open(os.path.join(folder, 'Data.csv'), encoding='utf-8-sig') as f:
    for row in csv.reader(f):
        if len(row) >= 2 and row[0].strip():
            data[row[0].strip()] = row[1].strip()
paid_count = int(float(data.get('paid_count', '0')))
paid_total = money(data.get('paid_total', '0'))
bank = money(data.get('bank_balance', '0'))

# 회비납부 탭
rows = list(csv.reader(open(os.path.join(folder, '회비납부.csv'), encoding='utf-8-sig')))
hdr, body = rows[0], rows[1:]
paid_rows = []
for r in body:
    if len(r) >= 4:
        try:
            amt = money(r[3])
        except Exception:
            amt = 0
        if amt > 0:
            paid_rows.append((r[0], amt))
csv_count = len(paid_rows)
csv_total = sum(a for _, a in paid_rows)

# 공개 보고서
pub_raw = open(os.path.join(folder, 'public-report.html'), encoding='utf-8').read()
pub = re.sub(r'<[^>]+>', ' ', pub_raw)
pub = re.sub(r'\s+', ' ', pub)
m = re.search(r'회비 납부 명단 \((\d+)명 · \$([\d,]+)\)', pub)
pub_count = int(m.group(1)) if m else -1
pub_total = money(m.group(2)) if m else -1
m2 = re.search(r'현재 잔액 \$([\d,]+\.\d{2})', pub)
pub_bank = money(m2.group(1)) if m2 else -1

# 임원 보고서 (존재 확인 수준)
off = open(os.path.join(folder, 'officer-report.html'), encoding='utf-8').read()
bank_fmt = format(bank, ',.2f')
off_bank = ('$' + bank_fmt) in off

checks = [
    ('납부 인원: Data %d vs 회비납부표 %d' % (paid_count, csv_count), paid_count == csv_count),
    ('납부 총액: Data %s vs 회비납부표 합계 %s' % (format(paid_total, ',.0f'), format(csv_total, ',.0f')), abs(paid_total - csv_total) < 0.01),
    ('공개보고서 인원: %d vs Data %d' % (pub_count, paid_count), pub_count == paid_count),
    ('공개보고서 총액: %s vs Data %s' % (format(pub_total, ',.0f'), format(paid_total, ',.0f')), abs(pub_total - paid_total) < 0.01),
    ('공개보고서 잔액: %s vs Data %s' % (format(pub_bank, ',.2f'), format(bank, ',.2f')), abs(pub_bank - bank) < 0.01),
    ('임원보고서에 현재 잔액 $%s 포함' % bank_fmt, off_bank),
]
bad = 0
for name, ok in checks:
    line(('PASS ' if ok else 'MISMATCH ') + name)
    if not ok:
        bad += 1
line('RESULT: ' + ('ALL PASS' if bad == 0 else '%d MISMATCH' % bad))
open(os.path.join(folder, 'check.txt'), 'w', encoding='utf-8').write('\n'.join(out) + '\n')
sys.exit(0 if bad == 0 else 2)
