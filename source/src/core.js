/* Shared helpers: text markup, state keys and scoring. */
(function () {
  'use strict';

  function parseRuns(t) {
    var out = [], re = /\{([ibu]):([^}]*)\}/g, last = 0, m;
    t = String(t == null ? '' : t);
    while ((m = re.exec(t))) {
      if (m.index > last) out.push({ t: t.slice(last, m.index) });
      var r = { t: m[2] };
      if (m[1] === 'i') r.i = true;
      if (m[1] === 'b') r.b = true;
      if (m[1] === 'u') { r.b = true; r.u = true; }
      out.push(r);
      last = re.lastIndex;
    }
    if (last < t.length) out.push({ t: t.slice(last) });
    return out;
  }

  function plain(t) { return String(t).replace(/\{[ibu]:([^}]*)\}/g, '$1'); }

  var K = {
    box: function (row, j) { return row.id + '.b' + j; },
    item: function (row, ci, ii) { return row.id + '.c' + ci + '.i' + ii; },
    rec: function (row, li, ii) { return row.id + '.l' + li + '.i' + ii; },
    field: function (row) { return row.id + '.f'; },
    sub: function (c, k) { return c.id + '.s' + k; }
  };

  function round2(x) { return Math.round(x * 100) / 100; }

  function fmt(x) {
    var s = round2(x).toFixed(2);
    return s.replace(/\.?0+$/, '');
  }

  /* Points a row earns from its ticked boxes, before any manual change. */
  function rowAuto(row, st) {
    if (row.k === 'row') {
      if (row.boxes) {
        for (var j = 0; j < row.boxes.length; j++) if (st.chk[K.box(row, j)]) return row.pts;
        return 0;
      }
      return st.chk[row.id] ? row.pts : 0;
    }
    if (row.k === 'grp') {
      var s = 0;
      row.cols.forEach(function (c, ci) {
        var v = 0;
        c.items.forEach(function (it, ii) {
          if (!st.chk[K.item(row, ci, ii)]) return;
          if (c.mode === 'any') v = c.pts; else v += it.pts;
        });
        s += Math.min(round2(v), c.pts);
      });
      return Math.min(round2(s), row.pts);
    }
    return 0;
  }

  function rowScore(row, st) {
    if (Object.prototype.hasOwnProperty.call(st.over, row.id)) return st.over[row.id];
    return rowAuto(row, st);
  }

  function isScored(row) { return row.k === 'row' || row.k === 'grp'; }

  function total(form, st) {
    var s = 0;
    form.rows.forEach(function (r) { if (isScored(r)) s += rowScore(r, st); });
    return round2(s);
  }

  /* Smallest step a row's points can move by. */
  function rowStep(row) {
    var step = 1;
    if (row.k === 'grp') row.cols.forEach(function (c) {
      c.items.forEach(function (it) { if (it.pts && it.pts < step) step = it.pts; });
    });
    return step;
  }

  function eachCrit(form, fn) {
    form.crit.forEach(function (tb) {
      tb.rows.forEach(function (pair) {
        pair.forEach(function (cell) { cell.forEach(function (c) { fn(c, tb); }); });
      });
    });
  }

  function critOn(c, form, st) {
    if (c.auto) return total(form, st) < form.pass;
    return !!st.crit[c.id];
  }

  /* Number of critical fail boxes marked, counting the automatic score one. */
  function critCount(form, st) {
    var n = 0;
    eachCrit(form, function (c) {
      if (critOn(c, form, st)) n++;
      else if (c.sub) for (var k = 0; k < c.sub.length; k++) if (st.crit[K.sub(c, k)]) { n++; break; }
    });
    return n;
  }

  function newState() {
    return {
      trainee: '', eid: '',
      chk: {}, val: {}, over: {}, notes: {}, crit: {},
      feedback: '', scenario: null, time: '', timeManual: false, noClock: false,
      pass: null, retest: false, proctor: '', date: '', remediation: '',
      sig: null, sigAspect: 4
    };
  }

  function mmss(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    var m = Math.floor(s / 60); s = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  var api = { parseRuns: parseRuns, plain: plain, K: K, round2: round2, fmt: fmt, rowAuto: rowAuto,
    rowScore: rowScore, isScored: isScored, total: total, rowStep: rowStep, eachCrit: eachCrit,
    critOn: critOn, critCount: critCount, newState: newState, mmss: mmss };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.EVAL_CORE = api;
})();
