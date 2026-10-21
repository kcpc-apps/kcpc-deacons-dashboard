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
  var out = { target: 94, paid_count: 0, paid_total: 0, as_of: '', pay_link_enabled: false, signup_url: '', signup_count: 0, ticket_url: '' };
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
      } else if (k === 'signup_url' || k === 'ticket_url') {
        out[k] = String(v).trim();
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

var LANG_ = 'ko';
var CURPAGE_ = 'home';
var CURQS_ = '';
var ROLE_EN_ = { '회장': 'President', '부회장': 'Vice President', '총무': 'General Affairs', '회계': 'Treasurer', '서기': 'Secretary', '기획': 'Planning' };
function t_(ko, en) { return LANG_ === 'en' ? en : ko; }
function lq_() { return LANG_ === 'en' ? '&lang=en' : ''; }
function foot_() { return '<p class="foot">' + t_('문의: ', 'Contact: ') + esc_(CONTACT_EMAIL) + '</p>'; }
function role_(r) { return LANG_ === 'en' ? (ROLE_EN_[r] || r) : r; }
function langBar_() {
  var base = baseUrl_();
  function u(l) {
    var qs = '?page=' + CURPAGE_ + CURQS_ + (l === 'en' ? '&lang=en' : '');
    return esc_(base ? base + qs : qs);
  }
  var ko = LANG_ === 'ko' ? '<b>한글</b>' : '<a target="_top" href="' + u('ko') + '">한글</a>';
  var en = LANG_ === 'en' ? '<b>EN</b>' : '<a target="_top" href="' + u('en') + '">EN</a>';
  return '<div style="text-align:right;font-size:13px;color:var(--mut);margin:0 0 12px;">' + ko + ' · ' + en + '</div>';
}

function doGet(e) {
  LANG_ = (e && e.parameter && e.parameter.lang === 'en') ? 'en' : 'ko';
  var email = '';
  try {
    email = String(Session.getActiveUser().getEmail() || '').toLowerCase().trim();
  } catch (err) {}

  var page = (e && e.parameter && e.parameter.page) || 'home';
  CURPAGE_ = page;
  CURQS_ = '';
  if (page === 'year') CURQS_ = '&fy=' + encodeURIComponent((e && e.parameter && e.parameter.fy) || '');
  if ((page === 'report' || page === 'financial-report') && e && e.parameter && e.parameter.from === 'dashboard') CURQS_ = '&from=dashboard';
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
    return reportPage_(!!(e && e.parameter && e.parameter.from === 'dashboard'), email);
  } else if (page === 'members') {
    writeLog_(email, 'MEMBERS_VIEW');
    return wrap_(renderMembers_());
  } else if (page === 'officers') {
    writeLog_(email, 'OFFICERS_VIEW');
    return wrap_(renderOfficers_(email));
  } else if (page === 'events') {
    if (isOfficer_(email)) {
      writeLog_(email, 'EVENTS_VIEW');
      return wrap_(renderEvents_());
    }
    writeLog_(email, 'EVENTS_DENIED');
    return wrap_(renderOfficerOnly_());
  } else if (page === 'year') {
    if (isOfficer_(email)) {
      writeLog_(email, 'YEAR_VIEW');
      return wrap_(renderYear_((e && e.parameter && e.parameter.fy) || ''));
    }
    writeLog_(email, 'YEAR_DENIED');
    return wrap_(renderOfficerOnly_());
  } else if (page === 'resources') {
    if (isOfficer_(email)) {
      writeLog_(email, 'RESOURCES_VIEW');
      return wrap_(renderResources_());
    }
    writeLog_(email, 'RESOURCES_DENIED');
    return wrap_(renderOfficerOnly_());
  } else if (page === 'playbook') {
    if (isOfficer_(email)) {
      writeLog_(email, 'PLAYBOOK_VIEW');
      return wrap_(renderPlaybookFull_());
    }
    writeLog_(email, 'PLAYBOOK_DENIED');
    return wrap_(renderOfficerOnly_());
  } else if (page === 'first30') {
    if (isOfficer_(email)) {
      writeLog_(email, 'FIRST30_VIEW');
      return wrap_(renderFirst30_());
    }
    writeLog_(email, 'FIRST30_DENIED');
    return wrap_(renderOfficerOnly_());
  } else if (page === 'numbers') {
    if (isOfficer_(email)) {
      writeLog_(email, 'NUMBERS_VIEW');
      return wrap_(renderNumbers_());
    }
    writeLog_(email, 'NUMBERS_DENIED');
    return wrap_(renderOfficerOnly_());
  } else if (page === 'handover') {
    if (isOfficer_(email)) {
      writeLog_(email, 'HANDOVER_VIEW');
      return wrap_(renderHandover_());
    }
    writeLog_(email, 'HANDOVER_DENIED');
    return wrap_(renderOfficerOnly_());
  } else if (page === 'fff') {
    if (isOfficer_(email)) {
      writeLog_(email, 'FFF_VIEW');
      return wrap_(renderFFF_());
    }
    writeLog_(email, 'FFF_DENIED');
    return wrap_(renderOfficerOnly_());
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
    .setTitle(t_('KCPC 안수집사회', 'KCPC Ordained Deacons'))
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
  '.topbar{background:var(--ink);padding:10px 14px;font-size:14px;position:sticky;top:0;z-index:60;box-shadow:0 2px 8px rgba(31,53,86,.18);}.topbar a{color:#fff;text-decoration:none;font-weight:600;}' +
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
  return '<div class="topbar"><a target="_top" href="' + esc_(base + (LANG_ === 'en' ? '?lang=en' : '')) + '">' + t_('&larr; 대시보드', '&larr; Dashboard') + '</a></div>';
}

function page_(inner, top) {
  return '<!doctype html><html><head><meta charset="utf-8"><style>' + CSS_ + '</style></head><body>' +
    (top || '') + '<div class="wrap">' + langBar_() + inner + '<p class="org">' + ORG_NAME + '</p><p class="foot" style="margin-top:2px">Deacon.mng@kcpc.org</p></div></body></html>';
}

function renderDenied_(email) {
  var c = esc_(CONTACT_EMAIL);
  var offList = '';
  try {
    offList = readOfficers_().filter(function (o) { return o.em; }).map(function (o) {
      return esc_(o.role) + ' ' + esc_(o.ko) + ' · ' + esc_(o.em);
    }).join('<br>');
  } catch (err) {}
  var isKcpc = email && /@kcpc\.org$/i.test(email);
  var hr = '<hr style="border:none;border-top:1px solid var(--line);margin:28px 0;">';

  var btns = '';
  if (!isKcpc) {
    btns = '<p><a class="btn" target="_blank" rel="noopener noreferrer" href="https://myaccount.google.com/">Switch Google account</a>' +
      '<a class="btn" href="">Try again</a></p>';
  }
  var ko, en;
  if (isKcpc) {
    ko = '<h1>안수집사회 대시보드에 오신 것을 환영합니다</h1>' +
      '<p>교회 계정으로 로그인은 되셨는데, 아직 명단에 등록이 안 된 상태입니다. 임원단에게 문의해 주시면 바로 등록해 드립니다.</p>' +
      (offList ? '<p style="line-height:1.9;">' + offList + '</p>' : '') +
      '<p>그룹 메일: <b>' + c + '</b></p>';
    en = '<h1>Welcome to the Ordained Deacons Dashboard</h1>' +
      '<p>You are signed in with your church account, but your account is not on the list yet. Please contact the officers and we will add you right away.</p>' +
      (offList ? '<p style="line-height:1.9;">' + offList + '</p>' : '') +
      '<p>Group email: <b>' + c + '</b></p>';
  } else {
    ko = '<h1>안수집사회 대시보드에 오신 것을 환영합니다</h1>' +
      '<p>이곳은 KCPC 안수집사님들만 이용하실 수 있는 공간입니다. 교회 계정(kcpc.org)으로 로그인해 주시면 바로 이용하실 수 있습니다. 아래 순서대로 계정을 바꾸어 다시 접속해 주세요.</p>' +
      '<p>교회 계정이 없으신 안수집사님은 먼저 <b>ithelpdesk@kcpc.org</b>로 문의해 교회 계정을 만드신 뒤, 안수집사회(<b>deacon.mng@kcpc.org</b>)로 연락해 주세요. 확인하는 대로 열어 드리겠습니다.</p>' +
      '<p>1. 위 \u2018Switch Google account\u2019를 눌러 교회 계정(kcpc.org)으로 전환하세요.<br>' +
      '2. 이 페이지로 돌아와 \u2018Try again\u2019을 눌러주세요.</p>' +
      '<p>불편을 드려서 죄송합니다.</p>';
    en = '<h1>Welcome to the Ordained Deacons Dashboard</h1>' +
      '<p>This dashboard is for KCPC ordained deacons. Please sign in with your church account (kcpc.org). The steps below show how to switch.</p>' +
      '<p>No church account? Start with <b>ithelpdesk@kcpc.org</b> to get one, then email <b>deacon.mng@kcpc.org</b> and we\u2019ll set up your access.</p>' +
      '<p>1. Tap \u2018Switch Google account\u2019 and switch to your church (kcpc.org) account.<br>' +
      '2. Come back and tap \u2018Try again\u2019.</p>' +
      '<p>Sorry for the inconvenience.</p>';
  }
  return page_((LANG_ === 'en' ? en : ko) + btns);
}
function renderHome_(email) {
  var d = readData_();
  var payBtn = d.pay_link_enabled
    ? '<a class="btn" target="_blank" rel="noopener noreferrer" href="' + esc_(PAY_URL) + '">' + t_('회비 납부하기', 'Pay Dues') + '</a>'
    : '<span class="btn off">' + t_('납부 안내는 곧 열립니다', 'Payment opens soon') + '</span>';
  var asOf = d.as_of ? (LANG_ === 'en' ? ' · as of ' + esc_(d.as_of) : ' · ' + esc_(d.as_of) + ' 기준') : '';
  var base = baseUrl_();
  var reportUrl = (base ? base + '?page=financial-report&from=dashboard' : '?page=financial-report&from=dashboard') + lq_();
  var duesCard =
    '<div class="card"><h2>' + t_('FY2027 회비 현황', 'FY2027 Dues') + '</h2>' +
    '<div class="row"><div><div class="big">' + d.paid_count + '<small>' + t_(' 명 납부', ' paid') + '</small></div></div>' +
    '<div><div class="big">' + money_(d.paid_total) + '<small>' + t_(' 총액', ' total') + '</small></div></div></div>' +
    '<p class="muted">' + t_('연회비 1인 $130', '$130 per person') + asOf + '</p>' + payBtn + '</div>';
  var signupCard = (d.signup_url && /^https:\/\//.test(d.signup_url))
    ? '<div class="card"><h2>' + t_('부흥회 봉사 신청', 'Revival Volunteers') + '</h2>' +
      '<p class="muted" style="margin:0 0 4px">' + t_('10/15(목) ~ 10/17(토) 교통 봉사자 신청', 'Traffic volunteers, Oct 15 (Thu) to 17 (Sat)') + '</p>' +
      '<div class="big" style="margin-top:8px">' + d.signup_count + '<small>' + t_(' 건 신청', ' sign-ups') + '</small></div>' +
      '<a class="btn" target="_blank" rel="noopener noreferrer" href="' + esc_(d.signup_url) + '">' + t_('봉사 신청하기', 'Sign Up') + '</a></div>'
    : '';
  var ticketCard = (d.ticket_url && /^https:\/\//.test(d.ticket_url))
    ? '<div class="card"><h2>' + t_('이벤트 티켓', 'Event Tickets') + '</h2>' +
      '<p class="muted" style="margin:0 0 4px">' + t_('다가오는 행사 티켓을 구매하세요', 'Buy tickets for upcoming events') + '</p>' +
      '<a class="btn" target="_blank" rel="noopener noreferrer" href="' + esc_(d.ticket_url) + '">' + t_('티켓 구매하기', 'Buy Tickets') + '</a></div>'
    : '';
  var reportCard =
    '<div class="card"><h2>' + t_('회계 보고서', 'Financial Report') + '</h2>' +
    '<p class="muted" style="margin:0 0 4px">' + t_('FY2023 ~ FY2026 수입, 지출, 이월금', 'Income, expenses and balance, FY2023 to FY2026') + '</p>' +
    '<a class="btn" target="_top" href="' + esc_(reportUrl) + '">' + t_('보고서 보기', 'View Financial Report') + '</a></div>';
  var membersCard =
    '<div class="card"><h2>' + t_('회원 명단', 'Members') + '</h2>' +
    '<p class="muted" style="margin:0 0 4px">' + t_('안수집사회 회원 이름과 교회 이메일', 'Member names and church email') + '</p>' +
    '<a class="btn" target="_top" href="' + esc_((base ? base + '?page=members' : '?page=members') + lq_()) + '">' + t_('명단 보기', 'View Members') + '</a></div>';
  var officersCard =
    '<div class="card"><h2>' + t_('임원 소개', 'Officers') + '</h2>' +
    '<p class="muted" style="margin:0 0 4px">' + t_('현재 임원과 역대 임원', 'Current and past officers') + '</p>' +
    '<a class="btn" target="_top" href="' + esc_((base ? base + '?page=officers' : '?page=officers') + lq_()) + '">' + t_('임원 소개 보기', 'View Officers') + '</a></div>';
  var handoverCard = isOfficer_(email)
    ? '<div class="card"><h2>' + t_('임원용 자료', 'Officer Resources') + '</h2>' +
      '<p class="muted" style="margin:0 0 4px">' + t_('임원을 위한 자료 모음 (임원 전용)', 'Resources for officers (officers only)') + '</p>' +
      '<a class="btn" target="_top" href="' + esc_((base ? base + '?page=resources' : '?page=resources') + lq_()) + '">' + t_('자료 보기', 'View Resources') + '</a></div>'
    : '';
  var fffCard = isOfficer_(email)
    ? '<div class="card"><h2>Fall Family Festival (FFF)</h2>' +
      '<p class="muted" style="margin:0 0 4px">' + t_('10월 31일 (토) · 안전 관리 지원', 'Sat, Oct 31 · Security support') + ' · <span id="kcpcDday"></span></p>' +
      '<a class="btn" target="_top" href="' + esc_((base ? base + '?page=fff' : '?page=fff') + lq_()) + '">' + t_('준비 자료 보기', 'View Prep Brief') + '</a></div>' +
      '<script>(function(){var t=new Date(2026,9,31),n=new Date();t.setHours(0,0,0,0);n.setHours(0,0,0,0);var d=Math.round((t-n)/864e5);var el=document.getElementById("kcpcDday");if(el&&d>=0)el.textContent="D-"+d;})();</scr' + 'ipt>'
    : '';
  var secHead = function (ko, en, first) {
    return '<p style="margin:' + (first ? '2px' : '22px') + ' 2px 10px;font-size:17px;font-weight:800;color:#1b2a4a;">' + t_(ko, en) + '</p>';
  };
  var evCards = fffCard + signupCard + ticketCard;
  var sec1 = evCards ? secHead('준비 중인 행사', 'Events in Preparation', true) + evCards : '';
  var sec2 = secHead('현재 안수집사회 모습', 'Our Association Today', !sec1) +
    duesCard + reportCard + membersCard + officersCard + handoverCard;
  return page_(
    '<span class="eb">FY2027 ORDAINED DEACONS</span>' +
    '<h1>' + t_('안수집사회 대시보드', 'Ordained Deacons Dashboard') + '</h1>' +
    '<p class="sub">' + t_('로그인 계정: ', 'Logged in as ') + esc_(email) + '</p>' +
    sec1 +
    sec2);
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
      : '<span class="muted">' + t_('개인 메일 사용', 'Uses personal email') + '</span>';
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
    'cnt.textContent=n+"' + t_(' 명', ' members') + '";}' +
    'var dir={};function sort(k,l){var d=dir[k]===1?-1:1;dir[k]=d;rows.sort(function(a,b){var x=a.getAttribute("data-"+k),y=b.getAttribute("data-"+k);' +
    'if(!x&&y)return 1;if(x&&!y)return -1;return x.localeCompare(y,l);});if(d===-1)rows.reverse();' +
    'rows.forEach(function(r){tb.appendChild(r);});' +
    'document.getElementById("sk").className=k==="ko"?"sb on":"sb";document.getElementById("se").className=k==="en"?"sb on":"sb";document.getElementById("sm").className=k==="em"?"sb on":"sb";}' +
    'q.oninput=show;document.getElementById("sk").onclick=function(){sort("ko","ko");};' +
    'document.getElementById("se").onclick=function(){sort("en","en");};' +
    'document.getElementById("sm").onclick=function(){sort("em","en");};})();</script>';
  var inner = '<style>.sb{border:1px solid #d9d1bc;background:#fff;color:#1b2a4a;border-radius:8px;padding:7px 12px;font-size:14px;cursor:pointer}' +
    '.sb.on{background:#1b2a4a;color:#fff;border-color:#1b2a4a}#q{width:100%;box-sizing:border-box;padding:11px;font-size:16px;border:1px solid #d9d1bc;border-radius:10px;margin:0 0 10px}</style>' +
    '<h1>' + t_('회원 명단', 'Members') + '</h1>' +
    '<p class="sub" id="cnt">' + rows.length + t_(' 명', ' members') + '</p>' +
    '<p class="muted" style="margin:0 0 14px">' + t_('교회 내부용입니다. 외부 공유를 금지합니다.', 'For church internal use only. Do not share outside.') + '</p>' +
    (rows.length
      ? '<input id="q" type="search" placeholder="' + t_('이름·초성·이메일 검색 (예: ㅊㅎㅇ)', 'Search by name, initials, or email') + '" autocomplete="off">' +
        '<p style="margin:0 0 12px"><button class="sb on" id="sk" type="button">' + t_('가나다순', 'Korean Order') + '</button> ' +
        '<button class="sb" id="se" type="button">' + t_('ABC순', 'A-Z Order') + '</button> ' +
        '<button class="sb" id="sm" type="button">' + t_('이메일순', 'Email Order') + '</button></p>' +
        '<div class="card" style="padding:8px 12px"><table style="width:100%;border-collapse:collapse"><tbody id="tb">' + body + '</tbody></table></div>' + script
      : '<p>' + t_('명단이 아직 준비되지 않았습니다.', 'The member list is not available yet.') + '</p>') +
    '<p style="font-size:11px;color:var(--mut);text-align:center;margin-top:14px;">' + t_('사진은 파일이 아니라 스프레드시트 안의 데이터로 저장돼, 교회 계정으로 로그인한 안수집사회 회원만 볼 수 있고, 주소만 알아서는 못 봅니다. 저장 정보는 이름·연락처·사진뿐이라 민감 정보가 없습니다.', 'Photos are stored as data inside the spreadsheet, not as files, so only deacons signed in with a church account can see them; knowing the address is not enough. Stored information is limited to name, contact details, and photo.') + '</p>';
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
    '<h1>' + t_('보고서 업로드', 'Upload Report') + '</h1>' +
    '<p>' + t_('회계 보고서 HTML 파일을 선택하세요.', 'Choose the report HTML file.') + '</p>' +
    '<p><input type="file" id="f" accept=".html,text/html"></p>' +
    '<p><button id="b" style="padding:10px 16px;font-size:16px">' + t_('업로드', 'Upload') + '</button></p>' +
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
    var nmMain = LANG_ === 'en' && o.en ? o.en : o.ko;
    var nmSub = LANG_ === 'en' && o.en ? o.ko : o.en;
    return '<div class="card"><div style="display:flex;gap:16px;align-items:center;">' + img +
      '<div><span class="eb" style="margin:0 0 6px;">' + esc_(role_(o.role)) + '</span>' +
      '<div style="font-size:19px;font-weight:700;">' + esc_(nmMain) + '</div>' +
      (nmSub ? '<div class="en">' + esc_(nmSub) + '</div>' : '') + contact + '</div></div></div>';
  }).join('');
  var curPanel = '<p class="sub">' + t_('FY2027 안수집사회 임원', 'FY2027 Officers') + '</p>' +
    (list.length ? cards : '<p>' + t_('임원 소개가 아직 준비되지 않았습니다.', 'Officer introductions are not available yet.') + '</p>') +
    (list.length ? '<p style="font-size:11px;color:var(--mut);text-align:center;margin-top:2px;">' + t_('사진은 파일이 아니라 스프레드시트 안의 데이터로 저장돼, 교회 계정으로 로그인한 안수집사회 회원만 볼 수 있고, 주소만 알아서는 못 봅니다. 저장 정보는 이름·연락처·사진뿐이라 민감 정보가 없습니다.', 'Photos are stored as data inside the spreadsheet, not as files, so only deacons signed in with a church account can see them; knowing the address is not enough. Stored information is limited to name, contact details, and photo.') + '</p>' : '');
  var past = readPastOfficers_();
  var roleOrder = { '회장': 1, '부회장': 2, '총무': 3, '회계': 4, '서기': 5, '기획': 6 };
  var byYear = {};
  past.forEach(function (o) { (byYear[o.yr] = byYear[o.yr] || []).push(o); });
  var years = Object.keys(byYear).sort().reverse();
  years = years.filter(function (yr) {
    return byYear[yr].some(function (o) { return !!o.ko; });
  });
  var cfCards = years.map(function (yr, idx) {
    var rowsHtml = byYear[yr].slice().sort(function (a, b) {
      return (roleOrder[a.role] || 9) - (roleOrder[b.role] || 9);
    }).map(function (o) {
      var nm = o.ko
        ? '<b>' + esc_(o.ko) + '</b>' + (o.en ? ' <span class="en">' + esc_(o.en) + '</span>' : '')
        : '<span class="muted">N/A</span>';
      return '<p style="margin:0;padding:8px 0;border-bottom:1px solid #e3dccb;">' +
        '<span class="eb" style="margin:0 8px 0 0;">' + esc_(role_(o.role)) + '</span>' + nm + '</p>';
    }).join('');
    var named = byYear[yr].filter(function (o) { return !!o.ko; }).length;
    return '<div class="cfcard" data-i="' + idx + '"><div class="cfscroll">' +
      '<span style="display:inline-block;background:#1b2a4a;color:#fff;font-weight:700;border-radius:8px;padding:5px 13px;font-size:16px;">' + esc_(yr) + '</span>' +
      ' <span class="muted" style="font-size:13px;">' + (LANG_ === 'en' ? named + ' officers' : '임원 ' + named + '명') + '</span>' +
      rowsHtml +
      '</div></div>';
  }).join('');
  var pastPanel = '<p class="sub">' + t_('역대 임원 명단', 'Past Officers') + (years.length ? ' (' + esc_(years[years.length - 1]) + ' ~ ' + esc_(years[0]) + ')' : '') + '</p>' +
    (years.length
      ? '<p class="muted" style="margin:0 0 10px;">' + t_('옆으로 밀거나 옆 카드를 눌러 연도를 넘깁니다.', 'Swipe or tap a side card to change the year.') + '</p>' +
        '<div class="cfwrap" id="cfw"><div class="cftrack" id="cft">' + cfCards + '</div></div>' +
        '<div style="display:flex;gap:8px;justify-content:center;margin-top:12px;">' +
        '<button class="sb" id="cfPrev" type="button">' + t_('← 최근 연도', '← Newer') + '</button>' +
        '<button class="sb" id="cfNext" type="button">' + t_('옛 연도 →', 'Older →') + '</button></div>'
      : '<p>' + t_('역대 임원 명단이 아직 준비되지 않았습니다.', 'The past officers list is not available yet.') + '</p>');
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
    '<h1>' + t_('임원 소개', 'Officers') + '</h1>' +
    '<p style="margin:0 0 14px"><button class="sb on" id="tabC" type="button">' + t_('현재 임원', 'Current') + '</button> ' +
    '<button class="sb" id="tabP" type="button">' + t_('역대 임원', 'Past') + '</button></p>' +
    '<div id="pc">' + curPanel + '</div>' +
    '<div id="pp" style="display:none">' + pastPanel + '</div>' +
    script;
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
  var MON_ = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var mo = ev.mo ? (LANG_ === 'en' ? (MON_[parseInt(ev.mo, 10)] || ev.mo) : esc_(ev.mo) + '\uC6D4') : '\u2014';
  var plan = ev.stat === '\uACC4\uD68D\uB9CC \uD655\uC778'
    ? ' <span style="display:inline-block;padding:1px 8px;border-radius:9px;font-size:11.5px;font-weight:700;background:#fef7e0;color:#9a6700;vertical-align:2px;">' + t_('\uACC4\uD68D\uB9CC \uD655\uC778 (\uAC1C\uCD5C \uAE30\uB85D \uC5C6\uC74C)', 'Planned only (no record it was held)') + '</span>' : '';
  var sub = '';
  if (ev.retro) sub += '<span style="display:block;font-size:12.5px;color:#5B6B85;margin-top:2px;">' + esc_(ev.retro) + '</span>';
  var sb = [];
  if (ev.scale) sb.push(esc_(ev.scale));
  if (ev.budget) sb.push(esc_(ev.budget));
  if (sb.length) sub += '<span style="display:block;font-size:12.5px;color:var(--mut);margin-top:2px;">' + sb.join(' \u00B7 ') + '</span>';
  var TD_ = 'padding:6px 8px;border-bottom:1px solid #edf1f8;vertical-align:top;';
  return '<tr><td style="' + TD_ + 'font-weight:700;color:#31456e;white-space:nowrap;">' + mo + '</td>' +
    '<td style="' + TD_ + '"><b>' + esc_(ev.nm) + '</b>' + plan + sub + '</td>' +
    '<td style="' + TD_ + '">' + (ev.place ? esc_(ev.place) : '\u2014') + '</td>' +
    '<td style="' + TD_ + '">' + (ev.who ? esc_(ev.who) : '\u2014') + '</td></tr>';
}
function eventTable_(rowsHtml) {
  var TH_ = 'text-align:left;padding:6px 8px;border-bottom:2px solid #dbe3f2;';
  return '<div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:13.5px;min-width:430px;">' +
    '<tr><th style="' + TH_ + '">' + t_('\uC6D4', 'Month') + '</th><th style="' + TH_ + '">' + t_('\uD589\uC0AC', 'Event') + '</th><th style="' + TH_ + '">' + t_('\uC7A5\uC18C', 'Place') + '</th><th style="' + TH_ + '">' + t_('\uB2F4\uB2F9', 'Lead') + '</th></tr>' + rowsHtml + '</table></div>';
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
    var rowsHtml = eventTable_(g[yr].map(eventRow_).join(''));
    return '<div class="card"><h2><a target="_top" style="color:inherit;text-decoration:none;" href="' +
      esc_((base ? base + '?page=year&fy=' + yr : '?page=year&fy=' + yr) + lq_()) + '">' + esc_(yr) + '</a>' +
      ' <span style="font-size:14px;color:var(--mut);font-weight:400;">' + g[yr].length + t_('건', ' events') + '</span></h2>' + rowsHtml + '</div>';
  }).join('');
  var inner = '<h1>' + t_('행사 목록', 'Events') + '</h1>' +
    '<p class="sub">' + t_('연도별 안수집사회 행사 기록', 'Deacons events by year') + (years.length ? ' (' + esc_(years[years.length - 1]) + ' ~ ' + esc_(years[0]) + t_(', 총 ', ', ') + evs.length + t_('건)', ' total)') : '') + '</p>' +
    (evs.length ? sections : '<p>' + t_('행사 기록이 아직 준비되지 않았습니다.', 'Events are not available yet.') + '</p>');
  return page_(inner, backBar_(base));
}

