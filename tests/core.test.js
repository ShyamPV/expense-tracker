// Unit tests for js/core.js — run with:  node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/core.js');

const iso = d => (d ? C.isoDate(d) : null);

test('parseDate understands the formats banks export', () => {
  const cases = [
    ['2026-08-15', '2026-08-15'], ['2026/8/5', '2026-08-05'],
    ['15/08/2026', '2026-08-15'], ['5/8/26', '2026-08-05'], ['15-08-2026', '2026-08-15'], ['15.08.2026', '2026-08-15'],
    ['08/15/2026', '2026-08-15'], // only read month-first when day-first is impossible
    ['15 Aug 2026', '2026-08-15'], ['15-Aug-26', '2026-08-15'], ['3 September 2026', '2026-09-03'],
    [46249, '2026-08-15'], ['46249', '2026-08-15'],
    [new Date(2026, 7, 15, 23, 59), '2026-08-15'],
    ['31/02/2026', null], ['garbage', null], ['', null], [null, null],
  ];
  for (const [input, want] of cases) assert.equal(iso(C.parseDate(input)), want, `parseDate(${JSON.stringify(input)})`);
});

test('Excel serials ignore timezone and support 1904 workbooks', () => {
  assert.equal(iso(C.serialToDate(46249)), '2026-08-15');
  assert.equal(iso(C.serialToDate(46249.99)), '2026-08-15');
  assert.equal(iso(C.serialToDate(44787, true)), '2026-08-15');
  assert.equal(C.serialToDate(0), null);
});

test('isoWeek', () => {
  assert.equal(C.isoWeek(new Date(2026, 0, 1)), '2026-W01');
  assert.equal(C.isoWeek(new Date(2027, 0, 1)), '2026-W53');
  assert.equal(C.isoWeek(new Date(2026, 7, 15)), '2026-W33');
});

test('parseAmount', () => {
  assert.equal(C.parseAmount(-85), -85);
  assert.equal(C.parseAmount('-85.00'), -85);
  assert.equal(C.parseAmount('$1,234.50'), 1234.5);
  assert.equal(C.parseAmount('(85.00)'), -85);
  assert.equal(C.parseAmount('85.00 DR'), -85);
  assert.equal(C.parseAmount('85.00 CR'), 85);
  assert.equal(C.parseAmount(''), null);
  assert.equal(C.parseAmount(null), null);
  assert.equal(C.parseAmount('n/a'), null);
});

test('esc', () => {
  assert.equal(C.esc(`Tom's "Café" <b>&`), 'Tom&#39;s &quot;Café&quot; &lt;b&gt;&amp;');
  assert.equal(C.esc(null), '');
});

test('keyword matching ignores reference numbers but keeps old substring behaviour', () => {
  assert.ok(C.keywordMatches('countdown', 'COUNTDOWN AUCKLAND 4829'));
  assert.ok(C.keywordMatches('countdown auckland 4829 card 1234', 'COUNTDOWN AUCKLAND 5521 CARD 9876'));
  assert.ok(C.keywordMatches('7-eleven', '7-ELEVEN PONSONBY'));
  assert.ok(!C.keywordMatches('netflix', 'SPOTIFY P1234'));
  assert.ok(!C.keywordMatches('', 'anything'));
  assert.equal(C.ruleKeywordFor({ payee: 'COUNTDOWN AKL 4829', combined: 'COUNTDOWN AKL 4829 Card 1234' }), 'countdown akl');
  assert.equal(C.ruleKeywordFor({ payee: '', combined: 'Netflix.com 12345678' }), 'netflix.com');
});

test('tidyRules normalises, de-duplicates and drops redundant keywords', () => {
  const { rules, removed } = C.tidyRules([
    { category: 'Groceries', keywords: ['countdown akl 4829 card 1234', 'countdown akl 1177 card 1234', 'Countdown', 'paknsave'] },
    { category: 'Dining Out', keywords: ['countdown', 'burger king 0042'] },
    { category: 'Empty', keywords: ['12345 67890'] },
  ]);
  assert.deepEqual(rules[0].keywords, ['countdown', 'paknsave']);
  assert.deepEqual(rules[1].keywords, ['burger king']);
  assert.equal(rules[2].keywords[0], '12345 67890'); // nothing left after normalising → original kept
  assert.equal(removed, 3);
});

