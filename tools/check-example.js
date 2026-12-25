const fs = require('fs'), vm = require('vm');
const code = fs.readFileSync('/home/hatch/workspace/upload/Code.gs', 'utf8');
const state = { email: '' };
function sheet(rows) {
  return { getLastRow: () => rows.length, getRange: (r, c, nr, nc) => ({ getValues: () => rows.slice(r - 1, r - 1 + nr).map(x => x.slice(c - 1, c - 1 + nc)) }) };
}
const roster = sheet([
  ['이름', '영문', '이메일'],
  ['강상용', 'Sangyong Kang', 'kang315611@gmail.com'],
  ['최혜웅', 'Dave Choi', 'dave.choi@kcpc.org'],
]);
const info = sheet([
  ['이름', '이메일', '전화', '사진'],
  ['강상용', 'kang315611@gmail.com', '703-111-2222', ''],
  ['최혜웅', 'dave.choi@kcpc.org', '703-542-5741', ''],
  ['마영민', 'youngmin.ma@kcpc.org', '217-721-5853', 'QUJDRA=='],
]);
const duesRows = [
  ['이름', '영문이름', '납부일', '금액', '방법', '상태', '비고'],
  ['마영민', 'Young Min Ma', null, 130, 'Zeffy', '완료', ''],
  ['노영호1', 'John Y. Ro', '2026-11-10', 130, 'Zeffy', '처리중', 'ACH 결제'],
  ['장영철2', 'James Youngcheol Chang', '2026-11-11', 130, 'Zeffy', '완료', ''],
  ['서성의', 'Seongui Suh', '2026-11-16', 130, 'Zelle', '완료', 'Zelle (BBT438117449)'],
  ['이수경3', 'Henry S. Lee', '2026-11-18', 130, 'Zelle', '완료', 'Zelle (31671343362)'],
  ['서태석', 'Taeseok Seo', '2026-11-15', 130, '수표', '완료', 'Check #1545'],
  ['강상용', 'Sang Y. Kang', '', '', '', '', ''],
  ['가납부1', 'Test Payer 1', '2026-11-20', 130, 'Zeffy', '완료', ''],
  ['가납부2', 'Test Payer 2', '2026-11-21', 130, 'Zeffy', '완료', ''],
  ['가납부3', 'Test Payer 3', '2026-11-22', 130, 'Zeffy', '완료', ''],
  ['가납부4', 'Test Payer 4', '2026-11-23', 130, 'Zeffy', '완료', ''],
  ['가납부5', 'Test Payer 5', '2026-11-24', 130, 'Zeffy', '완료', ''],
  ['가납부6', 'Test Payer 6', '2026-11-25', 130, 'Zeffy', '완료', ''],
  ['박재윤', 'Jae Yoon Park', '', '', '', '', ''],
  ['신동의', 'Steve Shin', '', '', '', '', ''],
];
const dues = sheet(duesRows);
const pubSheet = sheet([['~<html><head><title>공개보고서</title></head><body><h1>안수집사회 정기 모임 회계보고</h1><p>PUBLIC-REPORT-MARKER</p><div class="card"><h2 data-en="Dues received">회비 납부 명단 (2명 · $260)</h2><div><span>마영민</span></div></div><details class="card" id="txBox"><summary><h2>전체 거래 내역</h2></summary></details><footer><div>FY2027 KCPC Ordained Deacons Leadership</div></footer></body></html>']]);
const dataWithBank = sheet([
  ['key', 'value'],
  ['target', 88],
  ['paid_count', 26],
  ['paid_total', 3380],
  ['as_of', '2026-11-25'],
  ['pay_link_enabled', 'TRUE'],
  ['bank_balance', 4798.01],
  ['bank_as_of', '2026-11-26'],
]);
const dataNoBank = sheet([
  ['key', 'value'],
  ['target', 88],
  ['paid_count', 26],
  ['paid_total', 3380],
  ['as_of', '2026-11-25'],
  ['pay_link_enabled', 'TRUE'],
]);