function renderYear_(fy) {
  var base = baseUrl_();
  fy = String(fy || '').trim();
  var fyGiven = fy !== '';
  if (/^\d{4}$/.test(fy)) fy = 'FY' + fy;
  if (!/^FY\d{4}$/.test(fy)) fy = '';
  var offs = readPastOfficers_(true);
  var evs = readEvents_();
  var years = {};
  offs.forEach(function (o) { years[o.yr] = true; });
  evs.forEach(function (ev) { years[ev.yr] = true; });
  if (!fy || !years[fy]) {
    if (fyGiven) {
      return page_('<h1>' + t_('해당 연도 자료가 없습니다', 'No records for that year') + '</h1><p>' + t_('주소의 연도를 확인해 주세요. 역대 행사는 행사 목록에서 연도별로 보실 수 있습니다.', 'Please check the year in the address. Past events are listed by year on the events page.') + '</p>', backBar_(base));
    }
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
        return '<p style="margin:0;padding:8px 0;border-bottom:1px solid #e3dccb;"><span class="eb" style="margin:0 8px 0 0;">' + esc_(role_(o.role)) + '</span>' + nm + '</p>';
      }).join('')
    : '<p class="muted" style="margin:0;">N/A</p>';
  var myEvs = evs.filter(function (ev) { return ev.yr === fy; });
  var g = eventsByYear_(myEvs);
  var evHtml = myEvs.length ? eventTable_(g[fy].map(eventRow_).join('')) : '<p class="muted" style="margin:0;">' + t_('기록된 행사가 없습니다.', 'No events recorded.') + '</p>';
  var inner = '<h1>' + esc_(fy) + t_(' 연도 상세', ' Year in Detail') + '</h1>' +
    '<p class="muted" style="margin:0 0 14px;"><a target="_top" href="' + esc_((base ? base + '?page=officers' : '?page=officers') + lq_()) + '">' + t_('임원 소개', 'Officers') + '</a> · ' +
    '<a target="_top" href="' + esc_((base ? base + '?page=events' : '?page=events') + lq_()) + '">' + t_('행사 목록', 'Events') + '</a></p>' +
    '<div class="card"><h2>' + t_('임원', 'Officers') + '</h2>' + offHtml + '</div>' +
    '<div class="card"><h2>' + t_('행사', 'Events') + '</h2>' + evHtml + '</div>';
  return page_(inner, backBar_(base));
}