test('header row detection skips bank preamble lines (ASB style)', () => {
  const rows = [
    ['Created date / time : 15 December 2026 / 10:15:00'],
    ['Bank 12; Branch 3456; Account 0123456-00 (Streamline)'],
    ['From date 20261101'], ['To date 20261130'], ['Avail Bal : 1234.56 as of 20261130'], [],
    ['Date', 'Unique Id', 'Tran Type', 'Cheque Number', 'Payee', 'Memo', 'Amount'],
    ['2026/11/03', '2026110301', 'D/C', '', 'COUNTDOWN', 'Card 1234', '-45.20'],
    ['', '', '', '', '', '', ''],
    ['2026/11/04', '2026110401', 'D/C', '', 'COUNTDOWN', 'Card 1234', '-45.20'],
  ];
  const { headers, records } = C.rowsToRecords(rows);
  assert.equal(headers[0], 'Date');
  assert.equal(records.length, 2);
  assert.deepEqual(C.guessMapping(headers), { date: 'Date', amount: 'Amount', payee: 'Payee', memo: 'Memo' });
});

test('guessMapping for other NZ bank layouts', () => {
  // Kiwibank: separate credit/debit columns AND a signed Amount — prefer Amount
  assert.equal(C.guessMapping(['Date', 'Memo/Description', 'Source Code', 'OP name', 'Amount (credit)', 'Amount (debit)', 'Amount', 'Balance']).amount, 'Amount');
  // Westpac
  const w = C.guessMapping(['Date', 'Amount', 'Other Party', 'Description', 'Reference', 'Particulars', 'Analysis Code']);
  assert.equal(w.payee, 'Other Party'); assert.equal(w.amount, 'Amount');
  // ANZ
  const a = C.guessMapping(['Type', 'Details', 'Particulars', 'Code', 'Reference', 'Amount', 'Date', 'ForeignCurrencyAmount']);
  assert.equal(a.payee, 'Details'); assert.equal(a.memo, 'Particulars'); assert.equal(a.date, 'Date');
  // Debit / credit only
  const dc = C.guessMapping(['Transaction Date', 'Description', 'Debit', 'Credit', 'Balance']);
  assert.deepEqual([dc.date, dc.debit, dc.credit, dc.amount], ['Transaction Date', 'Debit', 'Credit', undefined]);
});

test('mapImportRows: debit/credit columns, skipped rows, bad dates', () => {
  const records = [
    { D: '15/08/2026', P: 'Salary', Dr: '', Cr: '4,500.00' },
    { D: '16/08/2026', P: 'Countdown', Dr: '45.20', Cr: '' },
    { D: '17/08/2026', P: 'Refund?', Dr: '-10', Cr: '' }, // debit given as negative
    { D: '', P: 'Closing balance', Dr: '', Cr: '' },
    { D: 'sometime', P: 'Weird date', Dr: '5', Cr: '' },
  ];
  const { items, skipped, badDates } = C.mapImportRows(records, { date: 'D', payee: 'P', debit: 'Dr', credit: 'Cr' });
  assert.deepEqual(items.map(i => i.amount), [4500, -45.2, -10, -5]);
  assert.deepEqual(items.map(i => i.date), ['2026-08-15', '2026-08-16', '2026-08-17', 'sometime']);
  assert.equal(skipped, 1);
  assert.equal(badDates, 1);
});

test('mapImportRows: Excel serial dates give the same fingerprint date as before', () => {
  const { items } = C.mapImportRows([{ Date: 46249, Amount: -5, Payee: 'Coffee' }], { date: 'Date', amount: 'Amount', payee: 'Payee' });
  assert.equal(items[0].dateStr, '2026-08-15');
  assert.equal(items[0].combined, 'Coffee');
});

test('assignFingerprints keeps genuine same-day repeats apart', () => {
  const items = [{ dateStr: '2026-08-15', combined: 'Coffee', amount: -5 }, { dateStr: '2026-08-15', combined: 'Coffee', amount: -5 }, { dateStr: '2026-08-15', combined: 'Tea', amount: -4 }];
  C.assignFingerprints('cheque', items);
  assert.deepEqual(items.map(i => i.fp), ['cheque|2026-08-15|Coffee|-5', 'cheque|2026-08-15|Coffee|-5#2', 'cheque|2026-08-15|Tea|-4']);
});
