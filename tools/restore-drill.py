#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""복원 연습: 스냅샷 폴더의 내용으로 새 스프레드시트를 만들어 값을 채우고 검증한다.
사용법: restore-drill.py <스냅샷폴더> — 원본 시트는 건드리지 않는다."""
import csv, json, subprocess, sys, os

CLI = '/opt/hatch/bin/hatch_gws_cli'
folder = sys.argv[1]
day = os.path.basename(folder.rstrip('/'))

def call(*args, body=None, params=None):
    cmd = [CLI, 'sheets'] + list(args)
    if params is not None:
        cmd += ['--params', json.dumps(params, ensure_ascii=False)]
    if body is not None:
        cmd += ['--json', json.dumps(body, ensure_ascii=False)]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError('CLI 실패 %s: %s' % (args, r.stderr[:400]))
    return json.loads(r.stdout) if r.stdout.strip() else {}

# 1) 새 시트 생성
res = call('spreadsheets', 'create', body={'properties': {'title': '복원연습 %s (스냅샷 복원 테스트)' % day}})
sid = res['spreadsheetId']
print('생성된 연습 시트 ID:', sid)
print('URL: https://docs.google.com/spreadsheets/d/%s/edit' % sid)

tabs = ['회비납부', 'Data', '행사', '회원정보', 'Public Report', 'Financial Report']
reqs = [{'addSheet': {'properties': {'title': t}}} for t in tabs]
call('spreadsheets', 'batchUpdate', params={'spreadsheetId': sid}, body={'requests': reqs})

def write_values(tab, values, start_row=1):
    # argv 길이 제한을 피하려고 누적 60KB 단위로 나눠 쓴다
    i = 0
    while i < len(values):
        size, j = 0, i
        while j < len(values) and size < 60000:
            size += len(json.dumps(values[j], ensure_ascii=False)) + 8
            j += 1
        chunk = values[i:j]
        rng = '%s!A%d' % (tab, start_row + i)
        call('spreadsheets', 'values', 'update',
             params={'spreadsheetId': sid, 'range': rng, 'valueInputOption': 'RAW'},
             body={'values': chunk})
        i = j

# 2) CSV 탭 복원
for tab in ['회비납부', 'Data', '행사', '회원정보']:
    with open(os.path.join(folder, tab + '.csv'), encoding='utf-8-sig') as f:
        rows = list(csv.reader(f))
    write_values(tab, rows)
    print('%s 복원: %d행' % (tab, len(rows)))

# 3) 공개 보고서 (한 셀, ~ 접두)
pub = open(os.path.join(folder, 'public-report.html'), encoding='utf-8').read()
write_values('Public Report', [['~' + pub]])
print('Public Report 복원: %d자' % len(pub))

# 4) 임원 보고서 (39,999자 청크)
off = open(os.path.join(folder, 'officer-report.html'), encoding='utf-8').read()
chunks = [['~' + off[i:i + 39999]] for i in range(0, len(off), 39999)]
write_values('Financial Report', chunks)
print('Financial Report 복원: %d자, %d청크' % (len(off), len(chunks)))

# 5) 검증: 다시 읽어 대조
def read_range(rng):
    r = call('spreadsheets', 'values', 'get', params={'spreadsheetId': sid, 'range': rng})
    return r.get('values', [])

d = read_range('Data')
data = {r[0]: r[1] for r in d if len(r) >= 2}
print('검증 Data: paid_count=%s paid_total=%s bank_balance=%s' % (data.get('paid_count'), data.get('paid_total'), data.get('bank_balance')))
dues = read_range('회비납부')
print('검증 회비납부 행수:', len(dues))
p = read_range('Public Report!A1')
plen = len(p[0][0]) - 1 if p and p[0] else 0
print('검증 Public Report 길이: %d (원본 %d) %s' % (plen, len(pub), '일치' if plen == len(pub) else '불일치'))
fr = read_range('Financial Report')
joined = ''.join(r[0][1:] if r and r[0].startswith('~') else (r[0] if r else '') for r in fr)
print('검증 Financial Report 길이: %d (원본 %d) %s' % (len(joined), len(off), '일치' if joined == off else '불일치'))
print('RESTORE DRILL DONE')
