import { buildSale, type Sale } from './sale';
import { CART_STORAGE_KEY, parseCart, type CartEntry } from './cart-store';
import { PRODUCTS_STORAGE_KEY, SALE_COMPLETION_KEY } from './product-store';
import { parseProducts, type Product } from './products';
import { getStorageItem, setStorageItem, removeStorageItem } from './storage';

export { SALE_COMPLETION_KEY } from './product-store';
const LOCK_NAME = 'business:complete-sale';
export const salesHistoryKey = (userId: string) => `business:sales:v1:${userId}`;
const checkoutKey = (userId: string) => `business:checkout:v1:${userId}`;
const paymentKey = (userId: string, saleId: string) => `business:payment:v1:${userId}:${saleId}`;

export type CompletedSale = Omit<Sale, 'payment'> & {
  payment: {
    method: 'zimbo';
    status: 'paid';
    id: string;
    paidAt: string | null;
    payerName?: string;
  };
  completedAt: string;
};

type Journal = {
  version: 1;
  owner: string;
  sale: CompletedSale;
  before: Product[];
  after: Product[];
  cart: CartEntry[];
};

function object(value: unknown): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Os dados da venda estão inválidos.');
  }
}

function text(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || /[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error('Os dados da venda estão inválidos.');
  }
  return value;
}