function isOfficer_(email) {
  if (!email) return false;
  if (email === ADMIN_EMAIL.toLowerCase()) return true;
  return readOfficers_().some(function (o) {
    return String(o.em || '').toLowerCase().trim() === email;
  });
}

function renderOfficerOnly_() {
  var base = baseUrl_();
  var inner = '<h1>' + t_('임원 전용 자료', 'Officers Only') + '</h1>' +
    '<p>' + t_('이 자료는 현 임원만 보실 수 있습니다.', 'This page is available to current officers only.') + '</p>' +
    '<p class="muted">' + t_('문의: ', 'Contact: ') + esc_(CONTACT_EMAIL) + '</p>';
  return page_(inner, backBar_(base));
}

function handoverData_() {
  return [
    { role: '회장', core: '본회를 대표하며 본회의 제반 업무를 관장한다 (회칙 제8조)',
      annual: ['9월: 정기총회 — 전임 회장이 사회를 보고 결산보고 확인과 차기 회장 선출을 진행한다. 신임 회장은 총회 직후 임원 구성(부회장·총무·서기·회계 임명)에 들어간다',
        '10월: 임시총회(회계년도 첫 월례회)에서 신년도 사업계획과 회비·예산(안) 확정을 주재한다. 첫 임원회 소집',
        '1월: 정기모임 + 당회와의 만찬회(안수집사회가 초대) 주관 — 담임목사 권면/질의응답 포함',
        '5-6월: 당회 만찬회(당회가 초대) 참석 조율, 정기모임 + 신임 안수집사 환영식',
        '7-8월: 정기총회·영성수련회 준비 총괄, 차기 회장 후보 추천 절차 준비 (후보 사전 의사 확인, 선출 방식 점검)',
        '수시: 회칙 개정 필요 시 총회에 발의'],
      regular: ['임원회 소집 및 주재, 개회 기도', '회원 대상 이메일 공지 전담', '주요 지출 전 회원 전체 카톡으로 사전 공지하고 동의를 구하는 절차 진행', '교역자·장로 섭외와 연락 (수련회 강사, 만찬회 권면 목사, 당회 연락 창구와의 일정 조율)', '교회 행사 시 안수집사회 대표 참석 및 당회 보고/공유'],
      pass: ['회칙 파일 (전임에게 전달받아 임원진에게 공유한 실례가 있다)', '임원단 공유 드라이브 폴더(안수집사회장단) 접근과 전년도 운영 계획·회의록 위치', '당회/교역자 측 연락 창구 명단 (이름·역할 기준, 연락처 자체는 대면 인계)', '진행 중이거나 미결인 현안 목록 (정해진 양식은 없음)'],
      src: '회칙 / FY2027 임원 회의록 (2026-09-21) / FY2025·FY2026 임원 회의록' },
    { role: '부회장', core: '회장을 보좌하며 회장 유고 시 그 직무를 대행한다 (회칙 제8조)',
      annual: ['연 단위로 부회장에게 배정된 고유 업무는 회의록에서 확인되지 않는다 (회칙상 역할은 회장 보좌와 유고 시 직무 대행이다)', 'FY2021에는 부회장이 공석이었고, FY2022 임시총회에서 부회장 대행 관련 규정을 다룬 기록이 있다'],
      regular: ['임원회 폐회 기도 담당이 반복적으로 확인된다 (관행으로 보이며 명문화된 규정은 아니다)', '그 외 정기 업무는 회의록에 별도로 기록돼 있지 않다'],
      pass: ['부회장 고유의 문서·계정·담당표는 회의록에 등장하지 않는다. 실제 실무 범위는 관계자 확인이 필요하다'],
      src: '회칙 / FY2025 임원회의록 (14차) / FY2026 임원 회의록 (1차)' },
    { role: '총무', core: '각종 회의에서 의결된 사항을 시행한다 (회칙 제8조). 실제로는 행사 실무와 회원 공지의 실행 창구다',
      annual: ['10-11월: 교회 대형 행사(기공식 등) 현장 실무 — 표지판·안내 지도 제작, 안내 요원 배치', '1월: 정기모임 + 당회 연찬회 준비 담당', '4-6월: 하이킹 등 친교 행사 담당, 피크닉/신임 안수집사 환영식 실무', '수시: 교회 행사 봉사 담당자 배정 (주차장 현장 안내 봉사 등)'],
      regular: ['카톡 단체 공지 전담 (이메일 공지는 회장)', '임원회 의결 사항의 실행 점검과 행사 준비물·담당 배정표 관리', '토요새벽 대표기도자 리마인더 연락 분담 (임원단 공동 분담)'],
      pass: ['단체 카톡방 운영 권한과 회원 공지 방식', '행사별 준비물 목록·담당 배정 자료, 표지판 등 제작 파일', '교회 시설 예약 창구와 절차 (모임 장소 예약, AV 요청 방식)'],
      src: '회칙 / FY2025·FY2026 임원 회의록 / FY26 사역·연락담당 자료' },
    { role: '서기', core: '회의록을 작성하고 회의 결과를 보고한다 (회칙 제8조)',
      annual: ['9월: 정기총회 회의록 작성 — 결산보고와 회장 선출 결과를 기록', '9월: 영성수련회 일정 초안 작성에 참여', '연중: 정기모임(연 4회)·임원회 회의록 작성과 보관'],
      regular: ['모든 회의(임원회/정기모임/총회) 회의록 작성', '정기모임 순서지 제작', '행사 참석 여부 명단 작성·관리', '회원 출석 관련 접수 창구 (월례회 불참 사전 통보는 서기에게 — 회칙 제6조)'],
      pass: ['회의록 파일 아카이브 전체 (임원단 공유 드라이브의 회의록 폴더)', '순서지 양식과 샘플 파일', '참석/출석 명단 양식'],
      src: '회칙 / FY2025·FY2026 임원 회의록 / 정기모임(총회) 회의록 (2026-9-11)' },
    { role: '회계', core: '재정을 관리한다 (회칙 제8조). 회비 징수, 지출 집행, 정기 보고, 잔액 인계까지가 실제 업무 범위다',
      annual: ['9-10월: 전임 회계에게서 잔금 인수인계 — 수표 또는 Zelle로 이관하고 장부에 기록하는 것이 반복된 실례다', '10-11월: 연간 예산안 준비와 임시총회의 회비·예산(안) 확정 지원', '10월: 연회비 납부 공지 — 가능한 한 빨리 전체 카톡에 공지', '9월: 정기총회에서 결산보고(수입/지출/잔액)와 회비 납부 방법 안내', '연중: 선교·구제 지원금, 경조사비 등 의결된 지출 집행. 예산 원칙은 최소 금액(약 $500)만 이월하고 회비는 사역에 적극 사용'],
      regular: ['정기모임마다 회계보고 (수입/지출/잔고와 회비 납부자 현황)', '회비 납부 현황 관리 (납부자 명단 유지, 미납 시 안내)', '행사별 소액 지출 정산 (토요새벽 모임비, 행사 준비물 등)'],
      pass: ['회계 장부 파일 (다년도 누적 장부 — FY2027 회계내역 파일에 2018년 기록부터 누적)', '은행 계좌와 체크북 (계좌 정보 자체는 대면 인계)', '잔금 전액 (총회 전후 이관)', '회비 납부 채널 운영 상태 (Zelle/Venmo/현금·수표 — 세부 계정은 대면 인계)', '전년도 이월금 내역과 미납 회비 현황'],
      src: '회칙 / 정기모임·정기총회 회계보고 / FY2027 안수집사회 회계내역 / FY2025·FY2026 임원 회의록' },
    { role: '기획', core: '회칙에 없는 운영상 직책으로 FY2025-FY2026에만 운영됐고 FY2027에는 없다. 주요 행사의 기획과 프로그램 준비를 맡았다',
      annual: ['10월: Fall Family Festival 기획·준비 확인과 참여 독려', '1-2월/9월: 영성수련회 기획 (장소 섭외·문의, 프로그램 초안)', '4-6월: 전교인 걷기대회·피크닉 등 행사 기획안 작성과 진행'],
      regular: ['행사 기획안 문서 작성·보관 (수련회 기획안, 걷기대회 기획안 등)', '행사 프로그램 자료 준비 (수련회 PPT/찬양곡 준비 등)'],
      pass: ['행사 기획안 파일 일체와 행사 회고 자료', '행사 장소·업체 창구 명단 (장소명 수준)'],
      src: 'FY2025·FY2026 임원 회의록 / FY26 사역 자료 / 행사 기획안 파일' }
  ];
}


