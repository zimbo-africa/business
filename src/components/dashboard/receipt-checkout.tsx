'use client';

import { useState } from 'react';

import type { Sale } from '@/lib/sale';
import { getCompletedBusinessProfile } from '@/store/business-onboarding.store';
import type { Payment } from '@/types/payment';

export function ReceiptCheckout({ userId, sale, payment, onPayment, cancelling, onSimulating }: {
  userId: string;
  sale: Sale;
  payment: Payment;
  onPayment: (payment: Payment) => void;
  cancelling: boolean;
  onSimulating: (active: boolean) => void;
}) {
  const [payer, setPayer] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível concluir a operação.');
    } finally {
      setBusy(false);
    }
  }

  async function readPayment(method: 'GET' | 'POST' = 'GET') {
    const response = await fetch('/api/payments/' + encodeURIComponent(payment.id), {
      method,
      cache: 'no-store',
    });
    if (!response.ok) {
      throw new Error(method === 'POST'
        ? 'Não foi possível simular o pagamento. Verifique se a venda ainda está pendente.'
        : 'Falha ao consultar o pagamento.');
    }
    const updated: Payment = await response.json();
    if (updated.description !== 'Venda ' + sale.sale_id) {
      throw new Error('Pagamento de outra venda.');
    }
    onPayment(updated);
    return updated;
  }

  async function simulate() {
    if (process.env.NODE_ENV !== 'development' || payment.status !== 'pending' || busy || cancelling) return;
    onSimulating(true);
    try {
      await run(() => readPayment('POST').then(() => undefined));
    } finally {
      onSimulating(false);
    }
  }

  async function download() {
    const business = getCompletedBusinessProfile(userId);
    if (!business) throw new Error('Perfil do estabelecimento indisponível.');
    const updated = await readPayment();
    const { createReceiptPdf } = await import('@/lib/receipt-pdf');
    const pdf = await createReceiptPdf(sale, business, payer.trim(), updated);
    pdf.save('cupom-' + sale.sale_id + '.pdf');
  }

  const secondary = 'w-full rounded-xl border border-[#DEDEF0] bg-white px-5 py-3 text-sm font-bold text-[#1800FF] hover:bg-[#F8F8FF] disabled:opacity-50';

  return (
    <div className="space-y-3">
      {payment.status === 'paid' ? (
        <>
          <label className="block text-sm font-medium text-[#101033]">
            Nome do pagador
            <input
              className="mt-1 w-full rounded-xl border border-[#DEDEF0] bg-white px-3 py-2"
              value={payer}
              onChange={(event) => setPayer(event.target.value)}
              maxLength={160}
              required
            />
          </label>
          <button type="button" className={secondary} disabled={busy || !payer.trim()} onClick={() => void run(download)}>
            Baixar comprovante em PDF
          </button>
        </>
      ) : process.env.NODE_ENV === 'development' && payment.status === 'pending' && (
        <button type="button" className={secondary} disabled={busy || cancelling} onClick={simulate}>
          {busy ? 'Simulando pagamento...' : 'Simular pagamento'}
        </button>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
