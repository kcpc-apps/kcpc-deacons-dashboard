/**
 * KCPC 안수집사회 대시보드 v0.2 (문지기 + 단계 A) + kcpc.org 안내 문구 패치
 * (원본에 허용 명단 외 계정의 안내 메시지를 추가한 최소 패치 — 로직 변경 없음)
 *
 * 배포: Web app / Execute as: Me / Who has access: Anyone within Korean Central Presbyterian Church
 * 방문자의 이메일 주소(1개)만 확인해 허용 명단과 대조하고 접속을 기록한다.
 * 메일함, 연락처, 드라이브는 읽지 않는다. 회계 보고서는 같은 구글 시트의 Report 탭에 보관한다.
 */

// ===== 설정: 임기 교체 시 여기만 수정 =====
var CONTACT_EMAIL = 'deacon.mng@kcpc.org';   // 화면에 보이는 문의처 (그룹 메일)
var ADMIN_EMAIL = 'youngmin.ma@kcpc.org';    // 업로드, 저장 권한 계정 (화면에 표시하지 않음)
var ORG_NAME = 'FY2027 KCPC Ordained Deacons Leadership';
var TIMEZONE = 'America/New_York';
var SHEET_NAME = '안수집사회 대시보드 접근 기록';
var PAY_URL = 'https://www.zeffy.com/en-US/ticketing/kcpc-ordained-deacons-fy2027-membership';
var REPORT_CHUNK = 40000; // 시트 셀 한도(50,000자)보다 작게 나눠 저장
// =========================================

var PROP_ID = 'GATE_SPREADSHEET_ID';

/** 처음 1회, 그리고 버전 올린 뒤 1회 직접 실행. 여러 번 눌러도 안전하다. */
function setup() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty(PROP_ID);
  var ss;
  if (id) {
    ss = SpreadsheetApp.openById(id);
  } else {
    ss = SpreadsheetApp.create(SHEET_NAME);
    ss.getSheets()[0].setName('Allowlist');
    props.setProperty(PROP_ID, ss.getId());
  }
  var allow = ss.getSheetByName('Allowlist');
  if (!allow.getRange('A1').getValue()) {
    allow.getRange('A1').setValue('email').setFontWeight('bold');
  }
  if (!ss.getSheetByName('AccessLog')) {
    var log = ss.insertSheet('AccessLog');
    log.getRange('A1:C1').setValues([['time', 'email', 'status']]).setFontWeight('bold');
    log.setFrozenRows(1);
  }
  if (!ss.getSheetByName('Data')) {
    var d = ss.insertSheet('Data');
    d.getRange('A1:B1').setValues([['key', 'value']]).setFontWeight('bold');
    d.getRange('A2:B6').setValues([
      ['target', 94],
      ['paid_count', 1],
      ['paid_total', 130],
      ['as_of', '2026-10-11'],
      ['pay_link_enabled', 'FALSE']
    ]);
    d.getRange('D1').setValue('설명: paid_count/paid_total/as_of를 갱신하면 대시보드 숫자가 바뀐다. pay_link_enabled를 TRUE로 바꾸면 "회비 납부하기" 버튼이 켜진다.');
  }
  Logger.log('시트: ' + ss.getUrl());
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

function readData_() {
  var out = { target: 94, paid_count: 0, paid_total: 0, as_of: '', pay_link_enabled: false, signup_url: '', signup_count: 0 };
  try {
    var ss = getSs_();
    var sh = ss && ss.getSheetByName('Data');
    if (!sh || sh.getLastRow() < 2) return out;
    sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(function (r) {
      var k = String(r[0]).trim(), v = r[1];
      if (k === 'as_of') {
        out.as_of = (v instanceof Date) ? Utilities.formatDate(v, TIMEZONE, 'yyyy-MM-dd') : String(v);
      } else if (k === 'pay_link_enabled') {
        out.pay_link_enabled = String(v).toLowerCase() === 'true';
      } else if (k === 'signup_url') {
        out.signup_url = String(v).trim();
      } else if (k === 'target' || k === 'paid_count' || k === 'paid_total' || k === 'signup_count') {
        out[k] = Number(v) || 0;
      }
    });
  } catch (e) {
    console.error('data read failed: ' + e);
  }
  return out;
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
    console.error('log failed: ' + e);
  }
}

function doGet(e) {
  var email = '';
  try {
    email = String(Session.getActiveUser().getEmail() || '').toLowerCase().trim();
  } catch (err) {}

  var page = (e && e.parameter && e.parameter.page) || 'home';
  var status;
  if (!email) {
    status = 'UNKNOWN';
  } else if (readAllowlist_().indexOf(email) !== -1) {
    status = 'ALLOWED';
  } else {
    status = 'DENIED';
  }

  var out;
  if (status !== 'ALLOWED') {
    writeLog_(email, status);
    out = wrap_(renderDenied_(email));
  } else if (page === 'report' || page === 'financial-report') {
    writeLog_(email, 'REPORT_VIEW');
    return reportPage_(!!(e && e.parameter && e.parameter.from === 'dashboard'));
  } else if (page === 'members') {
    writeLog_(email, 'MEMBERS_VIEW');
    return wrap_(renderMembers_());
  } else if (page === 'officers') {
    writeLog_(email, 'OFFICERS_VIEW');
    return wrap_(renderOfficers_(email));
  } else if (page === 'events') {
    writeLog_(email, 'EVENTS_VIEW');
    return wrap_(renderEvents_());
  } else if (page === 'year') {
    writeLog_(email, 'YEAR_VIEW');
    return wrap_(renderYear_((e && e.parameter && e.parameter.fy) || ''));
  } else if (page === 'upload' && email === ADMIN_EMAIL.toLowerCase()) {
    return wrap_(renderUpload_());
  } else {
    writeLog_(email, 'ALLOWED');
    out = wrap_(renderHome_(email));
  }
  return out;
}

