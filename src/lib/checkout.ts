import { buildSale, type Sale, type SaleMerchant } from './sale';
import { parseCart, CART_STORAGE_KEY, type CartSnapshot } from './cart-store';
import { productStore } from './product-store';
import type { Product } from './products';

export function validateSale(snapshot: CartSnapshot, catalog: Product[], raw: unknown, merchant: SaleMerchant, currency: string, id: string): Sale {
  const entries = parseCart(raw);
  if (!snapshot.items.length || entries.length !== snapshot.items.length) throw new Error('Confira o carrinho novamente.');
  const items = snapshot.items.map(line => {
    const entry = entries.find(e => e.productId === line.productId);
    const product = catalog.find(p => p.id === line.productId);
    if (!entry || !product || entry.quantity !== line.quantity || product.quantity < line.quantity || product.priceCents !== line.product.priceCents || product.name !== line.product.name) throw new Error('Preço, estoque ou carrinho mudou. Confira a compra novamente.');
    return { name: product.name, quantity: line.quantity, unit_price_cents: product.priceCents, total_cents: line.subtotalCents };
  });
  return buildSale({ sale_id: id, currency, merchant, items, expected_totals: { items_count: items.reduce((n,i)=>n+i.quantity,0), subtotal_cents: snapshot.totalCents, total_cents: snapshot.totalCents } });
}
export type CheckoutSession = { sale: Sale; snapshot: CartSnapshot };
const key = (userId: string) => `business:checkout:v1:${userId}`;
export function readCheckout(userId: string): CheckoutSession | null {
  const raw = window.sessionStorage.getItem(key(userId));
  return raw ? JSON.parse(raw) as CheckoutSession : null;
}

export function clearCheckout(userId: string): void {
  window.sessionStorage.removeItem(key(userId));
}

export function finalizeCheckout(userId: string, snapshot: CartSnapshot, merchant: SaleMerchant, currency: string): CheckoutSession {
  const existing = readCheckout(userId);
  if (existing) return existing;
  const sale = validateSale(snapshot, productStore.list(), JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) ?? '[]'), merchant, currency, `sale_${crypto.randomUUID()}`);
  const session = { sale, snapshot };
  window.sessionStorage.setItem(key(userId), JSON.stringify(session));
  return session;
}
