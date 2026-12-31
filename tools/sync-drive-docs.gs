// Drive 읽기본 동기화 (SOP 12절)
// GitHub 저장소의 .md 정본을 공유 드라이브 03_SOP의 Google 문서에 같은 문서 ID로 써 넣는다.
// 정본: kcpc-apps/kcpc-deacons-dashboard 저장소의 .md 파일 (main 브랜치).
// 실행: Apps Script 프로젝트 "KCPC 대시보드 문서 동기화"에서 syncDriveDocs()를 실행한다.
// 주의: 이 프로젝트의 appsscript.json에는 oauthScopes를 명시해야 한다
// (spreadsheets, documents, drive, script.send_mail, script.external_request).
// drive가 없으면 스냅샷 저장(DriveApp)이 권한 오류로 실패한다 (2026-12-31 확인).

var DOC_MAP = [
  ['START-HERE-ALL.md', '1TgQHTLKL1UUrsqhAdBYqmnoW15grym-oBaPLf4om7zQ'],
  ['START-HERE.md', '1Z2ErM4MmDMrYq8z8TZuJmoROwIcTpqTDcA86Mv7V0ew'],
  ['SOP.md', '1-WYHGixTEt0TUh-vclf4y3aEaxjcajrdklRtEiAulI4'],
  ['AI-INSTRUCTIONS.md', '1m9wXfjPvaEZayiY--gr6rY3yIWMmLO_BYPG5e5yl7nM'],
  ['CHANGELOG.md', '18aa-AqmOnafIA_yZHstJYdahoeeClHx6ltekP6uPErs'],
  ['BACKLOG.md', '1TcmwG8Fn8twlXdB7mXmFDJUjbVqe12d1e1XoKVfd_44'],
  ['RESTORE.md', '1ZZZwN86iGIiZZfW0M_hs6JRiyLtZuWKjfNqQrB7jr5w']
];
var RAW_BASE = 'https://raw.githubusercontent.com/kcpc-apps/kcpc-deacons-dashboard/main/';

function syncDriveDocs() {
  DOC_MAP.forEach(function (pair) {
    var md = UrlFetchApp.fetch(RAW_BASE + pair[0]).getContentText('UTF-8');
    var doc = DocumentApp.openById(pair[1]);
    writeMarkdown_(doc.getBody(), md);
    doc.saveAndClose();
    Logger.log(pair[0] + ' -> ' + pair[1] + ' OK');
  });
  Logger.log('DONE: 7 docs synced');
}

