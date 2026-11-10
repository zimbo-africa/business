'use client';

import { useMemo, useState } from 'react';

import { ProductsHeader } from '@/components/products/products-header';
import { ProductsTable } from '@/components/products/products-table';

import { useProducts } from '@/hooks/use-products';

import { SeedProductsButton } from '@/components/dev/seed-products-button';

import {
  type SortField,
  type SortDirection,
} from '@/lib/product-sort';

export default function ProductsPage() {
  const { products } = useProducts();

  const [search, setSearch] = useState('');

  const [sortField, setSortField] =
    useState<SortField>('name');

  const [sortDirection, setSortDirection] =
    useState<SortDirection>('asc');

  const filteredProducts = useMemo(() => {
    const normalizedSearch = search
      .trim()
      .toLocaleLowerCase('pt-BR');

    return products.filter((product) =>
      product.name
        .toLocaleLowerCase('pt-BR')
        .includes(normalizedSearch)
    );
  }, [products, search]);

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDirection((current) =>
        current === 'asc' ? 'desc' : 'asc'
      );
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  }

  return (
    <main className="w-full p-6">

      <ProductsHeader
        total={products.length}
        search={search}
        onSearchChange={setSearch}
      />

      <SeedProductsButton />

      <ProductsTable
        products={filteredProducts}
        search={search}
        sortField={sortField}
        sortDirection={sortDirection}
        onSort={handleSort}
      />

    </main>
  );
}