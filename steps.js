// Step-by-step breakdown of the funding trail, version 3 (December 3, 2026).
// One function for the dashboard and the PDF: each step carries a theme, the A and B amounts,
// the arithmetic behind each, the reason, and the reference.
// Arithmetic rows: {l: label, v: amount, m: 1 if memo (shown, not added), s: 1 if total line}.
(function (root) {
  function d(n) { var r = (n < 0 ? -1 : 1) * Math.round(Math.abs(n)); return (r < 0 ? '-$' : '$') + Math.abs(r).toLocaleString('en-US'); }
  function p(x, k) { var f = Math.pow(10, k || 0); return (Math.round(x * 100 * f) / f) + '%'; }
  function sum(rows) { return rows.reduce(function (s, r) { return s + (r.m || r.s ? 0 : r.v); }, 0); }
  function tot(rows, label) { rows.push({ l: label || 'Total', v: sum(rows), s: 1 }); return rows; }

  function steps(I, R, c) {
    var A = c.A, B = c.B, n = c.years, X = I.cashIn, g = I.growth / 100, ret = I.retRate / 100;
    var planP = p(R.planPct, 1), ownP = p(1 - R.planPct, 1), S = [];
    var wageCostA = A.wages - A.netWages + A.employerTax, inA = A.pool - A.shortfall + A.netWages;
    var paidYears = B.years.map(function (y, i) { return y.wages > 0 ? i + 1 : 0; }).filter(Boolean);
    var gross = X * (Math.pow(1 + g, 5) - 1), basis = I.feePaid + A.shortfall;
    function add(o) { S.push(o); }

    add({ id: 'T1', title: 'Money put into the company', theme: 'The same cash either way. Only the source differs.', a: X, b: X,
      A: [{ l: 'Rolled over from retirement accounts', v: X }], B: [{ l: 'Paid in from savings', v: X }],
      reason: 'Using the same amount on both sides keeps the comparison fair.',
      ref: 'Our assumption. The disclosure document (Item 7) says $16,079 to $37,727 beyond the fee, before early payroll and royalties.' });

    add({ id: 'T2', title: 'Business results, ' + n + ' years', theme: 'Sales less expenses, added up year by year.', a: A.profit, b: B.profit,
      both: tot(c.units.map(function (u, i) { return { l: 'Year ' + (i + 1) + ': sales ' + d(u.revenue) + ' less expenses ' + d(u.expenses), v: u.profit }; }), n + ' years'),
      reason: 'How the business is funded does not change what it earns, so this line is identical in A and B.',
      ref: 'Cost ratios from the disclosure document (Item 19) and franchise agreement (Section 6). Manager pay and overhead are assumed. The expense detail is in the table for this case.' });

    add({ id: 'T3', title: 'Rollover provider fees', theme: 'The rollover needs a retirement plan, and the plan has a keeper.', a: -A.fees, b: 0,
      A: tot([{ l: 'Setup fee, one time', v: -I.setup }, { l: '$' + I.monthly + ' a month for ' + (12 * n) + ' months', v: -I.monthly * 12 * n }]),
      B: [{ l: 'No plan to run, so no fee', v: 0 }],
      reason: 'The company-owned retirement plan must be set up and then administered every month it exists.',
      ref: 'FranFund quote. Nothing is signed or paid.' });

    add({ id: 'T4', title: 'Attorney\'s opinion', theme: 'An independent check before retirement money moves.', a: -A.attorney, b: 0,
      A: [{ l: 'Written opinion from a benefits attorney', v: -A.attorney }], B: [{ l: 'Not needed', v: 0 }],
      reason: 'The fee was paid before any company existed, and both owners keep outside jobs. Those points need a lawyer\'s view before a rollover.',
      ref: 'Assumed cost. See the Counsel Briefing Guide.' });

    add({ id: 'T5', title: 'Tax cost of paying yourselves', theme: 'Under A you must be on payroll every year, even in loss years.', a: -wageCostA, b: -B.employerTax,
      A: tot([{ l: 'Wages the company pays you: 2 x ' + d(I.ownerWage) + ' x ' + n + ' years', v: -A.wages },
        { l: 'Employer payroll tax, 7.65%', v: -A.employerTax },
        { l: 'What you keep after tax (' + p(R.netRate, 2) + ')', v: A.netWages }], 'Net cost'),
      B: paidYears.length ? tot([{ l: 'Wages taken in profitable years only (year ' + paidYears.join(', ') + ')', v: B.wages, m: 1 },
        { l: 'Employer payroll tax, 7.65%', v: -B.employerTax }], 'Net cost') : [{ l: 'No profitable year, so no wages and no payroll tax', v: 0 }],
      reason: 'A: each owner whose money is rolled over must be a real, paid employee. The pay only moves money from your company to you, and tax is lost on the way. B: pay starts when the company can afford it; your own tax on it is in the next step.',
      ref: 'Tax on each wage dollar: 24% federal + 3.5% Kentucky + 7.65% payroll + 2.2% Louisville.' });

    add({ id: 'T6', title: 'Income tax on the results', theme: 'A: losses are trapped in the company. B: losses reach your own return.', a: -A.corpTax, b: -(B.incomeTax + B.louisville),
      A: tot(A.years.map(function (y, i) { return { l: 'Year ' + (i + 1) + ': company result ' + d(y.taxable) + (y.taxable < 0 ? ', no tax; loss carried forward' : ', after using ' + d(y.used) + ' of old losses'), v: -y.tax }; })),
      B: tot(B.years.map(function (y, i) { var t = y.tax + y.louisville; return { l: 'Year ' + (i + 1) + ': ' + d(y.passed) + ' on your return, ' + (t < 0 ? 'tax saved' : 'tax paid'), v: -t }; })),
      reason: 'A: the corporation is its own taxpayer; early losses wait inside it and can offset only 80% of later profit. B: results flow to your return each year, so a loss lowers the tax on your wages now. A plus sign means tax saved.',
      ref: 'Company tax 24.95% (21% federal + 5% Kentucky). Your rate: 24% federal + 3.5% Kentucky. B\'s saving needs more than 500 hours a year of your own work (Publication 925).' });

    add({ id: 'T7', title: 'Sale of the business', theme: c.closed ? 'It closed, so there is nothing to sell.' : 'Sold at the end of year five, same price either way.', a: A.price, b: B.price,
      both: c.closed ? [{ l: 'Closed in year ' + n + '; no sale', v: 0 }] : [{ l: I.multiple + ' x year-five profit of ' + d(c.path[4]), v: c.price }],
      reason: 'A small service business usually sells for a low multiple of its yearly profit.', ref: 'Assumed multiple of ' + I.multiple + '.' });

    add({ id: 'T8', title: c.closed ? 'Tax effect of closing' : 'Tax on the sale', theme: c.closed ? 'B can deduct the unrecovered fee. A cannot use it.' : 'A is taxed inside the company. B is taxed once, at a lower rate.', a: -A.saleTax, b: -B.endTax,
      A: c.closed ? [{ l: 'The loss stays inside a company with no income', v: 0 }] :
        tot([{ l: 'Sale price', v: c.price, m: 1 }, { l: 'Less fee not yet written off', v: -c.unamortized, m: 1 }, { l: 'Gain', v: c.gain, m: 1 }, { l: 'Company tax at ' + p(R.corp, 2), v: -A.saleTax }], 'Tax'),
      B: c.closed ? tot([{ l: 'Fee not yet written off', v: c.unamortized, m: 1 }, { l: 'Deducted on your return at ' + p(R.pt, 1), v: -B.endTax }], 'Tax saved') :
        tot([{ l: 'Sale price', v: c.price, m: 1 }, { l: 'Less fee not yet written off', v: -c.unamortized, m: 1 }, { l: 'Gain', v: c.gain, m: 1 }, { l: 'Your tax at ' + p(R.cg, 1), v: -B.endTax }], 'Tax'),
      reason: 'The $49,500 fee is written off at ' + d(R.amort) + ' a year, so after ' + n + ' years ' + d(c.unamortized) + ' is left to set against a sale or to deduct on closing.',
      ref: 'Fee written off over 15 years. Long-term gain: 15% federal + 3.5% Kentucky.' });

    add({ id: 'T9', title: 'In hand from the business', theme: 'Everything so far, added up.', a: inA, b: B.inHand, tot: 1,
      A: [{ l: 'Steps 1 to 8 added up', v: inA, s: 1 }].concat(A.shortfall > 0 ? [{ l: 'The company ran out of cash; more savings paid in', v: A.shortfall, m: 1 }] : []),
      B: [{ l: 'Steps 1 to 8 added up', v: B.inHand, s: 1 }],
      reason: 'A minus means more money went in than came back.', ref: 'Calculated.' });

    add({ id: 'T10', title: 'Tax still to come on the way out', theme: 'Under A the money is not yet yours. Getting it out is taxed again.', a: -(A.planLaterTax + A.personalTax), b: 0,
      A: tot([{ l: 'Cash left inside the company', v: A.pool, m: 1 },
        { l: 'Plan\'s share, ' + planP, v: A.planShare, m: 1 },
        { l: 'Tax when withdrawn from the plan, ' + p(ret), v: -A.planLaterTax },
        { l: 'Your share, ' + ownP, v: A.personalShare, m: 1 },
        { l: 'What your shares cost you', v: basis, m: 1 },
        A.personalShare > basis ? { l: 'Gain taxed at ' + p(R.cg, 1), v: -A.personalTax } : { l: 'Loss of ' + d(basis - A.personalShare) + ' deducted at ' + p(R.pt, 1), v: -A.personalTax }], 'Net'),
      B: [{ l: 'Nothing further: already taxed on your return', v: 0 }],
      reason: 'The plan owns ' + planP + ' of the company because it put in ' + d(X) + ' against your ' + d(I.feePaid) + ' fee. Its share is taxed on withdrawal; your share is taxed as a gain or deducted as a loss. A plus sign means tax saved.',
      ref: 'Withdrawal tax of ' + p(ret) + ' is assumed.' });

    add({ id: 'T11', title: 'Your own savings', theme: 'A keeps the savings free to earn. B gets them back at the end.', a: A.savingsReturn, b: -X,
      A: tot([{ l: d(X) + ' kept, growing ' + I.growth + '% a year for five years', v: gross }, { l: 'Less tax on that growth, ' + p(R.cg, 1), v: -gross * R.cg }], 'Earned'),
      B: [{ l: 'Take back the savings you put in at step 1', v: -X }],
      reason: 'This puts both columns on the same starting line: A is credited for what its untouched savings could earn; B removes the savings so only the result of the venture is counted.',
      ref: 'Growth of ' + I.growth + '% is assumed, the same rate used for retirement money.' });

    add({ id: 'T12', title: 'Retirement money left invested', theme: 'B never touched the retirement accounts.', a: 0, b: B.retirementCounted,
      A: [{ l: 'Already inside the company (steps above)', v: 0 }],
      B: tot([{ l: d(X) + ' growing ' + I.growth + '% a year for five years', v: R.k, m: 1 }, { l: 'Counted at ' + Math.round(100 - I.retRate) + ' cents on the dollar', v: R.kAfter }], 'Counted'),
      reason: 'Retirement money has never been taxed, so a retirement dollar is worth less than a dollar in hand.',
      ref: 'Growth ' + I.growth + '% and withdrawal tax ' + I.retRate + '% are assumed.' });

    add({ id: 'T13', title: 'Position after five years', theme: 'B is ' + (c.lead >= 0 ? 'ahead' : 'behind') + ' by ' + d(Math.abs(c.lead)) + '.', a: A.total, b: B.total, tot: 1,
      A: tot([{ l: 'In hand (step 9)', v: inA }, { l: 'Tax on the way out (step 10)', v: -(A.planLaterTax + A.personalTax) }, { l: 'Earned on savings kept (step 11)', v: A.savingsReturn }], 'Position'),
      B: tot([{ l: 'In hand (step 9)', v: B.inHand }, { l: 'Savings taken back (step 11)', v: -X }, { l: 'Retirement money (step 12)', v: B.retirementCounted }], 'Position'),
      reason: 'This is the figure in the chart on page 1.', ref: 'Calculated.' });

    var base = R.savingsReturn + R.kAfter;
    add({ id: 'T14', title: 'Less what you would have had anyway', theme: 'Doing nothing, your money would still have grown.', a: -base, b: -base,
      both: tot([{ l: 'Retirement money left alone, counted at ' + Math.round(100 - I.retRate) + ' cents', v: -R.kAfter }, { l: 'Savings left alone, earnings after tax', v: -R.savingsReturn }]),
      reason: 'The position above includes growth on money you already own. Taking it out shows what the business itself added.', ref: 'Rules 1, 2 and 4.' });

    add({ id: 'T15', title: 'Less the franchise fee already paid', theme: 'The $49,500 is spent under both options.', a: -I.feePaid, b: -I.feePaid,
      both: [{ l: 'Paid November 23, 2026 from joint checking', v: -I.feePaid }],
      reason: 'It is left out of the comparison above because it is the same in A and B. It belongs in the answer to "was the whole venture worth it?"', ref: 'As you told us.' });

    add({ id: 'T16', title: 'What the venture itself adds', theme: 'The whole venture, start to finish, after tax.', a: A.total - base - I.feePaid, b: B.total - base - I.feePaid, tot: 1,
      A: tot([{ l: 'Position (step 13)', v: A.total }, { l: 'Would have had anyway (step 14)', v: -base }, { l: 'Fee already paid (step 15)', v: -I.feePaid }], 'Venture'),
      B: tot([{ l: 'Position (step 13)', v: B.total }, { l: 'Would have had anyway (step 14)', v: -base }, { l: 'Fee already paid (step 15)', v: -I.feePaid }], 'Venture'),
      reason: 'A minus means that, over five years, the family would have been better off not buying the franchise.', ref: 'Calculated.' });
    return S;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { steps: steps }; else root.STEPS = steps;
})(typeof window !== 'undefined' ? window : this);
