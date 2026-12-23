import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

function moduleUrl(path, replacements = {}) {
  let source = stripTypeScriptTypes(readFileSync(new URL(path, import.meta.url), 'utf8'));
  for (const [specifier, url] of Object.entries(replacements)) {
    source = source.replaceAll(`'${specifier}'`, `'${url}'`);
  }
  return `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
}
const storageUrl = moduleUrl('../src/lib/storage.tsx');
const productsUrl = moduleUrl('../src/lib/products.ts');
const productStoreUrl = moduleUrl('../src/lib/product-store.ts', { './storage': storageUrl, './products': productsUrl });
const cartUrl = moduleUrl('../src/lib/cart-store.ts', { './storage': storageUrl, './product-store': productStoreUrl });
const moneyUrl = moduleUrl('../src/lib/money.ts');
const saleUrl = moduleUrl('../src/lib/sale.ts', { './money': moneyUrl });
const { buildSale } = await import(saleUrl);
const { createProductStore } = await import(productStoreUrl);
const { createCartStore } = await import(cartUrl);
const completionUrl = moduleUrl('../src/lib/sale-completion.ts', {
    './storage': storageUrl, './products': productsUrl, './product-store': productStoreUrl,
    './cart-store': cartUrl, './sale': saleUrl,
  });
const { completeSale, recoverSaleCompletion, listCompletedSales, salesHistoryKey, SALE_COMPLETION_KEY } = await import(completionUrl);

const PRODUCTS = 'business:products:v1';
const CART = 'business:cart:v1';
const owner = 'did:privy:one';
const checkoutKey = `business:checkout:v1:${owner}`;
const paymentKey = `business:payment:v1:${owner}:sale_1`;
const merchant = { name: 'Padaria', document: '123', address: { street: 'Rua A', number: '1', city: 'BH', state: 'MG' } };
const catalog = [
  { id: 'a', name: 'Pão', priceCents: 80, quantity: 10 },
  { id: 'b', name: 'Café', priceCents: 450, quantity: 3 },
  { id: 'c', name: 'Bolo', priceCents: 1000, quantity: 5 },
];
const entries = [{ productId: 'a', quantity: 2 }, { productId: 'b', quantity: 1 }];

function memory() {
  const values = new Map();
  return {
    values, failSet: null, failRemove: null, blocked: false, writes: [],
    get length() { return values.size; },
    key(index) { return [...values.keys()][index] ?? null; },
    getItem(key) { if (this.blocked) throw Error('blocked'); return values.get(key) ?? null; },
    setItem(key, value) {
      if (this.blocked) throw Error('blocked');
      if (this.failSet === key) { this.failSet = null; throw Error('quota'); }
      this.writes.push(key); values.set(key, value);
    },
    removeItem(key) {
      if (this.failRemove === key) { this.failRemove = null; throw Error('blocked'); }
      values.delete(key);
    },
  };
}

function fixture() {
  const localStorage = memory(); const sessionStorage = memory();
  globalThis.window = { localStorage, sessionStorage };
  const sale = buildSale({ sale_id: 'sale_1', currency: 'BRL', merchant,
    items: [{ name: 'Pão', quantity: 2, unit_price_cents: 80 }, { name: 'Café', quantity: 1, unit_price_cents: 450 }],
  });
  const snapshot = { products: catalog, totalCents: 610, items: entries.map((item, i) => ({
    ...item, product: catalog[i], subtotalCents: item.quantity * catalog[i].priceCents,
  })) };
  const session = { sale, snapshot };
  localStorage.setItem(PRODUCTS, JSON.stringify(catalog));
  localStorage.setItem(CART, JSON.stringify(entries));
  sessionStorage.setItem(checkoutKey, JSON.stringify(session));
  sessionStorage.setItem(paymentKey, 'pay_1');
  localStorage.writes = [];
  const payment = { id: 'pay_1', token: 'private-token', amount: 610, currency: 'BRL', description: 'Venda sale_1',
    status: 'paid', paidAt: '2026-12-22T15:00:00.000Z', payerName: 'Maria' };
  let calls = 0;
  const request = async (url, options) => {
    assert.equal(url, '/api/payments/pay_1'); assert.equal(options.cache, 'no-store'); ++calls;
    return new Response(JSON.stringify(payment));
  };
  return { localStorage, sessionStorage, sale, session, payment, request,
    calls: () => calls, conclude: (req = request) => completeSale(owner, 'sale_1', 'pay_1', req),
    products: () => JSON.parse(localStorage.getItem(PRODUCTS)),
    cart: () => JSON.parse(localStorage.getItem(CART)),
  };
}

afterEach(() => { delete globalThis.window; });

test('paid sale deducts each product, archives exact totals and clears only its checkout and cart', async () => {
  const f = fixture();
  f.sessionStorage.setItem('business:checkout:v1:other', 'other checkout');
  f.sessionStorage.setItem('business:payment:v1:other:sale_1', 'other payment');
  const result = await f.conclude();
  assert.deepEqual(f.products().map(p => p.quantity), [8, 2, 5]);
  assert.deepEqual(result.totals, { items_count: 3, subtotal_cents: 610, total_cents: 610 });
  assert.deepEqual(result.payment, { method: 'zimbo', status: 'paid', id: 'pay_1', paidAt: f.payment.paidAt, payerName: 'Maria' });
  assert.deepEqual(f.cart(), []);
  assert.equal(f.sessionStorage.getItem(checkoutKey), null);
  assert.equal(f.sessionStorage.getItem(paymentKey), null);
  assert.equal(f.sessionStorage.getItem('business:checkout:v1:other'), 'other checkout');
  assert.equal(f.sessionStorage.getItem('business:payment:v1:other:sale_1'), 'other payment');
  assert.equal(f.localStorage.getItem(SALE_COMPLETION_KEY), null);
  assert.equal(JSON.stringify(listCompletedSales(owner)).includes('private-token'), false);
  result.items[0].quantity = 999;
  assert.equal(listCompletedSales(owner)[0].items[0].quantity, 2);
});

test('concurrent calls and retries after reload do not duplicate history or deduct stock again', async () => {
  const f = fixture();
  const [a, b] = await Promise.all([f.conclude(), f.conclude()]);
  assert.deepEqual(a, b); assert.equal(f.calls(), 1);
  assert.deepEqual(await f.conclude(), a);
  assert.deepEqual(f.products().map(p => p.quantity), [8, 2, 5]);
  assert.equal(listCompletedSales(owner).length, 1);
  assert.equal(listCompletedSales('did:privy:other').length, 0);
});

for (const status of ['pending', 'failed', 'cancelled', 'expired']) {
  test(`${status} payment cannot alter stock, history, cart or checkout`, async () => {
    const f = fixture(); f.payment.status = status;
    await assert.rejects(f.conclude(), /pagamento/i);
    assert.deepEqual(f.products(), catalog); assert.deepEqual(f.cart(), entries);
    assert.equal(listCompletedSales(owner).length, 0);
    assert.ok(f.sessionStorage.getItem(checkoutKey));
    assert.equal(f.localStorage.getItem(SALE_COMPLETION_KEY), null);
  });
}

for (const [field, value] of [['id', 'pay_other'], ['amount', 611], ['amount', '610'], ['currency', 'USD'], ['description', 'Venda other']]) {
  test(`rejects paid payment with mismatching ${field}=${value}`, async () => {
    const f = fixture(); f.payment[field] = value;
    await assert.rejects(f.conclude(), /pagamento/i);
    assert.deepEqual(f.products(), catalog); assert.deepEqual(f.cart(), entries);
    assert.equal(f.localStorage.writes.length, 0);
  });
}

for (const status of [404, 500]) test(`HTTP ${status} keeps the paid checkout recoverable`, async () => {
  const f = fixture(); await assert.rejects(f.conclude(async () => new Response(null, { status })));
  assert.deepEqual(f.products(), catalog); assert.ok(f.sessionStorage.getItem(checkoutKey));
});

test('missing or foreign session reference is rejected before requesting payment', async () => {
  const f = fixture(); f.sessionStorage.setItem(paymentKey, 'pay_other');
  await assert.rejects(f.conclude(), /vinculada/); assert.equal(f.calls(), 0);
  await assert.rejects(completeSale('other', 'sale_1', 'pay_1', f.request));
  assert.deepEqual(f.products(), catalog);
});

test('checkout replaced during payment request is preserved without changing stock', async () => {
  const f = fixture();
  await assert.rejects(f.conclude(async (...args) => {
    f.sessionStorage.setItem(checkoutKey, JSON.stringify({ sale: { sale_id: 'sale_new' } }));
    return f.request(...args);
  }), /mudou/);
  assert.deepEqual(f.products(), catalog);
  assert.equal(JSON.parse(f.sessionStorage.getItem(checkoutKey)).sale.sale_id, 'sale_new');
});

test('stock cannot become negative and no partial product update is published', async () => {
  const f = fixture();
  const reduced = structuredClone(catalog); reduced[1].quantity = 0;
  f.localStorage.setItem(PRODUCTS, JSON.stringify(reduced));
  await assert.rejects(f.conclude(), /Estoque insuficiente/);
  assert.deepEqual(f.products(), reduced); assert.deepEqual(f.cart(), entries);
  assert.equal(listCompletedSales(owner).length, 0);
});

test('deleted product rejects completion and keeps paid sale data', async () => {
  const f = fixture(); f.localStorage.setItem(PRODUCTS, JSON.stringify(catalog.slice(1)));
  await assert.rejects(f.conclude(), /Estoque insuficiente/);
  assert.ok(f.sessionStorage.getItem(checkoutKey)); assert.deepEqual(f.cart(), entries);
});

test('history preserves paid prices while current catalog edits are retained', async () => {
  const f = fixture(); const edited = structuredClone(catalog);
  edited[0].name = 'Pão novo'; edited[0].priceCents = 100;
  f.localStorage.setItem(PRODUCTS, JSON.stringify(edited));
  const sale = await f.conclude();
  assert.equal(sale.items[0].name, 'Pão'); assert.equal(sale.items[0].unit_price_cents, 80);
  assert.deepEqual(f.products()[0], { ...edited[0], quantity: 8 });
});

test('inconsistent frozen cart is rejected before writing anything', async () => {
  const f = fixture(); f.session.snapshot.items[0].quantity = 3;
  f.sessionStorage.setItem(checkoutKey, JSON.stringify(f.session));
  await assert.rejects(f.conclude(), /inconsistentes/);
  assert.deepEqual(f.products(), catalog); assert.equal(f.localStorage.writes.length, 0);
});

test('damaged or malformed history is never silently replaced', async () => {
  for (const raw of ['{broken', '{}', 'null', '[{}]']) {
    const f = fixture(); f.localStorage.setItem(salesHistoryKey(owner), raw);
    await assert.rejects(f.conclude());
    assert.equal(f.localStorage.getItem(salesHistoryKey(owner)), raw);
    assert.deepEqual(f.products(), catalog);
  }
});

for (const key of [SALE_COMPLETION_KEY, PRODUCTS, salesHistoryKey(owner), CART]) {
  test(`failed write to ${key} can be retried without losing history or deducting twice`, async () => {
    const f = fixture(); f.localStorage.failSet = key;
    await assert.rejects(f.conclude(), /gravar/);
    assert.ok(f.sessionStorage.getItem(checkoutKey));
    assert.deepEqual(f.cart(), entries);
    await f.conclude();
    assert.deepEqual(f.products().map(p => p.quantity), [8, 2, 5]);
    assert.equal(listCompletedSales(owner).length, 1); assert.deepEqual(f.cart(), []);
    assert.equal(f.localStorage.getItem(SALE_COMPLETION_KEY), null);
  });
}

test('a failure after cleanup is recoverable even without session payment references', async () => {
  const f = fixture(); f.localStorage.failRemove = SALE_COMPLETION_KEY;
  await assert.rejects(f.conclude(), /limpeza/);
  assert.equal(f.sessionStorage.getItem(paymentKey), null);
  assert.ok(f.localStorage.getItem(SALE_COMPLETION_KEY));
  assert.ok(await recoverSaleCompletion(owner, f.request));
  assert.deepEqual(f.products().map(p => p.quantity), [8, 2, 5]);
  assert.equal(listCompletedSales(owner).length, 1);
  assert.equal(f.localStorage.getItem(SALE_COMPLETION_KEY), null);
});

test('unfinished writes survive service reload and resume from the recorded stock snapshot', async () => {
  const f = fixture(); f.localStorage.failSet = salesHistoryKey(owner);
  await assert.rejects(f.conclude());
  assert.deepEqual(f.products().map(p => p.quantity), [8, 2, 5]);
  const freshModule = await import(completionUrl + '#fresh-service');
  await freshModule.recoverSaleCompletion(owner, f.request);
  assert.deepEqual(f.products().map(p => p.quantity), [8, 2, 5]);
  assert.equal(listCompletedSales(owner).length, 1);
});

test('conflicting catalog change during recovery is not overwritten or decremented again', async () => {
  const f = fixture(); f.localStorage.failSet = salesHistoryKey(owner);
  await assert.rejects(f.conclude());
  const modified = f.products(); modified[0].quantity = 7;
  f.localStorage.setItem(PRODUCTS, JSON.stringify(modified));
  await assert.rejects(recoverSaleCompletion(owner, f.request), /catálogo mudou/);
  assert.deepEqual(f.products(), modified);
  assert.equal(listCompletedSales(owner).length, 0);
});

test('already archived sale does not overwrite subsequent stock or a different cart during cleanup retry', async () => {
  const f = fixture(); f.localStorage.failSet = CART;
  await assert.rejects(f.conclude());
  const current = f.products(); current[0].quantity = 20;
  f.localStorage.setItem(PRODUCTS, JSON.stringify(current));
  const otherCart = [{ productId: 'c', quantity: 1 }];
  f.localStorage.setItem(CART, JSON.stringify(otherCart));
  f.sessionStorage.setItem(checkoutKey, JSON.stringify({ sale: { sale_id: 'sale_new' } }));
  await recoverSaleCompletion(owner, f.request);
  assert.deepEqual(f.products(), current); assert.deepEqual(f.cart(), otherCart);
  assert.equal(JSON.parse(f.sessionStorage.getItem(checkoutKey)).sale.sale_id, 'sale_new');
  assert.equal(listCompletedSales(owner).length, 1);
});

test('one user cannot resume another user completion journal', async () => {
  const f = fixture(); f.localStorage.failSet = salesHistoryKey(owner);
  await assert.rejects(f.conclude());
  await assert.rejects(recoverSaleCompletion('other', f.request), /outra venda/);
  assert.equal(listCompletedSales('other').length, 0);
  await recoverSaleCompletion(owner, f.request);
  assert.equal(listCompletedSales(owner).length, 1);
});

test('paid mock without paidAt keeps that timestamp unknown rather than inventing payment time', async () => {
  const f = fixture(); delete f.payment.paidAt; delete f.payment.payerName;
  const sale = await f.conclude();
  assert.equal(sale.payment.paidAt, null); assert.ok(Number.isFinite(Date.parse(sale.completedAt)));
});

test('blocked storage and server execution never report a completed sale', async () => {
  const f = fixture(); f.localStorage.blocked = true;
  await assert.rejects(f.conclude(), /acessar/);
  f.localStorage.blocked = false; delete globalThis.window;
  assert.deepEqual(listCompletedSales(owner), []);
  await assert.rejects(f.conclude(), /navegador/);
});

test('additional sales append to history without losing older records', async () => {
  const f = fixture(); await f.conclude();
  f.session.sale.sale_id = 'sale_2';
  f.sessionStorage.setItem(checkoutKey, JSON.stringify(f.session));
  f.sessionStorage.setItem(`business:payment:v1:${owner}:sale_2`, 'pay_2');
  f.localStorage.setItem(CART, JSON.stringify(entries));
  const payment = { ...f.payment, id: 'pay_2', description: 'Venda sale_2', paidAt: '2026-12-22T15:01:00.000Z' };
  await completeSale(owner, 'sale_2', 'pay_2', async () => new Response(JSON.stringify(payment)));
  assert.deepEqual(listCompletedSales(owner).map(sale => sale.sale_id), ['sale_2', 'sale_1']);
  assert.deepEqual(f.products().map(p => p.quantity), [6, 1, 5]);
});

test('an archived payment cannot be reused for another sale', async () => {
  const f = fixture(); await f.conclude();
  await assert.rejects(completeSale(owner, 'sale_other', 'pay_1', async () => { throw Error('must not request'); }), /outra venda/);
  assert.equal(listCompletedSales(owner).length, 1);
  assert.deepEqual(f.products().map(p => p.quantity), [8, 2, 5]);
});

test('invalid payment JSON or date cannot start a stock transaction', async () => {
  const f = fixture();
  await assert.rejects(f.conclude(async () => new Response('{broken')));
  f.payment.paidAt = 'not a date';
  await assert.rejects(f.conclude(), /data/);
  assert.deepEqual(f.products(), catalog);
  assert.equal(f.localStorage.getItem(SALE_COMPLETION_KEY), null);
});

test('damaged completion journal is preserved instead of resetting the transaction', async () => {
  const f = fixture(); f.localStorage.setItem(SALE_COMPLETION_KEY, '{broken');
  await assert.rejects(recoverSaleCompletion(owner, f.request));
  assert.equal(f.localStorage.getItem(SALE_COMPLETION_KEY), '{broken');
  assert.deepEqual(f.products(), catalog);
});

test('Web Locks uses one origin-wide sale completion lock', async () => {
  const f = fixture(); const names = [];
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: async (name, action) => {
    names.push(name); return action();
  } } });
  try {
    await Promise.all([f.conclude(), f.conclude()]);
    assert.deepEqual(names, ['business:complete-sale', 'business:complete-sale']);
    assert.equal(f.calls(), 1);
    assert.equal(listCompletedSales(owner).length, 1);
  } finally { delete navigator.locks; }
});

test('catalog edits and background cart repairs wait for an unfinished sale transaction', async () => {
  const f = fixture(); const basket = createCartStore();
  basket.refresh(); const before = basket.getSnapshot();
  f.localStorage.failSet = salesHistoryKey(owner);
  await assert.rejects(f.conclude());
  const savedProducts = f.localStorage.getItem(PRODUCTS);
  await assert.rejects(async () => createProductStore().update('a', { name: 'Pão', priceCents: 80, quantity: 99 }), /gravação pendente/);
  assert.throws(() => basket.refresh(), /gravação pendente/);
  assert.throws(() => basket.clear(), /gravação pendente/);
  assert.equal(basket.getSnapshot(), before);
  assert.equal(f.localStorage.getItem(PRODUCTS), savedProducts);
  await recoverSaleCompletion(owner, f.request);
  basket.refresh(); assert.equal(basket.getSnapshot().items.length, 0);
  assert.equal(createProductStore().update('a', { name: 'Pão', priceCents: 80, quantity: 9 }).quantity, 9);
});

test('a second tab releases only its stale references after another tab already archived the sale', async () => {
  const f = fixture(); await f.conclude();
  f.sessionStorage.setItem(checkoutKey, JSON.stringify(f.session));
  f.sessionStorage.setItem(paymentKey, 'pay_1');
  const newCart = [{ productId: 'c', quantity: 1 }];
  f.localStorage.setItem(CART, JSON.stringify(newCart));
  await f.conclude();
  assert.equal(f.sessionStorage.getItem(checkoutKey), null);
  assert.equal(f.sessionStorage.getItem(paymentKey), null);
  assert.deepEqual(f.cart(), newCart);
  assert.deepEqual(f.products().map(p => p.quantity), [8, 2, 5]);
});
