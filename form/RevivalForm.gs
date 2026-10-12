/**
 * 부흥회 교통 봉사자 신청 폼 (별도 Apps Script 프로젝트용)
 * createForm() 을 한 번 실행하면 폼, 응답 시트, 제출 트리거가 만들어진다.
 * 개인정보는 이 파일에 넣지 않는다. 수신자 이메일은 kcpc.org 업무 주소만 사용한다.
 */
var DASH_SHEET_ID = '1O2ByDPxbS4e2KhesoTaUtiWJ5G8pmxo7i7ZFm0g_i5A';
var RECIPIENTS = [
  'dave.choi@kcpc.org', 'youngmin.ma@kcpc.org', 'joseph.chung@kcpc.org',
  'seth.hammontree@kcpc.org', 'mark.kim@kcpc.org'
];
var DATES = ['10/15(목) Thu', '10/16(금) Fri', '10/17(토) Sat'];
var SLOTS = [
  '예배 전 A. 교회 앞 횡단보도 / Before service, A: church crosswalk (6:20-7:00 PM)',
  '예배 전 B. 주차장 E 횡단보도 / Before service, B: Lot E crosswalk (6:20-7:00 PM)',
  '예배 후 C. Route 29 보행 신호 버튼 / After service, C: Route 29 walk button',
  '예배 후 A. 교회 앞 횡단보도 (차량이 한산해질 때까지) / After service, A: church crosswalk (until traffic is light)',
  '예배 후 B. 주차장 E 횡단보도 (차량이 한산해질 때까지) / After service, B: Lot E crosswalk (until traffic is light)'
];
var TITLE_PREFIX = '봉사 가능 시간대 / Available slots: ';

function createForm() {
  var form = FormApp.create('부흥회 안수집사회 교통 봉사자 신청 / Revival Traffic Volunteer Sign-up');
  form.setDescription(
    '부흥회 기간(10/15 목 ~ 10/17 토) 교통 안내 봉사자를 모집합니다. 가능한 시간대를 모두 선택해 주세요. 인원 제한은 없습니다.\n' +
    'We are recruiting traffic volunteers for the revival (Oct 15 to 17). Please check every slot you can cover. There is no cap.\n\n' +
    'A, B (노란 조끼 / yellow vest): 보행자가 안전하게 건너도록 하면서 차량 흐름도 유지합니다. Help pedestrians cross safely while keeping traffic moving.\n' +
    'C (빨간 조끼 / red vest): 예배 후 Route 29 보행 신호 버튼을 눌러 녹색 신호를 늘려 더 많은 차량이 빠져나가게 합니다. After service, press the Route 29 walk button so the green lasts longer and more cars can exit.\n\n' +
    '문의 / Contact: 최혜웅 (dave.choi@kcpc.org)'
  );
  form.setCollectEmail(false);
  form.setAllowResponseEdits(false);
  form.setLimitOneResponsePerUser(false);
  form.setConfirmationMessage('신청해 주셔서 감사합니다. 최혜웅 집사님이 입력하신 전화번호로 연락드립니다. / Thank you. Dave Choi will contact you by phone.');

  var img = form.addImageItem();
  img.setTitle('위치 안내 / Locations (A, B, C)');
  img.setHelpText('A 교회 앞 횡단보도, B 주차장 E 횡단보도, C Route 29 보행 신호. Map: Google Maps satellite.');
  img.setImage(loadMapBlob_());

  form.addTextItem().setTitle('이름 / Name').setRequired(true);
  form.addTextItem().setTitle('전화번호 / Phone number').setHelpText('연락용으로만 사용됩니다. / Used only for contact.').setRequired(true);

  for (var i = 0; i < DATES.length; i++) {
    var item = form.addCheckboxItem();
    item.setTitle(TITLE_PREFIX + DATES[i]);
    item.setChoiceValues(SLOTS.map(function (s) { return s + ' (현재 0명)'; }));
    item.setRequired(false);
  }

  var ss = SpreadsheetApp.create('부흥회 교통 봉사 응답');
  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());
  ss.addViewers(RECIPIENTS.filter(function (e) { return e !== Session.getEffectiveUser().getEmail(); }));

  ScriptApp.newTrigger('onSubmit').forForm(form).onFormSubmit().create();

  var p = PropertiesService.getScriptProperties();
  p.setProperty('FORM_ID', form.getId());
  p.setProperty('SS_ID', ss.getId());
  syncDashboard_(form.getPublishedUrl(), 0);
  Logger.log('FORM_URL ' + form.getPublishedUrl());
  Logger.log('EDIT_URL ' + form.getEditUrl());
  Logger.log('SHEET_URL ' + ss.getUrl());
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
    var form = FormApp.openById(PropertiesService.getScriptProperties().getProperty('FORM_ID'));
    var total = refresh_(form);
    var last = e && e.response ? e.response : null;
    syncDashboard_(form.getPublishedUrl(), total);
    if (last) notify_(form, last, total);
  } finally {
    lock.releaseLock();
  }
}

function baseLabel_(s) { return String(s).replace(/ \(현재 \d+명\)$/, ''); }

// 응답을 처음부터 다시 세어 라벨의 (현재 N명)을 갱신하고 총 신청 건수를 돌려준다.
function refresh_(form) {
  var responses = form.getResponses();
  var counts = {};
  responses.forEach(function (r) {
    r.getItemResponses().forEach(function (ir) {
      var t = ir.getItem().getTitle();
      if (t.indexOf(TITLE_PREFIX) !== 0) return;
      var ans = ir.getResponse();
      if (!ans) return;
      [].concat(ans).forEach(function (a) {
        var k = t + '|' + baseLabel_(a);
        counts[k] = (counts[k] || 0) + 1;
      });
    });
  });
  var rows = [['날짜 / Date', '시간대·위치 / Slot', '신청 인원 / Count']];
  form.getItems(FormApp.ItemType.CHECKBOX).forEach(function (it) {
    var cb = it.asCheckboxItem();
    var t = cb.getTitle();
    if (t.indexOf(TITLE_PREFIX) !== 0) return;
    cb.setChoiceValues(SLOTS.map(function (s) {
      var n = counts[t + '|' + s] || 0;
      rows.push([t.replace(TITLE_PREFIX, ''), s, n]);
      return s + ' (현재 ' + n + '명)';
    }));
  });
  var ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SS_ID'));
  var tab = ss.getSheetByName('집계') || ss.insertSheet('집계');
  tab.clear();
  tab.getRange(1, 1, rows.length, 3).setValues(rows);
  tab.getRange(1, 1, 1, 3).setFontWeight('bold');
  return responses.length;
}

function notify_(form, resp, total) {
  var lines = [];
  resp.getItemResponses().forEach(function (ir) {
    var a = ir.getResponse();
    lines.push(ir.getItem().getTitle().replace(TITLE_PREFIX, '') + ': ' + ([].concat(a).map(baseLabel_).join(' / ') || '-'));
  });
  var ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SS_ID'));
  MailApp.sendEmail({
    to: RECIPIENTS.join(','),
    subject: '[부흥회 교통 봉사] 새 신청 (총 ' + total + '건)',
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
