import { getStorageItem, setStorageItem } from './storage';
import { hasDuplicateProductName, parseProductInput, parseProducts } from './products';
import type { Product, ProductInput } from './products';

export const PRODUCTS_STORAGE_KEY = 'business:products:v1';
export const SALE_COMPLETION_KEY = 'business:sale-completion:v1';

// Keep catalog/cart mutations out of an unfinished local sale transaction.
export function assertNoSaleCompletion(): void {
  if (typeof window === 'undefined') return;
  let pending: string | null;
  try { pending = window.localStorage.getItem(SALE_COMPLETION_KEY); } catch {
    throw new Error('Não foi possível salvar alterações neste navegador.');
  }
  if (pending !== null) {
    throw new Error('Há uma venda com gravação pendente. Volte ao PDV para concluir antes de alterar produtos ou carrinho.');
  }
}

/**
 * Browser-only store. Reads validate persisted data before allowing mutations.
 * Write failures keep the previous state intact and trigger T4's storage warning.
 */
export function createProductStore() {
  function list(): Product[] {
    return parseProducts(getStorageItem<unknown>(PRODUCTS_STORAGE_KEY, []));
  }

  function save(products: Product[]): void {
    assertNoSaleCompletion();
    if (!setStorageItem(PRODUCTS_STORAGE_KEY, products)) {
      throw new Error('Não foi possível salvar os produtos neste navegador.');
    }
  }

  function assertBrowser(): void {
    if (typeof window === 'undefined') {
      throw new Error('O store de produtos só pode ser alterado no navegador.');
    }
  }

  function assertUnique(products: Product[], name: string, exceptId?: string): void {
    if (hasDuplicateProductName(products, name, exceptId)) {
      throw new TypeError('Já existe um produto com esse nome.');
    }
  }

  return {
    list,
    create(value: ProductInput): Product {
      assertBrowser();
      const input = parseProductInput(value);
      const products = list();
      assertUnique(products, input.name);
      const product = { id: crypto.randomUUID(), ...input };
      save([...products, product]);
      return product;
    },
    update(id: string, value: ProductInput): Product {
      assertBrowser();
      const input = parseProductInput(value);
      const products = list();
      if (!products.some(product => product.id === id)) {
        throw new Error('Produto não encontrado.');
      }
      assertUnique(products, input.name, id);
      const updated = { id, ...input };
      save(products.map(product => product.id === id ? updated : product));
      return updated;
    },
    remove(id: string): void {
      assertBrowser();
      const products = list();
      if (!products.some(product => product.id === id)) {
        throw new Error('Produto não encontrado.');
      }
      save(products.filter(product => product.id !== id));
    },
  };
}

export const productStore = createProductStore();

