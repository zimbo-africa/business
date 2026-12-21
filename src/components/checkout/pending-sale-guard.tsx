'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { usePrivy } from '@privy-io/react-auth';
import { useRouter } from 'next/navigation';
import { Button } from '@heroui/react';
import { cancelPendingSale, findPendingSale, paymentPath } from '@/lib/pending-sale';
import type { Payment } from '@/types/payment';
import { PendingSaleNotice } from './pending-sale-notice';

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
        const previous = await findPendingSale(window.sessionStorage, userId!);
        if (!disposed && version === generation.current) setState({ owner: userId!, previous, error: '' });
      } catch {
        if (!disposed && version === generation.current) setState({ owner: userId!, previous: null, error: 'Não foi possível verificar a venda anterior. Tente novamente antes de iniciar outra venda.' });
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
      await cancelPendingSale(window.sessionStorage, owner, previous.id);
      const remaining = await findPendingSale(window.sessionStorage, owner);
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