function renderHandover_() {
  var base = baseUrl_();
  function list(title, items) {
    return '<p style="margin:12px 0 2px;"><b>' + title + '</b></p>' +
      items.map(function (t) { return '<p style="margin:0;padding:5px 0 5px 14px;text-indent:-14px;font-size:14.5px;">· ' + esc_(t) + '</p>'; }).join('');
  }
  var cards = handoverData_().map(function (r) {
    return '<div class="card"><h2>' + esc_(role_(r.role)) + '</h2>' +
      '<p style="margin:0 0 4px;">' + esc_(r.core) + '</p>' +
      list(t_('연간 주요 업무', 'Main Annual Duties'), r.annual) + list(t_('정기 업무', 'Regular Duties'), r.regular) + list(t_('인수인계 시 넘길 것', 'What to Hand Over'), r.pass) +
      '<p class="muted" style="margin:10px 0 0;font-size:12.5px;">' + t_('주요 출처: ', 'Key sources: ') + esc_(r.src) + '</p></div>';
  }).join('');
  var common = '<div class="card"><h2>' + t_('공통 인수인계', 'Common Handover') + '</h2>' +
    ['임원단 공유 드라이브 폴더(안수집사회장단): 운영 계획, 회의록, 회계 파일의 실제 보관처 — 임원 교체 시 접근이 이어져야 한다',
     '교회 이메일 사용 권장: 사역에는 교회 이메일을 쓰도록 권장된 기록이 있다 (전임자의 사역 이메일을 후임자가 이어받을 수 있기 때문)',
     '회원 명단 파일: 연도별 명단 파일이 드라이브에 별도로 유지된다',
     '자료 메모: 회계·서기·회장은 자료가 풍부하고 총무·기획은 보통, 부회장은 회의록 기록이 적어 관계자 확인이 필요하다'].map(function (t) {
      return '<p style="margin:0;padding:5px 0 5px 14px;text-indent:-14px;font-size:14.5px;">· ' + esc_(t) + '</p>';
    }).join('') + '</div>';
  var inner = '<h1>' + t_('직책별 인수인계', 'Handover by Role') + '</h1>' +
    '<p class="sub">' + t_('회칙과 지난 회의록·운영 계획에서 확인된 내용만 정리했습니다', 'Compiled only from the bylaws, past minutes, and operating plans') + '</p>' +
    cards + common;
  return page_(inner, backBar_(base));
}


