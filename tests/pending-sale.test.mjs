import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
const source = stripTypeScriptTypes(readFileSync(new URL('../src/lib/pending-sale.ts',import.meta.url),'utf8'));
const {findPendingSale} = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
function storage(entries) { const m=new Map(entries); return {get length(){return m.size},key:i=>[...m.keys()][i]??null,getItem:k=>m.get(k)??null,removeItem:k=>m.delete(k)}; }
const key='business:payment:v1:user:sale_1';
const request=(status)=>async()=>new Response(JSON.stringify({id:'pay_1',status}),{status:200});
test('finds existing pending payment',async()=>assert.equal((await findPendingSale(storage([[key,'pay_1']]),'user',request('pending'))).id,'pay_1'));
test('ignores other user keys',async()=>assert.equal(await findPendingSale(storage([[key,'pay_1']]),'other',()=>{throw Error('unexpected request')}),null));
for(const status of ['paid','failed','cancelled']) test(`${status} releases sale`,async()=>{const s=storage([[key,'pay_1']]);assert.equal(await findPendingSale(s,'user',request(status)),null);assert.equal(s.length,0)});
test('expired payment releases sale',async()=>{const s=storage([[key,'pay_1']]);assert.equal(await findPendingSale(s,'user',async()=>new Response(null,{status:404})),null);assert.equal(s.length,0)});
test('consultation failure does not allow a new sale',async()=>assert.rejects(findPendingSale(storage([[key,'pay_1']]),'user',async()=>new Response(null,{status:500}))));
