import { getStorageItem, setStorageItem } from './storage';
import { parseProductInput, parseProducts, productNameKey } from './products';
import type { Product, ProductInput } from './products';

export const PRODUCTS_STORAGE_KEY = 'business:products:v1';

/**
 * Browser-only store. Reads validate persisted data before allowing mutations.
 * Write failures keep the previous state intact and trigger T4's storage warning.
 */
export function createProductStore() {
  function list(): Product[] {
    return parseProducts(getStorageItem<unknown>(PRODUCTS_STORAGE_KEY, []));
  }

  function save(products: Product[]): void {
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
    if (products.some(product =>
      product.id !== exceptId && productNameKey(product.name) === productNameKey(name)
    )) {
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