// 마크다운을 문서 본문에 통째로 다시 쓴다 (제목, 목록, 표, 굵게, 링크는 "글자 (주소)" 형태).
function writeMarkdown_(body, md) {
  body.clear();
  var lines = md.replace(/\r\n/g, '\n').split('\n');
  var lastItem = null;      // 이어지는 목록의 마지막 항목 (번호 이어 붙이기용)
  var lastGlyph = null;
  var inFence = false;

  function resetList_() { lastItem = null; lastGlyph = null; }

  for (var i = 0; i < lines.length; i++) {
    var line = lines[i];

    if (/^```/.test(line)) { inFence = !inFence; resetList_(); continue; }
    if (inFence) {
      var code = body.appendParagraph(line);
      code.editAsText().setFontFamily('Courier New');
      resetList_();
      continue;
    }
    if (/^\s*$/.test(line)) { resetList_(); continue; }

    var h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      var p = body.appendParagraph('');
      fillRich_(p, h[2]);
      p.setHeading(DocumentApp.ParagraphHeading['HEADING' + Math.min(h[1].length, 6)]);
      resetList_();
      continue;
    }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { body.appendHorizontalRule(); resetList_(); continue; }

    // 표: | 로 시작하고 다음 줄이 구분선(|---|)일 때
    if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1]) && lines[i + 1].indexOf('-') >= 0) {
      var rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        if (!/^\s*\|[\s:|-]+\|\s*$/.test(lines[i]) || lines[i].indexOf('-') < 0 || rows.length > 0) {
          rows.push(splitRow_(lines[i]));
        }
        i++;
      }
      i--; // 바깥 for의 증가와 균형
      var table = body.appendTable(rows);
      for (var r = 0; r < table.getNumRows(); r++) {
        for (var c = 0; c < table.getRow(r).getNumCells(); c++) {
          fillRich_(table.getCell(r, c), rows[r][c]);
        }
      }
      resetList_();
      continue;
    }

    var li = line.match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
    if (li) {
      var glyph = /^\d/.test(li[2]) ? DocumentApp.GlyphType.NUMBER : DocumentApp.GlyphType.BULLET;
      var item = body.appendListItem('');
      fillRich_(item, li[3]);
      item.setGlyphType(glyph);
      item.setNestingLevel(Math.min(Math.floor(li[1].length / 2), 4));
      if (lastItem && lastGlyph === glyph) item.setListId(lastItem);
      lastItem = item; lastGlyph = glyph;
      continue;
    }

    var bq = line.match(/^>\s?(.*)$/);
    if (bq) {
      var qp = body.appendParagraph('');
      fillRich_(qp, bq[1]);
      qp.setIndentStart(18);
      resetList_();
      continue;
    }

    var para = body.appendParagraph('');
    fillRich_(para, line);
    resetList_();
  }
}

function splitRow_(line) {
  var s = line.trim();
  if (s.charAt(0) === '|') s = s.substring(1);
  if (s.charAt(s.length - 1) === '|') s = s.substring(0, s.length - 1);
  return s.split('|').map(function (x) { return x.trim(); });
}

// **굵게** 를 실제 굵게로, `코드`는 등폭으로, [글자](주소)는 "글자 (주소)"로 넣는다.
function fillRich_(element, text) {
  var plain = '';
  var boldRanges = [];
  var codeRanges = [];
  var re = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]*\]\([^)]*\))/g;
  var last = 0, m;
  while ((m = re.exec(text)) !== null) {
    plain += text.substring(last, m.index);
    var tok = m[0];
    if (tok.charAt(0) === '*') {
      var inner = tok.substring(2, tok.length - 2);
      boldRanges.push([plain.length, plain.length + inner.length]);
      plain += inner;
    } else if (tok.charAt(0) === '`') {
      var codeText = tok.substring(1, tok.length - 1);
      codeRanges.push([plain.length, plain.length + codeText.length]);
      plain += codeText;
    } else {
      var lm = tok.match(/^\[([^\]]*)\]\(([^)]*)\)$/);
      plain += lm[1] + ' (' + lm[2] + ')';
    }
    last = m.index + tok.length;
  }
  plain += text.substring(last);
  element.setText(plain);
  if (plain.length === 0) return;
  var t = element.editAsText();
  boldRanges.forEach(function (rg) { if (rg[1] > rg[0]) t.setBold(rg[0], rg[1] - 1, true); });
  codeRanges.forEach(function (rg) { if (rg[1] > rg[0]) t.setFontFamily(rg[0], rg[1] - 1, 'Courier New'); });
}

// ===== 보고서 동기화 (클라우드 관리 1단계) =====
// 원본: 임원 보고서는 비공개 저장소 kcpc-apps/kcpc-deacons-report 의 officer-report.html,
//       공개 보고서는 kcpc-apps/kcpc-pages 의 fy2027-report/index.html.
// 반영처: 스프레드시트 'Financial Report' / 'Public Report' 탭 (대시보드는 지금처럼 시트에서 읽는다).
// 장부 계산 검사를 통과한 경우에만 반영하고, 임원 보고서는 반영 전에 '보고서 백업' 탭에 기존 내용을 보관한다.
// 실행: syncReports() 를 시간 트리거(1시간마다) 또는 수동으로 실행. 최초 1회 setupReportSync() 로 트리거를 만든다.
// 읽는 열쇠: 스크립트 속성의 GH_REPORT_TOKEN (읽기 전용, 위 비공개 저장소만, 만료 1년).
// 알림 수신자와 토큰 만료일은 스프레드시트 '동기화' 탭에서 바꾼다.

