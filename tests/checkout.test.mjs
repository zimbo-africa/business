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
const cartUrl = moduleUrl('../src/lib/cart-store.ts', { './storage': storageUrl, './product-store': productStoreUrl });
const moneyUrl = moduleUrl('../src/lib/money.ts');
const saleUrl = moduleUrl('../src/lib/sale.ts', {'./money':moneyUrl});
const {validateSale} = await import(moduleUrl('../src/lib/checkout.ts', {'./sale':saleUrl,'./cart-store':cartUrl,'./product-store':productStoreUrl}));


const product = {id:'a',name:'Pão',priceCents:80,quantity:10};
const merchant = {name:'Padaria',document:'123',address:{street:'Rua',number:'1',city:'BH',state:'MG'}};
const snapshot = {products:[product],items:[{productId:'a',quantity:2,product,subtotalCents:160}],totalCents:160};
const raw = [{productId:'a',quantity:2}];
const validate = (cart=snapshot,catalog=[product],entries=raw)=>validateSale(cart,catalog,entries,merchant,'BRL','sale_test');
test('finalizes using T20 and integer cents',()=>assert.equal(validate().totals.total_cents,160));
test('rejects changed price',()=>assert.throws(()=>validate(snapshot,[{...product,priceCents:90}])));
test('rejects insufficient stock',()=>assert.throws(()=>validate(snapshot,[{...product,quantity:1}])));
test('rejects changed quantity',()=>assert.throws(()=>validate(snapshot,[product],[{productId:'a',quantity:3}])));
test('rejects changed total',()=>assert.throws(()=>validate({...snapshot,totalCents:161})));
test('rejects empty cart',()=>assert.throws(()=>validate({...snapshot,items:[]},[product],[])));
