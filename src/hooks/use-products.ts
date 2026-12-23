import { useSyncExternalStore } from 'react';

import { productStore, PRODUCTS_STORAGE_KEY, SALE_COMPLETION_KEY } from '@/lib/product-store';
import type { Product, ProductInput } from '@/lib/products';

// Gerenciamento das atualizações dos produtos
let cachedProducts: Product[] | null = null;

const listeners = new Set<() => void>();

function onStorage(event: StorageEvent) {
  if (event.key !== null && event.key !== PRODUCTS_STORAGE_KEY && event.key !== SALE_COMPLETION_KEY) return;
  try {
    if (window.localStorage.getItem(SALE_COMPLETION_KEY) === null) notifyProductsChanged();
  } catch {
    // Keep the last validated catalog until storage can be read again.
  }
}

function subscribe(callback: () => void) {
  listeners.add(callback);
  if (listeners.size === 1 && typeof window !== 'undefined') {
    cachedProducts = null;
    window.addEventListener('storage', onStorage);
  }

  return () => {
    listeners.delete(callback);
    if (!listeners.size && typeof window !== 'undefined') window.removeEventListener('storage', onStorage);
  };
}

function getSnapshot(): Product[] {
  if (cachedProducts === null) {
    cachedProducts = productStore.list();
  }

  return cachedProducts;
}

const serverSnapshot: Product[] = [];

function getServerSnapshot(): Product[] {
  return serverSnapshot;
}

function notifyProductsChanged() {
  cachedProducts = productStore.list();

  listeners.forEach(listener => listener());
}

export { notifyProductsChanged as refreshProducts };

export function useProducts() {
  const products = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  function removeProduct(id: string): boolean {
    try {
      productStore.remove(id);

      notifyProductsChanged();

      return true;
    } catch (error) {
      console.error('Erro ao excluir produto:', error);

      return false;
    }
  }

  function saveProduct(input: ProductInput, id?: string) {
    const product = id === undefined ? productStore.create(input) : productStore.update(id, input);
    notifyProductsChanged();
    return product;
  }

  return {
    products,
    saveProduct,
    removeProduct,
    refreshProducts: notifyProductsChanged,
  };
}