const evRows = [
  ['행사', '월', '행사', '담당', '장소', '규모', '예산', '링크', '회고', '출처', '확정도'],
  ['2026', '9', '영성수련회 (정기총회 병행)', '', '', '', '', '', '작년 수련회 회고', '출처A', '확정'],
  ['2027', '10', 'Fall Family Festival 안전 관리 지원', '최혜웅', '', '', '', '?page=fff', '2026년 10월 31일(토) 오후 4:30~7:30 KCPC에서 열림', '회의록', '확정'],
  ['2027', '10', '임시 주차 봉사 (주차장 E 연못 근처)', '', '주차장 E (연못 근처)', '', '', '', '2026년 10월 11일부터 11월까지 주차 안내', '봉사표', '단일 출처'],
  ['2027', '1', '새해 특송', '', '', '', '', '', '2027년 1월 10일 예정', '특송 폴더', '단일 출처'],
  ['2027', '', '당회와의 야유회', '', '', '', '', '', '계획만 확인 (개최 기록 없음)', '회의록', '계획만 확인'],
  ['2027', '12', 'FY27 제1차 정기모임', '최혜웅', 'KCPC', '', '', 'https://drive.google.com/drive/folders/1d-dY9WwoTarqDlvxZ0AyNIftqwRxvWps', 'FY2027 첫 정기모임 (2026년 12월 6일)', '정기모임 폴더', '확정'],
  ['2027', '10', '교회설립 53주년 부흥회 교통 봉사', '', '', '', '', '', '2026년 10월 15일(목)~17일(토) 부흥회 기간 교통 봉사', '메인 카드', '단일 출처'],
];
const evSheet = { getDataRange: () => ({ getValues: () => evRows }) };
let dataSheet = dataWithBank;
const fakeSs = { getSheetByName: (n) => n === 'Roster' ? roster : n === '회원정보' ? info : n === '회비납부' ? dues : n === 'Data' ? dataSheet : n === '행사' ? evSheet : n === 'Public Report' ? pubSheet : null, getSheets: () => [] };
const ctx = {
  console,
  Session: { getActiveUser: () => ({ getEmail: () => state.email }) },
  ScriptApp: { getService: () => ({ getUrl: () => 'https://example/exec' }) },
  HtmlService: { createHtmlOutput: (h) => ({ _h: h, setTitle() { return this; }, addMetaTag() { return this; } }) },
  SpreadsheetApp: { openById: () => fakeSs },
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => 'SHEETID' }) },
  Utilities: { formatDate: (d, tz, fmt) => { const p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); } },
};
vm.createContext(ctx);
duesRows[1][2] = vm.runInContext('new Date(2026, 9, 11)', ctx);
vm.runInContext(code, ctx);
vm.runInContext(`
  readAllowlist_ = function() { return ['youngmin.ma@kcpc.org', 'member@kcpc.org']; };
  readOfficers_ = function() { return [ { role: '회계', ko: '마영민', en: 'Young Min Ma', em: 'youngmin.ma@kcpc.org', ph: '', img: '' } ]; };
  readPastOfficers_ = function() { return []; };
  loadReport_ = function() { return '<html><body><p>REPORTFIXTURE</p></body></html>'; };
  writeLog_ = function() {};
  baseUrl_ = function() { return 'https://example/exec'; };
`, ctx);
function run(email, params) { state.email = email; return vm.runInContext(`doGet({ parameter: ${JSON.stringify(params)} })`, ctx)._h; }
let fails = 0;
function chk(name, html, must, mustNot) {
  const miss = must.filter(s => !html.includes(s));
  const bad = mustNot.filter(s => html.includes(s));
  console.log(`${name}: missing=[${miss}] badPresent=[${bad}]`);
  if (miss.length || bad.length) { fails++; }
}
// v71: dues KO — method counts replace the difference line; balance line stays
const duesOff = run('youngmin.ma@kcpc.org', { page: 'dues' });
chk('v71-dues-ko', duesOff,
  ['회비 납부 명단', '계좌 잔액 · 2026-11-26 확인', '$4,798.01', '결제 방법별: Zeffy 9명 · Zelle 2명 · 수표 1명'],
  ['회비 원장 총액과의 차이', 'Difference from the dues ledger total']);
