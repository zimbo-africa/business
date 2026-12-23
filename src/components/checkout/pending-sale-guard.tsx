'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { usePrivy } from '@privy-io/react-auth';
import { useRouter } from 'next/navigation';
import { Button } from '@heroui/react';
import { cancelPendingSale, findPendingSale, paymentPath } from '@/lib/pending-sale';
import type { Payment } from '@/types/payment';
import { PendingSaleNotice } from './pending-sale-notice';
import { completeSale, recoverSaleCompletion } from '@/lib/sale-completion';
import { cartStore } from '@/lib/cart-store';
import { refreshProducts } from '@/hooks/use-products';

async function finishPaidSale(owner: string, payment: Payment) {
  if (typeof payment.description !== 'string' || !payment.description.startsWith('Venda ')) {
    throw new Error('Não foi possível identificar a venda do pagamento confirmado.');
  }
  await completeSale(owner, payment.description.slice(6), payment.id);
  cartStore.refresh();
  refreshProducts();
}

export function PendingSaleGuard({ children }: { children: ReactNode }) {
  const { ready, authenticated, user } = usePrivy();
  const userId = authenticated ? user?.id : undefined;
  const router = useRouter();
  const [state, setState] = useState<{ owner: string; previous: Payment | null; error: string } | null>(null);
  const [pending, setPending] = useState(false);
  const [retry, setRetry] = useState(0);
  const busy = useRef(false);
  const generation = useRef(0);

  useEffect(() => {
    if (!ready || !userId) return;
    let disposed = false;
    async function check(force = false) {
      if (busy.current && !force) return;
      const version = ++generation.current;
      try {
        if (await recoverSaleCompletion(userId!)) {
          cartStore.refresh();
          refreshProducts();
        }
        const previous = await findPendingSale(window.sessionStorage, userId!, fetch, payment => finishPaidSale(userId!, payment));
        if (!disposed && version === generation.current) setState({ owner: userId!, previous, error: '' });
      } catch (cause) {
        if (!disposed && version === generation.current) setState({ owner: userId!, previous: null, error: cause instanceof Error ? cause.message : 'Não foi possível verificar a venda anterior. Tente novamente antes de iniciar outra venda.' });
      }
    }
    void check(true);
    const onFocus = () => { void check(); };
    window.addEventListener('focus', onFocus);
    return () => { disposed = true; window.removeEventListener('focus', onFocus); };
  }, [ready, userId, retry]);

  async function cancel() {
    if (!userId || !state?.previous || busy.current) return;
    const owner = userId;
    const previous = state.previous;
    busy.current = true; const version = ++generation.current; setPending(true);
    try {
      await cancelPendingSale(window.sessionStorage, owner, previous.id, fetch, payment => finishPaidSale(owner, payment));
      const remaining = await findPendingSale(window.sessionStorage, owner, fetch, payment => finishPaidSale(owner, payment));
      if (version === generation.current) setState({ owner, previous: remaining, error: '' });
    } catch (cause) {
      if (version === generation.current) setState({ owner, previous, error: cause instanceof Error ? cause.message : 'Não foi possível cancelar o pagamento anterior.' });
    } finally { busy.current = false; setPending(false); }
  }

  if (!ready || !userId || state?.owner !== userId) return <p role="status">Verificando venda em andamento...</p>;
  if (state.previous) return <PendingSaleNotice previous={state.previous} pending={pending} error={state.error}
    onView={() => router.push(paymentPath(state.previous!.id))} onCancel={() => void cancel()} />;
  if (state.error) return <section><p role="alert">{state.error}</p><Button onPress={() => setRetry(value => value + 1)}>Tentar novamente</Button></section>;
  return children;
}
