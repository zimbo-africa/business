import { useSyncExternalStore } from 'react';

import { productStore } from '@/lib/product-store';
import type { Product, ProductInput } from '@/lib/products';

// Gerenciamento das atualizações dos produtos
let cachedProducts: Product[] | null = null;

const listeners = new Set<() => void>();

function subscribe(callback: () => void) {
  listeners.add(callback);

  return () => {
    listeners.delete(callback);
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
