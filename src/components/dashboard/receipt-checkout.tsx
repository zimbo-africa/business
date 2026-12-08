'use client';

import { useState } from 'react';

import { buildSale, type SaleInput } from '@/lib/sale';
import type { BusinessOnboarding } from '@/schemas/business-onboarding.schema';
import type { Payment } from '@/types/payment';

type CheckoutPayment = {
  sale: ReturnType<typeof buildSale>;
  payer: string;
  business: BusinessOnboarding;
  payment: Payment;
};

export function ReceiptCheckout({
  business,
  items,
  totalCents,
}: {
  business: BusinessOnboarding | null;
  items: SaleInput['items'];
  totalCents: number;
}) {
  const [payer, setPayer] = useState('');
  const [checkout, setCheckout] = useState<CheckoutPayment>();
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

  async function startPayment() {
    if (!business || !payer.trim()) return;
    const sale = buildSale({
      sale_id: crypto.randomUUID(),
      currency: 'BRL',
      merchant: {
        name: business.businessName,
        document: business.cnpj?.trim() || 'Não informado',
        address: {
          street: business.street,
          number: business.number,
          city: business.city,
          state: business.state,
        },
      },
      items,
      expected_totals: {
        items_count: items.reduce((count, item) => count + item.quantity, 0),
        subtotal_cents: totalCents,
        total_cents: totalCents,
      },
    });

    const response = await fetch('/api/payments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: sale.totals.total_cents,
        currency: sale.currency,
        description: `Venda ${sale.sale_id}`,
      }),
    });
    if (!response.ok) throw new Error('Não foi possível iniciar o pagamento.');
    const payment: Payment = await response.json();
    setCheckout({ sale, payer: payer.trim(), business, payment });
  }

  async function readPayment(current: CheckoutPayment, method: 'GET' | 'POST' = 'GET') {
    const response = await fetch(`/api/payments/${encodeURIComponent(current.payment.id)}`, {
      method,
      cache: 'no-store',
    });
    if (response.status === 404) {
      setCheckout(undefined);
      throw new Error('O pagamento expirou. Inicie um novo pagamento.');
    }
    if (!response.ok) throw new Error('Não foi possível consultar o pagamento.');
    const payment: Payment = await response.json();
    setCheckout({ ...current, payment });
    return payment;
  }

  const secondary = 'w-full rounded-xl border border-[#DEDEF0] bg-white px-5 py-3 text-sm font-bold text-[#1800FF] hover:bg-[#F8F8FF] disabled:opacity-50';

  return (
    <div className="space-y-3">
      {!checkout ? (
        <form className="space-y-3" onSubmit={(event) => {
          event.preventDefault();
          void run(startPayment);
        }}>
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
          <button
            type="submit"
            disabled={busy || !business || !items.length || !payer.trim()}
            className="w-full rounded-xl bg-[#1800FF] px-5 py-4 text-sm font-bold text-white hover:bg-[#1200CC] disabled:opacity-50"
          >
            Finalizar compra
          </button>
        </form>
      ) : (
        <>
          <p role="status" className="text-sm text-[#101033]">
            {checkout.payment.status === 'paid' ? 'Pagamento confirmado' :
              checkout.payment.status === 'failed' ? 'Pagamento falhou' : 'Aguardando confirmação do pagamento'}
          </p>
          {checkout.payment.status === 'paid' && (
            <button type="button" className={secondary} disabled={busy} onClick={() => void run(async () => {
              const payment = await readPayment(checkout);
              const { createReceiptPdf } = await import('@/lib/receipt-pdf');
              const pdf = await createReceiptPdf(checkout.sale, checkout.business, checkout.payer, payment);
              pdf.save(`cupom-${checkout.sale.sale_id}.pdf`);
            })}>
              Baixar comprovante em PDF
            </button>
          )}
          {checkout.payment.status === 'pending' && (
            <>
              <button type="button" className={secondary} disabled={busy} onClick={() => void run(async () => {
                await readPayment(checkout);
              })}>
                Consultar pagamento
              </button>
              {process.env.NODE_ENV === 'development' && (
                <button type="button" className={secondary} disabled={busy} onClick={() => void run(async () => {
                  await readPayment(checkout, 'POST');
                })}>
                  Simular confirmação do pagamento
                </button>
              )}
            </>
          )}
          {checkout.payment.status === 'failed' && (
            <button type="button" className={secondary} disabled={busy} onClick={() => setCheckout(undefined)}>
              Tentar novamente
            </button>
          )}
        </>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
