/**
 * 부흥회 교통 봉사자 신청 폼 (별도 Apps Script 프로젝트용, 체크박스 격자 버전)
 * 행 = 날짜, 열 = 위치/시간대. 제출 시 집계, 대시보드 건수, 알림 메일을 처리한다.
 * 개인정보는 이 파일에 넣지 않는다. 수신자는 kcpc.org 업무 주소만 사용한다.
 * 폼 최초 생성(createForm)은 한 번만 실행했고, 이후 convertToGrid로 격자 형태로 바꿨다.
 */
var DASH_SHEET_ID = '1O2ByDPxbS4e2KhesoTaUtiWJ5G8pmxo7i7ZFm0g_i5A';
var RECIPIENTS = [
  'dave.choi@kcpc.org', 'youngmin.ma@kcpc.org', 'joseph.chung@kcpc.org',
  'seth.hammontree@kcpc.org', 'mark.kim@kcpc.org'
];
var ROWS = ['10/15(목) Thu', '10/16(금) Fri', '10/17(토) Sat'];
var COLS = ['A', 'B', 'C'];
var SHORT = ['A', 'B', 'C'];
var GRID_TITLE = '봉사 가능 시간대: 가능한 칸을 모두 체크해 주세요 / Check every slot you can cover';
var STATUS_TITLE = '현재 신청 현황 / Current sign-ups';

function props_() { return PropertiesService.getScriptProperties(); }

// 기존 체크박스 3개를 지우고 격자 문항 + 현황 문구로 바꾼다. 한 번만 실행.
function convertToGrid_DONE_() {
  var form = FormApp.openById(props_().getProperty('FORM_ID'));
  form.getItems(FormApp.ItemType.CHECKBOX).forEach(function (it) { form.deleteItem(it); });
  var st = form.addSectionHeaderItem();
  st.setTitle(STATUS_TITLE);
  var g = form.addCheckboxGridItem();
  g.setTitle(GRID_TITLE);
  g.setRows(ROWS);
  g.setColumns(COLS);
  g.setRequired(true);
  g.setHelpText('A, B는 횡단보도, C는 Route 29 보행 신호 버튼입니다. 지도의 A, B, C와 같습니다.');
  refresh_(form);
}

function loadMapBlob_() {
  var sh = SpreadsheetApp.openById(DASH_SHEET_ID).getSheetByName('FormImage');
  var v = sh.getDataRange().getValues();
  var b64 = '';
  for (var i = 0; i < v.length; i++) b64 += String(v[i][0]).replace(/^~/, '');
  return Utilities.newBlob(Utilities.base64Decode(b64), 'image/jpeg', 'map.jpg');
}

function onSubmit(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var form = FormApp.openById(props_().getProperty('FORM_ID'));
    var total = refresh_(form);
    syncDashboard_(form.getPublishedUrl(), total);
    if (e && e.response) notify_(e.response, total);
  } finally {
    lock.releaseLock();
  }
}

// 응답을 처음부터 다시 세어 현황 문구와 집계 탭을 갱신하고 총 신청 건수를 돌려준다.
function refresh_(form) {
  var responses = form.getResponses();
  var n = ROWS.map(function () { return COLS.map(function () { return 0; }); });
  responses.forEach(function (r) {
    r.getItemResponses().forEach(function (ir) {
      if (ir.getItem().getType() !== FormApp.ItemType.CHECKBOX_GRID) return;
      var ans = ir.getResponse();
      if (!ans) return;
      for (var i = 0; i < ROWS.length; i++) {
        var picked = ans[i];
        if (!picked) continue;
        [].concat(picked).forEach(function (c) {
          var j = COLS.indexOf(c);
          if (j >= 0) n[i][j]++;
        });
      }
    });
  });
  setStatusImage_(form, n);
  var rows = [['날짜 / Date'].concat(COLS)];
  ROWS.forEach(function (d, i) { rows.push([d].concat(n[i])); });
  var ss = SpreadsheetApp.openById(props_().getProperty('SS_ID'));
  var tab = ss.getSheetByName('집계') || ss.insertSheet('집계');
  tab.clear();
  tab.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  tab.getRange(1, 1, 1, rows[0].length).setFontWeight('bold').setWrap(true);
  return responses.length;
}

