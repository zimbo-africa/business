import { Button } from '@heroui/react';

import type { Product } from '@/lib/products';
import { formatMoney } from '@/lib/money';

import {
  sortProducts,
  type SortField,
  type SortDirection,
} from '@/lib/product-sort';

import { ProductStatusBadge } from './product-status-badge';

type ProductsTableProps = {
  products: Product[];
  search: string;
  sortField: SortField;
  sortDirection: SortDirection;
  onSort: (field: SortField) => void;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
};

export function ProductsTable({
  products,
  search,
  sortField,
  sortDirection,
  onSort,
  onEdit,
  onDelete,
}: ProductsTableProps) {
  const sortedProducts = sortProducts(
    products,
    sortField,
    sortDirection
  );

  function renderSortIcon(field: SortField) {
    if (sortField !== field) {
      return <span className="ml-1 text-gray-400">↕</span>;
    }

    return (
      <span className="ml-1 text-blue-700">
        {sortDirection === 'asc' ? '↑' : '↓'}
      </span>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
      <table className="w-full min-w-[650px]">

        <thead className="border-b border-gray-200 bg-gray-50">
          <tr className="text-left text-sm text-gray-600">

            <th className="px-6 py-4">
              <button
                onClick={() => onSort('name')}
                className="cursor-pointer font-semibold"
              >
                Produto {renderSortIcon('name')}
              </button>
            </th>

            <th className="px-6 py-4">
              <button
                onClick={() => onSort('priceCents')}
                className="cursor-pointer font-semibold"
              >
                Preço {renderSortIcon('priceCents')}
              </button>
            </th>

            <th className="px-6 py-4">
              <button
                onClick={() => onSort('quantity')}
                className="cursor-pointer font-semibold"
              >
                Estoque {renderSortIcon('quantity')}
              </button>
            </th>

            <th className="px-6 py-4">
              Status
            </th>

            <th scope="col" className="px-6 py-4">Ações</th>

          </tr>
        </thead>

        <tbody className="divide-y divide-gray-200">

          {sortedProducts.length > 0 ? (
            sortedProducts.map((product) => (
              <tr
                key={product.id}
                className="transition hover:bg-gray-50"
              >

                <td className="px-6 py-4 font-medium text-gray-900">
                  {product.name}
                </td>

                <td className="px-6 py-4 text-sm text-gray-700">
                  {formatMoney(product.priceCents)}
                </td>

                <td className="px-6 py-4 text-sm text-gray-700">
                  {product.quantity}
                </td>

                <td className="px-6 py-4">
                  <ProductStatusBadge
                    quantity={product.quantity}
                  />
                </td>

                <td className="px-6 py-4">
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" aria-label={`Editar ${product.name}`}
                      onPress={() => onEdit(product)}>Editar</Button>
                    <Button size="sm" variant="danger" aria-label={`Excluir ${product.name}`}
                      onPress={() => onDelete(product)}>Excluir</Button>
                  </div>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td
                colSpan={5}
                className="px-6 py-12 text-center text-sm text-gray-500"
              >
                {search
                  ? 'Nenhum produto encontrado.'
                  : 'Nenhum produto cadastrado.'}
              </td>
            </tr>
          )}

        </tbody>

      </table>
    </div>
  );
}