var REPORT_SS_ID = '1O2ByDPxbS4e2KhesoTaUtiWJ5G8pmxo7i7ZFm0g_i5A';
var OFFICER_API = 'https://api.github.com/repos/kcpc-apps/kcpc-deacons-report/contents/officer-report.html';
var PUBLIC_RAW = 'https://raw.githubusercontent.com/kcpc-apps/kcpc-pages/main/fy2027-report/index.html';
var CHUNK_LEN = 39999;
var SYNC_TAB = '동기화';
var BACKUP_TAB = '보고서 백업';

function syncReports() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) { Logger.log('syncReports: 다른 실행 중이라 건너뜀'); return; }
  try {
    var ss = SpreadsheetApp.openById(REPORT_SS_ID);
    var tab = ensureSyncTab_(ss);
    var results = [];
    try { results.push(syncOfficer_(ss, tab)); } catch (e) { failSync_(tab, '임원', '실패', String(e)); results.push('임원 실패'); }
    try { results.push(syncPublic_(ss, tab)); } catch (e) { failSync_(tab, '공개', '실패', String(e)); results.push('공개 실패'); }
    try { checkTokenExpiry_(tab); } catch (e) { Logger.log('만료 확인 오류: ' + e); }
    setSetting_(tab, '마지막 동기화', Utilities.formatDate(new Date(), 'America/New_York', 'yyyy-MM-dd HH:mm'));
    setSetting_(tab, '마지막 결과', results.join(' / '));
    Logger.log('syncReports: ' + results.join(' / '));
  } finally {
    lock.releaseLock();
  }
}

function setupReportSync() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'syncReports') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('syncReports').timeBased().everyHours(1).create();
  Logger.log('syncReports 트리거 생성: 1시간마다');
}

function syncOfficer_(ss, tab) {
  var token = PropertiesService.getScriptProperties().getProperty('GH_REPORT_TOKEN');
  if (!token) { failSync_(tab, '임원', '실패', '토큰이 없습니다'); return '임원 실패(토큰 없음)'; }
  var resp = UrlFetchApp.fetch(OFFICER_API, {
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github.raw' },
    muteHttpExceptions: true
  });
  if (resp.getResponseCode() !== 200) {
    failSync_(tab, '임원', '실패', '가져오기 실패 HTTP ' + resp.getResponseCode() + ' (토큰 만료 가능)');
    return '임원 실패(HTTP ' + resp.getResponseCode() + ')';
  }
  var html = resp.getContentText('UTF-8');
  var v = validateReport_(html);
  if (!v.ok) { failSync_(tab, '임원', '검증 실패', v.msg); return '임원 검증 실패'; }
  var sh = ss.getSheetByName('Financial Report');
  if (sha256_(readBlob_(sh)) === sha256_(html)) {
    logSync_(tab, '임원', '변화 없음', '잔액 ' + v.end + ' / ' + v.rows + '행');
    return '임원 변화 없음';
  }
  backupBlob_(ss, sh);
  writeBlob_(sh, html);
  if (sha256_(readBlob_(sh)) !== sha256_(html)) {
    restoreBlob_(ss, sh);
    failSync_(tab, '임원', '실패', '쓴 뒤 대조가 안 맞아 백업에서 되돌렸습니다');
    return '임원 실패(복원함)';
  }
  logSync_(tab, '임원', '반영 완료', '잔액 ' + v.end + ' / ' + v.rows + '행');
  return '임원 반영 완료';
}

function syncPublic_(ss, tab) {
  var resp = UrlFetchApp.fetch(PUBLIC_RAW, { muteHttpExceptions: true });
  if (resp.getResponseCode() !== 200) {
    failSync_(tab, '공개', '실패', '가져오기 실패 HTTP ' + resp.getResponseCode());
    return '공개 실패';
  }
  var html = resp.getContentText('UTF-8');
  var v = validateReport_(html);
  if (!v.ok) { failSync_(tab, '공개', '검증 실패', v.msg); return '공개 검증 실패'; }
  var sh = ss.getSheetByName('Public Report');
  var cur = String(sh.getRange('A1').getValue() || '');
  if (cur.charAt(0) === '~') cur = cur.substring(1);
  if (sha256_(cur) === sha256_(html)) {
    logSync_(tab, '공개', '변화 없음', '잔액 ' + v.end + ' / ' + v.rows + '행');
    return '공개 변화 없음';
  }
  sh.getRange('A1').setValue('~' + html);
  logSync_(tab, '공개', '반영 완료', '잔액 ' + v.end + ' / ' + v.rows + '행');
  return '공개 반영 완료';
}