function notify_(resp, total) {
  var lines = [];
  resp.getItemResponses().forEach(function (ir) {
    var a = ir.getResponse();
    var title = ir.getItem().getTitle();
    if (ir.getItem().getType() === FormApp.ItemType.CHECKBOX_GRID) {
      ROWS.forEach(function (d, i) {
        var picked = a && a[i] ? [].concat(a[i]) : [];
        lines.push(d + ': ' + (picked.map(function (c) { return (SHORT[COLS.indexOf(c)] || '불가'); }).join(', ') || '-'));
      });
    } else {
      lines.push(title + ': ' + a);
    }
  });
  var ss = SpreadsheetApp.openById(props_().getProperty('SS_ID'));
  MailApp.sendEmail({
    to: (props_().getProperty('TEST_MODE') === '1' ? ['youngmin.ma@kcpc.org'] : RECIPIENTS).join(','),
    subject: (props_().getProperty('TEST_MODE') === '1' ? '[TEST] ' : '') + '[부흥회 교통 봉사] 새 신청 (총 ' + total + '건)',
    body: lines.join('\n') + '\n\n총 신청 건수 / Total sign-ups: ' + total + '\n응답 시트 / Responses: ' + ss.getUrl()
  });
}

function syncDashboard_(url, count) {
  var sh = SpreadsheetApp.openById(DASH_SHEET_ID).getSheetByName('Data');
  var v = sh.getDataRange().getValues();
  function put(key, val) {
    for (var i = 0; i < v.length; i++) {
      if (String(v[i][0]).trim() === key) { sh.getRange(i + 1, 2).setValue(val); return; }
    }
    sh.appendRow([key, val]);
    v.push([key, val]);
  }
  put('signup_url', url);
  put('signup_count', count);
}

// 현황 표 이미지 (Charts 서비스 표 차트). 제출 때마다 다시 그린다.
function tableBlob_(n) {
  var dt = Charts.newDataTable().addColumn(Charts.ColumnType.STRING, '날짜');
  var heads = ['A', 'B', 'C'];
  heads.forEach(function (h) { dt.addColumn(Charts.ColumnType.NUMBER, h); });
  ROWS.forEach(function (d, i) { dt.addRow([d.split(' ')[0]].concat(n[i])); });
  var chart = Charts.newTableChart().setDataTable(dt.build()).setDimensions(360, 120).build();
  return chart.getAs('image/png').setName('status.png');
}

function setStatusImage_(form, n) {
  var blob = tableBlob_(n);
  var items = form.getItems(FormApp.ItemType.IMAGE);
  for (var i = 0; i < items.length; i++) {
    if (items[i].getTitle() === STATUS_TITLE) { items[i].asImageItem().setImage(blob); return; }
  }
}

// 글자형 현황 문구를 표 이미지 문항으로 교체 (한 번만 실행).
function convertStatus_DONE_() {
  var form = FormApp.openById(props_().getProperty('FORM_ID'));
  var idx = -1;
  form.getItems(FormApp.ItemType.SECTION_HEADER).forEach(function (it) {
    if (it.getTitle() === STATUS_TITLE) { idx = it.getIndex(); form.deleteItem(it); }
  });
  var img = form.addImageItem();
  img.setTitle(STATUS_TITLE);
  img.setImage(tableBlob_(ROWS.map(function () { return COLS.map(function () { return 0; }); })));
  if (idx >= 0) form.moveItem(img.getIndex(), idx);
  refresh_(form);
}

// A/B/C 상세 안내 문구
var MAP_HELP = 'A 교회 앞 횡단보도 / Church crosswalk (노란 조끼 / yellow vest)\n' +
  '  예배 전 6:20-7:00 PM, 예배 후 차량이 한산해질 때까지\n' +
  'B 주차장 E 횡단보도 / Lot E crosswalk (노란 조끼 / yellow vest)\n' +
  '  예배 전 6:20-7:00 PM, 예배 후 차량이 한산해질 때까지\n' +
  'C Route 29 보행 신호 버튼 / Route 29 walk signal button (빨간 조끼 / red vest)\n' +
  '  예배 후 (After service)';

