'use client';

import { useProducts } from '@/hooks/use-products';
import { seedExampleProducts } from '@/lib/dev-seed-products';

export function SeedProductsButton() {
  const { refreshProducts } = useProducts();

  if (process.env.NODE_ENV !== 'development') {
    return null;
  }

  function handleAddExamples() {
    try {
      const added = seedExampleProducts();

      refreshProducts();

      alert(`${added} produto(s) de exemplo adicionado(s)!`);
    } catch (error) {
      console.error('Erro ao adicionar produtos:', error);
      alert('Não foi possível adicionar os produtos de exemplo.');
    }
  }

  return (
    <button
      type="button"
      onClick={handleAddExamples}
      className="mb-4 rounded-lg bg-gray-800 px-4 py-2 text-sm text-white hover:bg-gray-700"
    >
      + Adicionar produtos de exemplo
    </button>
  );
}