// 보고서 HTML의 거래 내역을 처음부터 다시 더해, 행마다 적힌 잔액과 맞는지 검사한다.
function money_(s) { return parseFloat(String(s).replace(/[$,]/g, '')); }

function chainCheck_(rows) {
  var bal = null, n = 0;
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (bal === null) {
      if (r.bal !== null) return { ok: false, msg: '첫 행에 잔액 표기 있음' };
      bal = r.amt; n++; continue;
    }
    if (r.bal === null) return { ok: false, msg: '행 ' + (i + 1) + ' 잔액 표기 없음' };
    bal = Math.round((bal + r.amt) * 100) / 100;
    if (Math.abs(bal - r.bal) > 0.005) return { ok: false, msg: '행 ' + (i + 1) + ' 잔액 불일치: 계산 ' + bal + ' vs 표기 ' + r.bal };
    n++;
  }
  if (bal === null || n < 2) return { ok: false, msg: '거래 행 부족' };
  return { ok: true, rows: n, end: bal };
}

function validateReport_(html) {
  if (!html || html.length < 5000) return { ok: false, msg: '파일이 너무 짧음' };
  if (html.indexOf('<html') < 0) return { ok: false, msg: 'HTML 아님' };
  var rows = [], seg, chunks, n, c, m, rm;
  if (html.indexOf('id="ledger27"') >= 0) {
    var i = html.indexOf('id="fy27"');
    var j = html.indexOf('id="fy26"', i);
    seg = html.substring(html.indexOf('id="ledger27"', i), j > i ? j : undefined);
    chunks = seg.split('<div class="t-row');
    for (n = 1; n < chunks.length; n++) {
      c = chunks[n];
      m = c.match(/<b(?:\s+class="(?:in|out)")?>([+-]?\$[\d,]+\.\d{2})<\/b>/);
      if (!m) return { ok: false, msg: '금액을 못 읽은 행 ' + n };
      rm = c.match(/잔액 \$([\d,]+\.\d{2})/);
      rows.push({ amt: money_(m[1]), bal: rm ? money_(rm[1]) : null });
    }
  } else if (html.indexOf('id="ledger"') >= 0) {
    seg = html.substring(html.indexOf('id="ledger"'));
    chunks = seg.split('<div class="lrow">');
    for (n = 1; n < chunks.length; n++) {
      c = chunks[n];
      m = c.match(/<div class="lamt[^"]*">([+-]?\$[\d,]+\.\d{2})<\/div>/);
      if (!m) return { ok: false, msg: '금액을 못 읽은 행 ' + n };
      rm = c.match(/<div class="lbal">[\s\S]*?\$([\d,]+\.\d{2})/);
      rows.push({ amt: money_(m[1]), bal: rm ? money_(rm[1]) : null });
    }
  } else {
    return { ok: false, msg: '거래 내역 없음' };
  }
  return chainCheck_(rows);
}

function sha256_(s) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

function readBlob_(sh) {
  var last = sh.getLastRow();
  if (last < 1) return '';
  return sh.getRange(1, 1, last, 1).getValues().map(function (r) { return String(r[0]).slice(1); }).join('');
}

function writeBlob_(sh, html) {
  var chunks = [];
  for (var i = 0; i < html.length; i += CHUNK_LEN) chunks.push(['~' + html.substring(i, i + CHUNK_LEN)]);
  var oldLast = sh.getLastRow();
  sh.getRange(1, 1, chunks.length, 1).setValues(chunks);
  if (oldLast > chunks.length) sh.getRange(chunks.length + 1, 1, oldLast - chunks.length, 1).clearContent();
}

