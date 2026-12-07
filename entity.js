// Entity decision: three views on Syed's numbers and on the dashboard's steady case.
// View 1: all savings (LLC as partnership, LLC with S election, C corporation).
// View 2: ROBS now (the provider's payback route, and the fee-becomes-shares route).
// View 3: savings now, ROBS later (convert to a C corporation; the plan buys in at an appraised value).
// Same tax conventions as calc.js: 2027 married filing jointly, Kentucky 3.5%, Louisville 2.2%, corporate 24.95%, fee written off over 15 years.
(function (root) {
  var C = root.CLIENT, M = root.ROBS, S = root.SYED;
  var DEF = { rollNow: 80000, reimburse: 49500, rollLater: 30000, convertAfter: 1, appraisal: 0, convCost: 5000 };
  var FIELDS = [
    ['rollNow', 'Rolled over now, view 2', 'ASSUMED', 'The provider quoted the same flat fee for $30,000 or $80,000.'],
    ['reimburse', 'Paid back to their checking, view 2', 'CLIENT', 'The provider\'s proposal: the corporation repays the franchise fee they paid on November 23.'],
    ['rollLater', 'Rolled over later, view 3', 'ASSUMED', 'In today\'s dollars; it grows until the conversion.'],
    ['convertAfter', 'Convert after year, view 3', 'ASSUMED', '1 to 4. The company is an LLC until then.'],
    ['appraisal', 'Appraised value at conversion, view 3', 'ASSUMED', '0 uses book value: the unamortised fee plus cash left. An independent appraiser sets the real figure.'],
    ['convCost', 'Conversion and appraisal cost, view 3', 'ASSUMED', 'Legal conversion to a corporation plus an independent valuation.']
  ];
  var TAGS = { CLIENT: 'From Syed and Sobia', QUOTE: 'FranFund quote', LAW: 'Tax or benefits rule', ASSUMED: 'Our approximation: change it', MODEL: 'Calculated', FDD: 'Franchise Disclosure Document' };
  var I = Object.assign({}, DEF), KEY = 'desk4-entity', si = 0;
  try { var sv = localStorage.getItem(KEY); if (sv) I = Object.assign(I, JSON.parse(sv)); } catch (e) {}

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function usd(n) { if (!isFinite(n)) return '–'; var r = Math.round(n / 100) * 100; return (r < 0 ? '−$' : '$') + Math.abs(r).toLocaleString('en-US'); }
  function sp(n) { return '<span' + (n < -50 ? ' class="neg"' : '') + '>' + usd(n) + '</span>'; }
  function td(n, cls) { return '<td class="' + (n < -50 ? 'neg ' : '') + (cls || '') + '">' + usd(n) + '</td>'; }
  function tag(t) { return '<span class="tag ' + t + '" title="' + esc(TAGS[t] || '') + '">' + t + '</span>'; }
  function pct(x) { return Math.round(x * 100) + '%'; }

  // ---------- scenarios: four profit paths before owner pay ----------
  function scenarios() {
    var x = S.inputs(), D = C.DEF;
    function fromSheet(over, name, note) {
      var y = Object.assign({}, x, over), p = S.path(y).map(function (n, i) { return S.year(y, n, i, i === 0).profit; });
      return { name: name, note: note, p: p, X: y.cashIn, wages: D.wages };
    }
    var R = C.run(D, M), c = R.cases[1];
    return [
      fromSheet({ weeks: 48, paidHours: 1, mgrWeeks: 48, path: String(x.schools) }, 'His sheet, his calendar', '48 teaching weeks, one paid tutor hour, ' + x.schools + ' schools throughout, plus payroll tax, card fees, overhead and start-up costs.'),
      fromSheet({ path: String(x.schools) }, 'His sheet, school year', x.weeks + ' teaching weeks and ' + x.paidHours + ' paid tutor hours, ' + x.schools + ' schools throughout.'),
      fromSheet({ path: '8, 12, 16, 20, 24' }, 'His sheet, growing', x.weeks + ' teaching weeks, growing from 8 to 24 schools.'),
      { name: 'Our steady case', note: 'The Numbers tab, Case 2: sales from $60,000 to $200,000 with a $45,000 manager.', p: c.path.slice(), X: D.cashIn, wages: D.wages }
    ];
  }

  // ---------- one structure on one path ----------
  function env(sc) {
    var D = C.DEF, H = Object.assign({}, M.DEFAULTS, { kids: 0, rental: 0 }), W = [sc.wages / 2, sc.wages / 2], base = M.household(H, W, 0, 0, 0);
    var ky = H.kyRate / 100, g = D.growth / 100, ret = D.retRate / 100, cg = 0.15 + ky, X = sc.X;
    var e = { D: D, H: H, W: W, base: base, ky: ky, lou: H.lou / 100, corp: 0.21 + 0.05 * 0.79, cg: cg, pt: base.marginal + ky, g: g, ret: ret,
      AM: D.feePaid / 15, fee: D.feePaid, X: X, wage2: 2 * D.ownerWage, grow5: Math.pow(1 + g, 5) };
    e.netRate = 1 - (base.marginal + ky + 0.0765 + e.lou);
    e.Rtot = Math.max(X, I.rollNow, I.rollLater);
    e.baseline = e.Rtot * e.grow5 * (1 - ret) + X * (e.grow5 - 1) * (1 - cg);
    e.price = D.multiple * Math.max(0, sc.p[4]); e.gain = Math.max(0, e.price - (e.fee - e.AM * 5));
    return e;
  }
  // pass-through year: kind 'P' partnership, 'S' S election
  function passYear(e, x, kind) {
    var pay = kind === 'S' && (x - e.AM - e.wage2 * 1.0765) > 0 ? e.wage2 : 0, er = pay * 0.0765;
    var k1pre = x - e.AM - pay - er, l = e.lou * Math.max(0, k1pre), k1 = k1pre - l, se = 0;
    if (kind === 'P' && k1 > 0) for (var i = 0; i < 2; i++) { var b = 0.9235 * k1 / 2; se += 0.124 * Math.min(b, Math.max(0, e.H.ssBase - e.W[i])) + 0.029 * b; }
    var d = M.household(e.H, [e.W[0] + pay / 2, e.W[1] + pay / 2], 0, k1 - se / 2, 0).total - e.base.total;
    return { pay: pay, er: er, lou: l, k1: k1, se: se, tax: d + se };
  }
  function finish(e, o) { o.total = o.position; o.adds = o.position - e.baseline - e.fee; return o; }
  function passThrough(e, p, kind) {
    var er = 0, lou = 0, tax = 0, se = 0, pay = 0, early = 0;
    p.forEach(function (x) { var y = passYear(e, x, kind); er += y.er; lou += y.lou; tax += y.tax; se += y.se; pay += y.pay; if (x < 0) early += -y.tax; });
    var profit = p.reduce(function (a, b) { return a + b; }, 0), endTax = e.price > 0 ? e.gain * e.cg : -(e.fee - e.AM * 5) * e.pt; // nothing to sell: the unrecovered fee is written off
    var net = profit - er - lou - tax + e.price - endTax;
    return finish(e, { kind: kind, profit: profit, ownerPayroll: er + se, entityTax: lou, incomeTax: tax - se, saleTax: endTax, price: e.price, wages: pay, earlySaving: early,
      planPct: 0, fees: 0, position: net + e.Rtot * e.grow5 * (1 - e.ret) });
  }
  // corporation from year m (0-based); years before m run as a partnership
  function corporate(e, p, o) {
    var m = o.m || 0, nol = 0, fees = 0, ctax = 0, wages = 0, er = 0, louPre = 0, taxPre = 0, k1Pre = 0, cashPre = 0;
    p.forEach(function (x, i) {
      if (i < m) { var y = passYear(e, x, 'P'); louPre += y.lou; taxPre += y.tax; k1Pre += y.k1; cashPre += x - y.lou; return; }
      var fee = o.robs ? e.D.monthly * 12 + (i === m ? e.D.setup : 0) : 0; fees += fee;
      var pay = o.wageAlways ? e.wage2 : ((x - e.AM - e.wage2 * 1.0765) > 0 ? e.wage2 : 0), ee = pay * 0.0765; wages += pay; er += ee;
      var once = i === m ? (o.attorney || 0) + (o.conv || 0) : 0;
      var ti = x - fee - e.AM - pay - ee - once, t = 0, used = 0;
      if (ti < 0) nol -= ti; else { used = Math.min(nol, 0.8 * ti); nol -= used; t = (ti - used) * e.corp + e.lou * ti; }
      ctax += t;
    });
    var profit = p.reduce(function (a, b) { return a + b; }, 0), saleTax = e.gain * e.corp, once2 = (o.attorney || 0) + (o.conv || 0);
    var rIn = o.rollIn || 0, Xs = o.Xs || 0, reimb = o.reimb || 0;
    var book = Math.max(0, e.fee - e.AM * m) + Math.max(0, Xs + cashPre), V = o.appraisal > 0 ? o.appraisal : book;
    var planPct = o.planPct !== undefined ? o.planPct : (rIn > 0 ? rIn / (V + rIn) : 0);
    var pool = Xs + rIn + profit - louPre - fees - once2 - wages - er - ctax + e.price - saleTax - reimb;
    var shortfall = pool < 0 ? -pool : 0; if (pool < 0) pool = 0;
    var plan = planPct * pool, pers = (1 - planPct) * pool, basis = Math.max(0, o.basis + (m ? k1Pre : 0)) + shortfall;
    var lossC = Math.max(0, basis - pers), persTax = pers > basis ? (pers - basis) * e.cg : -(Math.min(lossC, 100000) * e.pt + Math.max(0, lossC - 100000) * e.cg), netWages = wages * e.netRate;
    var rolled0 = o.rolled0 !== undefined ? o.rolled0 : rIn;
    var position = plan * (1 - e.ret) + (e.Rtot - rolled0) * e.grow5 * (1 - e.ret) + pers - persTax + netWages - shortfall - taxPre - Xs + reimb
      + (e.X - Xs + reimb) * (e.grow5 - 1) * (1 - e.cg);
    return finish(e, { kind: o.kind, profit: profit, ownerPayroll: wages - netWages + er, entityTax: ctax + louPre, incomeTax: taxPre + persTax + plan * e.ret, saleTax: saleTax, price: e.price, wages: wages,
      fees: fees + once2, planPct: planPct, plan: plan, pers: pers, shortfall: shortfall, book: book, V: V, rolledIn: rIn, Xs: Xs, reimb: reimb, position: position });
  }
  function all(sc) {
    var e = env(sc), p = sc.p, X = e.X, m = Math.max(1, Math.min(4, Math.round(I.convertAfter) || 1));
    var opsFromPlan = Math.max(0, I.rollNow - I.reimburse), XsR1 = Math.max(0, X - opsFromPlan);
    var out = {
      e: e, m: m,
      P: passThrough(e, p, 'P'), S: passThrough(e, p, 'S'),
      C: corporate(e, p, { kind: 'C', Xs: X, basis: e.fee + X }),
      // provider's route: plan money in, fee paid back to the owners, any gap topped up from savings
      R1: corporate(e, p, { kind: 'R1', robs: 1, wageAlways: 1, attorney: e.D.attorney, rollIn: I.rollNow, Xs: XsR1, reimb: I.reimburse, basis: XsR1, planPct: I.rollNow / (I.rollNow + XsR1) }),
      // clean route: plan funds operations, the fee they paid becomes their shares
      R0: corporate(e, p, { kind: 'R0', robs: 1, wageAlways: 1, attorney: e.D.attorney, rollIn: X, Xs: 0, basis: e.fee, planPct: X / (X + e.fee) }),
      L: corporate(e, p, { kind: 'L', robs: 1, wageAlways: 1, attorney: e.D.attorney, conv: I.convCost, m: m, rollIn: I.rollLater * Math.pow(1 + e.g, m), rolled0: I.rollLater, Xs: X, basis: e.fee + X, appraisal: I.appraisal })
    };
    // exposure if the payback is treated as a prohibited transaction
    out.excise = 0.15 * I.reimburse; out.excise100 = I.reimburse; out.disq = I.rollNow * (e.pt + 0.10);
    // cash: cumulative low point before owner pay and income tax
    var cum = 0, low = 0, runs = { 40000: 0, 60000: 0 };
    p.forEach(function (x, i) { cum += x; if (-cum > low) low = -cum; [40000, 60000].forEach(function (b) { if (!runs[b] && -cum > b) runs[b] = i + 1; }); });
    out.cash = { year1: Math.max(0, -p[0]), peak: low, runs: runs };
    return out;
  }

  var ROWS = [['P', 'LLC taxed as a partnership', 'View 1'], ['S', 'LLC with the S corporation election', 'View 1'], ['C', 'C corporation, no rollover', 'View 1'],
    ['R1', 'ROBS now, fee paid back to them', 'View 2'], ['R0', 'ROBS now, fee becomes their shares', 'View 2'], ['L', 'Savings now, ROBS later', 'View 3']];

  function render() {
    var SC = scenarios(), A = SC.map(all), a = A[si], e = a.e, sc = SC[si];
    $('enSeg').innerHTML = SC.map(function (s, i) { return '<button type="button" data-s="' + i + '" aria-pressed="' + (i === si) + '">' + esc(s.name) + '</button>'; }).join('');
    $('enPath').innerHTML = '<b>' + esc(sc.name) + '.</b> ' + esc(sc.note) + ' Profit before owner pay by year: ' + sc.p.map(usd).join(', ') + '. Cash put in: ' + usd(e.X) + '.';

    // matrix
    $('enMatrix').innerHTML = '<thead><tr><th>What the venture adds after five years</th>' + SC.map(function (s) { return '<th>' + esc(s.name) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      ROWS.map(function (r) { return '<tr><td><span class="pill info">' + r[2] + '</span> ' + esc(r[1]) + '</td>' + A.map(function (x, i) {
        var best = Math.max.apply(null, ROWS.map(function (q) { return x[q[0]].adds; }));
        return td(x[r[0]].adds, (i === si ? 'sel ' : '') + (best - x[r[0]].adds < 1000 ? 'best' : '')); }).join('') + '</tr>'; }).join('') + '</tbody>';

    var bestSav = a.P.adds >= a.S.adds ? a.P : a.S, bestName = bestSav === a.P ? 'the LLC taxed as a partnership' : 'the LLC with the S election';
    $('enVerdict').innerHTML = [
      [usd(Math.abs(bestSav.adds - a.R0.adds)), 'Savings in an LLC ' + (bestSav.adds >= a.R0.adds ? 'ahead of' : 'behind') + ' a clean ROBS now', 'MODEL'],
      [usd(Math.abs(a.P.adds - a.S.adds)), 'Between the partnership and the S election over five years', 'MODEL'],
      [usd(a.R1.fees), 'ROBS provider and attorney cost over five years, the same at $30,000 or $80,000', 'QUOTE'],
      [usd(a.excise) + ' to ' + usd(a.disq), 'Exposure if the payback is treated as a prohibited transaction', 'LAW']
    ].map(function (k) { return '<div class="card"><div>' + tag(k[2]) + '</div><div class="v" style="' + (k[0].length > 12 ? 'font-size:17px' : '') + '">' + k[0] + '</div><div class="c">' + esc(k[1]) + '</div></div>'; }).join('');
    var dPS = Math.abs(a.P.adds - a.S.adds), dC = bestSav.adds - a.C.adds;
    $('enRec').innerHTML = '<b>Where this points.</b> On this path the LLC funded from savings is ahead of a clean ROBS now by ' + usd(bestSav.adds - a.R0.adds) + ', of the provider\'s payback route by ' + usd(bestSav.adds - a.R1.adds) + ', and of converting later by ' + usd(bestSav.adds - a.L.adds) + '. ' +
      (dPS < 50 ? 'The partnership and the S election come out the same: with no profit there are no owner wages and no self-employment tax to save.' : 'The S election is ' + (a.S.adds > a.P.adds ? 'ahead of' : 'behind') + ' the partnership by ' + usd(dPS) + ', all of it in the profitable years.') + ' ' +
      (Math.abs(dC) < 1000 ? 'A C corporation without a rollover comes out level in total, but its losses are usable only when the company is wound up, while the LLC\'s arrive each year.' : 'A C corporation without a rollover is ' + (dC > 0 ? 'behind' : 'ahead') + ' by ' + usd(Math.abs(dC)) + '.') +
      ' So: form the LLC, fund it from savings, make the S election for the first year a profit is expected, and keep view 3 as the fallback with its trigger set in advance.';

    // decision grid
    var G = [bestSav, a.R0, a.L], sName = bestSav === a.P ? 'partnership' : 'S election';
    function gr(label, cells, cls) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + label + '</td>' + cells.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }
    $('enGrid').innerHTML = '<thead><tr><th>' + esc(sc.name) + '</th><th class="pick">Full savings (recommended)</th><th>ROBS now</th><th>Hybrid: savings now, ROBS later</th></tr></thead><tbody>' +
      gr('Entity', ['Kentucky LLC, taxed as a partnership; S election in the first profitable year', 'C corporation', 'Kentucky LLC as a partnership, converted to a C corporation only if needed']) +
      gr('Why this entity', ['Losses reach their own return while they keep their jobs; the S election adds nothing until there is profit', 'The plan has to buy company stock, so nothing else works', 'Keeps early losses on their return; with no S election there is nothing to give up at conversion']) +
      gr('Savings put in', [sp(e.X), sp(0), sp(e.X)]) +
      gr('Retirement money used', [sp(0), sp(a.R0.rolledIn), sp(a.L.rolledIn) + ' after year ' + a.m]) +
      gr('Provider, attorney, conversion and plan fees, five years', [sp(0), sp(a.R0.fees), sp(a.L.fees)]) +
      gr('Tax cost of the owners\' own wages, five years', [sp(bestSav.ownerPayroll) + (bestSav.ownerPayroll > 50 ? ', only in profitable years' : ', no owner wages needed'), sp(a.R0.ownerPayroll) + ', wages required every year', sp(a.L.ownerPayroll) + ', wages required from conversion on']) +
      gr('Early losses', ['On their return each year, up to ' + usd(a.P.earlySaving) + ' of tax saved if they work 500 hours', 'Locked in the company until it earns a profit', 'On their return until conversion, locked in after']) +
      gr('Share the plan owns', ['0%', pct(a.R0.planPct), pct(a.L.planPct) + ', set by an appraisal']) +
      gr('Result after five years', G.map(function (o) { return '<b>' + sp(o.adds) + '</b>'; }), 'sum') +
      gr('Against full savings', ['', sp(a.R0.adds - bestSav.adds), sp(a.L.adds - bestSav.adds)]) +
      gr('Main risk', ['Their savings are at stake; cash must last (see the cash table)', 'Retirement money is at stake; yearly plan filings; a payback of the fee adds ' + usd(a.excise) + ' to ' + usd(a.disq) + ' of exposure', 'Rolling retirement money into a company already short of cash, at a low appraisal']) +
      gr('Choose it if', ['They can fund ' + usd(e.X) + ' or more from savings', 'They cannot fund it any other way and accept the cost', 'They start on savings and want a fallback with a trigger set in advance']) + '</tbody>';

    // view 1
    function col(k) { return a[k]; }
    var v1 = [['Five years of profit before owner pay', function (o) { return o.profit; }], ['Payroll or self-employment tax on the owners', function (o) { return -o.ownerPayroll; }],
      ['Tax paid by the company, including Louisville', function (o) { return -o.entityTax; }], ['Income tax on their own return (a plus is tax saved)', function (o) { return -o.incomeTax; }],
      ['Tax on the sale or wind-up at year five (a plus is tax saved)', function (o) { return -o.saleTax; }], ['What the venture adds after five years', function (o) { return o.adds; }]];
    $('enV1').innerHTML = '<thead><tr><th>' + esc(sc.name) + '</th><th>LLC as partnership</th><th>LLC with S election</th><th>C corporation</th></tr></thead><tbody>' +
      v1.map(function (r, i) { return '<tr' + (i === v1.length - 1 ? ' class="sum"' : '') + '><td>' + r[0] + '</td>' + ['P', 'S', 'C'].map(function (k) { return td(r[1](col(k))); }).join('') + '</tr>'; }).join('') + '</tbody>';
    $('enV1note').innerHTML = 'Tax saved by the early losses: ' + usd(a.P.earlySaving) + ' in the LLC, none in the C corporation until it earns a profit. That saving arrives year by year only if Syed and Sobia together work more than about 500 hours a year in the business; otherwise it waits until the business earns income or is sold. ' + tag('LAW');

    // view 2
    var f5 = e.D.setup + 60 * e.D.monthly;
    $('enV2').innerHTML = '<thead><tr><th>' + esc(sc.name) + '</th><th>Fee paid back (provider\'s route)</th><th>Fee becomes shares</th><th>Best LLC, savings</th></tr></thead><tbody>' +
      [['Rolled into the plan', function (o) { return o.rolledIn || 0; }], ['Paid back to their checking', function (o) { return o.reimb || 0; }], ['Topped up from savings', function (o) { return o.Xs !== undefined ? o.Xs : e.X; }],
       ['Provider, attorney and plan fees', function (o) { return -(o.fees || 0); }], ['Tax cost of the owners\' own wages', function (o) { return -o.ownerPayroll; }],
       ['What the venture adds after five years', function (o) { return o.adds; }]]
        .map(function (r, i) { return '<tr' + (i === 5 ? ' class="sum"' : '') + '><td>' + r[0] + '</td>' + [a.R1, a.R0, bestSav].map(function (o) { return td(r[1](o)); }).join('') + '</tr>'; }).join('') +
      '<tr><td>Share of the company the plan owns</td><td>' + pct(a.R1.planPct) + '</td><td>' + pct(a.R0.planPct) + '</td><td>0%</td></tr></tbody>';
    $('enV2fee').innerHTML =
      '<div class="fact"><div>The flat fee against the amount rolled over</div><span>' + usd(f5) + ' ' + tag('QUOTE') + '</span><div class="c">' + usd(e.D.setup) + ' setup plus $' + e.D.monthly + ' a month for five years: ' + pct(f5 / 30000) + ' of $30,000, ' + pct(f5 / 80000) + ' of $80,000. A flat fee makes a small rollover expensive; it does not make a large one safe.</div></div>' +
      '<div class="fact"><div>If the payback is treated as a prohibited transaction</div><span>' + tag('LAW') + '</span><div class="c">Excise tax of 15% of the amount paid back, ' + usd(a.excise) + ', for each year it stays uncorrected, rising to 100%, ' + usd(a.excise100) + '. If the plan is disqualified, the ' + usd(I.rollNow) + ' rolled over becomes taxable with the 10% early addition: about ' + usd(a.disq) + '. None of this is in the row above.</div></div>' +
      '<div class="fact"><div>What the payback is worth</div><span>' + sp(a.R1.adds - a.R0.adds) + ' ' + tag('MODEL') + '</span><div class="c">The difference between the two ROBS columns over five years. Paying the fee back moves ' + usd(I.reimburse) + ' from their retirement account to their savings; it does not create money. The exposure above is what it adds.</div></div>';

    // view 3
    var L = a.L, roll = L.rolledIn;
    $('enV3').innerHTML =
      '<div class="fact"><div>Appraised value used</div><span>' + sp(L.V) + ' ' + tag(I.appraisal > 0 ? 'ASSUMED' : 'MODEL') + '</span><div class="c">' + (I.appraisal > 0 ? 'The figure entered below.' : 'Book value after year ' + a.m + ': the unamortised fee plus cash left in the company.') + ' They have put in ' + usd(e.fee + e.X) + ' by then.</div></div>' +
      '<div class="fact"><div>Plan buys in for</div><span>' + sp(roll) + ' ' + tag('ASSUMED') + '</span><div class="c">' + usd(I.rollLater) + ' today, grown for ' + a.m + ' year' + (a.m > 1 ? 's' : '') + '. The plan then owns ' + pct(L.planPct) + ' and they keep ' + pct(1 - L.planPct) + '.</div></div>' +
      '<div class="fact"><div>Cost to convert and run the plan to year five</div><span>' + sp(-L.fees) + ' ' + tag('QUOTE') + '</span><div class="c">Provider setup and monthly fee, attorney\'s opinion, legal conversion and the valuation.</div></div>' +
      '<div class="fact"><div>What the venture adds after five years</div><span><b>' + sp(L.adds) + '</b> ' + tag('MODEL') + '</span><div class="c">Against ' + usd(bestSav.adds) + ' staying in the LLC on savings and ' + usd(a.R0.adds) + ' for a clean ROBS from the start.' + (L.shortfall > 0 ? ' The company still runs short by ' + usd(L.shortfall) + ', met from savings.' : '') + '</div></div>';
    $('enAppr').innerHTML = '<thead><tr><th>If the appraiser says the company is worth</th><th>Plan owns</th><th>They keep</th></tr></thead><tbody>' +
      [1, 0.5, 0.25].map(function (k) { var V = L.book * k, pp = roll / (V + roll); return '<tr><td>' + usd(V) + ' (' + (k === 1 ? 'book value' : pct(k) + ' of book value') + ')</td><td>' + pct(pp) + '</td><td>' + pct(1 - pp) + '</td></tr>'; }).join('') + '</tbody>';

    // cash
    $('enCash').innerHTML = '<thead><tr><th>Cash, before owner pay and income tax</th>' + SC.map(function (s) { return '<th>' + esc(s.name) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      '<tr><td>Needed in year one</td>' + A.map(function (x) { return td(-x.cash.year1); }).join('') + '</tr>' +
      '<tr><td>Most ever needed over five years</td>' + A.map(function (x) { return td(-x.cash.peak); }).join('') + '</tr>' +
      [40000, 60000].map(function (b) { return '<tr><td>' + usd(b) + ' set aside</td>' + A.map(function (x) { var y = x.cash.runs[b]; return '<td>' + (y ? '<span class="pill bad">short in year ' + y + '</span>' : '<span class="pill good">covers five years</span>') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody>';
    $('enCashNote').textContent = 'Start-up costs are in year one; pass-through tax savings are not counted. ' + SC.map(function (s, i) { var c = A[i].cash; return s.name + ': about ' + usd(c.peak) + ' at the low point, so ' + (c.runs[60000] ? 'neither figure is enough' : c.runs[40000] ? '$60,000 covers it and $40,000 does not' : 'either figure covers it') + '.'; }).join(' ');
    try { localStorage.setItem(KEY, JSON.stringify(I)); } catch (er) {}
  }

  function inputs() {
    $('enInputs').innerHTML = FIELDS.map(function (f, i) {
      return '<div class="row"><div class="id">E' + (i + 1) + '</div><div><div class="lab"><label for="en_' + f[0] + '">' + esc(f[1]) + '</label></div><div class="cm">' + esc(f[3]) + '</div></div>' +
        '<div class="val"><input id="en_' + f[0] + '" inputmode="decimal" value="' + esc(I[f[0]]) + '">' + tag(f[2]) + '</div></div>'; }).join('');
  }
  function init() {
    if (!$('v-entity') || !S) return;
    inputs(); render();
    $('enInputs').addEventListener('input', function () { FIELDS.forEach(function (f) { var n = parseFloat(String($('en_' + f[0]).value).replace(/[$,\s]/g, '')); I[f[0]] = isFinite(n) ? n : 0; }); render(); });
    $('enInputs').addEventListener('submit', function (e) { e.preventDefault(); });
    $('enSeg').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; si = +b.dataset.s; render(); });
    $('enReset').addEventListener('click', function () { I = Object.assign({}, DEF); inputs(); render(); });
    document.addEventListener('syed-change', render);
    $('enCopy').addEventListener('click', function () {
      var t = Array.prototype.map.call(document.querySelectorAll('#enQs li'), function (li, i) { return (i + 1) + '. ' + li.textContent; }).join('\n');
      function say(m) { $('enMsg').textContent = m; }
      try { navigator.clipboard.writeText(t).then(function () { say('Copied.'); }, function () { say('Copy was blocked; select the text instead.'); }); } catch (e) { say('Copy was blocked; select the text instead.'); }
    });
  }
  var api = { DEF: DEF, scenarios: scenarios, all: all, init: init };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ENTITY = api;
})(typeof window !== 'undefined' ? window : this);
