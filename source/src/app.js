/* Evaluator check sheet: screen, scoring, clock, signature and PDF hand-off.
   Sheets (the one on screen plus those set aside in app.open, unsaved or already saved as a
   PDF) are mirrored to this tab's sessionStorage, so an accidental reload does not lose them
   and a saved sheet can be reopened. A sheet leaves that store when it is discarded or cleared,
   and the browser drops the store when the tab closes.
   Nothing else is stored, and nothing is sent anywhere. */
(function () {
  'use strict';
  var F = window.EVAL_FORMS, CORE = window.EVAL_CORE, K = CORE.K, PDF = window.EVAL_PDF;

  function $(s, root) { return (root || document).querySelector(s); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function rich(parent, t) {
    CORE.parseRuns(t).forEach(function (r) {
      if (!r.b && !r.i && !r.u) { parent.appendChild(document.createTextNode(r.t)); return; }
      var s = el('span', (r.b ? 'b ' : '') + (r.i ? 'i ' : '') + (r.u ? 'u' : ''), r.t);
      parent.appendChild(s);
    });
    return parent;
  }
  function todayIso() {
    var d = new Date(), m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }

  var app = {
    cls: 'TC40', mod: null, examLabel: '', form: null, st: null, dirty: false,
    cur: null,   /* the sheet on screen: { mod, examLabel, form, st, sig, timer, saved, everSaved, savedAt } */
    open: [],    /* sheets set aside: unsaved ones, and saved ones kept so they can be reopened */
    proctor: '', date: '',
    timer: { running: false, start: 0, acc: 0, tick: null },
    sig: null
  };
  window.EVAL_APP = app;

  var root = $('#app');

  /* ================= keeping sheets across a reload ================= */

  var KEEP = 'emt-eval-unsaved-v1', keepTimer = null;
  function store() { try { return window.sessionStorage; } catch (e) { return null; } }

  function snap(d, timer, strokes) {
    var st = {}, k;
    for (k in d.st) if (k !== 'sig' && k !== 'sigAspect') st[k] = d.st[k];
    return { mod: d.mod, examLabel: d.examLabel, formId: d.form.id, st: st, sig: strokes, timer: timer,
      saved: d === app.cur ? isSaved() : !!d.saved, everSaved: !!d.everSaved, savedAt: d.savedAt || '',
      uploads: d.uploads || 0 };
  }
  /* The sheet on screen has a PDF and has not been changed since. */
  function isSaved() { return !!(app.cur && app.cur.everSaved && !app.dirty); }
  function waiting(saved) {
    return app.open.filter(function (d) { return d !== app.cur && !!d.saved === saved; });
  }

  /* Writes the kept sheets to the tab's session store, or empties it when there are none. */
  function keepNow() {
    clearTimeout(keepTimer); keepTimer = null;
    var s = store(); if (!s) return;
    try {
      var t = app.timer, list = [], onScreen = -1;
      app.open.forEach(function (d) {
        if (d === app.cur) return;
        list.push(snap(d, d.timer, d.sig));
      });
      if (app.cur && (app.dirty || app.cur.everSaved)) {
        onScreen = list.length;
        list.push(snap(app.cur, { running: t.running, start: t.start, acc: t.acc }, app.sig ? app.sig.strokes() : app.cur.sig));
      }
      if (!list.length) { s.removeItem(KEEP); return; }
      s.setItem(KEEP, JSON.stringify({ cls: app.cls, proctor: app.proctor, date: app.date, onScreen: onScreen, sheets: list }));
    } catch (e) { /* a full or blocked store only means no reload protection */ }
  }
  function keepSoon() { if (!keepTimer) keepTimer = setTimeout(keepNow, 400); }

  /* Reads the kept sheets back after a reload. Returns the one that was on screen, if any. */
  function keepLoad() {
    var s = store(), raw = null, back = null;
    try { raw = s && s.getItem(KEEP); } catch (e) { raw = null; }
    if (!raw) return null;
    try {
      var data = JSON.parse(raw), blank = CORE.newState();
      if (typeof data.cls === 'string') app.cls = data.cls;
      if (typeof data.proctor === 'string') app.proctor = data.proctor;
      if (typeof data.date === 'string') app.date = data.date;
      (data.sheets || []).forEach(function (x, i) {
        var form = F.FORMS[x.formId];
        if (!form || !x.st) return;
        var st = {}, k;
        for (k in blank) st[k] = Object.prototype.hasOwnProperty.call(x.st, k) ? x.st[k] : blank[k];
        var tm = x.timer || {};
        var d = { mod: x.mod, examLabel: x.examLabel, form: form, st: st, sig: x.sig || [],
          timer: { running: !!tm.running, start: +tm.start || 0, acc: +tm.acc || 0 },
          saved: !!x.saved, everSaved: !!x.everSaved, savedAt: x.savedAt || '', uploads: +x.uploads || 0 };
        app.open.push(d);
        if (i === data.onScreen) back = d;
      });
    } catch (e) { app.open = []; back = null; }
    return back;
  }

  function fineText() {
    return (central.on ? 'Save PDF files each sheet in the county folder. ' : 'Each sheet leaves as a PDF when you tap Save PDF. ') +
      'Sheets are also held in this browser tab, so you can get back to them, until you clear them or close the tab.' +
      (central.on ? '' : ' Nothing is sent anywhere.');
  }

  /* ================= start screen ================= */

  /* Sets the sheet on screen aside. An unsaved sheet and a sheet already saved as a PDF both
     stay in app.open; an untouched one is dropped. Its clock keeps its state. */
  function park() {
    var d = app.cur, t = app.timer;
    clearInterval(t.tick); t.tick = null;
    if (d) {
      var at = app.open.indexOf(d);
      if (app.dirty || d.everSaved) {
        d.saved = isSaved();
        d.sig = app.sig ? app.sig.strokes() : [];
        d.timer = { running: t.running, start: t.start, acc: t.acc };
        if (!t.running && !d.st.timeManual && t.acc > 0) d.st.time = CORE.mmss(t.acc);
        if (at < 0) app.open.push(d);
      } else if (at >= 0) app.open.splice(at, 1);
    }
    t.running = false; t.start = 0; t.acc = 0;
    app.cur = null; app.form = null; app.st = null; app.sig = null; app.dirty = false;
    keepNow();
  }

  function draftMs(d) { return d.timer.acc + (d.timer.running ? Date.now() - d.timer.start : 0); }

  function clearSheets(list) {
    list.forEach(function (d) { var at = app.open.indexOf(d); if (at >= 0) app.open.splice(at, 1); });
    keepNow();
    showHome();
  }

  function openList(saved) {
    var list = waiting(saved);
    var box = el('div', 'step drafts ' + (saved ? 'saved' : 'unsaved'));
    box.appendChild(el('h2', '', saved ? 'Saved sheets' : 'Sheets in progress'));
    list.forEach(function (d) {
      var who = d.st.trainee.trim() || 'No name yet';
      var row = el('div', 'draft');
      var go = el('button', 'dgo'); go.type = 'button';
      go.appendChild(el('b', '', who));
      var bits = ['Mod ' + d.mod + ' \u00b7 ' + d.examLabel,
        CORE.fmt(CORE.total(d.form, d.st)) + ' / ' + CORE.fmt(d.form.total)];
      if (saved) bits.push('PDF saved' + (d.savedAt ? ' ' + d.savedAt : ''));
      else {
        if (d.everSaved) bits.push('changed since its PDF');
        if (d.timer.running) bits.push('clock running');
        else if (draftMs(d) > 0) bits.push('clock ' + CORE.mmss(draftMs(d)));
      }
      go.appendChild(el('span', '', bits.join(' \u00b7 ')));
      go.addEventListener('click', function () { resume(d); });
      var x = el('button', 'ghost sm', saved ? 'Clear' : 'Discard'); x.type = 'button';
      x.addEventListener('click', function () {
        var what = who + ', Mod ' + d.mod + ' ' + d.examLabel + '.';
        if (saved) dialog('Clear this saved sheet?', [what, 'Its PDF is already saved. This only takes the sheet off this iPad.'],
          [{ label: 'Keep' }, { label: 'Clear', cls: 'primary', fn: function () { clearSheets([d]); } }]);
        else dialog('Discard this sheet?', [what, d.everSaved ? 'Changes made since its PDF was saved will be lost.' :
          'It has not been saved as a PDF. Discarding clears it for good.'],
          [{ label: 'Keep' }, { label: 'Discard', cls: 'danger', fn: function () { clearSheets([d]); } }]);
      });
      row.appendChild(go); row.appendChild(x);
      box.appendChild(row);
    });
    if (saved && list.length > 1) {
      var all = el('button', 'ghost sm clearall', 'Clear all saved sheets'); all.type = 'button';
      all.addEventListener('click', function () {
        dialog('Clear all saved sheets?', [list.length + ' saved sheets come off this iPad. Their PDFs are already saved.'],
          [{ label: 'Keep' }, { label: 'Clear all', cls: 'primary', fn: function () { clearSheets(list); } }]);
      });
      box.appendChild(all);
    }
    return box;
  }

  function showHome() {
    park();
    root.innerHTML = '';
    document.body.className = 'at-home';
    var h = el('div', 'home');
    var logo = el('img', 'hlogo'); logo.src = window.EVAL_LOGO; logo.alt = '';
    h.appendChild(logo);
    h.appendChild(el('h1', '', 'EMT Practical Examination'));
    h.appendChild(el('p', 'sub', 'Evaluator check sheets'));

    var cl = el('label', 'cls');
    cl.appendChild(el('span', '', 'Class'));
    var ci = el('input'); ci.type = 'text'; ci.value = app.cls; ci.autocomplete = 'off'; ci.setAttribute('autocapitalize', 'characters');
    ci.addEventListener('input', function () { app.cls = ci.value.trim(); keepSoon(); });
    cl.appendChild(ci);
    h.appendChild(cl);
    if (waiting(false).length) h.appendChild(openList(false));
    if (waiting(true).length) h.appendChild(openList(true));

    var s1 = el('div', 'step'); s1.appendChild(el('h2', '', 'Module'));
    var b1 = el('div', 'btns'); s1.appendChild(b1);
    var s2 = el('div', 'step'); s2.appendChild(el('h2', '', 'Exam'));
    var b2 = el('div', 'btns'); s2.appendChild(b2);
    var s3 = el('div', 'step'); s3.appendChild(el('h2', '', 'Trauma sheet'));
    var b3 = el('div', 'btns'); s3.appendChild(b3);
    s2.hidden = true; s3.hidden = true;

    function pick(container, btn) {
      Array.prototype.forEach.call(container.children, function (c) { c.classList.remove('sel'); });
      btn.classList.add('sel');
    }

    F.MODS.forEach(function (m) {
      var b = el('button', 'big', 'Mod ' + m.mod); b.type = 'button';
      b.addEventListener('click', function () {
        pick(b1, b); app.mod = m.mod;
        b2.innerHTML = ''; b3.innerHTML = ''; s2.hidden = false; s3.hidden = true;
        m.exams.forEach(function (x) {
          var e = el('button', 'big', x.label); e.type = 'button';
          e.addEventListener('click', function () {
            pick(b2, e);
            if (x.form) { openSheet(F.FORMS[x.form], x.label); return; }
            b3.innerHTML = ''; s3.hidden = false;
            x.pick.forEach(function (p) {
              var pb = el('button', 'big', p.label); pb.type = 'button';
              pb.addEventListener('click', function () { openSheet(F.FORMS[p.form], x.label + ' - ' + p.label); });
              b3.appendChild(pb);
            });
          });
          b2.appendChild(e);
        });
      });
      b1.appendChild(b);
    });

    h.appendChild(s1); h.appendChild(s2); h.appendChild(s3);
    var fine = el('p', 'fine', fineText()); fine.id = 'fine';
    h.appendChild(fine);
    root.appendChild(h);
    window.scrollTo(0, 0);
  }

  /* ================= sheet ================= */

  function openSheet(form, label) {
    var mod = app.mod;
    park();
    var st = CORE.newState();
    st.proctor = app.proctor;
    st.date = app.date || todayIso();
    app.cur = { mod: mod, examLabel: label, form: form, st: st, sig: [], timer: { running: false, start: 0, acc: 0 },
      saved: false, everSaved: false, savedAt: '' };
    app.mod = mod; app.form = form; app.examLabel = label; app.st = st;
    app.dirty = false;
    buildSheet();
    window.scrollTo(0, 0);
  }

  /* Brings a sheet that was set aside back on screen, as it was left. */
  function resume(d) {
    park();
    app.cur = d; app.mod = d.mod; app.form = d.form; app.examLabel = d.examLabel; app.st = d.st;
    app.dirty = !d.saved;
    var t = app.timer;
    t.running = d.timer.running; t.start = d.timer.start; t.acc = d.timer.acc;
    buildSheet();
    if (t.running) { clearInterval(t.tick); t.tick = setInterval(showClock, 500); }
    showClock();
    keepNow();
    window.scrollTo(0, 0);
  }

  /* Puts the values held in memory back into a freshly built sheet. */
  function restore(paper) {
    var st = app.st;
    Array.prototype.forEach.call(paper.querySelectorAll('input[type=checkbox][data-k]'), function (i) {
      if (i.hasAttribute('data-auto')) return;
      var store = i.hasAttribute('data-c') ? st.crit : st.chk;
      i.checked = !!store[i.getAttribute('data-k')];
    });
    Array.prototype.forEach.call(paper.querySelectorAll('[data-v]'), function (i) {
      i.value = st.val[i.getAttribute('data-v')] || '';
    });
    Array.prototype.forEach.call(paper.querySelectorAll('[data-f]'), function (i) {
      var v = st[i.getAttribute('data-f')];
      i.value = v == null ? '' : v;
      if (i.tagName === 'TEXTAREA' && i.value) grow(i);
    });
    Array.prototype.forEach.call(paper.querySelectorAll('textarea[data-n]'), function (t) {
      var id = t.getAttribute('data-n'), v = st.notes[id];
      if (!v) return;
      t.value = v;
      paper.querySelector('[data-notebox="' + id + '"]').hidden = false;
      var nb = paper.querySelector('[data-note="' + id + '"]'); if (nb) nb.classList.add('has');
      grow(t);
    });
    $('#who').textContent = st.trainee;
  }

  function check(key, text, lbl, o) {
    o = o || {};
    var l = el('label', 'bx' + (o.cls ? ' ' + o.cls : ''));
    var i = el('input'); i.type = 'checkbox'; i.setAttribute('data-k', key);
    if (o.x) i.setAttribute('data-x', o.x);
    if (o.crit) i.setAttribute('data-c', '1');
    if (o.auto) { i.disabled = true; i.setAttribute('data-auto', '1'); }
    var s = el('span', 'lb'); rich(s, text);
    if (lbl) { s.appendChild(document.createTextNode(' ')); s.appendChild(el('span', 'i pl', lbl)); }
    l.appendChild(i); l.appendChild(s);
    return l;
  }

  function noteBtn(id) {
    var b = el('button', 'nb', '\u270E'); b.type = 'button';
    b.setAttribute('data-note', id); b.setAttribute('aria-label', 'Add a note');
    return b;
  }
  function noteBox(id) {
    var d = el('div', 'note'); d.hidden = true; d.setAttribute('data-notebox', id);
    var t = el('textarea'); t.rows = 1; t.placeholder = 'Note'; t.setAttribute('data-n', id);
    d.appendChild(t);
    return d;
  }

  function itemEl(row, ci, ii, it, x) {
    var key = K.item(row, ci, ii);
    var d = el('div', 'it' + (it.field ? ' hasf' : ''));
    d.appendChild(check(key, it.t, it.lbl, { x: x }));
    if (it.field) {
      var f = el('input', 'fv'); f.type = 'text'; f.setAttribute('data-v', key);
      f.autocomplete = 'off'; f.setAttribute('inputmode', 'text'); f.setAttribute('aria-label', CORE.plain(it.t));
      d.appendChild(f);
    }
    return d;
  }

  function rowEl(r) {
    var row, ct;
    if (r.k === 'sec') {
      row = el('div', 'row sec');
      row.appendChild(el('div', 'pp')); row.appendChild(el('div', 'aw0'));
      row.appendChild(el('div', 'ct', r.t));
      return row;
    }
    if (r.k === 'bar') { row = el('div', 'row bar'); row.appendChild(el('div', 'full', r.t || '\u00a0')); return row; }
    if (r.k === 'info') { row = el('div', 'row info'); rich(row.appendChild(el('div', 'full')), r.t); return row; }

    row = el('div', 'row ' + r.k); row.setAttribute('data-id', r.id);
    var pp = el('div', 'pp'), aw;
    if (CORE.isScored(r)) {
      pp.textContent = CORE.fmt(r.pts);
      aw = el('button', 'aw', '0'); aw.type = 'button'; aw.setAttribute('data-aw', r.id);
      aw.setAttribute('aria-label', 'Points awarded');
    } else aw = el('div', 'aw0');
    row.appendChild(pp); row.appendChild(aw);
    ct = el('div', 'ct'); row.appendChild(ct);

    if (r.k === 'field') {
      var fl = el('label', 'fline'); fl.appendChild(el('span', '', r.t));
      var fi = el('input', 'fv wide'); fi.type = 'text'; fi.setAttribute('data-v', K.field(r)); fi.autocomplete = 'off';
      fl.appendChild(fi); ct.appendChild(fl);
    } else if (r.k === 'rec') {
      ct.appendChild(el('div', 'b gt l', r.title));
      r.lines.forEach(function (ln, li) {
        var g = el('div', 'g rec');
        g.style.gridTemplateColumns = 'repeat(' + (ln.items.length + 1) + ', 1fr)';
        g.appendChild(el('div', 'it b', ln.label));
        ln.items.forEach(function (t, ii) {
          var d = el('div', 'it'); d.appendChild(check(K.rec(r, li, ii), t)); g.appendChild(d);
        });
        ct.appendChild(g);
      });
    } else if (r.k === 'row') {
      if (!r.boxes) row.classList.add('simple');
      var tx = el('div', 'tx');
      String(r.t).split('\n').forEach(function (ln, n) {
        var d = el('div', n ? 'tl more' : 'tl');
        if (/^ +/.test(ln)) d.classList.add('ind');
        rich(d, ln.replace(/^ +/, ''));
        tx.appendChild(d);
      });
      ct.appendChild(tx);
      if (r.boxes) {
        var bw = el('div', 'bxs' + (r.inline ? ' inl' : ''));
        r.boxes.forEach(function (b, j) { bw.appendChild(check(K.box(r, j), b.t, null, { x: r.excl ? r.id : null })); });
        if (r.inline) { tx.classList.add('inl'); row.classList.add('inlrow'); }
        ct.appendChild(bw);
      }
    } else if (r.k === 'grp') {
      if (r.title) {
        var gt = el('div', 'gt ' + (r.titleAlign === 'l' ? 'l' : 'c') + (r.plainTitle ? '' : ' b') +
          (r.cols.length === 1 && r.titleAlign !== 'l' ? ' shade' : ''));
        rich(gt, r.title); ct.appendChild(gt);
      }
      if (r.cols.length === 2) {
        var two = el('div', 'two');
        r.cols.forEach(function (c, ci) {
          var col = el('div', 'col');
          var hd = el('div', 'hd');
          hd.appendChild(el('span', 'b', c.head));
          if (c.hn) { hd.appendChild(document.createTextNode(' ')); hd.appendChild(el('span', 'i', c.hn)); }
          if (c.sub) hd.appendChild(el('div', 'i', c.sub));
          col.appendChild(hd);
          var g = el('div', 'g');
          g.style.gridTemplateColumns = 'repeat(' + (c.grid || 1) + ', 1fr)';
          if (!c.grid) g.classList.add('list');
          c.items.forEach(function (it, ii) { g.appendChild(itemEl(r, ci, ii, it)); });
          col.appendChild(g);
          two.appendChild(col);
        });
        ct.appendChild(two);
      } else {
        var c0 = r.cols[0], g0 = el('div', 'g');
        g0.style.gridTemplateColumns = 'repeat(' + (c0.grid || 1) + ', 1fr)';
        c0.items.forEach(function (it, ii) { g0.appendChild(itemEl(r, 0, ii, it)); });
        ct.appendChild(g0);
      }
    }
    ct.appendChild(noteBox(r.id));
    row.appendChild(noteBtn(r.id));
    return row;
  }

  function critEl(form) {
    var wrap = el('div', 'crits');
    form.crit.forEach(function (tb) {
      var t = el('div', 'cf');
      t.appendChild(el('div', 'cft', tb.title));
      tb.rows.forEach(function (pair) {
        var pr = el('div', 'cfr');
        pair.forEach(function (cell) {
          var cd = el('div', 'cfc');
          cell.forEach(function (c) {
            var item = el('div', 'cfi');
            var line = el('div', 'cfl');
            if (c.nobox) { var hd = el('div', 'cfh'); rich(hd, c.t); line.appendChild(hd); }
            else line.appendChild(check(c.id, c.t, c.auto ? '(automatic)' : null, { crit: true, auto: c.auto }));
            line.appendChild(noteBtn(c.id));
            item.appendChild(line);
            (c.sub || []).forEach(function (s, k) {
              var sd = el('div', c.nobox ? 'cfs flat' : 'cfs');
              sd.appendChild(check(K.sub(c, k), s, null, { crit: true }));
              item.appendChild(sd);
            });
            if (c.tail) rich(item.appendChild(el('div', 'cftail')), c.tail);
            item.appendChild(noteBox(c.id));
            cd.appendChild(item);
          });
          pr.appendChild(cd);
        });
        t.appendChild(pr);
      });
      wrap.appendChild(t);
    });
    return wrap;
  }

  function buildSheet() {
    var form = app.form, st = app.st;
    document.body.className = 'at-sheet';
    root.innerHTML = '';

    /* top bar */
    var top = el('header', 'top');
    var kept = waiting(false).length;
    var back = el('button', 'ghost', '\u2039 Forms'); back.type = 'button'; back.id = 'back';
    if (kept) back.appendChild(el('span', 'badge', kept + ' unsaved'));
    top.appendChild(back);
    var ttl = el('div', 'ttl');
    ttl.appendChild(el('b', '', 'Mod ' + app.mod + ' \u00b7 ' + app.examLabel));
    var who = el('span', '', ''); who.id = 'who'; ttl.appendChild(who);
    top.appendChild(ttl);
    var tm = el('div', 'timer');
    var go = el('button', 'ghost', 'Start'); go.type = 'button'; go.id = 'tgo';
    var clock = el('span', 'clock', '00:00'); clock.id = 'tclock';
    tm.appendChild(go); tm.appendChild(clock);
    if (form.limitMin) tm.appendChild(el('span', 'lim', '/ ' + form.limitMin + ':00'));
    var rs = el('button', 'ghost sm', '\u21BA'); rs.type = 'button'; rs.id = 'treset'; rs.setAttribute('aria-label', 'Reset clock');
    tm.appendChild(rs);
    top.appendChild(tm);
    var sc = el('div', 'score'); sc.id = 'score';
    top.appendChild(sc);
    var save = el('button', 'primary', 'Save PDF'); save.type = 'button'; save.id = 'save';
    top.appendChild(save);
    var cbar = el('button', 'clockbar'); cbar.type = 'button'; cbar.id = 'clockbar';
    cbar.appendChild(el('b', '', '\u25B6 START CLOCK'));
    cbar.appendChild(el('span', '', 'Tap when the scenario begins. Scoring is locked until the clock starts.'));
    top.appendChild(cbar);
    root.appendChild(top);

    /* paper */
    var paper = el('main', 'paper'); paper.id = 'paper';
    var head = el('div', 'phead');
    var lg = el('img', 'plogo'); lg.src = window.EVAL_LOGO; lg.alt = '';
    head.appendChild(lg);
    var ht = el('div', 'ptitles');
    ht.appendChild(el('div', 't1', 'EMT PRACTICAL EXAMINATION'));
    form.header.forEach(function (h) { ht.appendChild(el('div', 't2', h)); });
    ht.appendChild(el('div', 't3', form.title));
    head.appendChild(ht);
    paper.appendChild(head);

    var idl = el('div', 'idline');
    var l1 = el('label', 'grow'); l1.appendChild(el('span', '', 'Trainee:'));
    var i1 = el('input'); i1.type = 'text'; i1.setAttribute('data-f', 'trainee'); i1.autocomplete = 'off'; i1.setAttribute('autocapitalize', 'words');
    l1.appendChild(i1);
    var l2 = el('label'); l2.appendChild(el('span', '', 'EID:'));
    var i2 = el('input'); i2.type = 'text'; i2.setAttribute('data-f', 'eid'); i2.autocomplete = 'off'; i2.setAttribute('inputmode', 'numeric'); i2.size = 9;
    l2.appendChild(i2);
    idl.appendChild(l1); idl.appendChild(l2);
    paper.appendChild(idl);

    var tbl = el('div', 'tbl');
    var hr = el('div', 'row colhead');
    hr.appendChild(el('div', 'pp', 'Possible Points')); hr.appendChild(el('div', 'aw0', 'Points Awarded'));
    hr.appendChild(el('div', 'ct'));
    tbl.appendChild(hr);
    form.rows.forEach(function (r) { tbl.appendChild(rowEl(r)); });
    var tr = el('div', 'row totalrow');
    tr.appendChild(el('div', 'pp', CORE.fmt(form.total)));
    var ta = el('div', 'aw0', '0'); ta.id = 'totalaw'; tr.appendChild(ta);
    tr.appendChild(el('div', 'ct', 'TOTAL POINTS'));
    tbl.appendChild(tr);
    paper.appendChild(tbl);

    paper.appendChild(critEl(form));
    paper.appendChild(el('div', 'elab', 'Please Elaborate on Critical Failure in Notes Section'));

    var fb = el('label', 'fb'); fb.appendChild(el('span', 'b', 'NOTES/CONSTRUCTIVE FEEDBACK:'));
    var fta = el('textarea'); fta.rows = 4; fta.setAttribute('data-f', 'feedback'); fb.appendChild(fta);
    paper.appendChild(fb);

    /* closing box */
    var cb = el('div', 'closing');
    var c1 = el('div', 'cl');
    var sn = el('div', 'grp1'); sn.appendChild(el('span', '', 'Scenario Number Tested:'));
    form.scenarios.forEach(function (n) {
      var b = el('button', 'pill', String(n)); b.type = 'button'; b.setAttribute('data-scn', n); sn.appendChild(b);
    });
    c1.appendChild(sn);
    var stl = el('label', 'grp1'); stl.appendChild(el('span', '', 'Scenario Time:'));
    var sti = el('input'); sti.type = 'text'; sti.setAttribute('data-f', 'time'); sti.size = 7; sti.autocomplete = 'off'; sti.placeholder = 'mm:ss';
    stl.appendChild(sti); c1.appendChild(stl);
    cb.appendChild(c1);

    var c2 = el('div', 'cl');
    var ps = el('div', 'grp1'); ps.appendChild(el('span', '', 'Pass:'));
    ['YES', 'NO'].forEach(function (v) {
      var b = el('button', 'pill wide', v); b.type = 'button'; b.setAttribute('data-pass', v); ps.appendChild(b);
    });
    c2.appendChild(ps);
    var rt = el('button', 'pill wide', 'RETEST'); rt.type = 'button'; rt.id = 'retest';
    c2.appendChild(rt);
    cb.appendChild(c2);
    var hint = el('div', 'hint'); hint.id = 'hint'; cb.appendChild(hint);

    var c3 = el('div', 'cl');
    var pl = el('label', 'grp1 grow'); pl.appendChild(el('span', '', 'Exam Proctor:'));
    var pi = el('input'); pi.type = 'text'; pi.setAttribute('data-f', 'proctor'); pi.autocomplete = 'off'; pi.setAttribute('autocapitalize', 'words');
    pl.appendChild(pi); c3.appendChild(pl);
    var dl = el('label', 'grp1'); dl.appendChild(el('span', '', 'Date:'));
    var di = el('input'); di.type = 'date'; di.setAttribute('data-f', 'date');
    dl.appendChild(di); c3.appendChild(dl);
    cb.appendChild(c3);

    var sg = el('div', 'sigwrap');
    var sgh = el('div', 'sighead'); sgh.appendChild(el('span', '', 'Signature:'));
    var sgc = el('button', 'ghost sm', 'Clear'); sgc.type = 'button'; sgc.id = 'sigclear'; sgh.appendChild(sgc);
    sg.appendChild(sgh);
    var cv = el('canvas', 'sig'); cv.id = 'sig'; sg.appendChild(cv);
    cb.appendChild(sg);

    var rl = el('label', 'fb'); rl.appendChild(el('span', 'u2', 'Remediation Notes:'));
    var rta = el('textarea'); rta.rows = 3; rta.setAttribute('data-f', 'remediation'); rl.appendChild(rta);
    cb.appendChild(rl);
    paper.appendChild(cb);

    if (form.revised) paper.appendChild(el('div', 'rev', form.revised));

    var act = el('div', 'actions');
    var nx = el('button', 'ghost', 'Next trainee'); nx.type = 'button'; nx.id = 'next';
    var sv2 = el('button', 'primary', 'Save PDF'); sv2.type = 'button'; sv2.id = 'save2';
    act.appendChild(nx); act.appendChild(sv2);
    paper.appendChild(act);
    root.appendChild(paper);

    var pop = el('div', 'pop'); pop.id = 'pop'; pop.hidden = true; root.appendChild(pop);

    /* fill kept values */
    restore(paper);

    app.sig = makeSig(cv, app.cur.sig);
    saveLabel();
    wire(paper, top);
    refresh();
  }

  /* ================= events ================= */

  function touchDirty() { app.dirty = true; saveLabel(); keepSoon(); }
  function saveLabel() {
    var t = isSaved() ? 'Save again' : 'Save PDF';
    ['#save', '#save2'].forEach(function (q) { var b = $(q); if (b && b.textContent !== t) b.textContent = t; });
  }

  /* Scoring stays locked until the scenario clock has been started (or a time typed in,
     or the evaluator chose to score without the clock). Typed fields and notes stay open. */
  function locked() {
    var st = app.st;
    return !!st && !app.timer.running && elapsed() === 0 && !st.timeManual && !st.noClock;
  }
  function lockUI() { document.body.classList.toggle('noclock', !!app.form && locked()); }
  function askClock() {
    dialog('Start the clock first', ['Scoring is locked until the scenario clock is started.'],
      [{ label: 'Not yet' },
       { label: 'Score without the clock', fn: function () { app.st.noClock = true; touchDirty(); lockUI(); } },
       { label: 'Start clock', cls: 'primary', fn: startTimer }]);
  }
  function scoringTarget(t) {
    if (!t || !t.closest || !t.closest('.tbl, .crits')) return false;
    if (t.closest('.nb, .note, .fline, .colhead, .totalrow')) return false;
    return !!t.closest('label.bx, input, .aw, .row.simple');
  }

  function wire(paper, top) {
    var st = app.st, form = app.form;

    paper.addEventListener('click', function (e) {
      if (!locked() || !scoringTarget(e.target)) return;
      e.preventDefault(); e.stopPropagation();
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      askClock();
    }, true);
    paper.addEventListener('focusin', function (e) {
      if (!locked() || !e.target.matches('input[data-v]') || !scoringTarget(e.target)) return;
      e.target.blur();
    });

    paper.addEventListener('change', function (e) {
      var t = e.target;
      if (t.matches('input[type=checkbox]')) {
        var k = t.getAttribute('data-k'), store = t.hasAttribute('data-c') ? st.crit : st.chk;
        if (t.checked) store[k] = true; else delete store[k];
        var x = t.getAttribute('data-x');
        if (x && t.checked) {
          Array.prototype.forEach.call(paper.querySelectorAll('input[data-x="' + x + '"]'), function (o) {
            if (o !== t && o.checked) { o.checked = false; delete st.chk[o.getAttribute('data-k')]; }
          });
        }
        touchDirty(); refresh();
      }
    });

    paper.addEventListener('input', function (e) {
      var t = e.target, f = t.getAttribute('data-f'), v = t.getAttribute('data-v'), n = t.getAttribute('data-n');
      if (f) {
        st[f] = t.value;
        if (f === 'time') st.timeManual = t.value !== '';
        if (f === 'proctor') app.proctor = t.value;
        if (f === 'date') app.date = t.value;
        if (f === 'trainee') $('#who').textContent = t.value;
      } else if (v) {
        var was = st.val[v];
        if (t.value) st.val[v] = t.value; else delete st.val[v];
        if (!was && t.value) {
          var box = paper.querySelector('input[type=checkbox][data-k="' + v + '"]');
          if (box && !box.checked) { box.checked = true; st.chk[v] = true; }
        }
      } else if (n) {
        if (t.value) st.notes[n] = t.value; else delete st.notes[n];
        grow(t);
        var nb = paper.querySelector('[data-note="' + n + '"]');
        if (nb) nb.classList.toggle('has', !!t.value);
      }
      if (t.tagName === 'TEXTAREA' && !n) grow(t);
      touchDirty(); refresh();
    });

    paper.addEventListener('click', function (e) {
      var t = e.target;
      var nb = t.closest('[data-note]');
      if (nb) {
        var id = nb.getAttribute('data-note');
        var box = paper.querySelector('[data-notebox="' + id + '"]');
        var ta = box.querySelector('textarea');
        if (box.hidden) { box.hidden = false; ta.focus(); }
        else if (!ta.value) box.hidden = true;
        else ta.focus();
        return;
      }
      var aw = t.closest('[data-aw]');
      if (aw) {
        var row = byId(aw.getAttribute('data-aw'));
        if (row.k === 'row' && !row.boxes) toggleSimple(row);
        else openStepper(row, aw);
        return;
      }
      var scn = t.closest('[data-scn]');
      if (scn) { var n = +scn.getAttribute('data-scn'); st.scenario = st.scenario === n ? null : n; touchDirty(); refresh(); return; }
      var pb = t.closest('[data-pass]');
      if (pb) { var v = pb.getAttribute('data-pass'); st.pass = st.pass === v ? null : v; touchDirty(); refresh(); return; }
      if (t.closest('#retest')) { st.retest = !st.retest; touchDirty(); refresh(); return; }
      if (t.closest('#sigclear')) { app.sig.clear(); touchDirty(); return; }
      if (t.closest('#save2')) { doSave(); return; }
      if (t.closest('#next')) { askNext(); return; }
      var simple = t.closest('.row.simple');
      if (simple && !t.closest('.note') && !t.closest('button') && !t.closest('input')) {
        toggleSimple(byId(simple.getAttribute('data-id')));
      }
    });

    top.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('#back')) { askLeave(); return; }
      if (t.closest('#clockbar')) { startTimer(); return; }
      if (t.closest('#tgo')) { app.timer.running ? stopTimer(false) : startTimer(); return; }
      if (t.closest('#treset')) {
        if (elapsed() > 0) dialog('Reset the clock?', ['The clock goes back to 00:00.'],
          [{ label: 'Cancel' }, { label: 'Reset', cls: 'primary', fn: function () { stopTimer(true); } }]);
        return;
      }
      if (t.closest('#save')) { doSave(); return; }
    });
  }

  function byId(id) {
    var rows = app.form.rows;
    for (var i = 0; i < rows.length; i++) if (rows[i].id === id) return rows[i];
    return null;
  }

  function toggleSimple(row) {
    var st = app.st;
    if (st.chk[row.id]) delete st.chk[row.id]; else st.chk[row.id] = true;
    touchDirty(); refresh();
  }

  function grow(ta) {
    ta.style.height = 'auto';
    ta.style.height = (ta.scrollHeight + 2) + 'px';
  }

  /* points editor for rows with more than one box */
  var popRow = null;
  function openStepper(row, anchor) {
    var pop = $('#pop'), st = app.st, step = CORE.rowStep(row);
    popRow = row;
    function render() {
      pop.innerHTML = '';
      var manual = Object.prototype.hasOwnProperty.call(st.over, row.id);
      var minus = el('button', 'ghost', '\u2212'); minus.type = 'button';
      var val = el('span', 'pv', CORE.fmt(CORE.rowScore(row, st)) + ' / ' + CORE.fmt(row.pts));
      var plus = el('button', 'ghost', '+'); plus.type = 'button';
      var auto = el('button', 'ghost sm', manual ? 'Use boxes' : 'From boxes'); auto.type = 'button'; auto.disabled = !manual;
      minus.addEventListener('click', function () { set(-step); });
      plus.addEventListener('click', function () { set(step); });
      auto.addEventListener('click', function () { delete st.over[row.id]; touchDirty(); refresh(); render(); });
      pop.appendChild(minus); pop.appendChild(val); pop.appendChild(plus); pop.appendChild(auto);
    }
    function set(d) {
      var v = CORE.round2(Math.min(row.pts, Math.max(0, CORE.rowScore(row, st) + d)));
      st.over[row.id] = v; touchDirty(); refresh(); render();
    }
    render();
    pop.hidden = false;
    var r = anchor.getBoundingClientRect();
    pop.style.top = (r.bottom + window.scrollY + 4) + 'px';
    pop.style.left = Math.max(6, r.left + window.scrollX) + 'px';
  }
  function closePopOutside(e) {
    var pop = $('#pop');
    if (!pop || pop.hidden) return;
    if (e.target.closest('#pop')) return;
    pop.hidden = true; popRow = null;
  }
  document.addEventListener('pointerdown', closePopOutside, true);

  /* ================= refresh ================= */

  function refresh() {
    var form = app.form, st = app.st, paper = $('#paper');
    if (!form || !paper) return;
    form.rows.forEach(function (r) {
      if (!CORE.isScored(r)) return;
      var rowEl = paper.querySelector('.row[data-id="' + r.id + '"]');
      var aw = rowEl.querySelector('.aw');
      var s = CORE.rowScore(r, st);
      aw.textContent = CORE.fmt(s);
      aw.classList.toggle('on', s > 0);
      aw.classList.toggle('max', s >= r.pts);
      aw.classList.toggle('man', Object.prototype.hasOwnProperty.call(st.over, r.id));
      rowEl.classList.toggle('got', s > 0);
    });
    var tot = CORE.total(form, st), ok = tot >= form.pass;
    $('#totalaw').textContent = CORE.fmt(tot);
    var sc = $('#score');
    sc.innerHTML = '';
    sc.appendChild(el('b', '', CORE.fmt(tot) + ' / ' + CORE.fmt(form.total)));
    sc.appendChild(el('span', '', 'pass ' + form.pass));
    sc.classList.toggle('ok', ok);

    Array.prototype.forEach.call(paper.querySelectorAll('input[data-auto]'), function (i) { i.checked = !ok; });
    Array.prototype.forEach.call(paper.querySelectorAll('[data-scn]'), function (b) {
      b.classList.toggle('sel', st.scenario === +b.getAttribute('data-scn'));
    });
    Array.prototype.forEach.call(paper.querySelectorAll('[data-pass]'), function (b) {
      b.classList.toggle('sel', st.pass === b.getAttribute('data-pass'));
    });
    $('#retest').classList.toggle('sel', !!st.retest);

    var n = CORE.critCount(form, st);
    var hint = $('#hint');
    hint.textContent = 'Score ' + CORE.fmt(tot) + ' of ' + CORE.fmt(form.total) + ', pass mark ' + form.pass + '. ' +
      (n ? n + ' critical fail' + (n > 1 ? 's' : '') + ' marked.' : 'No critical fails marked.');
    hint.classList.toggle('bad', n > 0);
    lockUI();
  }

  /* ================= clock ================= */

  function elapsed() {
    var t = app.timer;
    return t.acc + (t.running ? Date.now() - t.start : 0);
  }
  function showClock() {
    var c = $('#tclock'); if (!c) return;
    var ms = elapsed(), lim = app.form && app.form.limitMin ? app.form.limitMin * 60000 : 0;
    c.textContent = CORE.mmss(ms);
    c.classList.toggle('over', !!lim && ms >= lim);
    c.classList.toggle('run', app.timer.running);
    var st = app.st;
    if (st && !st.timeManual && ms > 0) {
      st.time = CORE.mmss(ms);
      var inp = $('input[data-f="time"]'); if (inp && document.activeElement !== inp) inp.value = st.time;
    }
    var go = $('#tgo'); if (go) go.textContent = app.timer.running ? 'Stop' : (ms > 0 ? 'Resume' : 'Start');
    lockUI();
  }
  function startTimer() {
    var t = app.timer;
    t.running = true; t.start = Date.now();
    clearInterval(t.tick); t.tick = setInterval(showClock, 500);
    touchDirty(); showClock();
  }
  function stopTimer(reset) {
    var t = app.timer;
    if (t.running) { t.acc += Date.now() - t.start; t.running = false; }
    clearInterval(t.tick); t.tick = null;
    if (app.st) keepSoon();
    if (reset) {
      t.acc = 0;
      if (app.st && !app.st.timeManual) { app.st.time = ''; var inp = $('input[data-f="time"]'); if (inp) inp.value = ''; }
    }
    showClock();
  }
  document.addEventListener('visibilitychange', showClock);

  /* ================= signature ================= */

  function makeSig(cv, kept) {
    var strokes = kept || [], cur = null, ctx = cv.getContext('2d');
    function size() {
      var r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1;
      if (!r.width) return;
      cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
      draw();
    }
    function draw() {
      ctx.clearRect(0, 0, cv.width, cv.height);
      paint(ctx, cv.width, cv.height, (window.devicePixelRatio || 1) * 2.2, 0, 0, 1, 1);
    }
    function paint(c, w, h, lw, x0, y0, sw, sh) {
      c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#0c2496'; c.fillStyle = '#0c2496';
      strokes.forEach(function (s) {
        if (s.length === 1) { c.beginPath(); c.arc((s[0].x - x0) / sw * w, (s[0].y - y0) / sh * h, lw / 2, 0, 6.3); c.fill(); return; }
        c.beginPath();
        s.forEach(function (p, i) {
          var x = (p.x - x0) / sw * w, y = (p.y - y0) / sh * h;
          if (i) c.lineTo(x, y); else c.moveTo(x, y);
        });
        c.stroke();
      });
    }
    function pt(e) {
      var r = cv.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    }
    cv.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
      cur = [pt(e)]; strokes.push(cur); draw(); touchDirty();
    });
    cv.addEventListener('pointermove', function (e) {
      if (!cur) return;
      e.preventDefault(); cur.push(pt(e)); draw();
    });
    function end() { if (cur) keepSoon(); cur = null; }
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    setTimeout(size, 0);
    return {
      resize: size,
      clear: function () { strokes = []; cur = null; draw(); },
      empty: function () { return strokes.length === 0; },
      strokes: function () { return strokes; },
      /* PNG cropped to the ink, plus its width to height ratio */
      export: function () {
        if (!strokes.length) return null;
        var r = cv.getBoundingClientRect(), asp = (r.width || 600) / (r.height || 120);
        var x0 = 1, y0 = 1, x1 = 0, y1 = 0;
        strokes.forEach(function (s) { s.forEach(function (p) {
          x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
        }); });
        var px = 0.02, py = 0.06;
        x0 = Math.max(0, x0 - px); y0 = Math.max(0, y0 - py); x1 = Math.min(1, x1 + px); y1 = Math.min(1, y1 + py);
        var sw = Math.max(0.05, x1 - x0), sh = Math.max(0.2, y1 - y0);
        var H = 160, W = Math.round(H * (sw * asp) / sh);
        W = Math.max(80, Math.min(1200, W));
        var off = document.createElement('canvas'); off.width = W; off.height = H;
        paint(off.getContext('2d'), W, H, 4.5, x0, y0, sw, sh);
        return { data: off.toDataURL('image/png'), aspect: W / H };
      }
    };
  }

  window.addEventListener('resize', function () { if (app.sig) app.sig.resize(); });

  /* ================= dialogs ================= */

  function dialog(title, lines, buttons) {
    closeDialog();
    var ov = el('div', 'ov'); ov.id = 'ov';
    var d = el('div', 'dlg');
    d.appendChild(el('h3', '', title));
    (lines || []).forEach(function (l) { d.appendChild(el('p', '', l)); });
    var bs = el('div', 'dbtns');
    buttons.forEach(function (b) {
      var x = el('button', b.cls || 'ghost', b.label); x.type = 'button';
      x.addEventListener('click', function () { closeDialog(); if (b.fn) b.fn(); });
      bs.appendChild(x);
    });
    d.appendChild(bs); ov.appendChild(d); document.body.appendChild(ov);
  }
  function closeDialog() { var o = $('#ov'); if (o) o.remove(); }

  function toast(msg) {
    var t = el('div', 'toast', msg);
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 3500);
  }

  /* Leaving never clears an unsaved sheet, and never happens without a question. */
  function askUnsaved(keepLabel, go) {
    dialog('This sheet is not saved yet', ['Save its PDF first.',
      'Or keep it unsaved and come back to it later: it waits under Sheets in progress on the Forms screen.'],
      [{ label: 'Stay' }, { label: keepLabel, fn: go }, { label: 'Save PDF', cls: 'primary', fn: doSave }]);
  }
  function askLeave() {
    if (!app.dirty) { showHome(); return; }
    askUnsaved('Keep it and go to Forms', showHome);
  }
  function askNext() {
    if (!app.dirty) { nextTrainee(); return; }
    askUnsaved('Keep it and start next', function () {
      nextTrainee(); toast('Unsaved sheet kept. Tap Forms to go back to it.');
    });
  }
  function nextTrainee() { openSheet(app.form, app.examLabel); }

  /* ================= save ================= */

  function doSave() {
    var st = app.st, miss = [];
    if (!st.trainee.trim()) miss.push('Trainee name is blank.');
    if (!st.eid.trim()) miss.push('EID is blank.');
    if (st.scenario == null) miss.push('No scenario number is picked.');
    if (!st.pass && !st.retest) miss.push('Pass YES or NO is not marked.');
    if (!st.proctor.trim()) miss.push('Exam proctor is blank.');
    if (app.sig.empty()) miss.push('The sheet is not signed.');
    if (app.timer.running) miss.push('The clock is still running.');
    if (miss.length) {
      dialog('Before you save', miss, [{ label: 'Go back' }, { label: 'Save anyway', cls: 'primary', fn: exportPdf }]);
    } else exportPdf();
  }

  function makePdf() {
    var st = app.st;
    if (!st.date) st.date = todayIso();
    var s = app.sig ? app.sig.export() : null;
    st.sig = s ? s.data : null; st.sigAspect = s ? s.aspect : 4;
    var doc = PDF.build(app.form, st, { logo: window.EVAL_LOGO });
    var name = PDF.fileName(app.form, st, { cls: app.cls, mod: app.mod });
    return { doc: doc, name: name };
  }
  app.makePdf = makePdf;

  function download(blob, name) {
    var a = document.createElement('a');
    var url = URL.createObjectURL(blob);
    a.href = url; a.download = name; a.style.display = 'none';
    document.body.appendChild(a); a.click();
    setTimeout(function () { a.remove(); URL.revokeObjectURL(url); }, 4000);
  }

  /* Marks the sheet on screen as saved: it moves to Saved sheets when left. */
  function markSaved() {
    var now = new Date(), hh = now.getHours(), mm = now.getMinutes();
    app.dirty = false;
    if (app.cur) { app.cur.everSaved = true; app.cur.savedAt = (hh < 10 ? '0' : '') + hh + (mm < 10 ? '0' : '') + mm; }
    saveLabel(); keepNow();
  }
  var KEPT_NOTE = 'This sheet stays under Saved sheets on the Forms screen, in case you need to reopen it.';

  /* Hands the PDF to this device: the share sheet on a touch device, a download elsewhere. */
  function deviceSave(blob, name, then) {
    var file = null;
    try { file = new File([blob], name, { type: 'application/pdf' }); } catch (err) { file = null; }
    var touch = (navigator.maxTouchPoints || 0) > 1;
    if (touch && file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file] }).then(then, function (err) {
        if (err && err.name === 'AbortError') toast('Not saved. The share sheet was closed.');
        else { download(blob, name); then(); }
      });
    } else { download(blob, name); then(); }
  }

  function exportPdf() {
    var out;
    try { out = makePdf(); }
    catch (err) { dialog('The PDF could not be made', [String(err && err.message || err)], [{ label: 'OK' }]); return; }
    var blob = out.doc.output('blob'), name = out.name;
    function handed() {
      markSaved();
      dialog('PDF handed off', [name, 'Check that it saved to the folder, then start the next trainee. ' + KEPT_NOTE],
        [{ label: 'Stay on this sheet' }, { label: 'Save again', fn: exportPdf }, { label: 'Next trainee', cls: 'primary', fn: nextTrainee }]);
    }
    if (central.on) sendCentral(out, blob, name, handed);
    else deviceSave(blob, name, handed);
  }

  /* ================= filing in the county folder ================= */

  /* When the site has its relay set up (/api/save), Save PDF files the PDF in the county folder
     through it. The evaluator code is asked once and kept for this tab only. */
  var central = { on: false, code: '' }, CODE = 'emt-eval-code';
  app.central = central;
  function codeStore(v) {
    var s = store(); if (!s) return;
    try { if (v) s.setItem(CODE, v); else s.removeItem(CODE); } catch (e) { /* asked again after a reload */ }
  }
  function probeCentral() {
    if (!/^https?:$/.test(location.protocol) || !window.fetch) return;
    try { central.code = (store() && store().getItem(CODE)) || ''; } catch (e) { central.code = ''; }
    fetch('/api/save', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      central.on = !!(j && j.configured);
      var f = $('#fine'); if (f) f.textContent = fineText();
    }).catch(function () { central.on = false; });
  }
  function relay(body) {
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 60000);
    return fetch('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), cache: 'no-store', signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, j: j }; }); })
      .then(function (x) { clearTimeout(timer); return x; }, function (e) { clearTimeout(timer); throw e; });
  }
  function busy(msg) {
    closeDialog();
    var ov = el('div', 'ov'); ov.id = 'ov';
    var d = el('div', 'dlg busy'); d.appendChild(el('p', '', msg));
    ov.appendChild(d); document.body.appendChild(ov);
  }

  function askCode(msg, next) {
    closeDialog();
    var ov = el('div', 'ov'); ov.id = 'ov';
    var d = el('div', 'dlg');
    d.appendChild(el('h3', '', 'Evaluator code'));
    d.appendChild(el('p', '', msg || 'Enter the evaluator code to file PDFs in the county folder. It is asked once on this device.'));
    var inp = el('input', 'codein'); inp.type = 'password'; inp.autocomplete = 'off'; inp.id = 'codein';
    inp.setAttribute('autocapitalize', 'none'); inp.setAttribute('autocorrect', 'off'); inp.setAttribute('aria-label', 'Evaluator code');
    d.appendChild(inp);
    var bs = el('div', 'dbtns');
    var no = el('button', 'ghost', 'Cancel'); no.type = 'button';
    var ok = el('button', 'primary', 'Continue'); ok.type = 'button';
    no.addEventListener('click', closeDialog);
    function go() {
      var v = inp.value.trim(); if (!v) { inp.focus(); return; }
      busy('Checking the code\u2026');
      relay({ code: v, check: true }).then(function (x) {
        if (x.status === 200 && x.j.ok) { central.code = v; codeStore(v); closeDialog(); next(); }
        else if (x.status === 401) askCode('That code was not accepted. Try again.', next);
        else notFiled('The county folder could not be reached to check the code.', next);
      }, function () { notFiled('No connection. The code could not be checked.', next); });
    }
    ok.addEventListener('click', go);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    bs.appendChild(no); bs.appendChild(ok); d.appendChild(bs); ov.appendChild(d); document.body.appendChild(ov);
    inp.focus();
  }

  var lastDevice = null;   /* saves the PDF in hand to this device, from the "not filed" question */
  function notFiled(why, retry) {
    dialog('The PDF was not filed', [why, 'Nothing is lost. The sheet is still here.'],
      [{ label: 'Go back' }, { label: 'Save to this device instead', fn: function () { if (lastDevice) lastDevice(); } },
       { label: 'Try again', cls: 'primary', fn: retry }]);
  }

  function sendCentral(out, blob, name, handed) {
    var d = app.cur;
    lastDevice = function () { deviceSave(blob, name, handed); };
    function again() { sendCentral(out, blob, name, handed); }
    if (!central.code) { askCode('', again); return; }
    var sendName = d.uploads ? name.replace(/\.pdf$/i, ' (' + (d.uploads + 1) + ').pdf') : name;
    var b64 = String(out.doc.output('datauristring')).split('base64,')[1] || '';
    busy('Filing the PDF in the county folder\u2026');
    relay({ code: central.code, fileName: sendName, pdfBase64: b64 }).then(function (x) {
      if (x.status === 200 && x.j.ok) {
        d.uploads = (d.uploads || 0) + 1;
        if (app.cur === d) markSaved(); else keepNow();
        dialog('PDF filed in the county folder', [x.j.fileName || sendName, KEPT_NOTE],
          [{ label: 'Stay on this sheet' },
           { label: 'Also save a copy here', fn: function () { deviceSave(blob, name, function () { toast('Copy handed to this device.'); }); } },
           { label: 'Next trainee', cls: 'primary', fn: nextTrainee }]);
      } else if (x.status === 401) {
        central.code = ''; codeStore('');
        askCode('The evaluator code is no longer accepted. Enter the current code.', again);
      } else if (x.status === 503) {
        central.on = false;
        notFiled('Filing to the county folder is switched off right now.', again);
      } else notFiled(x.j && x.j.error === 'flow_failed' ? 'The county folder did not accept the file.' :
        'The county folder could not be reached.', again);
    }, function () { notFiled('No connection, or the folder took too long to answer.', again); });
  }

  window.addEventListener('beforeunload', function (e) {
    if (app.dirty || waiting(false).length) { e.preventDefault(); e.returnValue = ''; }
  });

  document.addEventListener('visibilitychange', function () { if (document.hidden) keepNow(); });
  window.addEventListener('pagehide', keepNow);

  probeCentral();
  var back = keepLoad();
  if (back) { resume(back); toast('Your unsaved sheet is back after the page reloaded.'); }
  else showHome();
})();