// v71: dues EN
const duesEn = run('youngmin.ma@kcpc.org', { page: 'dues', lang: 'en' });
chk('v71-dues-en', duesEn,
  ['Dues Payment List', 'Account balance · 2026-11-26', '$4,798.01', 'By payment method: Zeffy 9 · Zelle 2 · Check 1'],
  ['Difference from the dues ledger total', '회비 원장 총액과의 차이']);
// v71: no bank rows -> method line still shows, balance line gone
dataSheet = dataNoBank;
const duesNoBank = run('youngmin.ma@kcpc.org', { page: 'dues' });
chk('v71-dues-ko-nobank', duesNoBank, ['회비 납부 명단', '결제 방법별: Zeffy 9명 · Zelle 2명 · 수표 1명'], ['계좌 잔액', 'Account balance']);
dataSheet = dataWithBank;
// regression: member denied
const duesMem = run('member@kcpc.org', { page: 'dues' });
chk('v71-dues-member-denied', duesMem, ['임원 전용 자료'], ['노영호1', '계좌 잔액', '결제 방법별']);
// regression: home officer
const homeOff = run('youngmin.ma@kcpc.org', {});
chk('v71-home-officer', homeOff, ['납부 명단 보기 (임원 전용)', '?page=dues'], []);

// v73: updated key wins over as_of/bank_as_of
const dataWithUpd = sheet([
  ['key', 'value'],
  ['target', 87],
  ['paid_count', 45],
  ['paid_total', 5850],
  ['as_of', '2026-12-09'],
  ['pay_link_enabled', 'TRUE'],
  ['bank_balance', 6130.07],
  ['bank_as_of', '2026-12-16'],
  ['updated', '2026-12-19'],
]);
dataSheet = dataWithUpd;
const homeUpd73 = run('youngmin.ma@kcpc.org', {});
chk('v73-home-upd', homeUpd73, ['마지막 업데이트 2026.12.19'], []);
const homeUpd73en = run('youngmin.ma@kcpc.org', { lang: 'en' });
chk('v73-home-upd-en', homeUpd73en, ['Last updated 2026.12.19'], []);
dataSheet = dataWithBank;
const homeNoUpd73 = run('youngmin.ma@kcpc.org', {});
chk('v73-home-noupd-fallback', homeNoUpd73, ['마지막 업데이트 2026.11.26'], []);

// v74: home past-events card (member, KO)
const homeMem74 = run('member@kcpc.org', {});
chk('v74-home-member-ko', homeMem74,
  ['FY2027 지난 행사', 'FY27 제1차 정기모임', '교회설립 53주년 부흥회 교통 봉사', 'Fall Family Festival 안전 관리 지원', '임시 주차 봉사', '12월'],
  ['종료된 행사입니다']);
const secStart = homeMem74.indexOf('FY2027 지난 행사');
const sec = secStart >= 0 ? homeMem74.slice(secStart) : '';
const secBad = ['새해 특송', '당회와의 야유회', '영성수련회 (정기총회 병행)'].filter(s => sec.includes(s));
console.log('v74-pastcard-exclusions: badPresent=[' + secBad + ']');
if (secBad.length) fails++;
// v74: home past-events card (officer, EN)
const homeOff74en = run('youngmin.ma@kcpc.org', { lang: 'en' });
chk('v74-home-officer-en', homeOff74en,
  ['FY2027 Past Events', 'FY27 제1차 정기모임', 'Dec'],
  ['종료된 행사입니다']);
// v74: numbers page counts
const num74 = run('youngmin.ma@kcpc.org', { page: 'numbers' });
chk('v79-numbers-autocalc', num74, ['7건', '100%'], ['60건', '85%', '58건']);