// ─── 지금 준비 중인 행사: FFF 준비 자료 (임원 전용) ───
function renderFFF_() {
  var base = baseUrl_();
  function li(t) { return '<p style="margin:0;padding:5px 0 5px 14px;text-indent:-14px;font-size:14.5px;">· ' + t + '</p>'; }
  function chip(t) { return '<span style="display:inline-block;background:#E8F2FF;color:#2F6FCE;font-size:12.5px;font-weight:700;padding:4px 11px;border-radius:999px;margin:0 4px 6px 0;">' + t + '</span>'; }
  var secRows = [
    ['1', t_('정문 체크인 (좌·우)', 'Main entrance check-in (L/R)'), '4', t_('체크인 확인, 전원 보안 게이트로 입장 안내', 'Verify check-in; guide everyone through the security gate')],
    ['1', t_('Kiss & Ride 입구 게이트', 'Kiss & Ride entrance gate'), '2', t_('체크인 확인, 입장 안내', 'Verify check-in; guide entry')],
    ['1', t_('기도실 입구', 'Prayer room entry'), '1', t_('출입 통제, 쓰레기 카트 이동 통제', 'No entry; control trash cart traffic')],
    ['1', t_('MPR 사복 감시', 'MPR undercover surveillance'), '2', t_('인파 속 수상한 사람 감시', 'Watch for suspicious people in the crowd')],
    ['1', t_('MPR 뒷복도 문', 'MPR back hallway door'), '1', t_('출입 통제, 회색지대 순찰', 'No entry; patrol gray areas')],
    ['2', t_('CCPC 입구', 'CCPC entrance'), '2', t_('출입 통제, 수상한 사람 감시', 'No entry; watch for suspicious people')],
    ['2', t_('SENT 학교 문', 'SENT school door'), '2', t_('출입 통제, 감시', 'No entry; surveillance')],
    ['2', t_('CCPC MPR·화장실 복도', 'CCPC MPR·restroom hallway'), '1', t_('감시, 회색지대 순찰', 'Surveillance; patrol gray areas')],
    ['2', t_('Promiseland·AWANA 복도', 'Promiseland·AWANA hallway'), '1', t_('출입 통제, 순찰', 'No entry; patrol')],
    ['2', t_('Grace Chapel 복도', 'Grace Chapel hallway'), '2', t_('감시', 'Surveillance')],
    ['2', t_('Word Chalet 뒷화장실 복도', 'Word Chalet back restroom hallway'), '1', t_('감시', 'Surveillance')]
  ];
  var table = '<div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:13.5px;min-width:430px;">' +
    '<tr><th style="text-align:left;padding:6px 8px;border-bottom:2px solid #dbe3f2;">' + t_('층', 'Floor') + '</th><th style="text-align:left;padding:6px 8px;border-bottom:2px solid #dbe3f2;">' + t_('위치', 'Location') + '</th><th style="text-align:left;padding:6px 8px;border-bottom:2px solid #dbe3f2;">' + t_('인원', 'People') + '</th><th style="text-align:left;padding:6px 8px;border-bottom:2px solid #dbe3f2;">' + t_('역할', 'Role') + '</th></tr>';
  secRows.forEach(function (r) {
    table += '<tr><td style="padding:6px 8px;border-bottom:1px solid #edf1f8;">' + r[0] + t_('층', 'F') + '</td><td style="padding:6px 8px;border-bottom:1px solid #edf1f8;">' + r[1] + '</td><td style="padding:6px 8px;border-bottom:1px solid #edf1f8;">' + r[2] + '</td><td style="padding:6px 8px;border-bottom:1px solid #edf1f8;">' + r[3] + '</td></tr>';
  });
  table += '</table></div>';
  var checks = [
    t_('FFF 총괄 담당 확정 (임원 회의 결정)', 'Name the FFF lead (officers decision)'),
    t_('봉사자 모집 공지와 신청 폼 열기 — 목표 보안 19명 + 청소 18명', 'Open volunteer recruiting and the sign-up form - target: 19 security + 18 cleaning'),
    t_('작년 보안 배치표를 올해 건물·행사 구성에 맞게 갱신', "Update last year's security assignment table for this year's layout"),
    t_('배치도(Plan Map) 올해 판 확인 — 체크인, Info Desk·미아 보호, Photo Zone 위치', "Confirm this year's plan map - check-in, Info Desk & lost children, Photo Zone"),
    t_('행사 주최 측과 체크인 방식·입장 동선 협의', 'Coordinate check-in method and entry flow with the event organizers'),
    t_('봉사자 오리엔테이션 일정 공지 (행사 전 주일 오후가 작년·재작년 방식)', 'Announce the volunteer orientation (Sunday afternoon before the event, as in past years)'),
    t_('봉사자 저녁식사 등 당일 지원 준비', 'Prepare day-of volunteer support such as dinner'),
    t_('당일 비상 연락 체계와 역할별 담당자 명단 확정', 'Finalize the day-of emergency contact chain and assignment roster')
  ];
  var THF = 'text-align:left;padding:6px 8px;border-bottom:2px solid #dbe3f2;';
  var TDF = 'padding:6px 8px;border-bottom:1px solid #edf1f8;vertical-align:top;';
  var TDTF = TDF + 'font-weight:700;color:#31456e;white-space:nowrap;';
  function tblF(head, rowsHtml) { return '<div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:13.5px;min-width:430px;"><tr>' + head + '</tr>' + rowsHtml + '</table></div>'; }
  var schedRows = [
    ['11:00 AM – 3:00 PM', '셋업 — 렌탈·조명·게임 스테이션·등록 테이블·음식 준비', 'Setup — rentals, lighting, game stations, registration table, food'],
    ['3:00 – 4:30 PM', '봉사자 식사 (컵밥 #1101, 3:20–3:40 부서별 픽업) · 4:00부터 각자 봉사 위치로', 'Volunteer meal (cup rice #1101; pick-up by department 3:20–3:40) · to stations from 4:00'],
    ['4:00 – 4:30 PM', '좋은이웃부 입장 (Fast Pass)', 'Good Neighbor entry (Fast Pass)'],
    ['4:30 – 6:00 PM', '전 게임 스테이션·블레싱 카페 OPEN (전 스테이션 5:50 마감)', 'All game stations & Blessing Café open (all stations close at 5:50)'],
    ['5:50 PM', '예배실 오픈', 'Worship Center opens'],
    ['6:00 – 7:10 PM', '전원 본당으로 이동해 예배', 'Everyone moves into the Worship Center for worship'],
    ['7:10 – 7:15 PM', '축도 (류응렬 담임목사)', 'Benediction (Rev. Eung-Ryul Ryu)'],
    ['7:15 PM', '해산', 'Dismissal'],
    ['7:15 – 8:00 PM', '청소 — 안수집사회 담당', "Clean-up — deacons' assignment"]
  ];
  var schedTable = tblF('<th style="' + THF + '">' + t_('시간', 'Time') + '</th><th style="' + THF + '">' + t_('내용', 'What happens') + '</th>',
    schedRows.map(function (r) { return '<tr><td style="' + TDTF + '">' + r[0] + '</td><td style="' + TDF + '">' + t_(r[1], r[2]) + '</td></tr>'; }).join(''));
  var cleanRows = [
    ['1층', '1F', 'A구역', 'Zone A', '사무실 앞', 'Office front'],
    ['1층', '1F', 'B구역', 'Zone B', 'Blessing Café와 카페 앞 복도', 'Blessing Café & hallway in front of the café'],
    ['1층', '1F', 'C구역', 'Zone C', 'MPR', 'MPR'],
    ['1층', '1F', '지원', 'Support', '수거·봉투조, 롤링 카트조', 'Collection/bagging team, rolling cart team'],
    ['2층', '2F', 'D구역', 'Zone D', 'CCPC 로비·MPR', 'CCPC lobby·MPR'],
    ['2층', '2F', 'E구역', 'Zone E', 'Well 안쪽', 'Inside the Well'],
    ['2층', '2F', 'F구역', 'Zone F', 'Grace·Word Chapel 복도', 'Grace·Word Chapel hallways'],
    ['2층', '2F', 'G구역', 'Zone G', 'Word Chalet 뒷화장실 복도', 'Word Chalet back restroom hallway'],
    ['2층', '2F', '지원', 'Support', '카트조', 'Cart team']
  ];
  var cleanTable = tblF('<th style="' + THF + '">' + t_('층', 'Floor') + '</th><th style="' + THF + '">' + t_('구역', 'Zone') + '</th><th style="' + THF + '">' + t_('내용', 'Area') + '</th>',
    cleanRows.map(function (r) { return '<tr><td style="' + TDTF + '">' + t_(r[0], r[1]) + '</td><td style="' + TDF + '">' + t_(r[2], r[3]) + '</td><td style="' + TDF + '">' + t_(r[4], r[5]) + '</td></tr>'; }).join(''));
  var inner = '<h1>' + t_('FFF 준비 자료', 'FFF Preparation Brief') + '</h1>' +
    '<p class="sub">' + t_('지금 준비 중인 행사 · 임원 전용', 'Now preparing · Officers only') + '</p>' +
    '<div class="card"><h2 style="font-size:19px;">🎃 ' + t_('올해 FFF — 10월 31일 (토요일)', "This year's FFF - Saturday, October 31") + ' <span id="kcpcDday2" style="color:#2F6FCE;"></span></h2>' +
    '<p style="margin:0;">' + t_('안수집사회 역할: 행사 진행 및 안전 관리(Security) 지원', "Deacons' role: event operations and security support") + '</p>' +
    '<p style="margin:6px 0 0;">' + t_('오후 4:30 – 7:30 · KCPC · 예상 2,000명 (봉사자 포함) · 특별 순서: 크리스천 일루셔니스트 David Laflin', '4:30 – 7:30 PM · KCPC · About 2,000 expected (incl. volunteers) · Featuring Christian illusionist David Laflin') + '</p>' +
    '<p class="muted" style="font-size:12.5px;">' + t_('출처: 안수집사회 임원 회의록 (2026-09-21), 2026 FFF 공식 일정표', "Sources: Officers' meeting minutes (2026-09-21), 2026 FFF official schedule") + '</p></div>' +
    '<script>(function(){var t=new Date(2026,9,31),n=new Date();t.setHours(0,0,0,0);n.setHours(0,0,0,0);var d=Math.round((t-n)/864e5);var el=document.getElementById("kcpcDday2");if(el&&d>=0)el.textContent="· D-"+d;})();</scr' + 'ipt>' +
    '<div class="card"><h2>' + t_('올해 당일 흐름 (2026 공식 일정)', "This Year's Run of Show (2026 Official Schedule)") + '</h2>' + schedTable +
    '<p class="muted" style="font-size:12.5px;">' + t_('출처: 2026 FFF 공식 일정표', 'Source: 2026 FFF official schedule') + '</p></div>' +
    '<div class="card"><h2>' + t_('작년 운영 규모 (2025년 10월 31일)', "Last Year's Operation (October 31, 2025)") + '</h2>' +
    '<p style="margin:0 0 6px;">' + chip(t_('보안 19명', 'Security 19')) + chip(t_('청소·쓰레기 18명', 'Cleaning/Trash 18')) + chip(t_('합계 37명 배치 계획', '37 assigned (plan)')) + '</p>' +
    '<p style="margin:12px 0 2px;"><b>' + t_('보안 배치 (2025 FFF Security Plan)', 'Security Assignments (2025 FFF Security Plan)') + '</b></p>' + table +
    '<p style="margin:12px 0 2px;"><b>' + t_('청소·쓰레기 배치 (18명)', 'Cleaning & Trash Assignments (18)') + '</b></p>' +
    cleanTable +

    li(t_('배치도 원본(2025 FFF Plan Map)에 보안 포인트와 쓰레기통 위치가 층별 지도로 표시돼 있습니다', 'The original plan map shows security points and trash can locations per floor')) +
    '<p class="muted" style="font-size:12.5px;">' + t_('출처: 2025 FFF Security Plan, 2025 FFF Plan Map', 'Sources: 2025 FFF Security Plan, 2025 FFF Plan Map') + '</p></div>' +
    '<div class="card" style="background:#FFFBF2;"><h2>' + t_('작년 회고에서 확인되는 주의점', "Watch-outs from Last Year's Retrospective") + '</h2>' +
    li('<b>' + t_('계획 37명 vs 실제 참여 17명', 'Plan of 37 vs 17 actual') + '</b> — ' + t_('작년 사역 문서에 기록된 실제 봉사 참여자는 17명입니다. 모집을 일찍, 넓게 해야 합니다', "last year's ministry document lists 17 actual participants. Recruit early and widely")) +
    li('<b>' + t_('사전 오리엔테이션이 효과가 있었습니다', 'The pre-event orientation worked') + '</b> — ' + t_('행사 전 오리엔테이션으로 안전 사항을 미리 들을 수 있어 좋았다는 회고가 남아 있습니다', 'the retrospective notes it was good to hear the safety briefing in advance')) +
    li('<b>' + t_('총괄 결정이 늦었습니다', 'The lead was decided late') + '</b> — ' + t_('작년에는 행사 8일 전 임원 회의(10/23)에서야 회장 총괄로 정했습니다. 올해는 총괄부터 먼저 정하면 모집과 배치가 빨라집니다', "last year the lead was set only 8 days before the event (10/23). Naming the lead first speeds everything up")) +
    '<p class="muted" style="font-size:12.5px;">' + t_('출처: 행사 기록 회고, FY2026 임원 회의록 1차 (2025-10-23)', "Sources: event retrospectives, FY2026 officers' minutes #1 (2025-10-23)") + '</p></div>' +
    '<div class="card"><h2>' + t_('봉사자 모집 방식 (재작년 사례, 2024년)', 'How Volunteers Were Recruited (2024)') + '</h2>' +
    li(t_('구글 폼 사인업으로 접수: 이름, 오리엔테이션 참석 여부, 당일 참석 여부', 'Google Form sign-up: name, orientation attendance, event-day attendance')) +
    li(t_('접수 기간 10월 22일~27일, 오리엔테이션은 10월 27일 주일 오후 1:45', 'Sign-ups Oct 22-27; orientation Sunday Oct 27 at 1:45 PM')) +
    li(t_('행사 당일 10월 31일 오후 5시~9시, 봉사자에게 저녁식사 제공', 'Event day Oct 31, 5-9 PM; dinner provided for volunteers')) +
    '<p class="muted" style="font-size:12.5px;">' + t_('출처: FFF 사인업 (Responses)', 'Source: FFF Sign-up (Responses)') + '</p></div>' +
    '<div class="card"><h2>' + t_('올해 준비 체크리스트', "This Year's Preparation Checklist") + '</h2>' +
    checks.map(function (c) { return '<p style="margin:0;padding:5px 0;font-size:14.5px;">☐ ' + c + '</p>'; }).join('') + '</div>' +
    '<div class="card"><h2>' + t_('원본 자료', 'Original Sources') + '</h2>' +
    '<p style="margin:4px 0;"><a target="_blank" rel="noopener" href="https://drive.google.com/file/d/13TOiIdz5ubT-zNmS77A7HhzQAj3HmHzP/view">2025 FFF Security Plan (PDF)</a></p>' +
    '<p style="margin:4px 0;"><a target="_blank" rel="noopener" href="https://drive.google.com/file/d/1ImMnWOSYtpL1kZe6hwfQDZRSRKAxxaX-/view">2025 FFF Plan Map (PDF)</a></p>' +
    '<p style="margin:4px 0;"><a target="_blank" rel="noopener" href="https://docs.google.com/document/d/19aUq-UrWrgeY4bL8uj4veOcGNAAT1mMN8m95HEwoVR0/edit">' + t_('FY26 FFF 봉사자안내', 'FY26 FFF Volunteer Guide') + '</a></p>' +
    '<p style="margin:4px 0;"><a target="_blank" rel="noopener" href="https://docs.google.com/spreadsheets/d/14s41YlxZUA1uv5ZI9SvNFIgGtX3sHsPS7fL1kIeNjgE/edit">' + t_('FFF 사인업 신청 응답', 'FFF Sign-up Responses') + '</a></p>' +
    '<p style="margin:4px 0;"><a target="_blank" rel="noopener" href="https://docs.google.com/document/d/1EFWhayV8f_3pURaHagFHqnklTnUxsNfzGW8bUMltQWM/edit">' + t_('임원 회의록 (2026-09-21)', "Officers' Minutes (2026-09-21)") + '</a></p></div>';
  return page_(inner, backBar_(base));
}