function wrap_(html) {
  return HtmlService.createHtmlOutput(html)
    .setTitle('KCPC 안수집사회 / Ordained Deacons')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function esc_(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function money_(n) {
  return '$' + Number(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',').replace(/\.00$/, '');
}

function baseUrl_() {
  try { return ScriptApp.getService().getUrl(); } catch (e) { return ''; }
}

var CSS_ =
  ':root{--ink:#1F3556;--mut:#5B6B85;--line:#E3EAF4;--in:#2FBF8F;--sky:#4C9BFF}' +
  '*{box-sizing:border-box}' +
  'body{margin:0;color:var(--ink);font-family:-apple-system,"Malgun Gothic","Noto Sans KR",sans-serif;background:#F6FAFF;background-image:linear-gradient(180deg,#FFF8EC 0,#F2F9FF 380px,#F6FAFF 100%);background-repeat:no-repeat;min-height:100vh;}' +
  '.topbar{background:var(--ink);padding:10px 14px;font-size:14px;}.topbar a{color:#fff;text-decoration:none;font-weight:600;}' +
  '.wrap{max-width:620px;margin:0 auto;padding:26px 16px 40px;}' +
  '.eb{display:inline-block;margin:0 0 10px;background:#E8F2FF;color:var(--sky);font-size:12px;font-weight:700;padding:4px 10px;border-radius:999px;letter-spacing:.3px;}' +
  'h1{font-size:26px;line-height:1.3;margin:0 0 4px;}h1 span,.en{font-size:15px;font-weight:500;color:var(--mut);}' +
  '.sub{font-size:13px;color:var(--mut);margin:0 0 20px;}' +
  '.card{background:#fff;border-radius:20px;padding:18px;margin:0 0 16px;box-shadow:0 6px 20px rgba(31,53,86,.08);}' +
  '.card h2{font-size:17px;margin:0 0 10px;}.card h2 span{font-size:14px;font-weight:500;color:var(--mut);}' +
  '.big{font-size:30px;font-weight:700;line-height:1.2;}.big small{font-size:14px;font-weight:500;color:var(--mut);}' +
  '.row{display:flex;gap:24px;flex-wrap:wrap;}.muted{font-size:13px;color:var(--mut);margin:8px 0 0;}' +
  '.btn{display:block;text-align:center;background:var(--ink);color:#fff;text-decoration:none;border-radius:14px;padding:13px;margin-top:14px;font-weight:700;}' +
  '.btn.off{background:#EEF3FA;color:var(--mut);border:1px solid var(--line);}.foot{font-size:13px;color:var(--mut);line-height:1.6;margin-top:22px;text-align:center;}' +
  '.org{text-align:center;font-size:12px;color:var(--mut);letter-spacing:.3px;margin:18px 0 6px;}' +
  'p{font-size:16px;line-height:1.6;}';

function backBar_(base) {
  return '<div class="topbar"><a target="_top" href="' + esc_(base) + '">&larr; 대시보드 / Dashboard</a></div>';
}

function page_(inner, top) {
  return '<!doctype html><html><head><meta charset="utf-8"><style>' + CSS_ + '</style></head><body>' +
    (top || '') + '<div class="wrap">' + inner + '<p class="org">' + ORG_NAME + '</p></div></body></html>';
}

function renderDenied_(email) {
  var c = esc_(CONTACT_EMAIL);
  var isKcpc = email && /@kcpc\.org$/i.test(email);
  var hr = '<hr style="border:none;border-top:1px solid var(--line);margin:28px 0;">';

  var btns = '';
  if (!isKcpc) {
    btns = '<p><a class="btn" target="_blank" rel="noopener noreferrer" href="https://myaccount.google.com/">Switch Google account</a>' +
      '<a class="btn" href="">Try again</a></p>' +
      '<p class="sub">1. Tap \u2018Switch Google account\u2019 and change to your church (kcpc.org) account.<br>' +
      '2. Come back here and tap \u2018Try again\u2019.</p>';
  }
  var ko, en;
  if (isKcpc) {
    ko = '<h1>안수집사회 회원 전용 페이지입니다</h1>' +
      '<p>안수집사님인데 접속이 되지 않는다면 <b>' + c + '</b> 로 연락해 주세요.</p>' +
      '<p class="foot">접속 시도는 기록됩니다.</p>';
    en = '<h1>This page is for Ordained Deacons members only</h1>' +
      '<p>If you are an Ordained Deacon and cannot access this page, please contact <b>' + c + '</b>.</p>' +
      '<p class="foot">Access attempts are logged.</p>';
  } else {
    ko = '<h1>kcpc.org 계정을 가진 안수집사회 회원만 보실 수 있습니다</h1>' +
      '<p>교회 계정(kcpc.org)으로 로그인한 뒤 다시 접속해 주세요.</p>' +
      '<p>1. 위 \u2018Switch Google account\u2019를 눌러 교회 계정(kcpc.org)으로 전환하세요.<br>' +
      '2. 이 페이지로 돌아와 \u2018Try again\u2019을 눌러주세요.</p>' +
      '<p>문의: <b>' + c + '</b></p>' +
      '<p class="foot">접속 시도는 기록됩니다.</p>';
    en = '<h1>Only ordained deacons with a kcpc.org account can view this page</h1>' +
      '<p>Please sign in with your church account (kcpc.org) and try again.</p>' +
      '<p>Contact: <b>' + c + '</b></p>' +
      '<p class="foot">Access attempts are logged.</p>';
  }
  return page_(ko + hr + en + btns);
}function renderHome_(email) {
  var d = readData_();
  var payBtn = d.pay_link_enabled
    ? '<a class="btn" target="_blank" rel="noopener noreferrer" href="' + esc_(PAY_URL) + '">회비 납부하기 / Pay dues</a>'
    : '<span class="btn off">납부 안내는 곧 열립니다 / Payment opens soon</span>';
  var asOf = d.as_of ? ' · ' + esc_(d.as_of) + ' 기준 / as of ' + esc_(d.as_of) : '';
  var base = baseUrl_();
  var reportUrl = base ? base + '?page=financial-report&from=dashboard' : '?page=financial-report&from=dashboard';
  var officersCard =
    '<div class="card"><h2>임원 소개 <span>/ Officers</span></h2>' +
    '<p class="muted" style="margin:0 0 4px">현재 임원과 역대 임원<br>Current and past officers</p>' +
    '<a class="btn" target="_top" href="' + esc_(base ? base + '?page=officers' : '?page=officers') + '">임원 소개 보기 / View Officers</a></div>';
  var eventsCard =
    '<div class="card"><h2>행사 목록 <span>/ Events</span></h2>' +
    '<p class="muted" style="margin:0 0 4px">연도별 안수집사회 행사 기록<br>Deacons events by year</p>' +
    '<a class="btn" target="_top" href="' + esc_(base ? base + '?page=events' : '?page=events') + '">행사 보기 / View Events</a></div>';
  return page_(
    '<span class="eb">FY2027 ORDAINED DEACONS</span>' +
    '<h1>안수집사회 대시보드<br><span>Ordained Deacons Dashboard</span></h1>' +
    '<p class="sub">Logged in as ' + esc_(email) + '</p>' +

    '<div class="card"><h2>FY2027 회비 현황 <span>/ FY2027 dues</span></h2>' +
    '<div class="row"><div><div class="big">' + d.paid_count + '<small> 명 납부 / paid</small></div></div>' +
    '<div><div class="big">' + money_(d.paid_total) + '<small> 총액 / total</small></div></div></div>' +
    '<p class="muted">연회비 1인 $130 / $130 per person' + asOf + '</p>' + payBtn + '</div>' +

    (d.signup_url && /^https:\/\//.test(d.signup_url)
      ? '<div class="card"><h2>부흥회 봉사 신청 <span>/ Revival volunteers</span></h2>' +
        '<p class="muted" style="margin:0 0 4px">10/15(목) ~ 10/17(토) 교통 봉사자 신청<br>Traffic volunteers, Oct 15 to 17</p>' +
        '<div class="big" style="margin-top:8px">' + d.signup_count + '<small> 건 신청 / sign-ups</small></div>' +
        '<a class="btn" target="_blank" rel="noopener noreferrer" href="' + esc_(d.signup_url) + '">봉사 신청하기 / Sign up</a></div>'
      : '') +

    '<div class="card"><h2>회계 보고서 <span>/ Financial Report</span></h2>' +
    '<p class="muted" style="margin:0 0 4px">FY2023 ~ FY2026 수입, 지출, 이월금<br>Income, expenses and balance, FY2023 to FY2026</p>' +
    '<a class="btn" target="_top" href="' + esc_(reportUrl) + '">보고서 보기 / View Financial Report</a></div>' +

    '<div class="card"><h2>회원 명단 <span>/ Members</span></h2>' +
    '<p class="muted" style="margin:0 0 4px">안수집사회 회원 이름과 교회 이메일<br>Member names and church email</p>' +
    '<a class="btn" target="_top" href="' + esc_(base ? base + '?page=members' : '?page=members') + '">명단 보기 / View members</a></div>' +

    officersCard +

    eventsCard +

    '<p class="foot">문의 / Contact: ' + esc_(CONTACT_EMAIL) + '</p>');
}

// 한글 이름의 초성 문자열 (예: 최혜웅 -> ㅊㅎㅇ). 초성 검색용.
function initialsOf_(s) {
  var ini = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  var out = '';
  for (var i = 0; i < s.length; i++) {
    var c = s.charCodeAt(i);
    if (c >= 0xAC00 && c <= 0xD7A3) out += ini[Math.floor((c - 0xAC00) / 588)];
  }
  return out;
}

function renderMembers_() {
  var base = baseUrl_();
  var rows = [];
  try {
    var ss = getSs_();
    var sh = ss && ss.getSheetByName('Roster');
    if (sh && sh.getLastRow() >= 2) {
      rows = sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues();
    }
  } catch (err) {
    console.error('roster failed: ' + err);
  }
  rows = rows.filter(function (r) { return String(r[0]).trim(); });
  rows.sort(function (x, y) { return String(x[0]).localeCompare(String(y[0]), 'ko'); });
  var info = {};
  try {
    var ish = ss && ss.getSheetByName('회원정보');
    if (ish && ish.getLastRow() >= 2) {
      var iv = ish.getRange(2, 1, ish.getLastRow() - 1, 4).getValues();
      iv.forEach(function (r) {
        var key = String(r[0] || '').trim().replace(/\d+$/, '');
        if (key) info[key] = { em: String(r[1] || '').trim(), ph: String(r[2] || '').trim(), img: String(r[3] || '').replace(/\s+/g, '') };
      });
    }
  } catch (err) { console.error('member info failed: ' + err); }
  var td = 'padding:9px 6px;border-bottom:1px solid #e3dccb';
  var body = rows.map(function (r) {
    var ko = String(r[0]).trim(), en = String(r[1] || '').trim(), mail = String(r[2] || '').trim();
    var inf = info[ko.replace(/\d+$/, '')] || {};
    var em = '';
    if (mail && /@kcpc\.org$/i.test(mail)) em = mail;
    else if (inf.em && /@kcpc\.org$/i.test(inf.em)) em = inf.em;
    var cell = em
      ? '<a href="mailto:' + esc_(em) + '" target="_top" style="color:#1b2a4a">' + esc_(em) + '</a>'
      : '<span class="muted">개인 메일 사용 / Uses personal email</span>';
    if (inf.ph) cell += '<br><span style="font-size:13px;color:#5B6B85;">' + esc_(inf.ph) + '</span>';
    var photo = inf.img
      ? '<img src="data:image/jpeg;base64,' + inf.img + '" alt="" style="width:48px;height:48px;border-radius:50%;object-fit:cover;">'
      : '';
    var q = (ko + ' ' + en + ' ' + em + ' ' + (inf.ph || '')).toLowerCase();
    return '<tr data-ko="' + esc_(ko) + '" data-en="' + esc_(en.toLowerCase()) + '" data-em="' + esc_(em.toLowerCase()) + '" data-cho="' + esc_(initialsOf_(ko)) + '" data-q="' + esc_(q) + '">' +
      '<td style="' + td + ';width:60px;text-align:center">' + photo + '</td>' +
      '<td style="' + td + '"><b>' + esc_(ko) + '</b>' +
      (en ? '<br><span class="en">' + esc_(en) + '</span>' : '') + '</td>' +
      '<td style="' + td + ';font-size:14px;word-break:break-all">' + cell + '</td></tr>';
  }).join('');
  var script =
    '<script>(function(){var tb=document.getElementById("tb");var rows=[].slice.call(tb.rows);' +
    'var q=document.getElementById("q");var cnt=document.getElementById("cnt");' +
    'function show(){var s=q.value.toLowerCase().trim();var n=0;rows.forEach(function(r){' +
    'var cho=/^[ㄱ-ㅎ]+$/.test(s);var ok=!s||(cho?(r.getAttribute("data-cho")||"").indexOf(s)!==-1:r.getAttribute("data-q").indexOf(s)!==-1);r.style.display=ok?"":"none";if(ok)n++;});' +
    'cnt.textContent=n+" 명 / members";}' +
    'var dir={};function sort(k,l){var d=dir[k]===1?-1:1;dir[k]=d;rows.sort(function(a,b){var x=a.getAttribute("data-"+k),y=b.getAttribute("data-"+k);' +
    'if(!x&&y)return 1;if(x&&!y)return -1;return x.localeCompare(y,l);});if(d===-1)rows.reverse();' +
    'rows.forEach(function(r){tb.appendChild(r);});' +
    'document.getElementById("sk").className=k==="ko"?"sb on":"sb";document.getElementById("se").className=k==="en"?"sb on":"sb";document.getElementById("sm").className=k==="em"?"sb on":"sb";}' +
    'q.oninput=show;document.getElementById("sk").onclick=function(){sort("ko","ko");};' +
    'document.getElementById("se").onclick=function(){sort("en","en");};' +
    'document.getElementById("sm").onclick=function(){sort("em","en");};})();</script>';
  var inner = '<style>.sb{border:1px solid #d9d1bc;background:#fff;color:#1b2a4a;border-radius:8px;padding:7px 12px;font-size:14px;cursor:pointer}' +
    '.sb.on{background:#1b2a4a;color:#fff;border-color:#1b2a4a}#q{width:100%;box-sizing:border-box;padding:11px;font-size:16px;border:1px solid #d9d1bc;border-radius:10px;margin:0 0 10px}</style>' +
    '<h1>회원 명단<br><span>Members</span></h1>' +
    '<p class="sub" id="cnt">' + rows.length + ' 명 / members</p>' +
    '<p class="muted" style="margin:0 0 14px">교회 내부용입니다. 외부 공유를 금지합니다.<br>For church internal use only. Do not share outside.</p>' +
    (rows.length
      ? '<input id="q" type="search" placeholder="이름·초성·이메일 검색 (예: ㅊㅎㅇ) / Search name or initials" autocomplete="off">' +
        '<p style="margin:0 0 12px"><button class="sb on" id="sk" type="button">가나다순 / Korean</button> ' +
        '<button class="sb" id="se" type="button">ABC순 / English</button> ' +
        '<button class="sb" id="sm" type="button">이메일순 / Email</button></p>' +
        '<div class="card" style="padding:8px 12px"><table style="width:100%;border-collapse:collapse"><tbody id="tb">' + body + '</tbody></table></div>' + script
      : '<p>명단이 아직 준비되지 않았습니다.<br>The member list is not available yet.</p>') +
    '<p style="font-size:11px;color:var(--mut);text-align:center;margin-top:14px;">사진은 파일이 아니라 스프레드시트 안의 데이터로 저장돼, 교회 계정으로 로그인한 안수집사회 회원만 볼 수 있고, 주소만 알아서는 못 봅니다. 저장 정보는 이름·연락처·사진뿐이라 민감 정보가 없습니다.</p>' +
    '<p class="foot">문의 / Contact: ' + esc_(CONTACT_EMAIL) + '</p>';
  return page_(inner, backBar_(base));
}

// 관리자 전용: 명단(이름, 영문명, 교회 이메일) JSON을 Roster 탭에 저장한다. 데이터는 GitHub에 두지 않는다.
function saveRoster(json) {
  var me = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  if (me !== ADMIN_EMAIL.toLowerCase()) throw new Error('권한이 없습니다');
  var arr = JSON.parse(json);
  if (!Array.isArray(arr) || arr.length < 1 || arr.length > 500) throw new Error('명단 형식 오류');
  var rows = arr.map(function (r) {
    var ko = String(r[0] || '').trim(), en = String(r[1] || '').trim(), em = String(r[2] || '').trim().toLowerCase();
    if (!ko) throw new Error('이름이 빈 행이 있습니다');
    if (em && !/^[^@\s]+@kcpc\.org$/.test(em)) throw new Error('kcpc.org 이메일만 허용: ' + ko);
    return [ko, en, em];
  });
  var ss = getSs_();
  if (!ss) throw new Error('setup을 먼저 실행하세요');
  var sh = ss.getSheetByName('Roster') || ss.insertSheet('Roster');
  sh.clear();
  sh.getRange(1, 1, 1, 3).setValues([['name_ko', 'name_en', 'kcpc_email']]).setFontWeight('bold');
  sh.getRange(2, 1, rows.length, 3).setNumberFormat('@').setValues(rows);
  SpreadsheetApp.flush();
  writeLog_(me, 'ROSTER_UPLOAD');
  return rows.length + ' members';
}

// 관리자 전용: 보고서 HTML을 시트(Report 탭)에 저장한다 (분기마다 갱신). 관리자(ADMIN_EMAIL) 외에는 거부.
function renderUpload_() {
  return page_(
    '<h1>보고서 업로드<br><span>Upload report</span></h1>' +
    '<p>회계 보고서 HTML 파일을 선택하세요. / Choose the report HTML file.</p>' +
    '<p><input type="file" id="f" accept=".html,text/html"></p>' +
    '<p><button id="b" style="padding:10px 16px;font-size:16px">업로드 / Upload</button></p>' +
    '<p id="m" class="muted"></p>' +
    '<script>' +
    'document.getElementById("b").onclick=function(){' +
    'var m=document.getElementById("m");var f=document.getElementById("f").files[0];' +
    'if(!f){m.textContent="파일을 선택하세요";return;}' +
    'var r=new FileReader();r.onload=function(){m.textContent="업로드 중...";' +
    'google.script.run.withSuccessHandler(function(x){m.textContent="완료: "+x;})' +
    '.withFailureHandler(function(e){m.textContent="오류: "+e.message;}).saveReport(r.result);};' +
    'r.readAsText(f,"UTF-8");};' +
    'window.addEventListener("message",function(ev){if(typeof ev.data==="string"&&ev.data.indexOf("KCPCMAP:")===0){' +
    'google.script.run.withSuccessHandler(function(x){document.getElementById("m").textContent="완료: "+x;})' +
    '.withFailureHandler(function(e){document.getElementById("m").textContent="오류: "+e.message;}).saveMap(ev.data.slice(8));return;}' +
    'if(typeof ev.data==="string"&&ev.data.indexOf("KCPCROSTER:")===0){' +
    'google.script.run.withSuccessHandler(function(x){document.getElementById("m").textContent="완료: "+x;})' +
    '.withFailureHandler(function(e){document.getElementById("m").textContent="오류: "+e.message;}).saveRoster(ev.data.slice(11));return;}' +
    'if(typeof ev.data==="string"&&ev.data.indexOf("KCPCREPORT:")===0){' +
    'var m=document.getElementById("m");m.textContent="업로드 중...";' +
    'google.script.run.withSuccessHandler(function(x){m.textContent="완료: "+x;parent.postMessage("KCPCDONE:"+x,"*");})' +
    '.withFailureHandler(function(e){m.textContent="오류: "+e.message;parent.postMessage("KCPCERR:"+e.message,"*");}).saveReport(ev.data.slice(11));}});' +
    '</script>');
}

// 관리자 전용: 폼에 넣을 이미지(base64)를 FormImage 탭에 조각으로 저장한다.
function saveMap(b64) {
  var me = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  if (me !== ADMIN_EMAIL.toLowerCase()) throw new Error('권한이 없습니다');
  if (!b64 || b64.length < 1000 || b64.length > 400000) throw new Error('이미지 크기 오류');
  var ss = getSs_();
  if (!ss) throw new Error('setup을 먼저 실행하세요');
  var sh = ss.getSheetByName('FormImage') || ss.insertSheet('FormImage');
  var rows = [];
  for (var p = 0; p < b64.length; p += REPORT_CHUNK) rows.push(['~' + b64.substr(p, REPORT_CHUNK)]);
  sh.clear();
  sh.getRange(1, 1, rows.length, 1).setNumberFormat('@').setValues(rows);
  SpreadsheetApp.flush();
  writeLog_(me, 'IMAGE_UPLOAD');
  return rows.length + ' chunks, ' + b64.length + ' chars';
}

function saveReport(text) {
  var me = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  if (me !== ADMIN_EMAIL.toLowerCase()) throw new Error('권한이 없습니다');
  if (!text || text.length < 1000 || text.toLowerCase().indexOf('<html') === -1) {
    throw new Error('올바른 HTML 파일이 아닙니다');
  }
  var ss = getSs_();
  if (!ss) throw new Error('setup을 먼저 실행하세요');
  var sh = reportSheet_(ss, true);
  var rows = [];
  for (var p = 0; p < text.length; p += REPORT_CHUNK) {
    rows.push(['~' + text.substr(p, REPORT_CHUNK)]); // 앞의 ~는 수식 오인 방지용
  }
  sh.clear();
  sh.getRange(1, 1, rows.length, 1).setNumberFormat('@').setValues(rows);
  SpreadsheetApp.flush();
  writeLog_(me, 'REPORT_UPLOAD');
  return rows.length + ' chunks, ' + text.length + ' chars';
}

function readOfficers_() {
  try {
    var sh = getSs_().getSheetByName('임원소개');
    if (!sh) return [];
    var rows = sh.getDataRange().getValues();
    var out = [];
    for (var i = 1; i < rows.length; i++) {
      var r = rows[i];
      if (!String(r[1] || '').trim()) continue;
      out.push({ role: String(r[0] || '').trim(), ko: String(r[1] || '').trim(),
        en: String(r[2] || '').trim(), em: String(r[3] || '').trim(),
        ph: String(r[4] || '').trim(), img: String(r[5] || '').replace(/\s+/g, '') });
    }
    return out;
  } catch (e) { return []; }
}

function readPastOfficers_(all) {
  try {
    var sh = getSs_().getSheetByName('임원');
    if (!sh) return [];
    var rows = sh.getDataRange().getValues();
    var out = [];
    for (var i = 1; i < rows.length; i++) {
      var r = rows[i];
      var yr = String(r[0] || '').trim();
      var role = String(r[1] || '').trim();
      if (!yr || !role) continue;
      if (!all && yr === 'FY2027') continue;
      out.push({ yr: yr, role: role, ko: String(r[2] || '').trim(), en: String(r[3] || '').trim() });
    }
    return out;
  } catch (e) { return []; }
}

function renderOfficers_(email) {
  var base = baseUrl_();
  var list = readOfficers_();
  var cards = list.map(function (o) {
    var img = o.img ? '<img src="data:image/jpeg;base64,' + o.img + '" alt="" style="width:84px;height:84px;border-radius:50%;object-fit:cover;flex:none;">' : '';
    var contact = '<p class="muted" style="margin:6px 0 0;word-break:break-all;">' + esc_(o.em) + (o.ph ? '<br>' + esc_(o.ph) : '') + '</p>';
    return '<div class="card"><div style="display:flex;gap:16px;align-items:center;">' + img +
      '<div><span class="eb" style="margin:0 0 6px;">' + esc_(o.role) + '</span>' +
      '<div style="font-size:19px;font-weight:700;">' + esc_(o.ko) + '</div>' +
      '<div class="en">' + esc_(o.en) + '</div>' + contact + '</div></div></div>';
  }).join('');
  var curPanel = '<p class="sub">FY2027 안수집사회 임원 / FY2027 officers</p>' +
    (list.length ? cards : '<p>임원 소개가 아직 준비되지 않았습니다.<br>Officer introductions are not available yet.</p>') +
    (list.length ? '<p style="font-size:11px;color:var(--mut);text-align:center;margin-top:2px;">사진은 파일이 아니라 스프레드시트 안의 데이터로 저장돼 교회 계정으로 로그인한 안수집사회 회원만 볼 수 있고, 주소만 알아서는 못 봅니다. 저장 정보는 이름·직책·연락처·사진뿐이라 민감 정보가 없습니다.</p>' : '');
  var past = readPastOfficers_();
  var roleOrder = { '회장': 1, '부회장': 2, '총무': 3, '회계': 4, '서기': 5, '기획': 6 };
  var byYear = {};
  past.forEach(function (o) { (byYear[o.yr] = byYear[o.yr] || []).push(o); });
  var years = Object.keys(byYear).sort().reverse();
  years = years.filter(function (yr) {
    return byYear[yr].some(function (o) { return !!o.ko; });
  });
  var evByYear = eventsByYear_(readEvents_());
  var cfCards = years.map(function (yr, idx) {
    var rowsHtml = byYear[yr].slice().sort(function (a, b) {
      return (roleOrder[a.role] || 9) - (roleOrder[b.role] || 9);
    }).map(function (o) {
      var nm = o.ko
        ? '<b>' + esc_(o.ko) + '</b>' + (o.en ? ' <span class="en">' + esc_(o.en) + '</span>' : '')
        : '<span class="muted">N/A</span>';
      return '<p style="margin:0;padding:8px 0;border-bottom:1px solid #e3dccb;">' +
        '<span class="eb" style="margin:0 8px 0 0;">' + esc_(o.role) + '</span>' + nm + '</p>';
    }).join('');
    var evs = evByYear[yr] || [];
    var evHtml = evs.length
      ? evs.map(eventRow_).join('')
      : '<p class="muted" style="margin:0;">기록된 행사가 없습니다.<br>No events recorded.</p>';
    var named = byYear[yr].filter(function (o) { return !!o.ko; }).length;
    return '<div class="cfcard" data-i="' + idx + '"><div class="cfscroll">' +
      '<span style="display:inline-block;background:#1b2a4a;color:#fff;font-weight:700;border-radius:8px;padding:5px 13px;font-size:16px;">' + esc_(yr) + '</span>' +
      ' <span class="muted" style="font-size:13px;">임원 ' + named + '명 · 행사 ' + evs.length + '건</span>' +
      rowsHtml +
      '<p style="margin:14px 0 2px;"><b>그 해 행사</b></p>' + evHtml +
      '</div></div>';
  }).join('');
  var pastPanel = '<p class="sub">역대 임원 명단 / Past officers' + (years.length ? ' (' + esc_(years[years.length - 1]) + ' ~ ' + esc_(years[0]) + ')' : '') + '</p>' +
    (years.length
      ? '<p class="muted" style="margin:0 0 10px;">옆으로 밀거나 옆 카드를 눌러 연도를 넘깁니다.<br>Swipe or tap a side card to change the year.</p>' +
        '<div class="cfwrap" id="cfw"><div class="cftrack" id="cft">' + cfCards + '</div></div>' +
        '<div style="display:flex;gap:8px;justify-content:center;margin-top:12px;">' +
        '<button class="sb" id="cfPrev" type="button">← 최근 연도</button>' +
        '<button class="sb" id="cfNext" type="button">옛 연도 →</button></div>'
      : '<p>역대 임원 명단이 아직 준비되지 않았습니다.<br>The past officers list is not available yet.</p>');
  var script = '<script>(function(){' +
    'var bc=document.getElementById("tabC"),bp=document.getElementById("tabP"),pc=document.getElementById("pc"),pp=document.getElementById("pp");' +
    'var cflayout=null;' +
    'function tab(cur){pc.style.display=cur?"":"none";pp.style.display=cur?"none":"";bc.className=cur?"sb on":"sb";bp.className=cur?"sb":"sb on";if(!cur&&cflayout)cflayout();}' +
    'bc.onclick=function(){tab(true);};bp.onclick=function(){tab(false);};' +
    'var track=document.getElementById("cft");' +
    'if(track){var cards=track.children,idx=0,lastSwipe=0;' +
    'function layout(){if(!cards.length||!track.parentNode.offsetWidth)return;var cw=cards[0].offsetWidth+12;var view=track.parentNode.offsetWidth;' +
    'track.style.transform="translateX("+((view-(cw-12))/2-idx*cw)+"px)";' +
    'for(var i=0;i<cards.length;i++){var off=i-idx;cards[i].style.transform=off===0?"rotateY(0) scale(1)":"rotateY("+(off>0?-30:30)+"deg) scale(.9)";' +
    'cards[i].style.opacity=Math.abs(off)>2?.25:1;cards[i].className="cfcard"+(off===0?" on":"");}}' +
    'function set(i){idx=Math.max(0,Math.min(cards.length-1,i));layout();}' +
    'for(var k=0;k<cards.length;k++){(function(n){cards[n].addEventListener("click",function(){if(Date.now()-lastSwipe<400)return;if(n!==idx)set(n);});})(k);}' +
    'document.getElementById("cfPrev").onclick=function(){set(idx-1);};' +
    'document.getElementById("cfNext").onclick=function(){set(idx+1);};' +
    'var w=document.getElementById("cfw"),sx=0,sy=0,on=false;' +
    'w.addEventListener("pointerdown",function(e){sx=e.clientX;sy=e.clientY;on=true;});' +
    'w.addEventListener("pointerup",function(e){if(!on)return;on=false;var dx=e.clientX-sx,dy=e.clientY-sy;' +
    'if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.4){lastSwipe=Date.now();set(idx+(dx<0?1:-1));}});' +
    'w.addEventListener("pointercancel",function(){on=false;});' +
    'window.addEventListener("resize",layout);cflayout=layout;layout();}' +
    '})();</script>';
  var inner = '<style>.sb{border:1px solid #d9d1bc;background:#fff;color:#1b2a4a;border-radius:8px;padding:7px 12px;font-size:14px;cursor:pointer}' +
    '.sb.on{background:#1b2a4a;color:#fff;border-color:#1b2a4a}' +
    '.cfwrap{overflow:hidden;perspective:1200px;padding:4px 0 2px}' +
    '.cftrack{display:flex;gap:12px;transition:transform .5s cubic-bezier(.22,.8,.3,1)}' +
    '.cfcard{flex:0 0 84%;background:#fff;border:1px solid #e7e0cd;border-radius:16px;box-shadow:0 8px 24px rgba(27,42,74,.12);padding:16px;height:min(560px,66vh);overflow:hidden;transition:transform .5s,opacity .5s;cursor:pointer}' +
    '.cfscroll{height:100%;overflow:hidden}' +
    '.cfcard.on .cfscroll{overflow-y:auto}' +
    '.cfcard.on{cursor:default}</style>' +
    '<h1>임원 소개<br><span>Officers</span></h1>' +
    '<p style="margin:0 0 14px"><button class="sb on" id="tabC" type="button">현재 임원 / Current</button> ' +
    '<button class="sb" id="tabP" type="button">역대 임원 / Past</button></p>' +
    '<div id="pc">' + curPanel + '</div>' +
    '<div id="pp" style="display:none">' + pastPanel + '</div>' +
    script +
    '<p class="foot">문의 / Contact: ' + esc_(CONTACT_EMAIL) + '</p>';
  return page_(inner, backBar_(base));
}

function readEvents_() {
  try {
    var sh = getSs_().getSheetByName('행사');
    if (!sh) return [];
    var rows = sh.getDataRange().getValues();
    var out = [];
    for (var i = 1; i < rows.length; i++) {
      var r = rows[i];
      var yr = String(r[0] || '').trim();
      var nm = String(r[2] || '').trim();
      if (!yr || !nm) continue;
      if (!/^FY/i.test(yr)) yr = 'FY' + yr;
      out.push({ yr: yr, mo: String(r[1] || '').trim(), nm: nm,
        who: String(r[3] || '').trim(), place: String(r[4] || '').trim(),
        scale: String(r[5] || '').trim(), budget: String(r[6] || '').trim(),
        retro: String(r[8] || '').trim(), stat: String(r[10] || '').trim() });
    }
    return out;
  } catch (e) { return []; }
}

function eventRow_(ev) {
  var meta = [];
  if (ev.who) meta.push(esc_(ev.who));
  if (ev.place) meta.push(esc_(ev.place));
  if (ev.scale) meta.push(esc_(ev.scale));
  if (ev.budget) meta.push(esc_(ev.budget));
  var chip = ev.mo ? '<span class="eb" style="margin:0 8px 0 0;">' + esc_(ev.mo) + '월</span>' : '';
  var plan = ev.stat === '계획만 확인'
    ? ' <span style="display:inline-block;padding:1px 8px;border-radius:9px;font-size:11.5px;font-weight:700;background:#fef7e0;color:#9a6700;vertical-align:2px;">계획만 확인 (개최 기록 없음)</span>' : '';
  return '<p style="margin:0;padding:9px 0;border-bottom:1px solid #e3dccb;">' + chip + '<b>' + esc_(ev.nm) + '</b>' + plan +
    (meta.length ? '<br><span class="muted" style="font-size:13px;">' + meta.join(' · ') + '</span>' : '') +
    (ev.retro ? '<br><span style="font-size:13px;color:#5B6B85;">' + esc_(ev.retro) + '</span>' : '') + '</p>';
}

function eventsByYear_(evs) {
  var g = {};
  evs.forEach(function (ev) { (g[ev.yr] = g[ev.yr] || []).push(ev); });
  Object.keys(g).forEach(function (yr) {
    g[yr].sort(function (a, b) {
      var ma = parseInt(a.mo, 10), mb = parseInt(b.mo, 10);
      if (isNaN(ma) && isNaN(mb)) return 0;
      if (isNaN(ma)) return 1;
      if (isNaN(mb)) return -1;
      var ka = ma >= 10 ? ma - 12 : ma, kb = mb >= 10 ? mb - 12 : mb;
      return ka - kb;
    });
  });
  return g;
}

function renderEvents_() {
  var base = baseUrl_();
  var evs = readEvents_();
  var g = eventsByYear_(evs);
  var years = Object.keys(g).sort().reverse();
  var sections = years.map(function (yr) {
    var rowsHtml = g[yr].map(eventRow_).join('');
    return '<div class="card"><h2><a target="_top" style="color:inherit;text-decoration:none;" href="' +
      esc_(base ? base + '?page=year&fy=' + yr : '?page=year&fy=' + yr) + '">' + esc_(yr) + '</a>' +
      ' <span style="font-size:14px;color:var(--mut);font-weight:400;">' + g[yr].length + '건</span></h2>' + rowsHtml + '</div>';
  }).join('');
  var inner = '<h1>행사 목록<br><span>Events</span></h1>' +
    '<p class="sub">연도별 안수집사회 행사 기록 / Deacons events by year' + (years.length ? ' (' + esc_(years[years.length - 1]) + ' ~ ' + esc_(years[0]) + ', 총 ' + evs.length + '건)' : '') + '</p>' +
    (evs.length ? sections : '<p>행사 기록이 아직 준비되지 않았습니다.<br>Events are not available yet.</p>') +
    '<p class="foot">문의 / Contact: ' + esc_(CONTACT_EMAIL) + '</p>';
  return page_(inner, backBar_(base));
}

function renderYear_(fy) {
  var base = baseUrl_();
  fy = String(fy || '').trim();
  if (!/^FY\d{4}$/.test(fy)) fy = '';
  var offs = readPastOfficers_(true);
  var evs = readEvents_();
  var years = {};
  offs.forEach(function (o) { years[o.yr] = true; });
  evs.forEach(function (ev) { years[ev.yr] = true; });
  if (!fy || !years[fy]) {
    var ks = Object.keys(years).sort().reverse();
    fy = ks[0] || 'FY2027';
  }
  var roleOrder = { '회장': 1, '부회장': 2, '총무': 3, '회계': 4, '서기': 5, '기획': 6 };
  var myOffs = offs.filter(function (o) { return o.yr === fy; })
    .sort(function (a, b) { return (roleOrder[a.role] || 9) - (roleOrder[b.role] || 9); });
  var named = myOffs.filter(function (o) { return !!o.ko; });
  var offHtml = named.length
    ? myOffs.map(function (o) {
        var nm = o.ko
          ? '<b>' + esc_(o.ko) + '</b>' + (o.en ? ' <span class="en">' + esc_(o.en) + '</span>' : '')
          : '<span class="muted">N/A</span>';
        return '<p style="margin:0;padding:8px 0;border-bottom:1px solid #e3dccb;"><span class="eb" style="margin:0 8px 0 0;">' + esc_(o.role) + '</span>' + nm + '</p>';
      }).join('')
    : '<p class="muted" style="margin:0;">N/A</p>';
  var myEvs = evs.filter(function (ev) { return ev.yr === fy; });
  var g = eventsByYear_(myEvs);
  var evHtml = myEvs.length ? g[fy].map(eventRow_).join('') : '<p class="muted" style="margin:0;">기록된 행사가 없습니다.<br>No events recorded.</p>';
  var inner = '<h1>' + esc_(fy) + ' 연도 상세<br><span>Year in Detail</span></h1>' +
    '<p class="muted" style="margin:0 0 14px;"><a target="_top" href="' + esc_(base ? base + '?page=officers' : '?page=officers') + '">임원 소개</a> · ' +
    '<a target="_top" href="' + esc_(base ? base + '?page=events' : '?page=events') + '">행사 목록</a></p>' +
    '<div class="card"><h2>임원 <span>/ Officers</span></h2>' + offHtml + '</div>' +
    '<div class="card"><h2>행사 <span>/ Events</span></h2>' + evHtml + '</div>' +
    '<p class="foot">문의 / Contact: ' + esc_(CONTACT_EMAIL) + '</p>';
  return page_(inner, backBar_(base));
}

function reportSheet_(ss, create) {
  var sh = ss.getSheetByName('Financial Report') || ss.getSheetByName('Finance Report') || ss.getSheetByName('Report');
  if (!sh && create) sh = ss.insertSheet('Financial Report');
  return sh;
}

function loadReport_() {
  var ss = getSs_();
  var sh = ss && reportSheet_(ss, false);
  if (!sh || sh.getLastRow() < 1) return '';
  return sh.getRange(1, 1, sh.getLastRow(), 1).getValues()
    .map(function (r) { return String(r[0]).slice(1); }).join('');
}

function reportPage_(fromDash) {
  var base = baseUrl_();
  var back = !fromDash ? '' : '<div style="background:#1b2a4a;padding:10px 14px;font-family:sans-serif;font-size:14px">' +
    '<a target="_top" style="color:#fff;text-decoration:none" href="' + esc_(base) + '">&larr; 대시보드 / Dashboard</a></div>';
  var html;
  try {
    html = loadReport_();
    if (!html) {
      return wrap_(page_('<h1>회계 보고서<br><span>Financial Report</span></h1><p>보고서가 아직 준비되지 않았습니다.<br>The report is not available yet.</p>', backBar_(base)));
    }
  } catch (err) {
    console.error('report failed: ' + err);
    return wrap_(page_('<h1>회계 보고서<br><span>Financial Report</span></h1><p>보고서를 불러오지 못했습니다. ' + esc_(CONTACT_EMAIL) + ' 로 알려 주세요.<br>Could not load the report.</p>', backBar_(base)));
  }
  if (/<body[^>]*>/i.test(html)) {
    html = html.replace(/<body[^>]*>/i, function (m) { return m + back; });
  } else {
    html = back + html;
  }
  return HtmlService.createHtmlOutput(html)
    .setTitle('KCPC 안수집사회 회계 보고서')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
