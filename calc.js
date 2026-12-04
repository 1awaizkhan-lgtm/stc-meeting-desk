// Hussain franchise model, version 2 (Dec 2, 2026). One module for the dashboard and for the PDFs.
// A = ROBS rollover into a C corporation, both owners on payroll.
// B = fund from savings, LLC taxed as an S corporation, retirement accounts left invested.
// Needs model.js (ROBS.household, ROBS.DEFAULTS) for the 2027 married-filing-jointly tax calculation.
(function (root) {
  var MIN_ROYALTY = [350, 436.16, 581.52, 726.92, 872.32]; // franchise agreement, section 6
  var DEF = {
    wages: 266570, feePaid: 49500, startup: 27000, cashIn: 60000,
    setup: 5000, monthly: 165, attorney: 3000, ownerWage: 7500,
    manager: 45000, overhead: 12000, laborPct: 33.98, procPct: 3, advPct: 2.63,
    growth: 7, retRate: 22, multiple: 2.5,
    case1: '40000, 60000', case2: '60000, 110000, 150000, 180000, 200000', case3: '90000, 160000, 220000, 250000, 275000'
  };
  var NAMES = ['Case 1: struggles', 'Case 2: steady', 'Case 3: strong'];

  function parsePath(s) {
    return String(s).replace(/−/g, '-').split(/[,;\s]+/).filter(function (x) { return x !== ''; })
      .map(function (x) { return parseFloat(x.replace(/[$]/g, '')); }).filter(isFinite).slice(0, 5);
  }

  // Unit profit and loss for one year, built from the disclosure document's cost shape.
  function unit(I, rev, yearIdx, first) {
    var labor = rev * I.laborPct / 100, laborTax = labor * 0.0765;
    var royalty = Math.max(0.07 * rev, MIN_ROYALTY[Math.min(4, yearIdx)] * 12);
    var brand = 0.02 * rev, systems = 2400, proc = rev * I.procPct / 100;
    var adv = Math.max(6000, rev * I.advPct / 100);
    var mgr = I.manager, mgrTax = I.manager * 0.0765, startup = first ? I.startup : 0;
    var total = labor + laborTax + royalty + brand + systems + proc + adv + mgr + mgrTax + I.overhead + startup;
    return { revenue: rev, labor: labor, laborTax: laborTax, royalty: royalty, royaltyIsMin: 0.07 * rev < MIN_ROYALTY[Math.min(4, yearIdx)] * 12,
      brand: brand, systems: systems, processing: proc, advertising: adv, manager: mgr, managerTax: mgrTax,
      overhead: I.overhead, startup: startup, expenses: total, profit: rev - total };
  }

  function run(I, M) {
    var H = Object.assign({}, M.DEFAULTS, { kids: 0, rental: 0 });
    var W = [I.wages / 2, I.wages / 2];
    var base = M.household(H, W, 0, 0, 0);
    var ky = H.kyRate / 100, lou = H.lou / 100, corp = 0.21 + 0.05 * 0.79, cg = 0.15 + ky;
    var pt = base.marginal + ky, ret = I.retRate / 100, g = I.growth / 100;
    var AM = I.feePaid / 15, X = I.cashIn;
    var k = X * Math.pow(1 + g, 5), kAfter = k * (1 - ret);
    var savingsReturn = X * (Math.pow(1 + g, 5) - 1) * (1 - cg);
    var planPct = X + I.feePaid > 0 ? X / (X + I.feePaid) : 0;
    var wage2 = 2 * I.ownerWage, netRate = 1 - (base.marginal + ky + 0.0765 + lou);
    var out = { base: base, k: k, kAfter: kAfter, savingsReturn: savingsReturn, planPct: planPct, pt: pt, cg: cg, corp: corp,
      netRate: netRate, amort: AM, minRoyalty: MIN_ROYALTY, taxable: base.ti, cases: [] };

    [I.case1, I.case2, I.case3].forEach(function (raw, idx) {
      var revs = parsePath(raw); if (!revs.length) revs = [0];
      var n = revs.length, closed = n < 5;
      var units = revs.map(function (r, i) { return unit(I, r, i, i === 0); });
      var p = units.map(function (u) { return u.profit; });
      var price = closed ? 0 : I.multiple * Math.max(0, p[4]);
      var unam = I.feePaid - AM * n, gain = Math.max(0, price - unam);
      var profit = p.reduce(function (a, b) { return a + b; }, 0);

      // A: ROBS, C corporation, both owners on payroll
      var nol = 0, fees = 0, ctax = 0, wagesA = 0, erfA = 0, yrsA = [];
      p.forEach(function (x, i) {
        var fee = I.monthly * 12 + (i === 0 ? I.setup : 0); fees += fee;
        var e = wage2 * 0.0765; wagesA += wage2; erfA += e;
        var ti = x - fee - AM - wage2 - e - (i === 0 ? I.attorney : 0), t = 0, used = 0;
        if (ti < 0) nol -= ti; else { used = Math.min(nol, 0.8 * ti); nol -= used; t = (ti - used) * corp + lou * ti; }
        ctax += t; yrsA.push({ profit: x, fee: fee, taxable: ti, used: used, tax: t, nol: nol });
      });
      var saleTaxA = gain * corp;
      var pool = X + profit - fees - I.attorney - wagesA - erfA - ctax + price - saleTaxA;
      var shortfall = pool < 0 ? -pool : 0; if (pool < 0) pool = 0;
      var plan = planPct * pool, pers = (1 - planPct) * pool, basis = I.feePaid + shortfall;
      var persTax = pers > basis ? (pers - basis) * cg : -(basis - pers) * pt;
      var netWagesA = wagesA * netRate;
      var A = { moneyIn: X, profit: profit, fees: fees, attorney: I.attorney, wages: wagesA, employerTax: erfA, corpTax: ctax, price: price, saleTax: saleTaxA,
        pool: pool, shortfall: shortfall, planShare: plan, planLaterTax: plan * ret, planCounted: plan * (1 - ret),
        personalShare: pers, personalTax: persTax, netWages: netWagesA, savingsReturn: savingsReturn, years: yrsA,
        total: plan * (1 - ret) + pers - persTax + netWagesA - shortfall + savingsReturn };

      // B: savings, LLC taxed as an S corporation, retirement left invested
      var taxB = 0, erfB = 0, wagesB = 0, louB = 0, yrsB = [];
      p.forEach(function (x) {
        var pay = (x - AM - wage2 * 1.0765) > 0 ? wage2 : 0, e = pay * 0.0765;
        var k1pre = x - AM - pay - e, l = lou * Math.max(0, k1pre), k1 = k1pre - l;
        var d = M.household(H, [W[0] + pay / 2, W[1] + pay / 2], 0, k1, 0).total - base.total;
        taxB += d; erfB += e; wagesB += pay; louB += l; yrsB.push({ profit: x, wages: pay, employerTax: e, passed: k1, tax: d, louisville: l });
      });
      var endTaxB = closed ? -unam * pt : gain * cg;
      var inHand = X + profit - erfB - louB - taxB + price - endTaxB;
      var B = { moneyIn: X, profit: profit, wages: wagesB, employerTax: erfB, louisville: louB, incomeTax: taxB, price: price, endTax: endTaxB,
        inHand: inHand, ownOut: -X, retirement: k, retirementCounted: kAfter, years: yrsB, total: inHand - X + kAfter };

      // Break-even revenue for a mature year (year 5 minimums), before owner pay
      var be = (function () { var lo = 0, hi = 2000000; for (var i = 0; i < 50; i++) { var mid = (lo + hi) / 2; if (unit(I, mid, 4, false).profit > 0) hi = mid; else lo = mid; } return hi; })();
      out.cases.push({ name: NAMES[idx], revenue: revs, units: units, path: p, closed: closed, years: n, profit: profit, price: price,
        unamortized: unam, gain: gain, A: A, B: B, lead: B.total - A.total, breakEven: be });
    });
    out.breakEven = out.cases[0].breakEven;
    return out;
  }

  var api = { DEF: DEF, run: run, unit: unit, parsePath: parsePath, MIN_ROYALTY: MIN_ROYALTY };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CLIENT = api;
})(typeof window !== 'undefined' ? window : this);