function backupBlob_(ss, srcSh) {
  var bak = ss.getSheetByName(BACKUP_TAB) || ss.insertSheet(BACKUP_TAB);
  bak.clearContents();
  var last = srcSh.getLastRow();
  if (last > 0) bak.getRange(1, 1, last, 1).setValues(srcSh.getRange(1, 1, last, 1).getValues());
}

function restoreBlob_(ss, dstSh) {
  var bak = ss.getSheetByName(BACKUP_TAB);
  if (!bak) return;
  var last = bak.getLastRow();
  dstSh.clearContents();
  if (last > 0) dstSh.getRange(1, 1, last, 1).setValues(bak.getRange(1, 1, last, 1).getValues());
}

function ensureSyncTab_(ss) {
  var sh = ss.getSheetByName(SYNC_TAB);
  if (sh) return sh;
  sh = ss.insertSheet(SYNC_TAB);
  sh.getRange('A1').setValue('동기화 설정·기록 (보고서 클라우드 동기화)');
  sh.getRange(2, 1, 6, 2).setValues([
    ['수신자', 'youngmin.ma@kcpc.org'],
    ['토큰 만료일', ''],
    ['마지막 동기화', ''],
    ['마지막 결과', ''],
    ['마지막 실패 알림', ''],
    ['마지막 만료 알림', '']
  ]);
  sh.getRange(9, 1, 1, 4).setValues([['일시', '종류', '결과', '메모']]);
  return sh;
}

function getSetting_(sh, key) {
  var vals = sh.getRange(2, 1, 6, 2).getValues();
  for (var i = 0; i < vals.length; i++) if (vals[i][0] === key) return vals[i][1];
  return '';
}

function setSetting_(sh, key, val) {
  var vals = sh.getRange(2, 1, 6, 1).getValues();
  for (var i = 0; i < vals.length; i++) if (vals[i][0] === key) { sh.getRange(2 + i, 2).setValue(val); return; }
}

function logSync_(sh, kind, result, memo) {
  var row = Math.max(sh.getLastRow() + 1, 10);
  sh.getRange(row, 1, 1, 4).setValues([[Utilities.formatDate(new Date(), 'America/New_York', 'yyyy-MM-dd HH:mm'), kind, result, memo]]);
}

function sendAlert_(sh, subject, body) {
  var to = String(getSetting_(sh, '수신자') || 'youngmin.ma@kcpc.org');
  MailApp.sendEmail(to, subject, body);
}

function failSync_(tab, kind, result, memo) {
  logSync_(tab, kind, result, memo);
  var now = new Date().getTime();
  var lastMs = Number(getSetting_(tab, '마지막 실패 알림')) || 0;
  if (now - lastMs < 12 * 3600 * 1000) return;
  setSetting_(tab, '마지막 실패 알림', now);
  sendAlert_(tab, '[안수집사회 대시보드] 보고서 동기화 실패 (' + kind + ')',
    '보고서 동기화가 실패했습니다.\n\n종류: ' + kind + '\n내용: ' + memo +
    '\n\n대시보드는 마지막으로 반영된 보고서를 계속 보여줍니다. 기록은 스프레드시트 "동기화" 탭에서 볼 수 있습니다.');
}