function date(value: unknown): string {
  const result = text(value);
  if (!Number.isFinite(Date.parse(result))) throw new Error('A data da venda está inválida.');
  return result;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

// T4 returns the default for missing AND damaged JSON. Do not silently replace damaged history.
function read(key: string): { found: boolean; value: unknown } {
  const missing = Symbol('missing');
  const value = getStorageItem<unknown>(key, missing);
  if (value !== missing) return { found: true, value };
  let raw: string | null;
  try { raw = window.localStorage.getItem(key); } catch {
    throw new Error('Não foi possível acessar os dados locais. A venda não foi concluída.');
  }
  if (raw !== null) {
    throw new Error('Há dados locais inválidos. A venda não foi concluída.');
  }
  return { found: false, value: null };
}

function write(key: string, value: unknown) {
  if (!setStorageItem(key, value)) {
    throw new Error('Não foi possível gravar a venda neste navegador. Libere espaço e tente novamente.');
  }
}

function draft(value: unknown): Sale {
  object(value);
  object(value.totals);
  return buildSale({
    sale_id: value.sale_id,
    currency: value.currency,
    merchant: value.merchant,
    items: value.items,
    expected_totals: value.totals,
  } as Parameters<typeof buildSale>[0]);
}

function completed(value: unknown): CompletedSale {
  object(value);
  const sale = draft(value);
  object(value.payment);
  if (value.payment.method !== 'zimbo' || value.payment.status !== 'paid') {
    throw new Error('O histórico contém um pagamento inválido.');
  }
  return {
    ...sale,
    payment: {
      method: 'zimbo', status: 'paid', id: text(value.payment.id),
      paidAt: value.payment.paidAt === null ? null : date(value.payment.paidAt),
      ...(value.payment.payerName === undefined ? {} : { payerName: text(value.payment.payerName) }),
    },
    completedAt: date(value.completedAt),
  };
}

export function listCompletedSales(userId: string): CompletedSale[] {
  text(userId);
  if (typeof window === 'undefined') return [];
  const stored = read(salesHistoryKey(userId));
  if (!stored.found) return [];
  if (!Array.isArray(stored.value)) throw new Error('O histórico de vendas está inválido.');
  const ids = new Set<string>();
  const payments = new Set<string>();
  return stored.value.map(value => {
    const sale = completed(value);
    if (ids.has(sale.sale_id) || payments.has(sale.payment.id)) {
      throw new Error('O histórico contém vendas repetidas.');
    }
    ids.add(sale.sale_id); payments.add(sale.payment.id);
    return sale;
  });
}

function findExisting(history: CompletedSale[], saleId: string, paymentId: string) {
  const sale = history.find(entry => entry.sale_id === saleId || entry.payment.id === paymentId);
  if (sale && (sale.sale_id !== saleId || sale.payment.id !== paymentId)) {
    throw new Error('Este pagamento já está associado a outra venda.');
  }
  return sale;
}

function journal(value: unknown): Journal {
  object(value);
  if (value.version !== 1) throw new Error('O registro de conclusão da venda está inválido.');
  const result: Journal = {
    version: 1, owner: text(value.owner), sale: completed(value.sale),
    before: parseProducts(value.before), after: parseProducts(value.after), cart: parseCart(value.cart),
  };
  const expected = deductStock(result.before, result.cart);
  if (!same(result.after, expected) || result.cart.length !== result.sale.items.length ||
      result.cart.some((line, i) => line.quantity !== result.sale.items[i].quantity)) {
    throw new Error('O registro de conclusão da venda está inválido.');
  }
  return result;
}

function deductStock(products: Product[], cart: CartEntry[]): Product[] {
  for (const item of cart) {
    const product = products.find(product => product.id === item.productId);
    if (!product || product.quantity < item.quantity) {
      throw new Error('Estoque insuficiente para concluir a venda. Confira os produtos antes de tentar novamente.');
    }
  }
  return products.map(product => {
    const item = cart.find(item => item.productId === product.id);
    return { ...product, quantity: product.quantity - (item?.quantity ?? 0) };
  });
}

function releaseReferences(owner: string, saleId: string, paymentId: string) {
  const key = checkoutKey(owner);
  const raw = window.sessionStorage.getItem(key);
  if (raw) {
    const current: unknown = JSON.parse(raw);
    object(current); object(current.sale);
    if (current.sale.sale_id === saleId) window.sessionStorage.removeItem(key);
  }
  const reference = paymentKey(owner, saleId);
  if (window.sessionStorage.getItem(reference) === paymentId) window.sessionStorage.removeItem(reference);
}

function cleanup(entry: Journal) {
  const currentCart = read(CART_STORAGE_KEY);
  // A retry must never erase a different cart created after the completed sale.
  if (currentCart.found && same(parseCart(currentCart.value), entry.cart)) write(CART_STORAGE_KEY, []);
  releaseReferences(entry.owner, entry.sale.sale_id, entry.sale.payment.id);
  if (!removeStorageItem(SALE_COMPLETION_KEY)) {
    throw new Error('A venda foi salva, mas a limpeza não terminou. Tente novamente.');
  }
}

function commit(entry: Journal): CompletedSale {
  const history = listCompletedSales(entry.owner);
  const existing = findExisting(history, entry.sale.sale_id, entry.sale.payment.id);
  if (existing && !same(existing, entry.sale)) throw new Error('O histórico diverge da venda em conclusão.');
  if (!existing) {
    const products = read(PRODUCTS_STORAGE_KEY);
    const current = parseProducts(products.value);
    // The journal survives a failed write or reload; stock is applied at most once.
    if (same(current, entry.before)) write(PRODUCTS_STORAGE_KEY, entry.after);
    else if (!same(current, entry.after)) {
      throw new Error('O catálogo mudou durante a gravação da venda. Confira o estoque antes de continuar.');
    }
    write(salesHistoryKey(entry.owner), [entry.sale, ...history]);
  }
  cleanup(entry);
  return existing ?? entry.sale;
}

function prepare(userId: string, saleId: string, payment: Record<string, unknown>, raw: string): Journal {
  const checkout: unknown = JSON.parse(raw);
  object(checkout); object(checkout.snapshot);
  const sale = draft(checkout.sale);
  const snapshot = checkout.snapshot;
  if (sale.sale_id !== saleId || !Array.isArray(snapshot.items) || snapshot.items.length !== sale.items.length ||
      snapshot.totalCents !== sale.totals.total_cents) throw new Error('A venda atual mudou. Confira o checkout.');
  const lines = snapshot.items;
  const cart = parseCart(lines.map(value => {
    object(value); return { productId: value.productId, quantity: value.quantity };
  }));
  const frozenProducts = parseProducts(lines.map(value => { object(value); return value.product; }));
  if (cart.some((item, i) => item.productId !== frozenProducts[i].id || item.quantity !== sale.items[i].quantity ||
      frozenProducts[i].name !== sale.items[i].name || frozenProducts[i].priceCents !== sale.items[i].unit_price_cents ||
      (lines[i] as Record<string, unknown>).subtotalCents !== sale.items[i].total_cents)) {
    throw new Error('Os itens da venda estão inconsistentes.');
  }
  const products = read(PRODUCTS_STORAGE_KEY);
  const before = parseProducts(products.value);
  return {
    version: 1, owner: userId, before, after: deductStock(before, cart), cart,
    sale: {
      ...sale,
      payment: {
        method: 'zimbo', status: 'paid', id: text(payment.id),
        paidAt: payment.paidAt === undefined ? null : date(payment.paidAt),
        ...(payment.payerName === undefined ? {} : { payerName: text(payment.payerName) }),
      },
      completedAt: new Date().toISOString(),
    },
  };
}

function checkPayment(value: unknown, sale: Pick<Sale, 'sale_id' | 'currency' | 'totals'>, id: string): asserts value is Record<string, unknown> {
  object(value);
  if (value.id !== id || value.status !== 'paid' || value.description !== `Venda ${sale.sale_id}` ||
      value.currency !== sale.currency || value.amount !== sale.totals.total_cents || !Number.isSafeInteger(value.amount)) {
    throw new Error('O pagamento confirmado não corresponde à venda.');
  }
}

let queue: Promise<unknown> = Promise.resolve();

export async function recoverSaleCompletion(userId: string, request: typeof fetch = fetch): Promise<CompletedSale | null> {
  if (typeof window === 'undefined') return null;
  text(userId);
  const stored = read(SALE_COMPLETION_KEY);
  if (!stored.found) return null;
  const entry = journal(stored.value);
  if (entry.owner !== userId) {
    throw new Error('Há outra venda com gravação pendente neste navegador. Conclua-a antes de continuar.');
  }
  return completeSale(userId, entry.sale.sale_id, entry.sale.payment.id, request);
}

/** T31: called by New sale (T28), and before T29 releases a paid checkout. */
export function completeSale(userId: string, saleId: string, paymentId: string, request: typeof fetch = fetch): Promise<CompletedSale> {
  async function run() {
    if (typeof window === 'undefined') throw new Error('A venda só pode ser concluída no navegador.');
    text(userId); text(saleId); text(paymentId);
    const pending = read(SALE_COMPLETION_KEY);
    const entry = pending.found ? journal(pending.value) : null;
    if (entry && (entry.owner !== userId || entry.sale.sale_id !== saleId || entry.sale.payment.id !== paymentId)) {
      throw new Error('Há outra venda com gravação pendente neste navegador. Conclua-a antes de continuar.');
    }
    const existing = findExisting(listCompletedSales(userId), saleId, paymentId);
    if (existing) {
      if (entry) return commit(entry);
      releaseReferences(userId, saleId, paymentId);
      return existing;
    }
    const raw = window.sessionStorage.getItem(checkoutKey(userId));
    if (!entry && (!raw || window.sessionStorage.getItem(paymentKey(userId, saleId)) !== paymentId)) {
      throw new Error('Não foi possível recuperar a venda vinculada a este pagamento.');
    }
    const response = await request(`/api/payments/${encodeURIComponent(paymentId)}`, { cache: 'no-store' });
    if (!response.ok) throw new Error('Não foi possível confirmar o pagamento. Tente novamente.');
    const payment: unknown = await response.json();
    const stored: unknown = entry ? { sale: entry.sale } : JSON.parse(raw!);
    object(stored);
    const sale = entry?.sale ?? draft(stored.sale);
    checkPayment(payment, sale, paymentId);
    if (!entry && (window.sessionStorage.getItem(checkoutKey(userId)) !== raw ||
        window.sessionStorage.getItem(paymentKey(userId, saleId)) !== paymentId)) {
      throw new Error('A venda atual mudou. Confira o checkout antes de continuar.');
    }
    const next = entry ?? prepare(userId, saleId, payment, raw!);
    if (!entry) write(SALE_COMPLETION_KEY, next);
    return commit(next);
  }
  const execute = async (): Promise<CompletedSale> => {
    if (typeof navigator !== 'undefined' && navigator.locks) {
      return await navigator.locks.request(LOCK_NAME, run);
    }
    return run();
  };
  const result = queue.then(execute, execute);
  queue = result.then(() => undefined, () => undefined);
  return result;
}
