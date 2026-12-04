import type { Payment } from '@/types/payment';

// Reutiliza as chaves de pagamento da T23 na sessão atual do PDV.
export async function findPendingSale(storage: Pick<Storage, 'length' | 'key' | 'getItem' | 'removeItem'>, userId: string, request: typeof fetch = fetch): Promise<Payment | null> {
  const prefix = `business:payment:v1:${userId}:`;
  const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((key): key is string => !!key && key.startsWith(prefix));
  for (const key of keys) {
    const id = storage.getItem(key);
    if (!id) continue;
    const response = await request(`/api/payments/${encodeURIComponent(id)}`, { cache: 'no-store' });
    if (response.status === 404) { storage.removeItem(key); continue; }
    if (!response.ok) throw new Error('Não foi possível verificar o pagamento anterior.');
    const payment: Payment = await response.json();
    if (payment.status === 'pending') return payment;
    storage.removeItem(key);
  }
  return null;
}