function checkTokenExpiry_(tab) {
  var raw = String(getSetting_(tab, '토큰 만료일') || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return;
  var exp = new Date(raw + 'T23:59:59');
  var days = Math.ceil((exp.getTime() - new Date().getTime()) / 86400000);
  var marks = [30, 14, 7, 3, 1, 0], hit = null;
  for (var i = 0; i < marks.length; i++) if (days <= marks[i]) hit = marks[i];
  if (hit === null || days < 0) return;
  var stamp = Utilities.formatDate(new Date(), 'America/New_York', 'yyyy-MM-dd') + ':' + hit;
  if (String(getSetting_(tab, '마지막 만료 알림')) === stamp) return;
  setSetting_(tab, '마지막 만료 알림', stamp);
  sendAlert_(tab, '[안수집사회 대시보드] 보고서 토큰 만료 ' + days + '일 전',
    '보고서 동기화 토큰 만료일이 ' + raw + ' 입니다 (' + days + '일 남음).\n만료되면 보고서 동기화만 멈추고, 대시보드는 마지막 보고서를 계속 보여줍니다.\n새 토큰을 만들어 스크립트 속성에 넣어 주세요.');
}

// ===== 일일 스냅샷·숫자 검사 (클라우드 관리 2단계) =====
// 매일 아침 스프레드시트 탭 4개(CSV)와 보고서 2개를 드라이브 02_Data > Snapshots 아래
// 날짜 폴더에 보관하고, 로컬 검사기(check-consistency.py)와 같은 6개 항목을 대조한다.
// 결과는 '동기화' 탭에 기록하고, 어긋나면 메일로 알린다. 30일 지난 날짜 폴더는 지운다.
// 실행: dailySnapshotCheck() 를 매일 트리거로 실행. 최초 1회 setupSnapshotCheck() 로 트리거를 만든다.

var SNAPSHOT_PARENT_ID = '10_AlhIxdbBoMdEn-v0Lho0O1zvVuMGax'; // 02_Data > Snapshots

function setupSnapshotCheck() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'dailySnapshotCheck') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('dailySnapshotCheck').timeBased().atHour(8).everyDays(1).create();
  Logger.log('dailySnapshotCheck 트리거 생성: 매일 08시 (ET)');
}

function dailySnapshotCheck() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) { Logger.log('dailySnapshotCheck: 다른 실행 중이라 건너뜀'); return; }
  try {
    var ss = SpreadsheetApp.openById(REPORT_SS_ID);
    var tab = ensureSyncTab_(ss);
    var day = Utilities.formatDate(new Date(), 'America/New_York', 'yyyy-MM-dd');
    var folder = null;
    try {
      folder = makeSnapshot_(ss, day);
      logSync_(tab, '스냅샷', '완료', day + ' 폴더에 6개 파일');
    } catch (e) {
      failSync_(tab, '스냅샷', '실패', String(e));
    }
    var res = runConsistency_(ss);
    if (folder) {
      try { upsertFile_(folder, 'check.txt', res.text, 'text/plain'); } catch (e) { Logger.log('check.txt 기록 오류: ' + e); }
    }
    if (res.bad === 0) logSync_(tab, '검사', 'ALL PASS', '6개 항목 통과');
    else failSync_(tab, '검사', 'MISMATCH ' + res.bad, res.lines.filter(function (l) { return l.indexOf('MISMATCH') === 0; }).join(' / '));
    pruneSnapshots_();
    Logger.log('dailySnapshotCheck: ' + res.lines[res.lines.length - 1]);
  } finally {
    lock.releaseLock();
  }
}

function makeSnapshot_(ss, day) {
  var parent = DriveApp.getFolderById(SNAPSHOT_PARENT_ID);
  var folder = findChildFolder_(parent, day) || parent.createFolder(day);
  ['회비납부', 'Data', '행사', '회원정보'].forEach(function (name) {
    upsertFile_(folder, name + '.csv', sheetToCsv_(ss.getSheetByName(name)), 'text/csv');
  });
  upsertFile_(folder, 'officer-report.html', readBlob_(ss.getSheetByName('Financial Report')), 'text/html');
  var pub = String(ss.getSheetByName('Public Report').getRange('A1').getValue() || '');
  if (pub.charAt(0) === '~') pub = pub.substring(1);
  upsertFile_(folder, 'public-report.html', pub, 'text/html');
  return folder;
}

function findChildFolder_(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : null;
}

function upsertFile_(folder, name, content, mime) {
  var it = folder.getFilesByName(name);
  if (it.hasNext()) it.next().setContent(content);
  else folder.createFile(name, content, mime);
}

function sheetToCsv_(sh) {
  var vals = sh.getDataRange().getValues();
  return vals.map(function (row) {
    return row.map(function (c) {
      var s = (c instanceof Date) ? Utilities.formatDate(c, 'America/New_York', 'yyyy-MM-dd') : String(c);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }).join(',');
  }).join('\n') + '\n';
}

