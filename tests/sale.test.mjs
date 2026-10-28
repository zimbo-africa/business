import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
const url = (code) => `data:text/javascript;base64,${Buffer.from(stripTypeScriptTypes(code)).toString('base64')}`;
const money = url(readFileSync(new URL('../src/lib/money.ts', import.meta.url), 'utf8'));
const source = readFileSync(new URL('../src/lib/sale.ts', import.meta.url), 'utf8').replace("'./money'", JSON.stringify(money));
const { buildSale } = await import(url(source));
const fixture = () => ({
  sale_id: 'sale_8F2K9Q', currency: 'BRL',
  merchant: { name: 'Padaria Estrela', document: '12.345.678/0001-90', address: { street: 'Rua das Flores', number: '120', city: 'São Paulo', state: 'SP' } },
  items: [
    { name: 'Pão francês (un)', quantity: 10, unit_price_cents: 80 },
    { name: 'Café coado 200 ml', quantity: 2, unit_price_cents: 650 },
    { name: 'Pão de queijo', quantity: 3, unit_price_cents: 400 },
  ],
});
test('matches mockup contract and independently verified totals', () => {
  const input = fixture();
  const sale = buildSale(input);
  assert.deepEqual(sale, { sale_id: input.sale_id, currency: 'BRL', merchant: input.merchant,
    items: input.items.map((item, i) => ({ ...item, total_cents: [800, 1300, 1200][i] })),
    totals: { items_count: 15, subtotal_cents: 3300, total_cents: 3300 }, payment: { method: null, status: 'draft' } });
  assert.deepEqual(JSON.parse(JSON.stringify(sale)), sale);
});
test('is deterministic and works with deeply frozen input', () => {
  const input = fixture();
  const freeze = (v) => { if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
  freeze(input);
  assert.deepEqual(buildSale(input), buildSale(input));
});
test('output does not share mutable merchant, address or item references', () => {
  const input = fixture(); const before = structuredClone(input); const sale = buildSale(input);
  sale.merchant.address.city = 'Changed'; sale.items[0].quantity = 99;
  assert.deepEqual(input, before);
});
test('checks supplied line totals and each expected aggregate', () => {
  const input = fixture(); input.items[0].total_cents = 800;
  input.expected_totals = { items_count: 15, subtotal_cents: 3300, total_cents: 3300 };
  assert.doesNotThrow(() => buildSale(input));
  for (const key of Object.keys(input.expected_totals)) {
    const bad = structuredClone(input); bad.expected_totals[key]++;
    assert.throws(() => buildSale(bad), RangeError);
  }
  input.items[0].total_cents = 801;
  assert.throws(() => buildSale(input), RangeError);
});
test('rejects invalid quantities and prices without coercion or rounding', () => {
  for (const field of ['quantity', 'unit_price_cents']) for (const value of [0, -1, 1.5, NaN, Infinity, '10', null, Number.MAX_SAFE_INTEGER + 1]) {
    const input = fixture(); input.items[0][field] = value;
    assert.throws(() => buildSale(input), RangeError);
  }
});
test('rejects line multiplication overflow and aggregate addition overflow', () => {
  let input = fixture(); input.items = [{ name: 'A', quantity: 2, unit_price_cents: Number.MAX_SAFE_INTEGER }];
  assert.throws(() => buildSale(input), RangeError);
  input = fixture(); input.items = [{ name: 'A', quantity: 1, unit_price_cents: Number.MAX_SAFE_INTEGER }, { name: 'B', quantity: 1, unit_price_cents: 1 }];
  assert.throws(() => buildSale(input), RangeError);
});
test('accepts safe boundary and exact small-cent amounts', () => {
  const input = fixture(); input.items = [{ name: 'A', quantity: 1, unit_price_cents: Number.MAX_SAFE_INTEGER }];
  assert.equal(buildSale(input).totals.total_cents, Number.MAX_SAFE_INTEGER);
  input.items = [{ name: 'A', quantity: 1, unit_price_cents: 10 }, { name: 'B', quantity: 1, unit_price_cents: 20 }];
  assert.equal(buildSale(input).totals.total_cents, 30);
});
test('rejects missing objects, empty and sparse carts', () => {
  for (const input of [null, {}, { ...fixture(), merchant: null }, { ...fixture(), items: [] }, { ...fixture(), items: Array(1) }, { ...fixture(), items: [null] }]) {
    assert.throws(() => buildSale(input), TypeError);
  }
});
test('rejects blank required text, control characters and malformed currency', () => {
  for (const field of ['sale_id', 'currency']) {
    const input = fixture(); input[field] = ' '; assert.throws(() => buildSale(input), TypeError);
  }
  for (const value of ['brl', 'REAL', '<x>']) {
    const input = fixture(); input.currency = value; assert.throws(() => buildSale(input), TypeError);
  }
  const input = fixture(); input.merchant.address.street = 'bad\ntext'; assert.throws(() => buildSale(input), TypeError);
});
test('only emits allowed fields and never accepts a caller payment status', () => {
  const input = fixture(); input.payment = { status: 'paid' }; input.secret = 'not emitted'; input.merchant.privateKey = 'not emitted';
  const sale = buildSale(input);
  assert.equal(sale.payment.status, 'draft');
  assert.equal('secret' in sale, false); assert.equal('privateKey' in sale.merchant, false);
});
