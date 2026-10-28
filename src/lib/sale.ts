import { centsToText } from './money';

export interface SaleMerchant {
  readonly name: string;
  readonly document: string;
  readonly address: {
    readonly street: string;
    readonly number: string;
    readonly city: string;
    readonly state: string;
  };
}

export interface SaleItemInput {
  readonly name: string;
  readonly quantity: number;
  readonly unit_price_cents: number;
  /** Optional caller total, checked against quantity × unit price. */
  readonly total_cents?: number;
}

export interface SaleTotals {
  items_count: number;
  subtotal_cents: number;
  total_cents: number;
}

export interface SaleInput {
  readonly sale_id: string;
  readonly currency: string;
  readonly merchant: SaleMerchant;
  readonly items: readonly SaleItemInput[];
  readonly expected_totals?: Readonly<SaleTotals>;
}

export interface Sale {
  sale_id: string;
  currency: string;
  merchant: SaleMerchant;
  items: { name: string; quantity: number; unit_price_cents: number; total_cents: number }[];
  totals: SaleTotals;
  payment: { method: null; status: 'draft' };
}

function record(value: unknown, field: string): asserts value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${field} must be an object.`);
  }
}

function text(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim() || /[\u0000-\u001f\u007f]/.test(value)) {
    throw new TypeError(`${field} must be non-empty text without control characters.`);
  }
  return value.trim();
}

function integer(value: unknown, field: string, positive = false): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < (positive ? 1 : 0)) {
    throw new RangeError(`${field} must be a ${positive ? 'positive' : 'non-negative'} safe integer.`);
  }
  return value === 0 ? 0 : value;
}

function cents(value: unknown, field: string, positive = false): number {
  const amount = integer(value, field, positive);
  // Reuse T3's safe-cent validation; all calculations remain integer cents.
  centsToText(amount);
  return amount;
}

/**
 * Builds a JSON-serializable draft using the checkout mockup contract.
 * No IDs, clocks, storage, network calls or input mutations are performed here.
 * Prices/stock and payment authorization must be checked by their authoritative service.
 */
export function buildSale(input: SaleInput): Sale {
  record(input, 'sale');
  const sale_id = text(input.sale_id, 'sale_id');
  const currency = text(input.currency, 'currency');
  if (!/^[A-Z]{3}$/.test(currency)) throw new TypeError('currency must be a three-letter uppercase code.');
  record(input.merchant, 'merchant');
  record(input.merchant.address, 'merchant.address');
  const merchant: SaleMerchant = {
    name: text(input.merchant.name, 'merchant.name'),
    document: text(input.merchant.document, 'merchant.document'),
    address: {
      street: text(input.merchant.address.street, 'merchant.address.street'),
      number: text(input.merchant.address.number, 'merchant.address.number'),
      city: text(input.merchant.address.city, 'merchant.address.city'),
      state: text(input.merchant.address.state, 'merchant.address.state'),
    },
  };
  if (!Array.isArray(input.items) || input.items.length === 0) throw new TypeError('items must be a non-empty array.');
  const items: Sale['items'] = [];
  let items_count = 0;
  let subtotal_cents = 0;
  // for...of also rejects sparse entries rather than silently skipping them.
  for (const item of input.items) {
    record(item, 'item');
    const name = text(item.name, 'item.name');
    const quantity = integer(item.quantity, 'item.quantity', true);
    const unit_price_cents = cents(item.unit_price_cents, 'item.unit_price_cents', true);
    const total_cents = cents(quantity * unit_price_cents, 'item.total_cents', true);
    if (item.total_cents !== undefined && cents(item.total_cents, 'item.total_cents') !== total_cents) {
      throw new RangeError('Item total does not match quantity × unit price.');
    }
    items_count = integer(items_count + quantity, 'totals.items_count', true);
    subtotal_cents = cents(subtotal_cents + total_cents, 'totals.subtotal_cents', true);
    items.push({ name, quantity, unit_price_cents, total_cents });
  }
  const totals = { items_count, subtotal_cents, total_cents: subtotal_cents };
  if (input.expected_totals !== undefined) {
    record(input.expected_totals, 'expected_totals');
    for (const key of ['items_count', 'subtotal_cents', 'total_cents'] as const) {
      if (integer(input.expected_totals[key], `expected_totals.${key}`) !== totals[key]) {
        throw new RangeError(`Expected ${key} does not match calculated total.`);
      }
    }
  }
  return { sale_id, currency, merchant, items, totals, payment: { method: null, status: 'draft' } };
}