function renderResources_() {
  var base = baseUrl_();
  function linkCard(title, sub, url, btn) {
    return '<div class="card"><h2>' + title + '</h2>' +
      '<p class="muted" style="margin:0 0 4px">' + sub + '</p>' +
      '<a class="btn" target="_top" href="' + esc_((base ? base + url : url) + lq_()) + '">' + btn + '</a></div>';
  }
  var drive1 = 'https://drive.google.com/drive/u/1/folders/0AOmGRFkjLJp0Uk9PVA';
  var drive2 = 'https://drive.google.com/drive/u/1/folders/1xtG57CjpGFjclXyt3fN-d6Teb6gFSqAN';
  var inner = '<h1>' + t_('임원용 자료', 'Officer Resources') + '</h1>' +
    '<p class="sub">' + t_('지금까지 구글 드라이브에 모인 모든 자료를 최대한 보기 쉽게 정리한 자료입니다.', 'Everything gathered in Google Drive over the years, organized for officers.') + '</p>' +
    linkCard(t_('신임 임원 첫 30일 체크리스트', 'First 30 Days'), t_('새 임원이 첫 한 달에 챙길 일', 'What new officers do in the first month'), '?page=first30', t_('체크리스트 보기', 'View Checklist')) +
    linkCard(t_('직책별 인수인계', 'Handover'), t_('직책별 핵심 역할과 인계 항목', 'Role duties and handover notes'), '?page=handover', t_('인수인계 보기', 'View Handover')) +
    linkCard(t_('연간 운영 · 행사 플레이북', 'Year & Playbook'), t_('연간 고정 일정과 반복 행사 기록', 'Annual rhythm and recurring-event records'), '?page=playbook', t_('플레이북 보기', 'View Playbook')) +
    linkCard(t_('역대 행사', 'Past Events'), t_('연도별 전체 행사 기록', 'All recorded events by year'), '?page=events', t_('행사 보기', 'View Events')) +
    linkCard(t_('숫자로 보는 안수집사회', 'In Numbers'), t_('기록으로 본 안수집사회', 'The deacons in numbers'), '?page=numbers', t_('숫자 보기', 'View Numbers')) +
    '<div class="card"><h2>' + t_('업무 링크 모음', 'Work Links') + '</h2>' +
    '<p class="muted" style="margin:0 0 4px">' + t_('임원 업무에 쓰는 공유 폴더', 'Shared folders for officer work') + '</p>' +
    '<a class="btn" target="_blank" href="' + drive1 + '">' + t_('안수집사회 공유 드라이브', 'Deacons Shared Drive') + '</a>' +
    '<a class="btn" target="_blank" href="' + drive2 + '">' + t_('안수집사회장단 폴더', 'Officers Folder') + '</a></div>';
  return page_(inner, backBar_(base));
}