// 체크 격자를 필수 해제(한 칸만 해도 제출 가능)하고 제목을 바꾼다.
function updateInfo() {
  var form = FormApp.openById(props_().getProperty('FORM_ID'));
  form.getItems(FormApp.ItemType.CHECKBOX_GRID).forEach(function (it) {
    var g = it.asCheckboxGridItem();
    g.setRequired(false);
    g.setTitle('봉사 가능한 칸을 체크해 주세요 (한 칸만 해도 됩니다) / Check the slots you can cover (one is enough)');
    g.setHelpText('A, B는 횡단보도, C는 Route 29 보행 신호 버튼입니다. 지도의 A, B, C와 같습니다.');
  });
}

// 중복 항목 정리 (convertToGrid를 실수로 다시 실행했을 때 사용). 반복 실행 안전.
function repair() {
  var form = FormApp.openById(props_().getProperty('FORM_ID'));
  form.getItems(FormApp.ItemType.SECTION_HEADER).forEach(function (it) {
    if (it.getTitle() === STATUS_TITLE) form.deleteItem(it);
  });
  var grids = form.getItems(FormApp.ItemType.CHECKBOX_GRID);
  for (var i = 1; i < grids.length; i++) form.deleteItem(grids[i]);
  updateInfo();
}

// 지도 바로 아래에 위치별 안내 블록을 넣는다. 반복 실행 안전.
function addGuide() {
  var form = FormApp.openById(props_().getProperty('FORM_ID'));
  var T = '위치별 안내 / Location guide';
  form.getItems(FormApp.ItemType.SECTION_HEADER).forEach(function (it) {
    if (it.getTitle() === T) form.deleteItem(it);
  });
  var mapIdx = -1;
  form.getItems(FormApp.ItemType.IMAGE).forEach(function (it) {
    if (it.getTitle() !== STATUS_TITLE) { it.asImageItem().setHelpText(''); mapIdx = it.getIndex(); }
  });
  var g = form.addSectionHeaderItem();
  g.setTitle(T);
  g.setHelpText(MAP_HELP);
  if (mapIdx >= 0) form.moveItem(g.getIndex(), mapIdx + 1);
}

// 위치별 안내 카드 이미지. 라이브 프로젝트에는 PNG(1200x870, 크림 배경 + 네이비, A/B 노랑, C 빨강 배지)를
// base64 문자열 GUIDE_B64로 넣어 두었고, 이 저장소 사본에서는 용량 때문에 문자열을 생략했다.
// 반복 실행 안전: 기존 카드(도움말 'guide-card')를 지우고 지도 바로 아래에 다시 넣는다.
function addGuideImage() {
  var form = FormApp.openById(props_().getProperty('FORM_ID'));
  var T = '위치별 안내 / Location guide';
  form.getItems(FormApp.ItemType.SECTION_HEADER).forEach(function (it) {
    if (it.getTitle() === T) form.deleteItem(it);
  });
  form.getItems(FormApp.ItemType.IMAGE).forEach(function (it) {
    if (it.asImageItem().getHelpText() === 'guide-card') form.deleteItem(it);
  });
  var mapIdx = -1;
  form.getItems(FormApp.ItemType.IMAGE).forEach(function (it) {
    if (it.getTitle() !== STATUS_TITLE && it.asImageItem().getHelpText() !== 'guide-card') mapIdx = it.getIndex();
  });
  var img = form.addImageItem();
  img.setImage(Utilities.newBlob(Utilities.base64Decode(GUIDE_B64), 'image/png', 'guide.png'));
  img.setHelpText('guide-card');
  if (mapIdx >= 0) form.moveItem(img.getIndex(), mapIdx + 1);
}

var NA = '불가 / No';

