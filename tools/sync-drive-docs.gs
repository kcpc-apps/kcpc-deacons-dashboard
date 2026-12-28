// Drive 읽기본 동기화 (SOP 12절)
// GitHub 저장소의 .md 정본을 공유 드라이브 03_SOP의 Google 문서에 같은 문서 ID로 써 넣는다.
// 정본: kcpc-apps/kcpc-deacons-dashboard 저장소의 .md 파일 (main 브랜치).
// 실행: Apps Script 프로젝트 "KCPC 대시보드 문서 동기화"에서 syncDriveDocs()를 실행한다.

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
