import { getStorageItem, setStorageItem } from './storage';
import { productStore, assertNoSaleCompletion } from './product-store';
import type { Product } from './products';

export const CART_STORAGE_KEY = 'business:cart:v1';
export type CartEntry = { productId: string; quantity: number };
export type CartLine = CartEntry & { product: Product; subtotalCents: number };
export type CartSnapshot = { products: Product[]; items: CartLine[]; totalCents: number };

export const EMPTY_CART: CartSnapshot = { products: [], items: [], totalCents: 0 };

export function parseCart(value: unknown): CartEntry[] {
  if (!Array.isArray(value)) throw new TypeError('Carrinho inválido.');
  const ids = new Set<string>();
  return value.map((entry: unknown) => {
    if (!entry || typeof entry !== 'object') throw new TypeError('Item inválido.');
    const { productId, quantity } = entry as Record<string, unknown>;
    if (typeof productId !== 'string' || !productId.trim() || ids.has(productId)) {
      throw new TypeError('Produto inválido ou repetido.');
    }
    if (typeof quantity !== 'number' || !Number.isSafeInteger(quantity) || quantity < 1) {
      throw new RangeError('A quantidade deve ser um inteiro maior ou igual a 1.');
    }
    ids.add(productId);
    return { productId, quantity };
  });
}

function summarize(entries: CartEntry[], products: Product[]): CartSnapshot {
  const items: CartLine[] = [];
  let totalCents = 0;
  for (const entry of entries) {
    const product = products.find(product => product.id === entry.productId);
    if (!product || product.quantity === 0) continue;
    const quantity = Math.min(entry.quantity, product.quantity);
    const subtotalCents = product.priceCents * quantity;
    if (!Number.isSafeInteger(subtotalCents) || !Number.isSafeInteger(totalCents + subtotalCents)) {
      throw new RangeError('O total do carrinho excede o limite permitido.');
    }
    totalCents += subtotalCents;
    items.push({ productId: product.id, quantity, product, subtotalCents });
  }
  return { products, items, totalCents };
}

function entriesOf(snapshot: CartSnapshot): CartEntry[] {
  return snapshot.items.map(({ productId, quantity }) => ({ productId, quantity }));
}

/** Adding to the cart never reserves or deducts stock. Every operation reads the current catalog. */
export function createCartStore(catalog: Pick<typeof productStore, 'list'> = productStore) {
  let snapshot = EMPTY_CART;
  const listeners = new Set<() => void>();

  function read() {
    let entries: CartEntry[];
    const raw = getStorageItem<unknown>(CART_STORAGE_KEY, []);
    try { entries = parseCart(raw); } catch { entries = []; }
    return { raw, next: summarize(entries, catalog.list()) };
  }

  function publish(next: CartSnapshot) {
    if (JSON.stringify(next) !== JSON.stringify(snapshot)) {
      snapshot = next;
      listeners.forEach(listener => listener());
    }
    return snapshot;
  }

  function save(next: CartSnapshot) {
    assertNoSaleCompletion();
    if (typeof window === 'undefined' || !setStorageItem(CART_STORAGE_KEY, entriesOf(next))) {
      throw new Error('Não foi possível salvar o carrinho neste navegador.');
    }
    return publish(next);
  }

  function mutate(change: (entries: CartEntry[], products: Product[]) => CartEntry[]) {
    const { next } = read();
    return save(summarize(change(entriesOf(next), next.products), next.products));
  }

  function assertQuantity(quantity: number) {
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      throw new RangeError('A quantidade deve ser um inteiro maior ou igual a 1.');
    }
  }

  function assertStock(products: Product[], productId: string, quantity: number) {
    assertQuantity(quantity);
    const product = products.find(product => product.id === productId);
    if (!product) throw new Error('Produto não encontrado.');
    if (quantity > product.quantity) throw new RangeError('Quantidade acima do estoque disponível.');
  }

  return {
    getSnapshot: () => snapshot,
    getServerSnapshot: () => EMPTY_CART,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    refresh() {
      if (typeof window === 'undefined') return EMPTY_CART;
      assertNoSaleCompletion();
      const { raw, next } = read();
      // Persist repairs so deleted products and reduced stock do not reappear on reload.
      if (JSON.stringify(raw) !== JSON.stringify(entriesOf(next))) return save(next);
      return publish(next);
    },
    add(productId: string, quantity = 1) {
      assertQuantity(quantity);
      return mutate((entries, products) => {
        const previous = entries.find(entry => entry.productId === productId);
        const combined = (previous?.quantity ?? 0) + quantity;
        assertStock(products, productId, combined);
        if (previous) previous.quantity = combined;
        else entries.push({ productId, quantity });
        return entries;
      });
    },
    setQuantity(productId: string, quantity: number) {
      return mutate((entries, products) => {
        assertStock(products, productId, quantity);
        if (!entries.some(entry => entry.productId === productId)) throw new Error('Item fora do carrinho.');
        return entries.map(entry => entry.productId === productId ? { productId, quantity } : entry);
      });
    },
    remove(productId: string) {
      return mutate(entries => entries.filter(entry => entry.productId !== productId));
    },
    clear() {
      return save({ products: catalog.list(), items: [], totalCents: 0 });
    },
  };
}

export const cartStore = createCartStore();
