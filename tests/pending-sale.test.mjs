import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
const source = stripTypeScriptTypes(readFileSync(new URL('../src/lib/pending-sale.ts',import.meta.url),'utf8'));
const {findPendingSale, cancelPendingSale, paymentPath} = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
function storage(entries) { const m=new Map(entries); return {get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,removeItem:k=>m.delete(k)}; }
const key='business:payment:v1:user:sale_1';
const request=(status)=>async()=>new Response(JSON.stringify({id:'pay_1',status}),{status:200});
test('finds existing pending payment',async()=>assert.equal((await findPendingSale(storage([[key,'pay_1']]),'user',request('pending'))).id,'pay_1'));
test('ignores other user keys',async()=>assert.equal(await findPendingSale(storage([[key,'pay_1']]),'other',()=>{throw Error('unexpected request')}),null));
for(const status of ['paid','failed','cancelled']) test(`${status} releases sale`,async()=>{const s=storage([[key,'pay_1']]);assert.equal(await findPendingSale(s,'user',request(status)),null);assert.equal(s.length,0)});
test('expired payment releases sale',async()=>{const s=storage([[key,'pay_1']]);assert.equal(await findPendingSale(s,'user',async()=>new Response(null,{status:404})),null);assert.equal(s.length,0)});
test('consultation failure does not allow a new sale',async()=>assert.rejects(findPendingSale(storage([[key,'pay_1']]),'user',async()=>new Response(null,{status:500}))));

const checkoutKey = 'business:checkout:v1:user';
const frozen = JSON.stringify({sale:{sale_id:'sale_1'}});
test('uses the implemented QR route', () => assert.equal(paymentPath('pay_1'), '/dashboard/checkout/pagamento/pay_1'));
test('pending lookup preserves frozen checkout and payment references', async () => {
  const s=storage([[key,'pay_1'],[checkoutKey,frozen]]);
  await findPendingSale(s,'user',request('pending'));
  assert.equal(s.getItem(checkoutKey),frozen);
  assert.equal(s.getItem(key),'pay_1');
});
test('confirmed cancellation releases only linked checkout and preserves cart and other users', async () => {
  const s=storage([[key,'pay_1'],[checkoutKey,frozen],['business:cart:v1','cart'],['business:payment:v1:other:sale_1','pay_other']]);
  let calls=0;
  await cancelPendingSale(s,'user','pay_1',async(url,options)=>{
    ++calls; assert.equal(url,'/api/payments/pay_1'); assert.equal(options.method,'PATCH');
    return new Response(JSON.stringify({id:'pay_1',status:'cancelled'}));
  });
  assert.equal(calls,1); assert.equal(s.getItem(key),null); assert.equal(s.getItem(checkoutKey),null);
  assert.equal(s.getItem('business:cart:v1'),'cart');
  assert.equal(s.getItem('business:payment:v1:other:sale_1'),'pay_other');
});
test('failed cancellation retains blocking references', async () => {
  const s=storage([[key,'pay_1'],[checkoutKey,frozen]]);
  await assert.rejects(cancelPendingSale(s,'user','pay_1',async()=>new Response(null,{status:500})));
  assert.equal(s.getItem(key),'pay_1'); assert.equal(s.getItem(checkoutKey),frozen);
});
test('cancel 404 requires a confirming lookup before release', async () => {
  const s=storage([[key,'pay_1'],[checkoutKey,frozen]]);
  const methods=[];
  await cancelPendingSale(s,'user','pay_1',async(url,options)=>{methods.push(options.method ?? 'GET');return new Response(null,{status:404});});
  assert.deepEqual(methods,['PATCH','GET']); assert.equal(s.getItem(checkoutKey),null);
});
test('cancel 404 followed by still pending payment does not release it', async () => {
  const s=storage([[key,'pay_1'],[checkoutKey,frozen]]);
  await assert.rejects(cancelPendingSale(s,'user','pay_1',async(url,options)=>options.method==='PATCH'?new Response(null,{status:404}):request('pending')()));
  assert.equal(s.getItem(key),'pay_1'); assert.equal(s.getItem(checkoutKey),frozen);
});
test('a cancellation response for another payment cannot unlock the sale', async () => {
  const s=storage([[key,'pay_1'],[checkoutKey,frozen]]);
  await assert.rejects(cancelPendingSale(s,'user','pay_1',async()=>new Response(JSON.stringify({id:'pay_wrong',status:'cancelled'}))));
  assert.equal(s.getItem(key),'pay_1');
});
test('cannot cancel another user payment', async () => {
  await assert.rejects(cancelPendingSale(storage([[key,'pay_1']]),'other','pay_1',()=>{throw Error('must not request')}));
});
for (const status of ['paid','failed','cancelled']) test(`${status} releases the matching frozen checkout`,async()=>{
  const s=storage([[key,'pay_1'],[checkoutKey,frozen]]);
  assert.equal(await findPendingSale(s,'user',request(status)),null);
  assert.equal(s.getItem(checkoutKey),null);
});
test('expiry releases the matching checkout but preserves a different current sale',async()=>{
  const s=storage([[key,'pay_1'],[checkoutKey,JSON.stringify({sale:{sale_id:'sale_2'}})]]);
  await findPendingSale(s,'user',async()=>new Response(null,{status:404}));
  assert.notEqual(s.getItem(checkoutKey),null);
});
test('invalid lookup status fails closed',async()=>{
  const s=storage([[key,'pay_1'],[checkoutKey,frozen]]);
  await assert.rejects(findPendingSale(s,'user',request('unknown')));
  assert.equal(s.getItem(key),'pay_1');
});

test('paid sale is completed before T29 releases its checkout', async () => {
  const s=storage([[key,'pay_1'],[checkoutKey,frozen]]);
  let completed=false;
  await findPendingSale(s,'user',request('paid'),async payment=>{
    assert.equal(payment.id,'pay_1');
    assert.equal(s.getItem(checkoutKey),frozen);
    completed=true;
  });
  assert.equal(completed,true); assert.equal(s.getItem(checkoutKey),null);
});
test('failed paid-sale completion preserves references for retry', async () => {
  const s=storage([[key,'pay_1'],[checkoutKey,frozen]]);
  await assert.rejects(findPendingSale(s,'user',request('paid'),async()=>{throw Error('storage failure')}));
  assert.equal(s.getItem(key),'pay_1'); assert.equal(s.getItem(checkoutKey),frozen);
});
test('payment completed while cancelling is finalized before releasing checkout', async () => {
  const s=storage([[key,'pay_1'],[checkoutKey,frozen]]);
  let completed=false;
  await cancelPendingSale(s,'user','pay_1',async(url,options)=>options.method==='PATCH'?new Response(null,{status:404}):request('paid')(),async()=>{
    assert.equal(s.getItem(checkoutKey),frozen); completed=true;
  });
  assert.equal(completed,true); assert.equal(s.getItem(checkoutKey),null);
});
test('expired status from the current API releases references without completing a sale', async () => {
  const s=storage([[key,'pay_1'],[checkoutKey,frozen],['business:cart:v1','cart']]);
  assert.equal(await findPendingSale(s,'user',request('expired'),async()=>{throw Error('must not complete')}),null);
  assert.equal(s.getItem(key),null);assert.equal(s.getItem(checkoutKey),null);
  assert.equal(s.getItem('business:cart:v1'),'cart');
});
