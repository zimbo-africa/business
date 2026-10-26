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
const schemaUrl = moduleUrl('../src/lib/products.ts');
const storageUrl = moduleUrl('../src/lib/storage.tsx');
const { parseProductInput, parseProducts } = await import(schemaUrl);
const { createProductStore, PRODUCTS_STORAGE_KEY } = await import(
  moduleUrl('../src/lib/product-store.ts', { './products': schemaUrl, './storage': storageUrl })
);
const { parseMoneyToCents } = await import(moduleUrl('../src/lib/money.ts'));

const valid = { name: 'Arroz', priceCents: parseMoneyToCents('12,50'), quantity: 0 };

test('schema normalizes names and accepts positive cents and zero stock', () => {
  assert.deepEqual(parseProductInput({ ...valid, name: '  Arroz   branco ' }),
    { ...valid, name: 'Arroz branco' });
  for (const name of ['', '  ', null, 12]) {
    assert.throws(() => parseProductInput({ ...valid, name }));
  }
  for (const priceCents of [0, -1, 1.2, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '100']) {
    assert.throws(() => parseProductInput({ ...valid, priceCents }));
  }
  for (const quantity of [-1, 0.1, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '0']) {
    assert.throws(() => parseProductInput({ ...valid, quantity }));
  }
});

test('restored schema rejects invalid records, duplicate ids and duplicate names', () => {
  assert.throws(() => parseProducts({}));
  assert.throws(() => parseProducts([{ ...valid }]));
  assert.throws(() => parseProducts([{ ...valid, id: 'a' }, { ...valid, id: 'b', name: ' ARROZ ' }]));
  assert.throws(() => parseProducts([{ ...valid, id: 'a' }, { ...valid, id: 'a', name: 'Feijão' }]));
});

test('store persists CRUD, reloads and prevents duplicate names on create/update', () => {
  const data = new Map();
  globalThis.window = { localStorage: {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  } };
  try {
    const store = createProductStore();
    assert.deepEqual(store.list(), []);
    const arroz = store.create(valid);
    const feijao = store.create({ ...valid, name: 'Feijão' });
    const before = data.get(PRODUCTS_STORAGE_KEY);
    assert.throws(() => store.create({ ...valid, name: ' ARROZ ' }), /nome/);
    assert.throws(() => store.update(feijao.id, valid), /nome/);
    assert.equal(data.get(PRODUCTS_STORAGE_KEY), before);
    const updated = store.update(arroz.id, { ...valid, name: 'ARROZ', quantity: 5 });
    assert.equal(updated.id, arroz.id);
    assert.deepEqual(createProductStore().list(), [updated, feijao]);
    const copy = store.list();
    copy[0].quantity = 100;
    assert.equal(store.list()[0].quantity, 5);
    store.remove(arroz.id);
    assert.deepEqual(store.list(), [feijao]);
    assert.throws(() => store.update('missing', valid), /encontrado/);
    assert.throws(() => store.remove('missing'), /encontrado/);
    data.set(PRODUCTS_STORAGE_KEY, JSON.stringify([{ ...valid, id: 'bad', quantity: -1 }]));
    assert.throws(() => store.list());
    assert.throws(() => store.create(valid));
  } finally {
    delete globalThis.window;
  }
});

test('unavailable storage fails writes without reporting success; SSR reads are empty', () => {
  assert.deepEqual(createProductStore().list(), []);
  assert.throws(() => createProductStore().create(valid), /navegador/);
  globalThis.window = { localStorage: {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('quota'); },
  } };
  try {
    assert.deepEqual(createProductStore().list(), []);
    assert.throws(() => createProductStore().create(valid), /salvar/);
  } finally {
    delete globalThis.window;
  }
});