function renderNumbers_() {
  var base = baseUrl_();
  var evs = readEvents_();
  var byYr = {};
  evs.forEach(function (ev) { byYr[ev.yr] = (byYr[ev.yr] || 0) + 1; });
  var yrs = Object.keys(byYr).sort();
  var bars = yrs.map(function (y) {
    return '<div style="display:flex;align-items:center;gap:8px;font-size:12.5px;padding:2.5px 0;">' +
      '<span style="min-width:52px;color:var(--mut);">' + esc_(y) + '</span>' +
      '<span style="display:inline-block;height:12px;border-radius:6px;background:#2E5E4E;width:' + (byYr[y] * 9) + 'px;"></span>' +
      '<b>' + byYr[y] + t_('건', '') + '</b></div>';
  }).join('');
  function num(v, l, s) {
    return '<div style="background:#fff;border:1px solid #e7e0cd;border-radius:16px;padding:16px 14px;">' +
      '<div style="font-size:29px;font-weight:800;">' + v + '</div>' +
      '<div style="font-size:13.5px;font-weight:700;margin-top:2px;">' + l + '</div>' +
      '<div style="font-size:12px;color:var(--mut);margin-top:2px;line-height:1.5;">' + s + '</div></div>';
  }
  function row(a, b) {
    return '<p style="margin:0;padding:7px 0;border-bottom:1px solid #e3dccb;font-size:14px;">' + a +
      '<b style="float:right;">' + b + '</b></p>';
  }
  var cnt = t_('회', ' times');
  var inner = '<h1>' + t_('숫자로 보는 안수집사회', 'In Numbers') + '</h1>' +
    '<p class="sub">' + t_('기록으로 남은 안수집사회의 발자취를 숫자로 정리했습니다', 'The deacons in numbers, from the records') + '</p>' +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">' +
    num(t_('94명', '94'), t_('현재 안수집사', 'Current Deacons'), t_('FY2027 전체 명단 기준', 'FY2027 full roster')) +
    num(t_('15년', '15 yrs'), t_('남아 있는 임원 기록', 'Years of Officer Records'), 'FY2013 - FY2027') +
    num(t_('82명', '82'), t_('역대 임원 연인원', 'Officer Terms in Total'), t_('15개 연도 임원 명단 합계', 'Sum of 15 yearly rosters')) +
    num(t_('8명', '8'), t_('역대 회장', 'Past Presidents'), t_('연임 포함 연인원 15명', '15 terms including re-elections')) +
    num(t_(evs.length + '건', String(evs.length)), t_('기록된 행사', 'Recorded Events'), t_('FY2013부터 FY2027까지', 'From FY2013 to FY2027')) +
    num(t_('58건', '58'), t_('회고가 남은 행사', 'Events with Notes'), t_('행사 기록의 84%', '84% of event records')) +
    '</div>' +
    '<div class="card"><h2>' + t_('연도별 행사 수', 'Events by Year') + '</h2>' + bars +
    '<p class="muted" style="font-size:12.5px;margin:8px 0 0;">' + t_('가장 바쁜 해는 FY2026 (14건), 그 다음이 FY2025 (12건)입니다. 이 숫자는 안수집사회 공유 폴더에서 찾은 자료만으로 집계했습니다. 오래된 해일수록 남은 기록이 적어 행사 수가 적게 보일 수 있습니다.', 'The busiest year was FY2026 (14 events), then FY2025 (12). Counts come only from materials found in the deacons shared folder. Older years have fewer surviving records, so their counts look smaller.') + '</p></div>' +
    '<div class="card"><h2>' + t_('자주 반복된 행사', 'Most Repeated Events') + '</h2>' +
    row(t_('당회와의 만찬·만남', 'Meetings with the Session'), '6' + cnt) + row(t_('영성수련회', 'Spiritual Retreat'), '5' + cnt) + row(t_('전교인 함께 걷기', 'All-Church Walk'), '3' + cnt) +
    row(t_('피크닉', 'Picnic'), '3' + cnt) + row('Fall Family Festival', '3' + cnt) + row(t_('특송', 'Special Music'), '3' + cnt) + '</div>' +
    '<div class="card"><h2>' + t_('가장 오래 섬긴 임원', 'Longest-Serving Officers') + '</h2>' +
    row(t_('윤필홍 (서기·부회장·회장)', 'Phil Hong Yoon (Secretary, VP, President)'), t_('6회 역임', '6 terms')) + row(t_('김현준', 'Christopher Kim'), t_('4회 역임', '4 terms')) + row(t_('김진국 · 김기천 · 신동의', 'Jin Kim, Kichun Kim, Dong-ui Shin'), t_('각 3회 역임', '3 terms each')) + '</div>' +
    '<div class="card"><h2>' + t_('회계로 본 FY2026', 'FY2026 Finances') + '</h2>' +
    row(t_('수입', 'Income'), '$5,410.00') + row(t_('지출', 'Expenses'), '$6,946.52') + row(t_('잔액 (2026.9.17 기준)', 'Balance (as of Sep 17, 2026)'), '$1,433.01') +
    '<p class="muted" style="font-size:12.5px;margin:8px 0 0;">' + t_('장부 시작 (2022.10.1) $2,109.77에서 이어진 기록입니다. 자세한 내역은 회계 보고서에 있습니다.', 'The ledger began Oct 1, 2022 at $2,109.77. See the Financial Report for details.') + '</p></div>';
  return page_(inner, backBar_(base));
}

function renderFirst30_() {
  var base = baseUrl_();
  var WEEKS = [
    { t: '1주차 — 총회 직후 (구성 확정과 인계)', items: [
      '임원 구성을 확정한다 — 회장은 총회에서 선출되고, 부회장·총무·서기·회계는 회장이 임명한다 (회칙 제7조)',
      '전임 회장에게서 회칙을 전달받는다',
      '임원 전원이 회칙을 정독한다 — 임기 1년(회장 1회 연임 가능), 총회·임시총회 규정, 직책별 임무를 확인한다',
      '(회계) 전임 회계와 잔금 인수인계 일정을 잡는다 — 수표/Zelle로 이관하고 장부에 기록하는 것이 반복된 실례다',
      '임원단 공유 드라이브 폴더(안수집사회장단)에 전 임원이 접근할 수 있는지 확인한다 (추정)'] },
    { t: '2주차 — 첫 임원회와 대외 안내', items: [
      '첫 임원회를 연다 — 역할 분담 확정, 연간 정기모임 횟수(최근 기준 연 4회)와 큰 행사 일정의 1차 그림을 잡는다',
      '회원 전체에게 신임 임원진을 소개하고 첫 모임 일정을 안내한다 (회장 담당)',
      '당회 측 연락 창구에게 연락해 당회와의 저녁식사(만찬회) 날짜 조율을 시작한다 (회장 담당)',
      '회칙 개정이 필요한 항목이 있는지 임원진이 검토를 시작한다',
      '공지 채널 담당을 정한다 — 이메일 공지는 회장, 카톡 단체 공지는 총무가 맡은 전례가 있다'] },
    { t: '3-4주차 — 10월 (사업계획·예산 확정과 첫 행사 준비)', items: [
      '임시총회(회계년도 첫 월례회)를 준비한다 — 사업계획과 회비·예산(안)을 확정하는 자리다 (회칙 제11조)',
      '(회계) 연간 예산안을 준비한다',
      '(회계) 연회비 납부를 회원에게 공지한다 — 금액을 확인하고 가능한 한 빨리 전체 카톡으로 알린다',
      '전년도 운영 계획을 양식 삼아 올해 운영 계획 초안을 만든다 — 주요 행사와 예산 항목(경조사/선교/구제/교육)을 채운다',
      'Fall Family Festival(10/31) 준비에 착수한다 — 봉사자 모집과 배정, 사전 준비 모임 참석',
      '(서기) 회의록 작성·보관 방식을 전임 서기와 맞춘다 — 저장 위치와 파일 이름 규칙 확인 (추정)',
      '11월 교회 행사(설립기념 떡 나눔 등) 일정을 교회 연간 일정에서 확인한다 (추정)'] }
  ];
  var gi = 0;
  var cards = WEEKS.map(function (w) {
    var rows = w.items.map(function (t) {
      var i = gi++;
      return '<label style="display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid #e3dccb;cursor:pointer;">' +
        '<input type="checkbox" class="f30" data-i="' + i + '" style="width:19px;height:19px;margin-top:2px;flex:none;">' +
        '<span style="font-size:14.5px;">' + esc_(t) + '</span></label>';
    }).join('');
    return '<div class="card"><h2>' + esc_(w.t) + '</h2>' + rows + '</div>';
  }).join('');
  var script = '<script>(function(){var KEY="kcpc-first30-v1";var saved={};' +
    'try{saved=JSON.parse(localStorage.getItem(KEY)||"{}");}catch(e){}' +
    '[].forEach.call(document.querySelectorAll(".f30"),function(cb){var i=cb.getAttribute("data-i");' +
    'if(saved[i])cb.checked=true;' +
    'cb.addEventListener("change",function(){saved[i]=cb.checked?1:0;try{localStorage.setItem(KEY,JSON.stringify(saved));}catch(e){}});});})();</script>';
  var inner = '<h1>' + t_('신임 임원 첫 30일', 'First 30 Days') + '</h1>' +
    '<p class="sub">' + t_('총회 직후부터 10월 중순까지, 주차별 할 일', 'Week by week, from the general assembly through mid-October') + '</p>' +
    cards +
    '<p class="muted" style="font-size:13px;">' + t_('체크 상태는 이 기기에만 저장됩니다. 근거: 회칙(제7조·제10조·제11조), FY2027 임원 회의록(2026-09-21)의 후속 조치, 지난 연도 운영 패턴.', 'Checkmarks are stored on this device only. Sources: bylaws (Articles 7, 10, 11), FY2027 officers meeting follow-ups (Sep 21, 2026), past years patterns.') + '</p>' + script;
  return page_(inner, backBar_(base));
}



