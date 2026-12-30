/* Draws a completed check sheet as a letter-size PDF laid out like the paper form. */
(function () {
  'use strict';
  var CORE = window.EVAL_CORE, K = CORE.K;

  var PW = 612, PH = 792, ML = 40, TW = 532, C1 = 46, C2 = 50;
  var CX = ML + C1 + C2, CW = TW - C1 - C2;
  var FS = 9, PADX = 3, PADY = 1.3, BOTTOM = PH - 44;
  var INK = [12, 36, 150], BLACK = [0, 0, 0], GREY = [217, 217, 217], LIGHT = [242, 242, 242];

  var MAP = { '\u2019': '\x92', '\u2018': '\x91', '\u201c': '\x93', '\u201d': '\x94', '\u2013': '\x96',
    '\u2014': '\x97', '\u2022': '\x95', '\u2026': '\x85' };
  function clean(s) {
    return String(s == null ? '' : s)
      .replace(/[\u0100-\uffff]/g, function (ch) { return MAP[ch] || '?'; })
      .replace(/[\x00-\x08\x0b-\x1f\x7f-\x84\x86-\x90\x98-\x9f]/g, ' ');
  }

  /* ---- tokens and paragraphs ---- */

  function toks(text, style) {
    var out = [];
    style = style || {};
    CORE.parseRuns(text).forEach(function (r) {
      var st = { b: !!r.b || !!style.b, i: !!r.i || !!style.i, u: !!r.u || !!style.u, color: style.color, size: style.size };
      clean(r.t).split(/( +)/).forEach(function (w) {
        if (w === '') return;
        out.push({ t: w, sp: w.charAt(0) === ' ', st: st });
      });
    });
    return out;
  }
  function ink(text, style) {
    var s = { color: INK, b: true };
    if (style) for (var p in style) s[p] = style[p];
    /* typed text is taken as written, with no markup */
    return toks(String(text == null ? '' : text).replace(/[{}]/g, ' ').replace(/\s*\n\s*/g, ' '), s);
  }
  function box(on) { return { box: true, on: !!on }; }
  function gap(w) { return { gapW: w, sp: true, st: {} }; }

  function para(parts, o) {
    var p = { toks: [] };
    parts.forEach(function (x) {
      if (x == null) return;
      if (typeof x === 'string') p.toks = p.toks.concat(toks(x, o && o.style));
      else if (Array.isArray(x)) p.toks = p.toks.concat(x);
      else p.toks.push(x);
    });
    if (o) for (var k in o) if (k !== 'style') p[k] = o[k];
    return p;
  }

  /* Width as a PDF viewer draws it: no kerning. */
  var WIDE = { '\x91': 0.333, '\x92': 0.333, '\x93': 0.47, '\x94': 0.47, '\x96': 0.5, '\x97': 1, '\x95': 0.35, '\x85': 1 };
  function tw(doc, s) {
    var extra = 0;
    var base = String(s).replace(/[\x85\x91-\x97]/g, function (ch) { extra += WIDE[ch] || 0.5; return ''; });
    return (doc.getStringUnitWidth(base, { doKerning: false }) + extra) * doc.getFontSize();
  }

  function fontOf(st) { return st.b && st.i ? 'bolditalic' : st.b ? 'bold' : st.i ? 'italic' : 'normal'; }

  function measure(doc, t, size) {
    if (t.box) return size * 0.8 + 3;
    if (t.gapW) return t.gapW;
    doc.setFont('times', fontOf(t.st));
    doc.setFontSize(t.st.size || size);
    return tw(doc, t.t);
  }

  function layout(doc, p, width) {
    var size = p.size || FS, lines = [], cur = [], curW = 0;
    var avail = width - (p.indent || 0);
    function lim() { return avail - (lines.length ? (p.hang || 0) : 0); }
    function push() {
      while (cur.length && cur[cur.length - 1].sp) curW -= cur.pop().w;
      lines.push({ toks: cur, w: curW });
      cur = []; curW = 0;
    }
    var T = p.toks, i = 0;
    while (i < T.length) {
      var unit = [T[i]];
      if (T[i].box) {
        var j = i + 1;
        if (j < T.length && !T[j].box && !T[j].sp) { unit.push(T[j]); j++; }
        i = j;
      } else i++;
      var uw = 0;
      unit.forEach(function (t) { t.w = measure(doc, t, size); uw += t.w; });
      if (unit.length === 1 && unit[0].sp) {
        if (cur.length) { cur.push(unit[0]); curW += uw; }
        continue;
      }
      if (cur.length && curW + uw > lim()) push();
      if (unit.length === 1 && !unit[0].box && uw > lim()) {
        /* one long unbroken word: split it by characters */
        var t0 = unit[0], s = t0.t, piece = '';
        doc.setFont('times', fontOf(t0.st)); doc.setFontSize(t0.st.size || size);
        for (var c = 0; c < s.length; c++) {
          if (piece && tw(doc, piece + s.charAt(c)) > lim()) {
            cur.push({ t: piece, st: t0.st, w: tw(doc, piece) }); curW += tw(doc, piece);
            push(); piece = '';
          }
          piece += s.charAt(c);
        }
        if (piece) { var pw = tw(doc, piece); cur.push({ t: piece, st: t0.st, w: pw }); curW += pw; }
        continue;
      }
      cur = cur.concat(unit); curW += uw;
    }
    if (cur.length || !lines.length) push();
    var lh = size * 1.15;
    return { lines: lines, lh: lh, h: lines.length * lh + (p.after || 0), size: size };
  }

  function drawPara(doc, p, x, y, width) {
    var L = p._L, size = L.size;
    L.lines.forEach(function (line, li) {
      var cx = x + (p.indent || 0) + (li ? (p.hang || 0) : 0);
      if (p.align === 'c') cx = x + (width - line.w) / 2;
      else if (p.align === 'r') cx = x + width - line.w;
      var base = y + li * L.lh + size * 0.9;
      line.toks.forEach(function (t) {
        if (t.box) {
          var s = size * 0.8, by = base - s + 0.6;
          doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.6);
          doc.rect(cx, by, s, s, 'S');
          if (t.on) {
            doc.setDrawColor(INK[0], INK[1], INK[2]); doc.setLineWidth(1.4);
            doc.line(cx + 1.2, by + s * 0.55, cx + s * 0.42, by + s - 1);
            doc.line(cx + s * 0.42, by + s - 1, cx + s + 1.6, by - 1.6);
          }
        } else if (!t.gapW) {
          var col = t.st.color || BLACK;
          doc.setFont('times', fontOf(t.st)); doc.setFontSize(t.st.size || size);
          doc.setTextColor(col[0], col[1], col[2]);
          if (!t.sp) doc.text(t.t, cx, base);
          if (t.st.u) {
            doc.setDrawColor(col[0], col[1], col[2]); doc.setLineWidth(0.6);
            doc.line(cx, base + 1.3, cx + t.w, base + 1.3);
          }
        }
        cx += t.w;
      });
    });
  }

  /* ---- cells, bands, rows ---- */

  function cellH(doc, cell, w) {
    var h = 0;
    cell.paras.forEach(function (p) { p._L = layout(doc, p, w - 2 * PADX); h += p._L.h; });
    return h + 2 * PADY + (cell.minH || 0) * 0;
  }

  function measureBand(doc, band, w) {
    var h = 0;
    band.cells.forEach(function (c) {
      var ch = Math.max(cellH(doc, c.cell, (c.f1 - c.f0) * w), c.cell.minH || 0);
      if (ch > h) h = ch;
    });
    band.h = h;
    return h;
  }

  function drawBand(doc, band, x, y, w) {
    band.cells.forEach(function (c) {
      var cx = x + c.f0 * w, cw = (c.f1 - c.f0) * w;
      doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.6);
      if (c.cell.fill) {
        doc.setFillColor(c.cell.fill[0], c.cell.fill[1], c.cell.fill[2]);
        doc.rect(cx, y, cw, band.h, 'FD');
      } else doc.rect(cx, y, cw, band.h, 'S');
      var py = y + PADY;
      c.cell.paras.forEach(function (p) {
        drawPara(doc, p, cx + PADX, py, cw - 2 * PADX);
        py += p._L.h;
      });
    });
  }

  function one(paras, o) {
    var cell = { paras: paras };
    if (o) for (var k in o) cell[k] = o[k];
    return { cells: [{ f0: 0, f1: 1, cell: cell }] };
  }

  function grid(cells, n, f0, f1) {
    /* cells: array of cell objects laid out n per band between fractions f0..f1 */
    var bands = [];
    for (var i = 0; i < cells.length; i += n) {
      var b = { cells: [] };
      for (var j = 0; j < n; j++) {
        var c = cells[i + j] || { paras: [] };
        b.cells.push({ f0: f0 + (f1 - f0) * j / n, f1: f0 + (f1 - f0) * (j + 1) / n, cell: c });
      }
      bands.push(b);
    }
    return bands;
  }

  function notePara(text, indent) {
    return para([toks('Note: ', { i: true, color: INK, size: 8.5 }), ink(text, { b: false, i: true, size: 8.5 })],
      { size: 8.5, indent: indent || 0 });
  }

  function itemCell(row, ci, ii, it, st) {
    var key = K.item(row, ci, ii);
    var first = [box(st.chk[key]), it.t];
    if (it.field && st.val[key]) first.push(' ', ink(st.val[key]));
    else if (it.lbl && !it.field) first.push(' ', toks(it.lbl, { i: true }));
    var paras = [para(first, { hang: 10 })];
    if (it.field && it.lbl) paras.push(para([toks(it.lbl, { i: true })]));
    return { paras: paras };
  }

  function textParas(t) {
    return String(t).split('\n').map(function (ln) {
      var lead = ln.length - ln.replace(/^ +/, '').length;
      return para([ln.replace(/^ +/, '')], { indent: lead * 4 });
    });
  }

  function buildRows(form, st) {
    var rows = [];
    form.rows.forEach(function (r) {
      var note = st.notes[r.id], bands, paras, row;
      if (r.k === 'sec') {
        rows.push({ kind: 'sec', bands: [one([para([toks(r.t, { b: true })])])] });
        return;
      }
      if (r.k === 'bar') {
        rows.push({ kind: 'bar', full: true, bands: [one([para([toks(r.t || ' ', { b: true, color: [255, 255, 255] })], { align: 'c' })], { fill: [0, 0, 0] })] });
        return;
      }
      if (r.k === 'info') {
        rows.push({ kind: 'info', full: true, bands: [one([para([r.t], { align: 'c' })])] });
        return;
      }
      if (r.k === 'field') {
        paras = [para([r.t, ' ', ink(st.val[K.field(r)] || '')])];
        if (note) paras.push(notePara(note));
        rows.push({ kind: 'plain', bands: [one(paras, { minH: 24 })] });
        return;
      }
      if (r.k === 'rec') {
        bands = [one([para([toks(r.title, { b: true })])])];
        r.lines.forEach(function (ln, li) {
          var b = { cells: [{ f0: 0, f1: 0.2, cell: { paras: [para([toks(ln.label, { b: true })])] } }] };
          ln.items.forEach(function (t, ii) {
            b.cells.push({ f0: 0.2 + 0.2 * ii, f1: 0.4 + 0.2 * ii,
              cell: { paras: [para([box(st.chk[K.rec(r, li, ii)]), t])] } });
          });
          bands.push(b);
        });
        if (note) bands.push(one([notePara(note)]));
        rows.push({ kind: 'plain', bands: bands });
        return;
      }
      row = { kind: 'pts', possible: CORE.fmt(r.pts), awarded: CORE.fmt(CORE.rowScore(r, st)) };
      if (r.k === 'row') {
        paras = textParas(r.t);
        if (r.boxes) {
          var bx = [];
          r.boxes.forEach(function (b, j) {
            if (j) bx.push(gap(r.inline ? 22 : 12));
            bx.push(box(st.chk[K.box(r, j)]), b.t);
          });
          if (r.inline) paras[0].toks = paras[0].toks.concat([gap(8)], para(bx).toks);
          else paras.push(para(bx));
        }
        if (note) paras.push(notePara(note));
        row.bands = [one(paras)];
      } else {
        bands = [];
        if (r.title) {
          bands.push(one([para([r.plainTitle ? r.title : toks(r.title, { b: true })],
            { align: r.titleAlign === 'l' ? 'l' : 'c' })], r.cols.length === 1 && r.titleAlign !== 'l' ? { fill: LIGHT } : null));
        }
        if (r.cols.length === 2) {
          var SPLIT = 0.54;
          var heads = { cells: [] };
          r.cols.forEach(function (c, ci) {
            var hp = [para([toks(c.head, { b: true }), ' ', toks(c.hn || '', { i: true })], { align: 'c' })];
            if (c.sub) hp.push(para([toks(c.sub, { i: true })], { align: 'c' }));
            heads.cells.push({ f0: ci ? SPLIT : 0, f1: ci ? 1 : SPLIT, cell: { paras: hp, fill: LIGHT } });
          });
          bands.push(heads);
          if (r.cols[0].grid) {
            var g0 = grid(r.cols[0].items.map(function (it, ii) { return itemCell(r, 0, ii, it, st); }), r.cols[0].grid, 0, SPLIT);
            var g1 = grid(r.cols[1].items.map(function (it, ii) { return itemCell(r, 1, ii, it, st); }), r.cols[1].grid, SPLIT, 1);
            for (var gi = 0; gi < Math.max(g0.length, g1.length); gi++) {
              bands.push({ cells: (g0[gi] ? g0[gi].cells : []).concat(g1[gi] ? g1[gi].cells : []) });
            }
          } else {
            var lists = { cells: [] };
            r.cols.forEach(function (c, ci) {
              var ps = [];
              c.items.forEach(function (it, ii) { ps = ps.concat(itemCell(r, ci, ii, it, st).paras); });
              lists.cells.push({ f0: ci ? SPLIT : 0, f1: ci ? 1 : SPLIT, cell: { paras: ps } });
            });
            bands.push(lists);
          }
        } else {
          var c0 = r.cols[0];
          bands = bands.concat(grid(c0.items.map(function (it, ii) { return itemCell(r, 0, ii, it, st); }), c0.grid || 1, 0, 1));
        }
        if (note) bands.push(one([notePara(note)]));
        row.bands = bands;
      }
      rows.push(row);
    });
    rows.push({ kind: 'total', possible: CORE.fmt(form.total), awarded: CORE.fmt(CORE.total(form, st)),
      bands: [one([para([toks('TOTAL POINTS', { b: true, size: 11 })], { size: 11 })], { fill: GREY })] });
    return rows;
  }

  function critBands(form, st, tb) {
    var bands = [];
    bands.push(one([para([toks(tb.title, { b: true })])], { fill: GREY }));
    tb.rows.forEach(function (pair) {
      var b = { cells: [] };
      pair.forEach(function (cell, ci) {
        var ps = [];
        cell.forEach(function (c) {
          var head = c.nobox ? [c.t] : [box(CORE.critOn(c, form, st)), c.t];
          ps.push(para(head, { hang: c.nobox ? 0 : 10 }));
          (c.sub || []).forEach(function (t, k) {
            ps.push(para([box(st.crit[K.sub(c, k)]), t], { indent: c.nobox ? 0 : 30, hang: 10 }));
          });
          if (c.tail) ps.push(para([c.tail]));
          if (st.notes[c.id]) ps.push(notePara(st.notes[c.id], 10));
        });
        b.cells.push({ f0: ci * 0.5, f1: ci * 0.5 + 0.5, cell: { paras: ps } });
      });
      bands.push(b);
    });
    return bands;
  }

  /* ---- page furniture ---- */

  function header(doc, form, st, logo, first) {
    if (logo) { try { doc.addImage(logo, 'PNG', ML - 4, 24, 56, 59); } catch (e) { /* no logo */ } }
    doc.setTextColor(0, 0, 0);
    doc.setFont('times', 'bold'); doc.setFontSize(17);
    doc.text('EMT PRACTICAL EXAMINATION', PW / 2, 46, { align: 'center' });
    var y = 46;
    doc.setFontSize(12.5);
    form.header.forEach(function (h) { y += 15; doc.text(clean(h), PW / 2, y, { align: 'center' }); });
    y += 8;
    doc.setDrawColor(90, 90, 90); doc.setLineWidth(0.6);
    doc.line(PW / 2 - 110, y, PW / 2 + 110, y);
    y = Math.max(y, 84);
    if (first) {
      y += 24;
      doc.setFont('times', 'bold'); doc.setFontSize(13.5);
      doc.text(clean(form.title), PW / 2, y, { align: 'center' });
      y += 26;
      doc.setFont('times', 'normal'); doc.setFontSize(12);
      var x = 96;
      doc.text('Trainee:', x, y);
      var tx = x + tw(doc, 'Trainee: ');
      doc.setDrawColor(0, 0, 0); doc.line(tx, y + 1.5, tx + 240, y + 1.5);
      var ex = tx + 250;
      doc.text('EID:', ex, y);
      var evx = ex + tw(doc, 'EID: ');
      doc.line(evx, y + 1.5, evx + 100, y + 1.5);
      doc.setFont('times', 'bold'); doc.setTextColor(INK[0], INK[1], INK[2]);
      doc.text(fit(doc, clean(st.trainee), 236), tx + 3, y - 0.5);
      doc.text(fit(doc, clean(st.eid), 96), evx + 3, y - 0.5);
      doc.setTextColor(0, 0, 0);
      y += 14;
    } else {
      y += 10;
      doc.setFont('times', 'normal'); doc.setFontSize(9);
      doc.text(clean('Trainee: ' + (st.trainee || '') + '     EID: ' + (st.eid || '')), ML + TW, y, { align: 'right' });
      y += 6;
    }
    return y;
  }

  function fit(doc, s, w) {
    if (tw(doc, s) <= w) return s;
    while (s.length > 1 && tw(doc, s + '...') > w) s = s.slice(0, -1);
    return s + '...';
  }

  function usDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    return m ? m[2] + '/' + m[3] + '/' + m[1] : (iso || '');
  }

  /* ---- main ---- */

  function build(form, st, opts) {
    opts = opts || {};
    var jsPDF = window.jspdf.jsPDF;
    var doc = new jsPDF({ unit: 'pt', format: 'letter', compress: true });
    doc.setProperties({ title: clean(form.title), subject: 'EMT Practical Examination' });
    var y = header(doc, form, st, opts.logo, true);

    function newPage() { doc.addPage(); y = header(doc, form, st, opts.logo, false); }
    function need(h) { if (y + h > BOTTOM) newPage(); }

    /* column heads */
    doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.6);
    doc.rect(ML, y, C1, 24, 'S'); doc.rect(ML + C1, y, C2, 24, 'S');
    doc.setFont('times', 'bold'); doc.setFontSize(8.5); doc.setTextColor(0, 0, 0);
    doc.text('Possible', ML + C1 / 2, y + 9.5, { align: 'center' }); doc.text('Points', ML + C1 / 2, y + 19.5, { align: 'center' });
    doc.text('Points', ML + C1 + C2 / 2, y + 9.5, { align: 'center' }); doc.text('Awarded', ML + C1 + C2 / 2, y + 19.5, { align: 'center' });
    y += 24;

    buildRows(form, st).forEach(function (row) {
      var w = row.full ? TW : CW, x = row.full ? ML : CX, h = 0;
      row.bands.forEach(function (b) { h += measureBand(doc, b, w); });
      need(h);
      if (!row.full) {
        doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.6);
        var grey = row.kind === 'sec';
        if (grey) doc.setFillColor(GREY[0], GREY[1], GREY[2]);
        doc.rect(ML, y, C1, h, grey ? 'FD' : 'S');
        doc.rect(ML + C1, y, C2, h, grey ? 'FD' : 'S');
        if (grey) row.bands[0].cells[0].cell.fill = GREY;
        if (row.possible != null) {
          var big = row.kind === 'total';
          doc.setFont('times', big ? 'bold' : 'normal'); doc.setFontSize(big ? 11 : FS); doc.setTextColor(0, 0, 0);
          doc.text(row.possible, ML + C1 / 2, y + PADY + (big ? 9.6 : 8.1), { align: 'center' });
          doc.setFont('times', 'bold'); doc.setFontSize(big ? 11.5 : 10); doc.setTextColor(INK[0], INK[1], INK[2]);
          doc.text(row.awarded, ML + C1 + C2 / 2, y + PADY + (big ? 9.8 : 8.3), { align: 'center' });
          doc.setTextColor(0, 0, 0);
        }
      }
      var by = y;
      row.bands.forEach(function (b) { drawBand(doc, b, x, by, w); by += b.h; });
      y += h;
    });

    /* critical fails */
    form.crit.forEach(function (tb) {
      var bands = critBands(form, st, tb), h = 0;
      bands.forEach(function (b) { h += measureBand(doc, b, TW); });
      y += 12;
      if (y + h > BOTTOM && h < BOTTOM - 110) newPage();
      bands.forEach(function (b) {
        need(b.h);
        drawBand(doc, b, ML, y, TW); y += b.h;
      });
    });

    need(40);
    y += 11;
    doc.setFont('times', 'bold'); doc.setFontSize(FS); doc.setTextColor(0, 0, 0);
    doc.text('Please Elaborate on Critical Failure in Notes Section', PW / 2, y, { align: 'center' });
    y += 20;
    doc.text('NOTES/CONSTRUCTIVE FEEDBACK:', ML, y);
    y += 5;
    var fbLines = 0;
    String(st.feedback || '').split('\n').forEach(function (ln) {
      var p = para([ink(ln, { b: false, size: 10.5 })], { size: 10.5 });
      p._L = layout(doc, p, TW - 8);
      p._L.lines.forEach(function (line) {
        need(p._L.lh + 2);
        var solo = { toks: line.toks, _L: { lines: [line], lh: p._L.lh, size: p._L.size } };
        drawPara(doc, solo, ML + 4, y, TW - 8);
        y += p._L.lh; fbLines++;
      });
    });
    if (fbLines < 2) y += (2 - fbLines) * 12;

    /* closing box */
    var rem = para([ink(st.remediation || '', { b: false, size: 10.5 })], { size: 10.5 });
    rem._L = layout(doc, rem, TW - 24);
    var remH = st.remediation ? rem._L.h : 14;
    var boxH = 96 + remH + 12;
    y += 8;
    if (y + boxH > BOTTOM) newPage();
    else y = Math.min(BOTTOM - boxH, y + 60);
    doc.setDrawColor(0, 0, 0); doc.setLineWidth(1);
    doc.rect(ML - 8, y, TW + 16, boxH, 'S');
    var bx = ML + 6, ly = y + 22, big = 12;
    function label(s, x, yy) { doc.setFont('times', 'normal'); doc.setFontSize(big); doc.setTextColor(0, 0, 0); doc.text(s, x, yy); return x + tw(doc, s); }
    function value(s, x, yy, w) {
      doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.6); doc.line(x, yy + 1.5, x + w, yy + 1.5);
      doc.setFont('times', 'bold'); doc.setFontSize(big); doc.setTextColor(INK[0], INK[1], INK[2]);
      doc.text(fit(doc, clean(s || ''), w - 4), x + 2, yy - 0.5); doc.setTextColor(0, 0, 0);
      return x + w;
    }
    function tick(on, x, yy, text) {
      var p = para([box(on), toks(text, { size: big })], { size: big });
      p._L = layout(doc, p, 300);
      drawPara(doc, p, x, yy - big * 0.9, 300);
      return x + p._L.lines[0].w;
    }
    var x = label('Scenario Number Tested: ', bx, ly);
    form.scenarios.forEach(function (n) { x = tick(st.scenario === n, x, ly, ' ' + n) + 10; });
    x = label('Scenario Time: ', ML + TW * 0.64, ly);
    value(st.time, x, ly, ML + TW - 4 - x);
    ly += 26;
    x = label('Pass: ', bx, ly);
    x = tick(st.pass === 'YES', x, ly, ' YES') + 12;
    tick(st.pass === 'NO', x, ly, ' NO');
    tick(st.retest, ML + TW - 78, ly, ' RETEST');
    ly += 26;
    x = label('Exam Proctor: ', bx, ly);
    x = value(st.proctor, x, ly, 132);
    x = label(' Signature: ', x, ly);
    var sx = x, sw = 150;
    doc.setLineWidth(0.6); doc.line(sx, ly + 1.5, sx + sw, ly + 1.5);
    if (st.sig) {
      var ih = 30, iw = Math.min(sw - 4, ih * (st.sigAspect || 4));
      ih = iw / (st.sigAspect || 4);
      try { doc.addImage(st.sig, 'PNG', sx + 2, ly + 3 - ih, iw, ih); } catch (e) { /* no signature */ }
    }
    x = label(' Date: ', sx + sw, ly);
    value(usDate(st.date), x, ly, ML + TW - 4 - x);
    ly += 24;
    doc.setFont('times', 'normal'); doc.setFontSize(big);
    doc.text('Remediation Notes:', bx, ly);
    doc.line(bx, ly + 1.5, bx + tw(doc, 'Remediation Notes:'), ly + 1.5);
    if (st.remediation) drawPara(doc, rem, bx + 4, ly + 6, TW - 24);

    /* footers */
    var n = doc.getNumberOfPages();
    for (var pg = 1; pg <= n; pg++) {
      doc.setPage(pg);
      doc.setFont('times', 'normal'); doc.setFontSize(10); doc.setTextColor(0, 0, 0);
      if (form.revised) doc.text(form.revised, ML, PH - 26);
      doc.setFontSize(8.5); doc.setTextColor(90, 90, 90);
      doc.text('Page ' + pg + ' of ' + n, ML + TW, PH - 26, { align: 'right' });
    }
    return doc;
  }

  function fileName(form, st, ctx) {
    var d = st.date || '';
    var parts = [
      [ctx.cls, 'EMT Mod', ctx.mod, form.short].filter(Boolean).join(' '),
      [st.trainee, st.eid].filter(Boolean).join(' ') || 'No name',
      st.scenario ? 'Scenario ' + st.scenario : '',
      d
    ].filter(Boolean);
    return parts.join(' - ').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 150) + '.pdf';
  }

  window.EVAL_PDF = { build: build, fileName: fileName };
})();
