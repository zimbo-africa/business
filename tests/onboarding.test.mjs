import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes, createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
const modules = new Map();
function moduleUrl(path) {
  if (modules.has(path)) return modules.get(path);
  let source = readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');
  source = source.replace(/from ['"](@\/[^'"]+|zod)['"]/g, (_, specifier) => {
    const resolved = specifier === 'zod' ? pathToFileURL(require.resolve('zod')).href
      : moduleUrl(specifier.slice(2) + (specifier === '@/lib/storage' ? '.tsx' : '.ts'));
    return `from ${JSON.stringify(resolved)}`;
  });
  const url = 'data:text/javascript;base64,' + Buffer.from(stripTypeScriptTypes(source)).toString('base64');
  modules.set(path, url);
  return url;
}
const { formatZipCode, formatPhone, isValidPhone } = await import(moduleUrl('utils/contact.ts'));
const { addressSchema, emptyBusinessOnboarding } = await import(moduleUrl('schemas/business-onboarding.schema.ts'));
const store = await import(moduleUrl('store/business-onboarding.store.ts'));
const valid = () => ({ ...emptyBusinessOnboarding, businessName:'Padaria Estrela', zipCode:'30140-071',country:'Brasil',street:'Rua das Flores',number:'120',neighborhood:'Centro',city:'Belo Horizonte',state:'MG',phone:'+55 31 99999-1234',contactEmail:'contato@example.com' });
const memory = new Map();
globalThis.window = { localStorage: {
  getItem: key => memory.get(key) ?? null,
  setItem: (key,value) => memory.set(key,value),
  removeItem: key => memory.delete(key),
} };
test('postal code and phone masks preserve expected digits', () => {
  assert.equal(formatZipCode('30140071'),'30140-071');
  assert.equal(formatPhone('5531999991234'),'+55 31 99999-1234');
  assert.equal(formatPhone('553132221234'),'+55 31 3222-1234');
  assert.equal(formatPhone(''), '');
});
test('validates required address, Brazilian UF, full postal code and phone', () => {
  assert.ok(addressSchema.safeParse(valid()).success);
  for (const [key,value] of [['street',' '],['number',''],['city',''],['zipCode','12345'],['state','XX'],['phone','+55 00 123'],['contactEmail','invalid']]) {
    assert.equal(addressSchema.safeParse({ ...valid(),[key]:value }).success,false,key);
  }
});
test('email is optional and international address is not forced into Brazilian formats', () => {
  assert.ok(addressSchema.safeParse({ ...valid(),contactEmail:'' }).success);
  assert.ok(addressSchema.safeParse({ ...valid(),country:'Portugal',zipCode:'1000-001',state:'Lisboa',phone:'+351912345678' }).success);
  assert.equal(isValidPhone('31999991234'), false);
  assert.equal(isValidPhone('+55 31 99999-123456'), false);
});
test('draft preserves partial email/phone and earlier identity fields', () => {
  memory.clear();
  assert.ok(store.saveBusinessOnboarding('alice',{ businessName:'Padaria Estrela' }));
  assert.ok(store.saveBusinessOnboarding('alice',{ contactEmail:'incomplete@',phone:'+55' }));
  const draft = store.getBusinessOnboarding('alice');
  assert.equal(draft.businessName,'Padaria Estrela');
  assert.equal(draft.contactEmail,'incomplete@');
  assert.equal(store.completeBusinessOnboarding('alice'),false);
});
test('final save persists validated profile and survives a subsequent read', () => {
  memory.clear();
  assert.ok(store.saveBusinessOnboarding('alice',valid()));
  assert.equal(store.getCompletedBusinessProfile('alice'),null);
  assert.ok(store.completeBusinessOnboarding('alice'));
  assert.equal(store.getCompletedBusinessProfile('alice').businessName,'Padaria Estrela');
  assert.equal(store.getCompletedBusinessProfile('alice').phone,valid().phone);
});
test('profiles remain isolated by authenticated user identifier', () => {
  assert.equal(store.getCompletedBusinessProfile('bob'),null);
  assert.equal(store.completeBusinessOnboarding(''),false);
  assert.equal(store.getCompletedBusinessProfile(''),null);
});
test('editing draft does not overwrite final profile until confirmed', () => {
  assert.ok(store.saveBusinessOnboarding('alice',{ city:'Contagem' }));
  assert.equal(store.getCompletedBusinessProfile('alice').city,'Belo Horizonte');
  assert.ok(store.completeBusinessOnboarding('alice'));
  assert.equal(store.getCompletedBusinessProfile('alice').city,'Contagem');
});
test('failed storage write cannot report successful completion', () => {
  const original = window.localStorage.setItem;
  window.localStorage.setItem = () => { throw new Error('QuotaExceeded'); };
  assert.equal(store.completeBusinessOnboarding('alice'),false);
  window.localStorage.setItem = original;
});
test('malformed persisted profile is not treated as a completed onboarding', () => {
  memory.set('zimbo:business-onboarding:profile:broken',JSON.stringify({ businessName:'Only a name' }));
  assert.equal(store.getCompletedBusinessProfile('broken'),null);
});
