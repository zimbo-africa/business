export type ProductStatus =
  | 'available'
  | 'low-stock'
  | 'out-of-stock';

export const LOW_STOCK_THRESHOLD = 5;

export function getProductStatus(
  quantity: number
): ProductStatus {
  if (quantity === 0) {
    return 'out-of-stock';
  }

  if (quantity <= LOW_STOCK_THRESHOLD) {
    return 'low-stock';
  }

  return 'available';
}