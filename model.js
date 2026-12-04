// ROBS Decision Workbench: calculation model. Pure functions, no DOM.
// Federal figures are tax year 2027 (IRS IR-2026-133), married filing jointly.
(function (root) {
  var BRACKETS_2027_MFJ = [[25600, 0.10], [104050, 0.12], [218250, 0.22], [416650, 0.24],
    [529100, 0.32], [793650, 0.35], [Infinity, 0.37]];

  var DEFAULTS = {
    // household
    w2a: 140000, w2b: 85000, runner: 'b', rental: 12000, kids: 2,
    k401: 320000, rollover: 180000, stocks: 90000, gainPct: 40, cash: 40000, under59: 1,
    // business
    need: 180000, p1: -30000, p2: 40000, p3: 90000, p4: 130000, p5: 160000,
    salary: 50000, salStart: 2,
    // ROBS
    setup: 4795, monthly: 165,
    // loan
    sbaRate: 11.5, sbaTerm: 10, inj: 20,
    // exit
    exitYear: 5, multiple: 3, assetBasis: 40000, failYear: 2, recovery: 20,
    // rates
    growth: 7, retRate: 22, stdDed: 33200, ctc: 2200, kyRate: 3.5, kyStd: 3270,
    lou: 2.2, corpFed: 21, corpKy: 5, ssBase: 192300, capGain: 15, loanRate401: 8
  };

  function bracketTax(ti) {
    var tax = 0, prev = 0;
    for (var i = 0; i < BRACKETS_2027_MFJ.length; i++) {
      var top = BRACKETS_2027_MFJ[i][0], r = BRACKETS_2027_MFJ[i][1];
      if (ti > prev) tax += (Math.min(ti, top) - prev) * r;
      prev = top;
    }
    return tax;
  }
  function marginal(ti) {
    for (var i = 0; i < BRACKETS_2027_MFJ.length; i++) if (ti <= BRACKETS_2027_MFJ[i][0]) return BRACKETS_2027_MFJ[i][1];
    return 0.37;
  }

  // Household tax for one year. wages: [a, b]; other: rental and similar; k1: pass-through income
  // already limited for basis; extra: additional ordinary income (for example a plan withdrawal).
  function household(I, wages, other, k1, extra) {
    extra = extra || 0;
    var w = wages[0] + wages[1];
    var agi = w + other + k1 + extra;
    var qbi = k1 > 0 ? Math.min(0.2 * k1, 0.2 * Math.max(0, agi - I.stdDed)) : 0;
    var ti = Math.max(0, agi - I.stdDed - qbi);
    var fed = bracketTax(ti);
    var ctc = Math.max(0, I.kids * I.ctc - Math.max(0, Math.ceil((agi - 400000) / 1000)) * 50);
    fed = Math.max(0, fed - ctc);
    var ky = I.kyRate / 100 * Math.max(0, agi - I.kyStd);
    var fica = 0;
    for (var i = 0; i < 2; i++) fica += 0.062 * Math.min(wages[i], I.ssBase) + 0.0145 * wages[i];
    var local = I.lou / 100 * w;
    return { agi: agi, ti: ti, fed: fed, ky: ky, fica: fica, local: local,
      total: fed + ky + fica + local, marginal: marginal(ti) };
  }

  function loanSchedule(principal, ratePct, years, horizon) {
    var r = ratePct / 100 / 12, n = years * 12;
    var pmt = principal <= 0 ? 0 : (r === 0 ? principal / n : principal * r / (1 - Math.pow(1 + r, -n)));
    var bal = principal, out = [], totalInt = 0;
    for (var y = 0; y < Math.max(horizon, years); y++) {
      var intY = 0, prinY = 0;
      for (var m = 0; m < 12; m++) {
        if (bal <= 0.005) break;
        var i = bal * r, p = Math.min(bal, pmt - i);
        intY += i; prinY += p; bal -= p;
      }
      totalInt += intY;
      out.push({ interest: intY, principal: prinY, balance: Math.max(0, bal) });
    }
    return { pmt: pmt, years: out, totalInterest: totalInt };
  }

  function run(I) {
    var N = 5;
    var profit = [I.p1, I.p2, I.p3, I.p4, I.p5];
    var combCorp = I.corpFed / 100 + I.corpKy / 100 * (1 - I.corpFed / 100);
    var lou = I.lou / 100, g = I.growth / 100, ret = I.retRate / 100;
    var robsFunding = Math.max(I.rollover, I.need);
    var personalRobs = Math.max(0, I.need - I.rollover);
    var planPct = robsFunding > 0 ? I.rollover / robsFunding : 0;
    var injection = I.need * I.inj / 100;
    var loan = loanSchedule(I.need - injection, I.sbaRate, I.sbaTerm, N);

    var base = household(I, [I.w2a, I.w2b], I.rental, 0, 0);
    var years = [], nol = 0, basis = injection, susp = 0;
    var cum = { rH: 0, sH: 0, rB: 0, sB: 0, rFees: 0 };

    for (var i = 0; i < N; i++) {
      var sal = (i + 1) >= I.salStart ? I.salary : 0;
      var wages = [I.w2a, I.w2b];
      if (I.runner === 'a') wages[0] = sal; else if (I.runner === 'b') wages[1] = sal; else wages[0] += sal;
      var erFica = 0.0765 * sal, P = profit[i];

      // ROBS: C corporation
      var fees = I.monthly * 12 + (i === 0 ? I.setup : 0);
      var corpPre = P - sal - erFica - fees, corpTax = 0;
      if (corpPre < 0) { nol += -corpPre; } else {
        var use = Math.min(nol, 0.8 * corpPre); nol -= use;
        corpTax = (corpPre - use) * combCorp + lou * corpPre;
      }
      var rH = household(I, wages, I.rental, 0, 0);
      var rCash = wages[0] + wages[1] + I.rental - rH.total;

      // Loan: S corporation or LLC taxed as a pass-through
      var L = loan.years[i];
      var k1pre = P - sal - erFica - L.interest;
      var k1 = k1pre - lou * Math.max(0, k1pre), k1Tax;
      if (k1 < 0) {
        var loss = -k1 + susp, used = Math.min(loss, basis);
        basis -= used; susp = loss - used; k1Tax = -used;
      } else {
        basis += k1; var u2 = Math.min(susp, basis); basis -= u2; susp -= u2; k1Tax = k1 - u2;
      }
      var sH = household(I, wages, I.rental, k1Tax, 0);
      var sCash = wages[0] + wages[1] + I.rental - sH.total;

      cum.rH += rCash; cum.sH += sCash; cum.rFees += fees;
      cum.rB += corpPre - corpTax; cum.sB += k1 - L.principal;

      var value = I.multiple * Math.max(0, P - I.salary);
      years.push({
        year: i + 1, profit: P, salary: sal, wages: wages[0] + wages[1], value: value,
        robs: { corpPre: corpPre, corpTax: corpTax, fees: fees, hhTax: rH.total, hhCash: rCash,
          bizCash: cum.rB, cumHH: cum.rH, cumFees: cum.rFees, nol: nol,
          outside: (I.k401 - I.rollover) * Math.pow(1 + g, i + 1), planStock: planPct * value },
        loan: { k1: k1, k1Tax: k1Tax, suspended: susp, interest: L.interest, principal: L.principal,
          balance: L.balance, hhTax: sH.total, hhCash: sCash, bizCash: cum.sB, cumHH: cum.sH,
          retirement: I.k401 * Math.pow(1 + g, i + 1) }
      });
    }

    // Exit in year X
    var X = Math.min(N, Math.max(1, Math.round(I.exitYear))), yx = years[X - 1];
    var V = yx.value, gain = Math.max(0, V - I.assetBasis), cg = I.capGain / 100 + I.kyRate / 100;
    function robsExit(asset) {
      var ctax = asset ? gain * combCorp : 0;
      var net = V - ctax + Math.max(0, yx.robs.bizCash);
      var planGets = planPct * net, persGets = (1 - planPct) * net;
      var persTax = Math.max(0, persGets - personalRobs) * cg;
      var retirement = yx.robs.outside + planGets;
      return { price: V, entityTax: ctax, planGets: planGets, personalNet: persGets - persTax,
        loanPayoff: 0, retirement: retirement,
        total: retirement * (1 - ret) + persGets - persTax + yx.robs.cumHH };
    }
    var sbaTax = gain * cg;
    var sbaPersonal = V - sbaTax - yx.loan.balance + Math.max(0, yx.loan.bizCash);
    var exit = {
      year: X, value: V,
      robsAsset: robsExit(true), robsStock: robsExit(false),
      loanAsset: { price: V, entityTax: sbaTax, planGets: 0, personalNet: sbaPersonal,
        loanPayoff: yx.loan.balance, retirement: yx.loan.retirement,
        total: yx.loan.retirement * (1 - ret) + sbaPersonal + yx.loan.cumHH }
    };

    // Failure in year F
    var F = Math.min(N, Math.max(1, Math.round(I.failYear))), yf = years[F - 1];
    var lossRate = base.marginal + I.kyRate / 100;
    var recovered = I.recovery / 100 * I.need;
    var owed = Math.max(0, yf.loan.balance - recovered);
    var fail = {
      year: F,
      robs: { retirementLost: I.rollover, fees: yf.robs.cumFees, retirementLeft: yf.robs.outside,
        debt: 0, taxBenefit: Math.min(personalRobs, 100000) * lossRate,
        netWorth: yf.robs.outside * (1 - ret) + Math.min(personalRobs, 100000) * lossRate },
      loan: { retirementLost: 0, fees: 0, retirementLeft: yf.loan.retirement, debt: owed,
        cashLost: injection, taxBenefit: Math.min(injection, 100000) * lossRate,
        netWorth: yf.loan.retirement * (1 - ret) - owed + Math.min(injection, 100000) * lossRate }
    };

    // Funding options for the amount needed
    var need = I.need;
    var wd = need, pen = I.under59 ? 0.10 : 0, taxWd = 0;
    for (var k = 0; k < 40; k++) {
      taxWd = household(I, [I.w2a, I.w2b], I.rental, 0, wd).total - base.total + pen * wd;
      wd = need + taxWd;
    }
    var maxPlanLoan = Math.min(50000, 0.5 * I.k401);
    var planLoan = loanSchedule(Math.min(maxPlanLoan, need), I.loanRate401, 5, 5);
    var stockSale = Math.min(I.stocks, need);
    var funding = {
      robs: { covers: Math.min(I.rollover, need), upfront: I.setup, annual: I.monthly * 12,
        fiveYear: I.setup + I.monthly * 60 },
      sba: { covers: need - injection, injection: injection, monthly: loan.pmt,
        totalInterest: loan.totalInterest },
      planLoan: { covers: Math.min(maxPlanLoan, need), monthly: planLoan.pmt,
        totalInterest: planLoan.totalInterest, shortfall: Math.max(0, need - maxPlanLoan) },
      withdrawal: { gross: wd, tax: taxWd, rate: wd > 0 ? taxWd / wd : 0, possible: wd <= I.k401 },
      stocks: { covers: stockSale, tax: stockSale * I.gainPct / 100 * cg,
        shortfall: Math.max(0, need - I.stocks) }
    };

    return { base: base, years: years, exit: exit, fail: fail, funding: funding,
      planPct: planPct, personalRobs: personalRobs, injection: injection, loanPmt: loan.pmt,
      loanAmount: need - injection, combCorp: combCorp };
  }

  var api = { DEFAULTS: DEFAULTS, run: run, household: household, bracketTax: bracketTax };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ROBS = api;
})(typeof window !== 'undefined' ? window : this);
