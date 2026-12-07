// Syed's plan: his spreadsheet of December 4, 2026 (STC Financials.xlsx) run through the dashboard's cost shape.
// "As sent" reproduces his sheet exactly. "Completed" adds what the sheet leaves out, using CLIENT.unit from calc.js.
(function (root) {
  var C = root.CLIENT, M = root.ROBS;
  var DEF = {
    // from his sheet
    schools: 8, classSize: 8, fee: 20, tutorRate: 20, mgrRate: 23, mgrHours: 20, systems: 200, ad: 530,
    // what we add
    weeks: 36, paidHours: 1.5, mgrWeeks: 52, overhead: 12000, startup: 27000, procPct: 3,
    path: '8, 8, 8, 8, 8', cashIn: 45000
  };
  var FIELDS = [
    ['schools', 'Schools', 'CLIENT', 'One class a week in each school.'],
    ['classSize', 'Children per class', 'CLIENT', 'His sheet: 8.'],
    ['fee', 'Fee per child per week', 'CLIENT', 'His sheet: $20.'],
    ['tutorRate', 'Tutor pay per hour', 'CLIENT', 'His sheet: $20.'],
    ['mgrRate', 'Manager pay per hour', 'CLIENT', 'His sheet: $23.'],
    ['mgrHours', 'Manager hours per week', 'CLIENT', 'His sheet: 20. The disclosure document asks for a full-time manager, so this needs the franchisor\'s written approval.'],
    ['ad', 'Advertising per month', 'CLIENT', 'His sheet: $530. The agreement\'s floor is $500.'],
    ['weeks', 'Teaching weeks per year', 'ASSUMED', 'His sheet uses 4 weeks in each of 12 months, so 48. A school year is about 36. Set to 48 to see his version.'],
    ['paidHours', 'Paid tutor hours per class', 'ASSUMED', 'His sheet pays one hour. Travel, setup and pack-down are usually paid too.'],
    ['mgrWeeks', 'Manager paid weeks per year', 'ASSUMED', 'His sheet pays 48. A manager is normally paid all 52.'],
    ['overhead', 'Insurance and other overhead per year', 'ASSUMED', 'He said insurance and non-monthly items are not in his sheet. Same figure as the Numbers tab.'],
    ['startup', 'Start-up costs, year one', 'FDD', 'Middle of Item 7 beyond the fee. Not in his sheet.'],
    ['cashIn', 'Savings he plans to put in', 'CLIENT', 'He wrote $40,000 to $50,000 over six months; the middle is used.'],
    ['path', 'Schools by year', 'ASSUMED', 'Five numbers. His sheet has no growth, so it starts flat. Try 8, 12, 16, 20, 24.']
  ];
  var TEXT = { path: 1 };
  var TAGS = { CLIENT: 'From Syed\'s spreadsheet or email', FDD: 'Franchise Disclosure Document', FA: 'Franchise agreement', LAW: 'Tax rule', ASSUMED: 'Our approximation: change it', MODEL: 'Calculated' };
  var I = Object.assign({}, DEF), KEY = 'desk4-syed';
  try { var s = localStorage.getItem(KEY); if (s) I = Object.assign(I, JSON.parse(s)); } catch (e) {}

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function usd(n) { if (!isFinite(n)) return '–'; var r = Math.round(n); return (r < 0 ? '−$' : '$') + Math.abs(r).toLocaleString('en-US'); }
  function sp(n) { return '<span' + (n < -0.5 ? ' class="neg"' : '') + '>' + usd(n) + '</span>'; }
  function td(n) { return '<td' + (n < -0.5 ? ' class="neg"' : '') + '>' + usd(n) + '</td>'; }
  function tag(t) { return '<span class="tag ' + t + '" title="' + esc(TAGS[t] || '') + '">' + t + '</span>'; }

  // His sheet, line for line, times twelve.
  function asSent(x) {
    var rev = x.schools * 4 * x.classSize * x.fee, tutor = x.schools * x.tutorRate * 4, mgr = x.mgrRate * x.mgrHours * 4;
    var roy = rev * 0.07, brand = rev * 0.02, exp = tutor + mgr + roy + brand + x.systems + x.ad;
    var m = { revenue: rev, tutor: tutor, manager: mgr, royalty: roy, brand: brand, systems: x.systems, ad: x.ad, expenses: exp, profit: rev - exp };
    var y = {}; Object.keys(m).forEach(function (k) { y[k] = m[k] * 12; }); y.monthly = m; return y;
  }
  // The same plan with the missing lines, in the dashboard's cost shape.
  function shape(x, schools) {
    var rev = schools * x.classSize * x.fee * x.weeks, tutor = schools * x.tutorRate * x.paidHours * x.weeks;
    var mgr = x.mgrRate * x.mgrHours * x.mgrWeeks, ad = Math.max(6000, x.ad * 12);
    return { rev: rev, tutor: tutor, I: { laborPct: rev > 0 ? 100 * tutor / rev : 0, procPct: x.procPct, advPct: 0, manager: mgr, overhead: x.overhead + (ad - 6000), startup: x.startup }, ad: ad };
  }
  function year(x, schools, yi, first) { var s = shape(x, schools), u = C.unit(s.I, s.rev, yi, first); u.ad = s.ad; u.other = x.overhead; u.schools = schools; return u; }
  function path(x) { var p = C.parsePath(x.path); if (!p.length) p = [x.schools]; while (p.length < 5) p.push(p[p.length - 1]); return p; }
  function breakEvenSchools(x, yi) { for (var n = 1; n <= 200; n++) if (year(x, n, yi, false).profit >= 0) return n; return null; }

  function compute(x) {
    var sent = asSent(x), p = path(x), yrs = p.map(function (n, i) { return year(x, n, i, i === 0); });
    var typical = year(x, x.schools, 0, false), mature = year(x, x.schools, 4, false);
    var revs = yrs.map(function (u) { return Math.round(u.revenue); }).join(', ');
    var s1 = shape(x, x.schools);
    var RI = Object.assign({}, C.DEF, s1.I, { cashIn: x.cashIn, case1: revs, case2: revs, case3: revs });
    // labour share differs by year only if class economics change; they do not, so one ratio serves all five years
    var R = C.run(RI, M), c = R.cases[1], st = root.STEPS ? root.STEPS(RI, R, c) : null;
    var wind = c.price > 0 || c.closed ? 0 : c.unamortized * R.pt; // nothing to sell at year five: the unrecovered fee is written off, as on the Entity tab
    return { wind: wind, sent: sent, yrs: yrs, typical: typical, mature: mature, be1: breakEvenSchools(x, 0), be5: breakEvenSchools(x, 4), R: R, c: c,
      venture: st ? st[15] : null, five: yrs.reduce(function (a, u) { return a + u.profit; }, 0),
      sixMonth: x.startup + Math.max(0, -typical.profit) / 2 };
  }

  function render() {
    var x = I, r = compute(x), s = r.sent, t = r.typical, y1 = r.yrs[0];
    $('syVerdict').innerHTML = [
      [usd(s.profit), 'His sheet: profit a year, as sent', 'CLIENT'],
      [usd(t.profit), 'Same plan with the missing lines, a normal year', 'MODEL'],
      [usd(y1.profit), 'Year one, with start-up costs', 'MODEL'],
      [(r.be1 ? r.be1 : 'over 200') + ' schools', 'Needed to break even, against his ' + x.schools + (r.be5 && r.be5 !== r.be1 ? '. ' + r.be5 + ' by year five, as the minimum royalty rises' : ''), 'MODEL']
    ].map(function (k) { return '<div class="card"><div>' + tag(k[2]) + '</div><div class="v' + (k[0].charAt(0) === '−' ? ' neg' : '') + '">' + k[0] + '</div><div class="c">' + esc(k[1]) + '</div></div>'; }).join('');

    var rows = [
      ['Sales', s.revenue, t.revenue, 'ASSUMED', x.weeks + ' teaching weeks instead of 48.'],
      ['Tutor pay', -s.tutor, -t.labor, 'ASSUMED', x.paidHours + ' paid hours a class instead of 1, over ' + x.weeks + ' weeks.'],
      ['Payroll tax on tutors and manager', 0, -(t.laborTax + t.managerTax), 'LAW', 'Employer share, 7.65% of pay. Not in his sheet.'],
      ['Manager', -s.manager, -t.manager, 'ASSUMED', x.mgrHours + ' hours a week at $' + x.mgrRate + ', paid ' + x.mgrWeeks + ' weeks instead of 48.'],
      ['Royalty', -s.royalty, -t.royalty, 'FA', t.royaltyIsMin ? '7% falls below the $350 monthly minimum, so the minimum applies.' : '7% of sales; above the year-one minimum of $350 a month.'],
      ['Brand fund', -s.brand, -t.brand, 'FA', '2% of sales. May rise to 3%.'],
      ['Systems fee', -s.systems, -t.systems, 'FA', '$200 a month. Matches.'],
      ['Advertising', -s.ad, -t.ad, 'CLIENT', 'His figure; above the $500 monthly floor.'],
      ['Card processing', 0, -t.processing, 'FDD', x.procPct + '% of sales. Not in his sheet.'],
      ['Insurance and other overhead', 0, -t.other, 'ASSUMED', 'He said these are not in his sheet.']
    ];
    $('syTable').innerHTML = '<thead><tr><th>Per year</th><th>As sent</th><th>Completed</th><th>Change</th><th class="l">Why</th></tr></thead><tbody>' +
      rows.map(function (q) { return '<tr><td>' + esc(q[0]) + '</td>' + td(q[1]) + td(q[2]) + td(q[2] - q[1]) + '<td class="l">' + tag(q[3]) + ' ' + esc(q[4]) + '</td></tr>'; }).join('') +
      '<tr class="sum"><td>Profit before owner pay</td>' + td(s.profit) + td(t.profit) + td(t.profit - s.profit) + '<td class="l">A normal year at ' + x.schools + ' schools, before start-up costs, owner pay and income tax.</td></tr></tbody>';

    // bridge bars
    var steps = rows.map(function (q) { return [q[0], q[2] - q[1]]; }).filter(function (q) { return Math.abs(q[1]) > 0.5; });
    var mx = Math.max.apply(null, steps.map(function (q) { return Math.abs(q[1]); }).concat([1]));
    $('syBridge').innerHTML = '<span>His sheet</span><i class="g" style="width:0"></i><span class="r">' + sp(s.profit) + '</span>' +
      steps.map(function (q) { return '<span>' + esc(q[0]) + '</span><i class="' + (q[1] < 0 ? 'n' : 'p') + '" style="width:' + (100 * Math.abs(q[1]) / mx).toFixed(1) + '%"></i><span class="r">' + sp(q[1]) + '</span>'; }).join('') +
      '<span><b>Completed</b></span><i class="g" style="width:0"></i><span class="r"><b>' + sp(t.profit) + '</b></span>';

    $('syYears').innerHTML = '<thead><tr><th>Completed plan</th>' + r.yrs.map(function (_, i) { return '<th>Year ' + (i + 1) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      [['Schools', function (u) { return '<td>' + u.schools + '</td>'; }], ['Sales', function (u) { return td(u.revenue); }],
       ['Royalty', function (u) { return '<td>' + usd(-u.royalty) + (u.royaltyIsMin ? ' <span class="pill warn">minimum</span>' : '') + '</td>'; }],
       ['All other costs', function (u) { return td(-(u.expenses - u.royalty - u.startup)); }], ['Start-up costs', function (u) { return td(-u.startup); }],
       ['Profit before owner pay', function (u) { return td(u.profit); }]]
        .map(function (q) { return '<tr><td>' + q[0] + '</td>' + r.yrs.map(q[1]).join('') + '</tr>'; }).join('') + '</tbody>';
    var c = r.c;
    $('syFive').innerHTML =
      '<div class="fact"><div>Five years of profit before owner pay</div><span>' + sp(r.five) + ' ' + tag('MODEL') + '</span><div class="c">The Numbers tab\'s steady case assumes sales grow from $60,000 to $200,000. His sheet starts at about the same place and stays there.</div></div>' +
      '<div class="fact"><div>Position after five years: A rollover, B savings</div><span>' + sp(c.A.total) + ' / ' + sp(c.B.total + r.wind) + ' ' + tag('MODEL') + '</span><div class="c">Same sixteen steps as the Numbers tab, with ' + usd(x.cashIn) + ' put in. Savings is ' + (c.lead + r.wind >= 0 ? 'ahead' : 'behind') + ' by ' + usd(Math.abs(c.lead + r.wind)) + '.' + (r.wind ? ' With nothing to sell at year five, the unrecovered fee is written off.' : '') + '</div></div>' +
      (r.venture ? '<div class="fact"><div>What the venture itself adds under B</div><span>' + sp(r.venture.b + r.wind) + ' ' + tag('MODEL') + '</span><div class="c">After the $49,500 fee and what the money would have earned anyway.</div></div>' : '');

    $('syCash').innerHTML =
      '<div class="fact"><div>Start-up costs</div><span>' + sp(x.startup) + ' ' + tag('FDD') + '</span><div class="c">Equipment, insurance deposits, training travel, opening advertising.</div></div>' +
      '<div class="fact"><div>Six months of running at a loss</div><span>' + sp(Math.max(0, -t.profit) / 2) + ' ' + tag('MODEL') + '</span><div class="c">Half a normal year\'s shortfall with all ' + x.schools + ' schools signed from day one. Fewer schools at the start means more.</div></div>' +
      '<div class="fact"><div>Cash needed in the first six months</div><span><b>' + sp(r.sixMonth) + '</b> ' + tag('MODEL') + '</span><div class="c">Against the $40,000 to $50,000 he plans to set aside. ' + (r.sixMonth <= 50000 ? 'That range covers it.' : 'That range falls short.') + ' The franchise fee is already paid and sits outside this.</div></div>';

    try { localStorage.setItem(KEY, JSON.stringify(I)); } catch (e) {}
    try { document.dispatchEvent(new Event('syed-change')); } catch (e) {}
  }

  function inputs() {
    $('syInputs').innerHTML = FIELDS.map(function (f, i) {
      return '<div class="row"><div class="id">S' + (i + 1) + '</div><div><div class="lab"><label for="sy_' + f[0] + '">' + esc(f[1]) + '</label></div><div class="cm">' + esc(f[3]) + '</div></div>' +
        '<div class="val"><input id="sy_' + f[0] + '"' + (TEXT[f[0]] ? ' class="wide"' : ' inputmode="decimal"') + ' value="' + esc(I[f[0]]) + '">' + tag(f[2]) + '</div></div>';
    }).join('');
  }
  function read() { FIELDS.forEach(function (f) { var el = $('sy_' + f[0]); if (!el) return; if (TEXT[f[0]]) I[f[0]] = el.value; else { var n = parseFloat(String(el.value).replace(/[$,\s]/g, '')); I[f[0]] = isFinite(n) ? n : 0; } }); }

  function init() {
    if (!$('v-syed')) return;
    inputs(); render();
    $('syInputs').addEventListener('input', function () { read(); render(); });
    $('syInputs').addEventListener('submit', function (e) { e.preventDefault(); });
    $('syReset').addEventListener('click', function () { I = Object.assign({}, DEF); inputs(); render(); });
    $('syHis').addEventListener('click', function () { I = Object.assign({}, I, { weeks: 48, paidHours: 1, mgrWeeks: 48 }); inputs(); render(); });
    $('syCopy').addEventListener('click', function () {
      var t = Array.prototype.map.call(document.querySelectorAll('#syQs li'), function (li, i) { return (i + 1) + '. ' + li.textContent; }).join('\n');
      function say(m) { $('syMsg').textContent = m; }
      try { navigator.clipboard.writeText(t).then(function () { say('Copied.'); }, function () { say('Copy was blocked; select the text instead.'); }); } catch (e) { say('Copy was blocked; select the text instead.'); }
    });
  }
  var api = { DEF: DEF, asSent: asSent, year: year, path: path, compute: compute, init: init, inputs: function () { return I; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SYED = api;
})(typeof window !== 'undefined' ? window : this);