function pruneSnapshots_() {
  try {
    var parent = DriveApp.getFolderById(SNAPSHOT_PARENT_ID);
    var cutStr = Utilities.formatDate(new Date(new Date().getTime() - 30 * 86400000), 'America/New_York', 'yyyy-MM-dd');
    var it = parent.getFolders();
    while (it.hasNext()) {
      var f = it.next();
      if (/^\d{4}-\d{2}-\d{2}$/.test(f.getName()) && f.getName() < cutStr) f.setTrashed(true);
    }
  } catch (e) { Logger.log('스냅샷 정리 오류: ' + e); }
}

function moneyNum_(v) {
  var n = parseFloat(String(v == null ? '' : v).replace(/[,$\s]/g, ''));
  return isNaN(n) ? 0 : n;
}

function fmtMoney_(n) {
  var neg = n < 0;
  var parts = Math.abs(n).toFixed(2).split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (neg ? '-' : '') + parts.join('.');
}

function fmtInt_(n) {
  var s = String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (n < 0 ? '-' : '') + s;
}

// check-consistency.py 와 같은 6개 항목 대조.
function runConsistency_(ss) {
  var data = {};
  ss.getSheetByName('Data').getDataRange().getValues().forEach(function (r) {
    if (r[0] !== '' && r[0] != null) data[String(r[0]).trim()] = String(r[1]).trim();
  });
  var paidCount = parseInt(parseFloat(data['paid_count'] || '0'), 10);
  var paidTotal = moneyNum_(data['paid_total']);
  var bank = moneyNum_(data['bank_balance']);

  var rows = ss.getSheetByName('회비납부').getDataRange().getValues();
  var csvCount = 0, csvTotal = 0;
  for (var i = 1; i < rows.length; i++) {
    var amt = moneyNum_(rows[i][3]);
    if (amt > 0) { csvCount++; csvTotal += amt; }
  }

  var pubHtml = String(ss.getSheetByName('Public Report').getRange('A1').getValue() || '');
  if (pubHtml.charAt(0) === '~') pubHtml = pubHtml.substring(1);
  var pubText = pubHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  var m = pubText.match(/회비 납부 명단 \((\d+)명 · \$([\d,]+)\)/);
  var pubCount = m ? parseInt(m[1], 10) : -1;
  var pubTotal = m ? moneyNum_(m[2]) : -1;
  var m2 = pubText.match(/현재 잔액 \$([\d,]+\.\d{2})/);
  var pubBank = m2 ? moneyNum_(m2[1]) : -1;

  var offHtml = readBlob_(ss.getSheetByName('Financial Report'));
  var bankFmt = fmtMoney_(bank);
  var checks = [
    ['납부 인원: Data ' + paidCount + ' vs 회비납부표 ' + csvCount, paidCount === csvCount],
    ['납부 총액: Data ' + fmtInt_(paidTotal) + ' vs 회비납부표 합계 ' + fmtInt_(csvTotal), Math.abs(paidTotal - csvTotal) < 0.01],
    ['공개보고서 인원: ' + pubCount + ' vs Data ' + paidCount, pubCount === paidCount],
    ['공개보고서 총액: ' + fmtInt_(pubTotal) + ' vs Data ' + fmtInt_(paidTotal), Math.abs(pubTotal - paidTotal) < 0.01],
    ['공개보고서 잔액: ' + fmtMoney_(pubBank) + ' vs Data ' + bankFmt, Math.abs(pubBank - bank) < 0.01],
    ['임원보고서에 현재 잔액 $' + bankFmt + ' 포함', offHtml.indexOf('$' + bankFmt) >= 0]
  ];
  var lines = [], bad = 0;
  checks.forEach(function (c) { lines.push((c[1] ? 'PASS ' : 'MISMATCH ') + c[0]); if (!c[1]) bad++; });
  lines.push('RESULT: ' + (bad === 0 ? 'ALL PASS' : bad + ' MISMATCH'));
  return { bad: bad, lines: lines, text: lines.join('\n') + '\n' };
}