// 날짜마다 한 칸 이상 필수(불가 열 포함), 설명 정리, 테스트 모드(메일은 youngmin만) 켜기.
function finalize() {
  var form = FormApp.openById(props_().getProperty('FORM_ID'));
  form.setDescription('부흥회 기간(10/15 목 ~ 10/17 토) 교통 안내 봉사자를 모집합니다. 가능한 시간대를 모두 선택해 주세요. 인원 제한은 없습니다.\n' +
    'We are recruiting traffic volunteers for the revival (Oct 15 to 17). Please check every slot you can cover. There is no cap.\n\n' +
    '문의 / Contact: 최혜웅 (dave.choi@kcpc.org)');
  form.getItems(FormApp.ItemType.CHECKBOX_GRID).forEach(function (it) {
    var g = it.asCheckboxGridItem();
    g.setColumns(COLS.concat([NA]));
    g.setRequired(true);
    g.setTitle('날짜마다 한 칸 이상 체크해 주세요. 불가하면 맨 오른쪽 "불가"를 체크해 주세요 / Check at least one box for each date. If you cannot serve, check "Not available"');
    g.setHelpText('A, B는 횡단보도, C는 Route 29 보행 신호 버튼입니다. 지도의 A, B, C와 같습니다. / A and B are crosswalks, C is the Route 29 walk signal button, as marked on the map.');
  });
  props_().setProperty('TEST_MODE', '1');
}

// 테스트 응답 삭제 + 테스트 모드 해제 + 집계/대시보드 0으로 복구.
function cleanupTest() {
  var form = FormApp.openById(props_().getProperty('FORM_ID'));
  form.deleteAllResponses();
  props_().setProperty('TEST_MODE', '0');
  var total = refresh_(form);
  syncDashboard_(form.getPublishedUrl(), total);
}

// 선택지를 지도의 A, B, C로 단순화하고 응답 시트에서 빈 열을 지운다 (실행 완료).
function simplify() {
  var form = FormApp.openById(props_().getProperty('FORM_ID'));
  form.getItems(FormApp.ItemType.CHECKBOX_GRID).forEach(function (it) {
    var g = it.asCheckboxGridItem();
    g.setColumns(COLS.concat([NA]));
    g.setRequired(true);
    g.setTitle('날짜별 봉사 위치 (지도의 A, B, C) / Position for each date (A, B, C on the map)');
    g.setHelpText('가능한 위치를 모두 체크하고, 못 하는 날은 "불가"를 체크해 주세요. A, B는 예배 전과 후, C는 예배 후입니다. / Check every position you can cover, or "No" if you cannot. A and B: before and after service. C: after service.');
  });
  var ss = SpreadsheetApp.openById(props_().getProperty('SS_ID'));
  var sh = ss.getSheetByName('Form Responses 1');
  for (var c = sh.getLastColumn(); c >= 1; c--) {
    var h = String(sh.getRange(1, c).getValue());
    if (h.indexOf('Available slots') >= 0 || h.indexOf('Check every slot') >= 0) sh.deleteColumn(c);
  }
  var blank = ss.getSheetByName('Sheet1');
  if (blank && blank.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(blank);
  refresh_(form);
}

// 지도와 위치별 안내를 한 장의 카드 이미지(JPEG, base64 CARD_B64)로 합쳐 폼 맨 위에 넣는다.
// 라이브 프로젝트에는 이미지 문자열이 들어 있고, 이 사본에서는 용량 때문에 생략했다. 반복 실행 안전.
function mergeCards() {
  var form = FormApp.openById(props_().getProperty('FORM_ID'));
  form.getItems(FormApp.ItemType.IMAGE).forEach(function (it) {
    var img = it.asImageItem();
    if (img.getHelpText() === 'guide-card' || it.getTitle().indexOf('위치 안내') === 0) form.deleteItem(it);
  });
  form.getItems(FormApp.ItemType.SECTION_HEADER).forEach(function (it) {
    if (it.getTitle() === '위치별 안내 / Location guide') form.deleteItem(it);
  });
  var card = form.addImageItem();
  card.setImage(Utilities.newBlob(Utilities.base64Decode(CARD_B64), 'image/jpeg', 'card.jpg'));
  card.setHelpText('guide-card');
  form.moveItem(card.getIndex(), 0);
}
