import test from 'node:test';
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
const { createCartStore, parseCart, CART_STORAGE_KEY } = await import(
  moduleUrl('../src/lib/cart-store.ts', { './storage': storageUrl, './product-store': productStoreUrl })
);

function fixture(run) {
  const data = new Map();
  const previousWindow = globalThis.window;
  globalThis.window = { localStorage: {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  } };
  const products = [
    { id: 'a', name: 'Arroz', priceCents: 1250, quantity: 3 },
    { id: 'b', name: 'Feijao', priceCents: 799, quantity: 2 },
    { id: 'zero', name: 'Esgotado', priceCents: 100, quantity: 0 },
  ];
  const catalog = { list: () => products.map(product => ({ ...product })) };
  const store = createCartStore(catalog);
  try { run({ store, products, data, catalog }); }
  finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
}

test('adds and combines products, calculates exact cent totals, preserves stock', () => fixture(({ store, products }) => {
  store.add('a');
  store.add('a');
  const snapshot = store.add('b', 2);
  assert.equal(snapshot.items.length, 2);
  assert.equal(snapshot.items[0].quantity, 2);
  assert.equal(snapshot.totalCents, 4098);
  assert.equal(snapshot.items[1].subtotalCents, 1598);
  assert.equal(products[0].quantity, 3);
}));

test('incrementing the first item preserves cart order across reloads', () => fixture(({ store, catalog }) => {
  store.add('a');
  store.add('b');
  const updated = store.add('a');
  const reloaded = createCartStore(catalog).refresh();
  for (const { items } of [updated, reloaded]) {
    assert.deepEqual(items.map(item => [item.productId, item.quantity]), [['a', 2], ['b', 1]]);
  }
}));

test('rejects nonexistent products, zero stock and invalid or excessive quantities atomically', () => fixture(({ store, data }) => {
  store.add('a');
  const before = data.get(CART_STORAGE_KEY);
  for (const quantity of [0, -1, 1.5, NaN, Infinity, '1', Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => store.add('a', quantity));
    assert.throws(() => store.setQuantity('a', quantity));
  }
  assert.throws(() => store.add('a', 3));
  assert.throws(() => store.add('zero'));
  assert.throws(() => store.add('missing'));
  assert.throws(() => store.setQuantity('b', 1));
  assert.equal(data.get(CART_STORAGE_KEY), before);
  assert.equal(store.getSnapshot().items[0].quantity, 1);
}));

test('sets quantity at stock limit, removes and clears with persistence', () => fixture(({ store, data }) => {
  store.add('a');
  store.setQuantity('a', 3);
  assert.equal(store.getSnapshot().totalCents, 3750);
  store.add('b');
  store.remove('a');
  assert.deepEqual(JSON.parse(data.get(CART_STORAGE_KEY)), [{ productId: 'b', quantity: 1 }]);
  store.clear();
  assert.equal(store.getSnapshot().totalCents, 0);
  assert.deepEqual(JSON.parse(data.get(CART_STORAGE_KEY)), []);
}));

test('reload restores cart with current product prices and names', () => fixture(({ store, products, catalog, data }) => {
  store.add('a', 2);
  assert.deepEqual(JSON.parse(data.get(CART_STORAGE_KEY)), [{ productId: 'a', quantity: 2 }]);
  products[0].priceCents = 1300;
  products[0].name = 'Arroz atualizado';
  const restored = createCartStore(catalog).refresh();
  assert.equal(restored.totalCents, 2600);
  assert.equal(restored.items[0].product.name, 'Arroz atualizado');
}));

test('restoration clamps reduced stock and removes deleted or unavailable products permanently', () => fixture(({ store, products, data, catalog }) => {
  store.add('a', 3);
  store.add('b', 2);
  products[0].quantity = 1;
  products[1].quantity = 0;
  assert.equal(store.refresh().items.length, 1);
  assert.equal(store.getSnapshot().items[0].quantity, 1);
  assert.deepEqual(JSON.parse(data.get(CART_STORAGE_KEY)), [{ productId: 'a', quantity: 1 }]);
  products.splice(0, 1);
  assert.equal(createCartStore(catalog).refresh().items.length, 0);
  assert.deepEqual(JSON.parse(data.get(CART_STORAGE_KEY)), []);
}));

test('mutations reread external changes and current stock instead of using stale snapshots', () => fixture(({ store, products, data }) => {
  store.add('a');
  data.set(CART_STORAGE_KEY, JSON.stringify([{ productId: 'b', quantity: 1 }]));
  store.add('b');
  assert.deepEqual(store.getSnapshot().items.map(item => item.productId), ['b']);
  products[1].quantity = 1;
  assert.throws(() => store.add('b'));
  assert.equal(store.refresh().items[0].quantity, 1);
}));

test('rejects malformed cart entries and repairs corrupted persistence safely', () => fixture(({ store, data }) => {
  for (const value of [{}, [null], [{ productId: '', quantity: 1 }], [{ productId: 'a', quantity: 0 }],
    [{ productId: 'a', quantity: 1 }, { productId: 'a', quantity: 2 }]]) {
    assert.throws(() => parseCart(value));
    data.set(CART_STORAGE_KEY, JSON.stringify(value));
    assert.equal(store.refresh().items.length, 0);
    assert.deepEqual(JSON.parse(data.get(CART_STORAGE_KEY)), []);
  }
  data.set(CART_STORAGE_KEY, '{invalid json');
  assert.equal(store.refresh().items.length, 0);
}));

test('failed writes leave published and persisted cart intact and report failure', () => fixture(({ store, data }) => {
  store.add('a');
  const before = store.getSnapshot();
  const persisted = data.get(CART_STORAGE_KEY);
  globalThis.window.localStorage.setItem = () => { throw new Error('quota'); };
  assert.throws(() => store.add('b'), /salvar/);
  assert.throws(() => store.clear(), /salvar/);
  assert.equal(store.getSnapshot(), before);
  assert.equal(data.get(CART_STORAGE_KEY), persisted);
}));

test('guards multiplication and addition overflow without persisting invalid totals', () => fixture(({ store, products, data }) => {
  products[0].priceCents = Number.MAX_SAFE_INTEGER;
  store.add('a');
  const before = data.get(CART_STORAGE_KEY);
  assert.throws(() => store.add('a'), /limite/);
  assert.throws(() => store.add('b'), /limite/);
  assert.equal(data.get(CART_STORAGE_KEY), before);
}));

test('publishes stable snapshots and supports unsubscribe', () => fixture(({ store }) => {
  let calls = 0;
  const unsubscribe = store.subscribe(() => calls++);
  store.refresh();
  const initial = store.getSnapshot();
  store.refresh();
  assert.equal(store.getSnapshot(), initial);
  store.add('a');
  assert.equal(calls, 2);
  unsubscribe();
  store.clear();
  assert.equal(calls, 2);
}));

test('server snapshots are stable and browser mutations are rejected', () => {
  const previousWindow = globalThis.window;
  delete globalThis.window;
  try {
    const store = createCartStore({ list: () => [{ id: 'a', name: 'A', priceCents: 100, quantity: 1 }] });
    assert.equal(store.getServerSnapshot(), store.getServerSnapshot());
    assert.equal(store.refresh(), store.getServerSnapshot());
    assert.throws(() => store.add('a'), /salvar/);
    assert.deepEqual(store.getSnapshot().items, []);
  } finally {
    if (previousWindow !== undefined) globalThis.window = previousWindow;
  }
});
