'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { CART_STORAGE_KEY, cartStore } from '@/lib/cart-store';
import { PRODUCTS_STORAGE_KEY, SALE_COMPLETION_KEY } from '@/lib/product-store';

export function useCart() {
  const snapshot = useSyncExternalStore(cartStore.subscribe, cartStore.getSnapshot, cartStore.getServerSnapshot);
  const [error, setError] = useState('');

  useEffect(() => {
    function refresh() {
      try {
        cartStore.refresh();
        setError('');
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Falha ao carregar o carrinho.');
      }
    }
    function onStorage(event: StorageEvent) {
      if (event.key === null || event.key === CART_STORAGE_KEY || event.key === PRODUCTS_STORAGE_KEY || event.key === SALE_COMPLETION_KEY) refresh();
    }
    refresh();
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  return { ...snapshot, error };
}
