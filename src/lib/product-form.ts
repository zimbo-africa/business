import { parseMoneyToCents } from './money';
import { hasDuplicateProductName, normalizeProductName } from './products';
import type { Product, ProductInput } from './products';

export type ProductFields = { name: string; price: string; quantity: string };
type FieldErrors = Partial<Record<keyof ProductFields, string>>;

export function validateProductFields(
  fields: ProductFields, products: readonly Product[], editingId?: string,
): { errors: FieldErrors; input?: ProductInput } {
  const errors: FieldErrors = {};
  const name = normalizeProductName(fields.name);
  if (!name) errors.name = 'Informe o nome do produto.';
  else if (hasDuplicateProductName(products, name, editingId)) {
    errors.name = 'Já existe um produto com esse nome.';
  }

  let priceCents = 0;
  try {
    priceCents = parseMoneyToCents(fields.price);
    if (priceCents <= 0) errors.price = 'O preço deve ser maior que zero.';
  } catch {
    errors.price = 'Informe um preço válido, como 12,50.';
  }

  const quantityText = fields.quantity.trim();
  const quantity = Number(quantityText);
  if (!/^\d+$/.test(quantityText) || !Number.isSafeInteger(quantity)) {
    errors.quantity = 'Informe uma quantidade inteira maior ou igual a zero.';
  }

  if (Object.keys(errors).length) return { errors };
  return { errors, input: { name, priceCents, quantity } };
}
