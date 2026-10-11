/**
 * KCPC 안수집사회 대시보드: 문지기 (Gatekeeper) v0.1
 *
 * 배포 설정 (Deploy > New deployment > Web app)
 *   Execute as:     Me (youngmin.ma@kcpc.org)
 *   Who has access: Anyone within Korean Central Presbyterian Church
 *
 * 동작: 방문자의 이메일 주소(1개)만 확인해 허용 명단과 대조하고 접속을 기록한다.
 * 메일함, 연락처, 드라이브는 읽지 않는다.
 */

// ===== 설정: 임기 교체 시 여기만 수정 =====
var CONTACT_EMAIL = 'youngmin.ma@kcpc.org';
var TIMEZONE = 'America/New_York';
var SHEET_NAME = '안수집사회 대시보드 접근 기록';
// =========================================

var PROP_ID = 'GATE_SPREADSHEET_ID';

/** 최초 1회만 직접 실행: 시트를 만들고 ID를 저장한다. */
function setup() {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty(PROP_ID)) {
    Logger.log('이미 설정됨: ' + SpreadsheetApp.openById(props.getProperty(PROP_ID)).getUrl());
    return;
  }
  var ss = SpreadsheetApp.create(SHEET_NAME);
  var allow = ss.getSheets()[0];
  allow.setName('Allowlist');
  allow.getRange('A1').setValue('email');
  allow.getRange('A1').setFontWeight('bold');
  var log = ss.insertSheet('AccessLog');
  log.getRange('A1:C1').setValues([['time', 'email', 'status']]).setFontWeight('bold');
  log.setFrozenRows(1);
  props.setProperty(PROP_ID, ss.getId());
  Logger.log('만들어짐: ' + ss.getUrl());
}

function getSs_() {
  var id = PropertiesService.getScriptProperties().getProperty(PROP_ID);
  return id ? SpreadsheetApp.openById(id) : null;
}

function readAllowlist_() {
  var ss = getSs_();
  if (!ss) return [];
  var sh = ss.getSheetByName('Allowlist');
  var last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, 1).getValues()
    .map(function (r) { return String(r[0]).toLowerCase().trim(); })
    .filter(function (s) { return s; });
}

function writeLog_(email, status) {
  try {
    var ss = getSs_();
    if (!ss) return;
    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      var t = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
      ss.getSheetByName('AccessLog').appendRow([t, email || '(unknown)', status]);
    } finally {
      lock.releaseLock();
    }
  } catch (e) {
    // 기록 실패가 화면을 막지 않게 한다.
    console.error('log failed: ' + e);
  }
}

function doGet() {
  var email = '';
  try {
    email = String(Session.getActiveUser().getEmail() || '').toLowerCase().trim();
  } catch (e) {}

  var status;
  if (!email) {
    status = 'UNKNOWN';
  } else if (readAllowlist_().indexOf(email) !== -1) {
    status = 'ALLOWED';
  } else {
    status = 'DENIED';
  }
  writeLog_(email, status);

  return HtmlService.createHtmlOutput(render_(status, email))
    .setTitle('KCPC 안수집사회 / Ordained Deacons')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function esc_(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function render_(status, email) {
  var contact = esc_(CONTACT_EMAIL);
  var body;
  if (status === 'ALLOWED') {
    body =
      '<h1>안수집사회 대시보드<br><span>Ordained Deacons Dashboard</span></h1>' +
      '<p class="ok">입장이 확인되었습니다. / Access confirmed.</p>' +
      '<p class="small">' + esc_(email) + '</p>' +
      '<p>대시보드 내용은 준비 중입니다.<br>The dashboard content is coming soon.</p>';
  } else {
    body =
      '<h1>안수집사회 회원 전용 페이지입니다<br><span>This page is for Ordained Deacons members only</span></h1>' +
      '<p>안수집사님인데 접속이 되지 않는다면 <b>' + contact + '</b> 로 연락해 주세요.<br>' +
      'If you are an Ordained Deacon and cannot access this page, please contact <b>' + contact + '</b>.</p>';
  }
  var notice =
    '<p class="small">접속 기록(계정, 시각)이 남습니다.<br>Access is logged (account and time).</p>';
  var css =
    'body{margin:0;background:#faf6ee;color:#1b2a4a;font-family:-apple-system,"Malgun Gothic",sans-serif;}' +
    '.wrap{max-width:520px;margin:0 auto;padding:40px 20px;}' +
    '.bar{height:8px;background:#1b2a4a;}' +
    'h1{font-size:22px;line-height:1.4;margin:0 0 20px;}h1 span{font-size:15px;font-weight:400;color:#4a5a7a;}' +
    'p{font-size:16px;line-height:1.6;}.ok{font-weight:600;}.small{font-size:13px;color:#6a7690;}';
  return '<!doctype html><html><head><meta charset="utf-8"><style>' + css + '</style></head><body>' +
    '<div class="bar"></div><div class="wrap">' + body + notice + '</div><div class="bar"></div></body></html>';
}
