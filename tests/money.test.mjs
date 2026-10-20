import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

// Native Node TypeScript stripping keeps tests independent of Next.js and third-party runners.
const source = readFileSync(new URL('../src/lib/money.ts', import.meta.url), 'utf8');
const { parseMoneyToCents, centsToText, formatMoney } = await import(
  `data:text/javascript;base64,${Buffer.from(stripTypeScriptTypes(source)).toString('base64')}`
);

test('parses Brazilian text into integer cents', () => {
  for (const [text, expected] of [['0', 0], ['0,01', 1], ['12,5', 1250], ['12,50', 1250], ['1.234,56', 123456], [' 42 ', 4200], ['-12,50', -1250], ['-0,00', 0]]) {
    assert.equal(parseMoneyToCents(text), expected);
  }
});
test('rejects malformed, ambiguous, empty and excess-precision input', () => {
  for (const text of ['', ' ', '1.50', '1,234', '1.23,45', 'R$ 1,00', 'NaN', 'Infinity', '1e3', '1,', ',50', '--1', '1,00abc']) {
    assert.throws(() => parseMoneyToCents(text), TypeError);
  }
});
test('preserves exact safe-integer boundaries and rejects overflow', () => {
  assert.equal(parseMoneyToCents('90.071.992.547.409,91'), Number.MAX_SAFE_INTEGER);
  assert.equal(parseMoneyToCents('-90.071.992.547.409,91'), -Number.MAX_SAFE_INTEGER);
  assert.throws(() => parseMoneyToCents('90.071.992.547.409,92'), RangeError);
});
test('round-trips cents including boundaries', () => {
  for (const cents of [0, 1, 10, 99, 100, 1250, -1, -123456, Number.MAX_SAFE_INTEGER, -Number.MAX_SAFE_INTEGER]) {
    assert.equal(parseMoneyToCents(centsToText(cents)), cents);
  }
});
test('formats text and BRL with exact cents', () => {
  assert.equal(centsToText(1), '0,01');
  assert.equal(centsToText(-1250), '-12,50');
  assert.equal(formatMoney(123456), 'R$\u00a01.234,56');
  assert.equal(formatMoney(-1), '-R$\u00a00,01');
  assert.equal(formatMoney(0), 'R$\u00a00,00');
  assert.equal(formatMoney(Number.MAX_SAFE_INTEGER), 'R$\u00a090.071.992.547.409,91');
});
test('rejects non-integer and unsafe cents', () => {
  for (const cents of [1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => centsToText(cents), RangeError);
    assert.throws(() => formatMoney(cents), RangeError);
  }
});
test('integer cent arithmetic avoids decimal accumulation', () => {
  assert.equal(parseMoneyToCents('0,10') + parseMoneyToCents('0,20'), 30);
});