function renderPlaybookFull_() {
  var base = baseUrl_();
  var evs = readEvents_();
  var THEMES = [
    ['영성수련회', ['수련회']],
    ['전교인 함께 걷기', ['걷기']],
    ['안수집사 피크닉', ['피크닉']],
    ['당회와의 만찬·식사', ['만찬회', '당회와의 저녁', '당회와의 야유회']],
    ['Fall Family Festival', ['Fall Family', 'FFF']],
    ['교회 설립기념 나눔', ['설립', '전복죽', '떡 나눔']],
    ['신년 특송', ['특송']],
    ['바자회', ['바자회']],
    ['노숙자 섬김', ['노숙자']]
  ];
  var groups = THEMES.map(function (t) { return { title: t[0], keys: t[1], list: [] }; });
  var rest = [];
  evs.forEach(function (ev) {
    var hit = null;
    for (var i = 0; i < groups.length && !hit; i++) {
      for (var j = 0; j < groups[i].keys.length; j++) {
        if (ev.nm.indexOf(groups[i].keys[j]) !== -1) { hit = groups[i]; break; }
      }
    }
    if (hit) hit.list.push(ev); else rest.push(ev);
  });
  function yrRow(ev) {
    var meta = [];
    if (ev.who) meta.push(esc_(ev.who));
    if (ev.place) meta.push(esc_(ev.place));
    if (ev.scale) meta.push(esc_(ev.scale));
    if (ev.budget) meta.push(esc_(ev.budget));
    var MON2_ = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return '<p style="margin:0;padding:8px 0;border-bottom:1px solid #e3dccb;">' +
      '<span class="eb" style="margin:0 8px 0 0;">' + esc_(ev.yr) + (ev.mo ? ' · ' + (LANG_ === 'en' ? (MON2_[parseInt(ev.mo, 10)] || ev.mo) : esc_(ev.mo) + '월') : '') + '</span>' +
      '<b>' + esc_(ev.nm) + '</b>' +
      (ev.stat === '계획만 확인' ? ' <span style="display:inline-block;padding:1px 8px;border-radius:9px;font-size:11.5px;font-weight:700;background:#fef7e0;color:#9a6700;">' + t_('계획만 확인', 'Planned only') + '</span>' : '') +
      (meta.length ? '<br><span class="muted" style="font-size:13px;">' + meta.join(' · ') + '</span>' : '') +
      (ev.retro ? '<br><span style="font-size:13px;color:#5B6B85;">' + esc_(ev.retro) + '</span>' : '') + '</p>';
  }
  var cards = groups.filter(function (g) { return g.list.length >= 2; }).map(function (g) {
    var rows = g.list.slice().sort(function (a, b) { return a.yr < b.yr ? 1 : -1; }).map(yrRow).join('');
    var THEME_EN_ = { '영성수련회': 'Spiritual Retreat', '전교인 함께 걷기': 'All-Church Walk', '안수집사 피크닉': 'Deacons Picnic', '당회와의 만찬·식사': 'Meals with the Session', '교회 설립기념 나눔': 'Church Anniversary Sharing', '신년 특송': 'New Year Special Music', '바자회': 'Bazaar', '노숙자 섬김': 'Homeless Outreach' };
    return '<div class="card"><h2>' + esc_(LANG_ === 'en' ? (THEME_EN_[g.title] || g.title) : g.title) + ' <span style="font-size:14px;color:var(--mut);font-weight:400;">' + g.list.length + t_('회 기록', ' records') + '</span></h2>' + rows + '</div>';
  }).join('');
  var single = groups.filter(function (g) { return g.list.length === 1; });
  single.forEach(function (g) { rest.push(g.list[0]); });
  rest.sort(function (a, b) { return a.yr < b.yr ? 1 : -1; });
  var restHtml = rest.map(yrRow).join('');
  var FIXED = [
    ['10월', '취임 · 첫 임원회 · 임시총회 (사업계획·회비 확정) · Fall Family Festival'],
    ['11월', '추수감사 모임 · 교회 설립기념 나눔 봉사'],
    ['1월', '신년 모임 · 당회와의 만찬회 · 분기 회계 보고'],
    ['4월', '정기모임 · 분기 회계 보고'],
    ['5월', '전교인 함께 걷기 · 당회 만찬회 (당회 초대, 5-6월)'],
    ['6월', '피크닉 · 신임 안수집사 환영식 · 분기 회계 보고'],
    ['9월', '정기총회 (결산 보고 · 회장 선출) · 영성수련회 · 회계 마감']
  ];
  var MON3_ = { '10월': 'Oct', '11월': 'Nov', '12월': 'Dec', '1월': 'Jan', '2월': 'Feb', '3월': 'Mar', '4월': 'Apr', '5월': 'May', '6월': 'Jun', '7월': 'Jul', '8월': 'Aug', '9월': 'Sep' };
  var fixedHtml = '<div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:13.5px;min-width:430px;">' +
    '<tr><th style="text-align:left;padding:6px 8px;border-bottom:2px solid #dbe3f2;">' + t_('월', 'Month') + '</th><th style="text-align:left;padding:6px 8px;border-bottom:2px solid #dbe3f2;">' + t_('일정', 'Schedule') + '</th></tr>' +
    FIXED.map(function (f) {
      return '<tr><td style="padding:6px 8px;border-bottom:1px solid #edf1f8;vertical-align:top;font-weight:700;color:#31456e;white-space:nowrap;">' + (LANG_ === 'en' ? (MON3_[f[0]] || f[0]) : f[0]) + '</td>' +
        '<td style="padding:6px 8px;border-bottom:1px solid #edf1f8;vertical-align:top;">' + (LANG_ === 'en' && f[1] === '고정 일정 없음' ? 'No fixed events' : f[1]) + '</td></tr>';
    }).join('') + '</table></div>';
  var inner = '<h1>' + t_('연간 운영 · 행사 플레이북', 'Year & Events Playbook') + '</h1>' +
    '<p class="sub">' + t_('위에는 매년 반복되는 고정 일정, 아래에는 반복 행사별 지난 기록입니다', 'Fixed annual schedule on top; recurring-event records below') + '</p>' +
    '<div style="background:#DCE9FB;color:#14315E;border-radius:14px;padding:11px 14px;font-weight:800;font-size:15px;margin:14px 0 10px;">' + t_('연간 고정 일정 (10월 - 9월)', 'Annual Fixed Schedule (Oct - Sep)') + '</div>' +
    '<div class="card">' + fixedHtml + '</div>' +
    '<div style="background:#DFF2E4;color:#14532D;border-radius:14px;padding:11px 14px;font-weight:800;font-size:15px;margin:16px 0 10px;">' + t_('행사 플레이북 (반복 행사 기록)', 'Events Playbook (Recurring Events)') + '</div>' +
    cards +
    '<div class="card"><h2>' + t_('그 밖의 행사', 'Other Events') + ' <span style="font-size:14px;color:var(--mut);font-weight:400;">' + rest.length + t_('건', ' events') + '</span></h2>' + restHtml + '</div>';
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

function printEligible_(email) {
  try {
    var em = String(email || '').toLowerCase().trim();
    if (!em) return false;
    var cur = readOfficers_();
    for (var i = 0; i < cur.length; i++) {
      if (String(cur[i].role || '').trim() === '회장' && String(cur[i].em || '').toLowerCase().trim() === em) return true;
    }
    var past = readPastOfficers_(true);
    var names = {};
    past.forEach(function (r) { if (String(r.role || '').trim() === '회장') names[String(r.ko || '').trim().replace(/\d+$/, '')] = true; });
    if (!Object.keys(names).length) return false;
    var ss = getSs_();
    var ish = ss && ss.getSheetByName('회원정보');
    if (ish && ish.getLastRow() >= 2) {
      var iv = ish.getRange(2, 1, ish.getLastRow() - 1, 2).getValues();
      for (var j = 0; j < iv.length; j++) {
        var key = String(iv[j][0] || '').trim().replace(/\d+$/, '');
        if (key && names[key] && String(iv[j][1] || '').toLowerCase().trim() === em) return true;
      }
    }
  } catch (e) {}
  return false;
}

function reportPage_(fromDash, email) {
  var base = baseUrl_();
  var eligible = printEligible_(email);
  var barInner = '';
  barInner += '<a target=\"_top\" style=\"color:#fff;text-decoration:none\" href=\"' + esc_(base + (LANG_ === 'en' ? '?lang=en' : '')) + '\">' + t_('&larr; 대시보드', '&larr; Dashboard') + '</a>';
  if (eligible) barInner += '<button type=\"button\" onclick=\"window.print()\" style=\"float:right;background:#fff;color:#1b2a4a;border:0;border-radius:8px;padding:5px 12px;font-family:sans-serif;font-size:13px;font-weight:700;cursor:pointer;\">' + '인쇄 · PDF 저장 · Print · Save PDF' + '</button>';
  var back = '<style>@media print{#kcpcBar{display:none!important}}</style>' +
    '<div id=\"kcpcBar\" style=\"background:#1b2a4a;padding:10px 14px;font-family:sans-serif;font-size:14px;position:sticky;top:0;z-index:60;box-shadow:0 2px 8px rgba(31,53,86,.18);overflow:hidden;\">' + barInner + '</div>';
  var html;
  try {
    html = loadReport_();
    if (!html) {
      return wrap_(page_('<h1>' + t_('회계 보고서', 'Financial Report') + '</h1><p>' + t_('보고서가 아직 준비되지 않았습니다.', 'The report is not available yet.') + '</p>', backBar_(base)));
    }
  } catch (err) {
    console.error('report failed: ' + err);
    return wrap_(page_('<h1>' + t_('회계 보고서', 'Financial Report') + '</h1><p>' + t_('보고서를 불러오지 못했습니다. ', 'Could not load the report. Please contact ') + esc_(CONTACT_EMAIL) + t_(' 로 알려 주세요.', '.') + '</p>', backBar_(base)));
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
