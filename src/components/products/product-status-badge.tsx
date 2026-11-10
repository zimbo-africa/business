import {
  getProductStatus,
  type ProductStatus,
} from '@/lib/product-status';

const statusConfig: Record<
  ProductStatus,
  {
    label: string;
    className: string;
    dotClassName: string;
  }
> = {
  available: {
    label: 'Disponível',
    className: 'bg-green-100 text-green-800',
    dotClassName: 'bg-green-700',
  },

  'low-stock': {
    label: 'Estoque baixo',
    className: 'bg-yellow-100 text-yellow-800',
    dotClassName: 'bg-yellow-600',
  },

  'out-of-stock': {
    label: 'Sem estoque',
    className: 'bg-red-100 text-red-800',
    dotClassName: 'bg-red-600',
  },
};

export function ProductStatusBadge({
  quantity,
}: {
  quantity: number;
}) {
  const status = getProductStatus(quantity);
  const config = statusConfig[status];

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${config.className}`}
    >
      <span
        className={`h-2 w-2 rounded-full ${config.dotClassName}`}
      />

      {config.label}
    </span>
  );
}