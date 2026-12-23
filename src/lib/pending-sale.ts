import type { Payment } from '@/types/payment';

type PaymentStorage = Pick<Storage, 'length' | 'key' | 'getItem' | 'removeItem'>;
const prefixFor = (userId: string) => `business:payment:v1:${userId}:`;
export const paymentPath = (id: string) => `/dashboard/checkout/pagamento/${encodeURIComponent(id)}`;

// Remove apenas referências do usuário e do pagamento consultado. O carrinho é preservado.
function releasePayment(storage: PaymentStorage, userId: string, key: string) {
  const checkoutKey = `business:checkout:v1:${userId}`;
  const raw = storage.getItem(checkoutKey);
  if (raw) {
    const checkout = JSON.parse(raw);
    if (key === `${prefixFor(userId)}${checkout?.sale?.sale_id}`) {
      storage.removeItem(checkoutKey);
    }
  }
  storage.removeItem(key);
}

export async function findPendingSale(storage: PaymentStorage, userId: string, request: typeof fetch = fetch, onPaid?: (payment: Payment) => Promise<void>): Promise<Payment | null> {
  const prefix = prefixFor(userId);
  const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((key): key is string => !!key && key.startsWith(prefix));
  for (const key of keys) {
    const id = storage.getItem(key);
    if (!id) continue;
    const response = await request(`/api/payments/${encodeURIComponent(id)}`, { cache: 'no-store' });
    if (response.status === 404) { releasePayment(storage, userId, key); continue; }
    if (!response.ok) throw new Error('Não foi possível verificar o pagamento anterior.');
    const payment: Payment = await response.json();
    if (payment.id !== id || !['pending', 'paid', 'failed', 'cancelled', 'expired'].includes(payment.status)) {
      throw new Error('A consulta retornou um pagamento inválido.');
    }
    if (payment.status === 'pending') return payment;
    if (payment.status === 'paid') await onPaid?.(payment);
    releasePayment(storage, userId, key);
  }
  return null;
}

export async function cancelPendingSale(storage: PaymentStorage, userId: string, id: string, request: typeof fetch = fetch, onPaid?: (payment: Payment) => Promise<void>): Promise<void> {
  const prefix = prefixFor(userId);
  const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i))
    .filter((key): key is string => !!key && key.startsWith(prefix) && storage.getItem(key) === id);
  if (!keys.length) throw new Error('Este pagamento não está vinculado à sessão atual.');
  const response = await request(`/api/payments/${encodeURIComponent(id)}`, { method: 'PATCH' });
  if (response.status === 404) {
    // A API também usa 404 para pagamentos já processados: confirme antes de liberar.
    const current = await request(`/api/payments/${encodeURIComponent(id)}`, { cache: 'no-store' });
    if (current.status !== 404) {
      if (!current.ok) throw new Error('Não foi possível verificar o pagamento anterior.');
      const payment: Payment = await current.json();
      if (payment.id !== id || !['paid', 'failed', 'cancelled', 'expired'].includes(payment.status)) {
        throw new Error('Não foi possível cancelar o pagamento anterior.');
      }
      if (payment.status === 'paid') await onPaid?.(payment);
    }
  } else {
    if (!response.ok) throw new Error('Não foi possível cancelar o pagamento anterior.');
    const payment: Payment = await response.json();
    if (payment.id !== id || payment.status !== 'cancelled') {
      throw new Error('O cancelamento não foi confirmado.');
    }
  }
  keys.forEach(key => releasePayment(storage, userId, key));
}
