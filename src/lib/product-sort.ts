import type { Product } from './products';

export type SortField = 'name' | 'priceCents' | 'quantity';

export type SortDirection = 'asc' | 'desc';

export function sortProducts(
  products: Product[],
  field: SortField,
  direction: SortDirection
): Product[] {
  return [...products].sort((a, b) => {
    let comparison = 0;

    switch (field) {
      case 'name':
        comparison = a.name.localeCompare(b.name, 'pt-BR');
        break;

      case 'priceCents':
        comparison = a.priceCents - b.priceCents;
        break;

      case 'quantity':
        comparison = a.quantity - b.quantity;
        break;
    }

    return direction === 'asc'
      ? comparison
      : -comparison;
  });
}