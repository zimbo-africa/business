'use client';

import { useSyncExternalStore } from 'react';

import {
  isStorageAvailable,
  subscribeStorageStatus,
} from '@/lib/storage';

const getServerSnapshot = () => true;

export default function StorageWarning() {
  const available = useSyncExternalStore(
    subscribeStorageStatus,
    isStorageAvailable,
    getServerSnapshot,
  );

  if (available) {
    return null;
  }

  return (
    <div
      role="status"
      className="fixed bottom-4 right-4 z-50 max-w-sm rounded-lg border border-yellow-300 bg-yellow-50 px-4 py-3 text-sm text-yellow-900 shadow-md"
    >
      Não foi possível salvar suas preferências neste
      navegador. Algumas informações poderão não ser
      mantidas.
    </div>
  );
}