// v75: officer home shows Materials links next to titles; standalone FFF card gone
const homeOff75 = run('youngmin.ma@kcpc.org', {});
chk('v75-home-officer-links', homeOff75,
  ['FY2027 지난 행사', '?page=fff', 'drive/folders/1d-dY9WwoTarqDlvxZ0AyNIftqwRxvWps', '>자료</a>'],
  ['Fall Family Festival (FFF)', '준비 자료 보기', 'kcpcFffCard', 'kcpcFffPast']);
// v75: member home has no materials links
const homeMem75 = run('member@kcpc.org', {});
chk('v75-home-member-nolinks', homeMem75,
  ['FY2027 지난 행사', 'FY27 제1차 정기모임'],
  ['?page=fff', 'drive/folders/1d-dY9WwoTarqDlvxZ0AyNIftqwRxvWps', '>자료</a>']);

// v76: follow-up card on dues page (FY2026 paid, FY2027 unpaid)
const dues76 = run('youngmin.ma@kcpc.org', { page: 'dues' });
chk('v76-dues-ko-title', dues76, ['작년에 내고 올해 아직 안 낸 분', 'FY2026 납부 기록 기준 · 납부하시면 자동으로 빠집니다'], []);
const cardStart = dues76.indexOf('작년에 내고 올해 아직 안 낸 분');
const cardEnd = dues76.indexOf('납부자', cardStart);
const card76 = dues76.slice(cardStart, cardEnd);
chk('v76-card-members', card76, ['박재윤', '신동의', '(2)'], ['강상용', '마영민', '서성의']);
const dues76en = run('youngmin.ma@kcpc.org', { page: 'dues', lang: 'en' });
chk('v76-dues-en-title', dues76en, ['Paid Last Year, Not Yet This Year', 'Based on FY2026 payment records'], []);


// v77: stat grid + tiles + attention + dues compaction
const dues77 = run('youngmin.ma@kcpc.org', { page: 'dues' });
chk('v77-dues-statgrid', dues77, ['class="statgrid"', 'class="chips"', 'class="chip"', '전체 12명 보기', '가납부6'], []);
const iSix = dues77.indexOf('가납부6'), iLee = dues77.indexOf('이수경3'), iDet = dues77.indexOf('<details'), iMa = dues77.indexOf('마영민', iDet);
console.log('v77-dues-order: descFirst=' + (iSix > -1 && iSix < iLee) + ' oldestInsideDetails=' + (iDet > -1 && iMa > iDet));
if (!(iSix > -1 && iSix < iLee && iDet > -1 && iMa > iDet)) fails++;
const homeOff77 = run('youngmin.ma@kcpc.org', {});
chk('v77-home-officer', homeOff77,
  ['오늘 확인할 것', '작년에 내고 올해 아직 안 낸 분이 <b>2명</b>', 'class="tiles"', 'class="tile"', '회계 보고서', '임원용 자료', 'class="statgrid"', '납부 완료'],
  ['>보고서 보기<', '>명단 보기<', '>임원 소개 보기<', '>자료 보기<']);
const homeMem77 = run('member@kcpc.org', {});
chk('v77-home-member', homeMem77,
  ['회원 명단', '임원 소개', 'class="tile"'],
  ['오늘 확인할 것', 'FY2023 ~ FY2026 수입·지출·이월금 (임원 전용)', 'page=financial-report', '임원용 자료', '납부 명단 보기 (임원 전용)']);
const homeEn77 = run('youngmin.ma@kcpc.org', { lang: 'en' });
chk('v77-home-en', homeEn77, ['Needs attention', 'deacons paid last year but have not paid yet this year', 'View list ›'], []);


// v78: member-report page (public report copy + payer wall), member tile
const mrMem = run('member@kcpc.org', { page: 'member-report' });
chk('v78-member-report-member', mrMem,
  ['PUBLIC-REPORT-MARKER', 'kcpcBar', '회비 내주신 분들', '이수경3'],
  ['인쇄 · PDF 저장']);
const mrOff = run('youngmin.ma@kcpc.org', { page: 'member-report' });
chk('v78-member-report-officer', mrOff, ['PUBLIC-REPORT-MARKER'], []);
const mrNone = run('nobody@kcpc.org', { page: 'member-report' });
chk('v78-member-report-denied', mrNone, [], ['PUBLIC-REPORT-MARKER', '납부자 사진']);
const homeMem78 = run('member@kcpc.org', {});
chk('v78-home-member-tile', homeMem78, ['?page=member-report', 'FY2027 수입·지출·잔액'], []);
const homeOff78 = run('youngmin.ma@kcpc.org', {});
chk('v78-home-officer-notile', homeOff78, [], ['page=member-report']);


// v79: toggle order (EN first), default stays Korean, Zeffy guide 2026-11-10 text, members search present
const homeKo79 = run('youngmin.ma@kcpc.org', {});
const lb79 = homeKo79.slice(homeKo79.indexOf('<div class="langb">'), homeKo79.indexOf('<div class="langb">') + 300);
console.log('v79-toggle-order-ko: enFirst=' + (lb79.indexOf('>EN<') > -1 && lb79.indexOf('>EN<') < lb79.indexOf('>한글<')));
if (!(lb79.indexOf('>EN<') > -1 && lb79.indexOf('>EN<') < lb79.indexOf('>한글<'))) fails++;
const lb79en = homeEn77.slice(homeEn77.indexOf('<div class="langb">'), homeEn77.indexOf('<div class="langb">') + 300);
console.log('v79-toggle-order-en: enBoldFirst=' + (lb79en.indexOf('<b>EN</b>') > -1 && lb79en.indexOf('<b>EN</b>') < lb79en.indexOf('한글')));
if (!(lb79en.indexOf('<b>EN</b>') > -1 && lb79en.indexOf('<b>EN</b>') < lb79en.indexOf('한글'))) fails++;
chk('v79-zeffy-guide-ko', homeKo79,
  ['수수료가 없고, 납부가 완료되면 영수증이 이메일로 발송됩니다', '결제 화면에 표시되는 Zeffy 팁은 선택 사항입니다', '한 가지 부탁드립니다. 납부하신 분을 정확히 확인하기 위해, Zelle은 본인 명의의 계정으로 보내주실 경우에만 이용해 주시면 감사하겠습니다'],
  ['매일 아침 자동 반영됩니다', '팁(기본 17%)', '납부 즉시 기록이 남아']);
chk('v79-zeffy-guide-en', homeEn77,
  ['No fees, and a receipt is emailed as soon as your payment is complete', 'The Zeffy tip shown at checkout is optional', 'One request: to help us confirm exactly who has paid, we would appreciate it if you could use Zelle only from an account in your own name'],
  ['Payment status is updated on this dashboard every morning', '(17% by default)']);
const mem79 = run('member@kcpc.org', { page: 'members' });
chk('v79-members-search', mem79, ['id="q"', 'data-cho'], []);

console.log(fails === 0 ? 'ALL PASS' : ('FAILURES: ' + fails));


// v86: New Year special song card in section 1
const home85 = run('youngmin.ma@kcpc.org', {});
chk('v86-song-officer', home85, ['신년 특송', '하나님의 부르심', '총 5회', 'EC 예배', '1JCEQA_Es_7yADpkVcuRlNvDEyx0LbZpn', '준비 중인 행사', '악보 · MR 폴더 열기'], []);
const home85m = run('member@kcpc.org', {});
chk('v86-song-member', home85m, ['신년 특송', '하나님의 부르심'], []);
const s1i = home85.indexOf('준비 중인 행사'), s2i = home85.indexOf('현재 안수집사회 모습'), sgi = home85.indexOf('신년 특송');
console.log('v86-order sec1<song<sec2: ' + (s1i > -1 && sgi > s1i && s2i > sgi));
if (!(s1i > -1 && sgi > s1i && s2i > sgi)) fails++;
const home85en = run('youngmin.ma@kcpc.org', { lang: 'en' });
chk('v86-song-en', home85en, ['New Year Special Song', 'Sunday, January 10, 2027', 'EC service', 'Open Sheet Music'], []);
require('fs').writeFileSync('/tmp/dump-home85.html', home85);
console.log('v86 checks appended');
