'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { usePrivy } from '@privy-io/react-auth';
import { QRCodeSVG } from 'qrcode.react';

import { jsPDF } from 'jspdf';
import { ReceiptCheckout } from '@/components/dashboard/receipt-checkout';

import { readCheckout, type CheckoutSession } from '@/lib/checkout';
import type { Payment } from '@/types/payment';

import { clearCheckout } from '@/lib/checkout';
import { cartStore } from '@/lib/cart-store';

const PAYMENT_DURATION = 5 * 60;

export default function PaymentQrPage() {
  const { ready, authenticated, user } = usePrivy();
  const params = useParams<{ id: string }>();
  const router = useRouter();

  const paymentId = params.id;

  const [payment, setPayment] = useState<Payment | null>(null);
  const [session, setSession] = useState<CheckoutSession | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);

  const [currentTime, setCurrentTime] = useState(() => Date.now());

  const requestInProgress = useRef(false);

  // Recupera a venda e verifica se o pagamento pertence a ela.
  useEffect(() => {
    if (!ready) return;

    let active = true;

    async function initialize() {
      await Promise.resolve();

      if (!active) return;

      if (!authenticated || !user?.id) {
        router.replace('/dashboard/checkout');
        return;
      }

      try {
        const checkout = readCheckout(user.id);

        if (!checkout) {
          if (active) {
            setError('Não foi possível recuperar os dados da venda.');
            setLoading(false);
          }
          return;
        }

        const key = `business:payment:v1:${user.id}:${checkout.sale.sale_id}`;

        const storedPaymentId = window.sessionStorage.getItem(key);

        if (storedPaymentId !== paymentId) {
          if (active) {
            setError('Este pagamento não pertence à venda atual.');
            setLoading(false);
          }
          return;
        }

        if (active) {
          setSession(checkout);
        }
      } catch {
        if (active) {
          setError('Não foi possível recuperar os dados da venda.');
          setLoading(false);
        }
      }
    }

    void initialize();

    return () => {
      active = false;
    };
  }, [ready, authenticated, user?.id, paymentId, router]);

  // Consulta o pagamento na API.
  const loadPayment = useCallback(async () => {
  if (requestInProgress.current) return 'retry' as const;

  requestInProgress.current = true;

  try {
    const response = await fetch(
      `/api/payments/${encodeURIComponent(paymentId)}`,
      { cache: 'no-store' }
    );

    // O pagamento não existe mais.
    if (response.status === 404) {
      setError('O pagamento não está mais disponível.');
      setIsReconnecting(false);
      setLoading(false);

      return 'not-found' as const;
    }

    if (!response.ok) {
      throw new Error('Não foi possível consultar o pagamento.');
    }

    const data: Payment = await response.json();

    if (!data.token) {
      throw new Error('O pagamento não possui um token válido.');
    }

    // Atualiza o pagamento com os dados mais recentes da API.
    setPayment(previous =>
      previous?.id === data.id && previous.status !== 'pending' && data.status === 'pending'
        ? previous
        : data
    );

    // A conexão foi restabelecida.
    setIsReconnecting(false);
    setError('');
    setLoading(false);

    return 'success' as const;

  } catch {
    // Erro temporário de comunicação.
    // Mantém os dados anteriores na tela.
    setIsReconnecting(true);
    setLoading(false);

    return 'retry' as const;

  } finally {
    requestInProgress.current = false;
  }
}, [paymentId]);

  // Consulta imediatamente e atualiza a cada três segundos.
  useEffect(() => {
  if (!session) return;

  let active = true;
  let timeout: number | undefined;

  async function pollPayment() {
    const result = await loadPayment();

    if (!active) return;

    // Interrompe as consultas se o pagamento não existir.
    if (result === 'not-found') return;

    // Aguarda 2 segundos após cada consulta antes de consultar novamente.
    timeout = window.setTimeout(() => {
      void pollPayment();
    }, 2000);
  }

  void pollPayment();

  return () => {
    active = false;

    if (timeout !== undefined) {
      window.clearTimeout(timeout);
    }
  };
}, [session, loadPayment]);

  // Atualiza o relógio para manter a contagem regressiva.
  useEffect(() => {
    if (!payment || payment.status !== 'pending') return;

    const interval = window.setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);

    return () => window.clearInterval(interval);
  }, [payment]);

  // Calcula o tempo restante usando o vencimento informado pela API.
  const expirationTime = payment
    ? new Date(payment.expiresAt).getTime()
    : 0;

  const remainingTime = payment
    ? Math.max(0, Math.ceil((expirationTime - currentTime) / 1000))
    : 0;

  const progressPercentage = Math.min(
    100,
    Math.max(0, (remainingTime / PAYMENT_DURATION) * 100)
  );

  const isPending =
    payment?.status === 'pending' && remainingTime > 0;

  const isExpired = payment?.status === 'expired' || (payment?.status === 'pending' && remainingTime === 0);

  function handleNewSale() {
  if (!user?.id || !session) return;

  // Remove a sessão da venda anterior.
  clearCheckout(user.id);

  // Limpa o carrinho.
  cartStore.clear();

  // Remove a associação com o pagamento anterior.
  window.sessionStorage.removeItem(
    `business:payment:v1:${user.id}:${session.sale.sale_id}`
  );

  router.push('/dashboard/pos');
}

  // Cancela o pagamento pela API.
  async function handleCancel() {
    if (!payment || !isPending || cancelling || simulating) return;

    setCancelling(true);
    setError('');

    try {
      const response = await fetch(
        `/api/payments/${encodeURIComponent(paymentId)}`,
        { method: 'PATCH' }
      );

      if (!response.ok) {
        throw new Error('Não foi possível cancelar o pagamento.');
      }

      const updatedPayment: Payment = await response.json();

      setPayment(updatedPayment);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Erro ao cancelar pagamento.'
      );
    } finally {
      setCancelling(false);
    }
  }

  // Formata o contador em minutos e segundos.
  function formatTime(seconds: number) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    return `${String(minutes).padStart(2, '0')}:${String(
      remainingSeconds
    ).padStart(2, '0')}`;
  }

  function handleEmitReceipt() {

  if (!payment) return;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [80, 250],
  });

  const margin = 5;
  const pageWidth = 80;
  let y = 10;

  const centerText = (text: string, size = 9) => {
    doc.setFontSize(size);
    doc.text(text, pageWidth / 2, y, { align: 'center' });
    y += 5;
  };

  const leftText = (text: string, size = 9) => {
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(text, pageWidth - margin * 2);
    doc.text(lines, margin, y);
    y += lines.length * 4 + 1;
  };

  const separator = () => {
    y += 2;
    doc.setLineWidth(0.2);
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;
  };

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: sale.currency,
    }).format(value / 100);

  doc.setFont('helvetica', 'bold');

  centerText(businessInitials, 16);
  centerText(sale.merchant.name, 11);

  doc.setFont('helvetica', 'normal');
  leftText(`Documento: ${sale.merchant.document}`);
  leftText(
    `Endereco: ${sale.merchant.address.street}, ${sale.merchant.address.number}`
  );
  leftText(
    `${sale.merchant.address.city} - ${sale.merchant.address.state}`
  );

  separator();

  doc.setFont('helvetica', 'bold');
  centerText('COMPROVANTE DE VENDA', 11);

  doc.setFont('helvetica', 'normal');
  leftText(`Venda: ${sale.sale_id}`);
  leftText(`Data: ${formattedPaidAt}`);

  separator();

  doc.setFont('helvetica', 'bold');
  leftText('PRODUTOS');

  doc.setFont('helvetica', 'normal');

  sale.items.forEach((item) => {
    leftText(item.name);
    leftText(
      `${item.quantity} x ${formatCurrency(item.unit_price_cents)}`
    );
    leftText(`Total: ${formatCurrency(item.total_cents)}`);
    y += 2;
  });

  separator();

  doc.setFont('helvetica', 'normal');
  leftText(`Total de itens: ${sale.totals.items_count}`);
  leftText(`Subtotal: ${formatCurrency(sale.totals.subtotal_cents)}`);

  doc.setFont('helvetica', 'bold');
  leftText(`TOTAL: ${formatCurrency(sale.totals.total_cents)}`);

  separator();

  doc.setFont('helvetica', 'normal');
  leftText('Forma de pagamento: Zimbo');
  leftText(`Pagador: ${payment.payerName || 'Nao informado'}`);
  leftText(`ID transacao: ${payment.id}`);

  separator();

  doc.setFont('helvetica', 'bold');
  centerText('SEM VALOR FISCAL');
  doc.setFont('helvetica', 'normal');
  centerText('Obrigado pela preferencia!');

  doc.save(`comprovante-${sale.sale_id}.pdf`);
}

  // Carregamento inicial.
  if (!ready || loading || (!payment && isReconnecting)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F4F4FF]">
        <p className="text-sm font-medium text-[#7A7A9C]">
          {isReconnecting
            ? 'Reconectando ao servidor...'
            : 'Carregando pagamento...'}
        </p>
      </main>
    );
  }

  // Erros de acesso ou recuperação da venda.
  if (error && !payment) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F4F4FF] p-6 text-[#0A0A3C]">
        <section className="w-full max-w-lg rounded-2xl bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold">
            Pagamento indisponível
          </h1>

          <p role="alert" className="mt-3 text-sm text-red-600">
            {error}
          </p>

          <button
            type="button"
            onClick={() => router.push('/dashboard/checkout')}
            className="mt-6 rounded-xl bg-[#0300FF] px-6 py-3 font-bold text-white"
          >
            Voltar ao checkout
          </button>
        </section>
      </main>
    );
  }

  if (!payment || !session) return null;

  const sale = session.sale;

  const isPaid = payment.status === 'paid';

  const formattedPaidAt = payment.paidAt
    ? new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'medium',
      }).format(new Date(payment.paidAt))
    : 'Horário não informado';

  const qrCodePayload = JSON.stringify({
    paymentId: payment.id,
    token: payment.token,
  });

  const paymentStatus = isReconnecting
  ? 'Reconectando…'
  : isPending
    ? 'Aguardando pagamento'
    : payment.status === 'paid'
      ? 'Pagamento confirmado'
      : payment.status === 'cancelled'
        ? 'Pagamento cancelado'
        : payment.status === 'failed'
          ? 'Pagamento recusado'
          : 'Pagamento expirado';

  const formattedAmount = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: payment.currency,
  }).format(payment.amount / 100);

  const businessInitials = sale.merchant.name
    .trim()
    .slice(0, 2)
    .toUpperCase();

  if (isPaid) {
  return (
    <main className="min-h-screen bg-[#F4F4FF] px-4 py-12 text-[#0A0A3C]">
      <section className="mx-auto w-full max-w-[560px]">

        {/* Cabeçalho de sucesso */}
        <header className="text-center">
          <div className="mx-auto flex h-[76px] w-[76px] items-center justify-center rounded-full bg-[#16A34A] text-5xl font-bold text-white">
            ✓
          </div>

          <h1 className="mt-4 text-2xl font-bold tracking-tight">
            Pagamento concluído por {payment.payerName || 'Cliente'}
          </h1>

          <p className="mt-3 text-sm text-[#85859B]">
            {payment.payerName
              ? `@${payment.payerName.replace(/\s+/g, '').toLowerCase()} · `
              : ''}
            {formattedAmount} · hoje às{' '}
            {payment.paidAt
              ? new Intl.DateTimeFormat('pt-BR', {
                  hour: '2-digit',
                  minute: '2-digit',
                }).format(new Date(payment.paidAt))
              : '--:--'}{' '}
            · transação {payment.id}
          </p>

          <div className="mx-auto mt-4 inline-flex items-center gap-2 rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-semibold text-[#166534]">
            <span>●</span>
            Pago via Zimbo
          </div>
        </header>

        {/* Itens da venda */}
        <section className="mt-14 rounded-2xl border border-[#E1E1F0] bg-white px-5 py-5">
          <div className="grid grid-cols-[1fr_70px_90px] items-center border-b border-[#E5E5E5] pb-3 text-xs font-medium text-[#85859B]">
            <span>Item</span>
            <span className="text-center">Qtd.</span>
            <span className="text-right">Total</span>
          </div>

          <div>
            {sale.items.map((item, index) => (
              <div
                key={`${item.name}-${index}`}
                className="grid grid-cols-[1fr_70px_90px] items-center border-b border-[#E5E5E5] py-3 text-sm last:border-b-0"
              >
                <span className="pr-2 font-medium">
                  {item.name}
                </span>

                <span className="text-center">
                  {item.quantity}
                </span>

                <span className="text-right">
                  {new Intl.NumberFormat('pt-BR', {
                    style: 'currency',
                    currency: sale.currency,
                  }).format(item.total_cents / 100)}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Ações */}
        <div className="mt-4 flex justify-center gap-3">
          <button
            type="button"
            onClick={handleEmitReceipt}
            className="rounded-xl bg-[#0300FF] px-6 py-3 text-sm font-bold text-white transition hover:bg-blue-800"
          >
            Emitir cupom (PDF)
          </button>

          <button
            type="button"
            onClick={handleNewSale}
            className="rounded-xl border border-[#E1E1F0] bg-white px-6 py-3 text-sm font-bold text-[#0300FF] transition hover:bg-[#F8F8FF]"
          >
            Nova venda
          </button>
        </div>

        {/* Rodapé */}
        <p className="mt-4 text-center text-xs text-[#85859B]">
          Nova venda limpa o carrinho e baixa o estoque dos itens vendidos.
        </p>
      </section>
    </main>
  );
}

  return (
    <main className="min-h-screen bg-[#F4F4FF] p-6 text-[#0A0A3C]">
      <section className="mx-auto max-w-6xl">

        {/* Cabeçalho */}
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">
              Pague com o app Zimbo
            </h1>

            <p className="mt-1 text-sm text-[#7A7A9C]">
              Peça ao cliente para abrir o app e escanear o código.
            </p>
          </div>

          <span
            className={`rounded-full px-4 py-2 text-xs font-semibold ${
              isPending
                ? 'bg-[#FFF2D6] text-[#A66A00]'
                : payment.status === 'paid'
                  ? 'bg-green-100 text-green-700'
                  : 'bg-red-100 text-red-600'
            }`}
          >
            ● {paymentStatus}
          </span>
        </header>

        {/* Conteúdo principal */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_1fr]">

          {/* QR Code */}
          <div className="flex h-[380px] flex-col items-center justify-center rounded-2xl border border-[#E1E1F0] bg-white p-6">

            {isPending ? (
              <QRCodeSVG
                value={qrCodePayload}
                size={270}
                level="H"
                fgColor="#0A0A3C"
              />
            ) : (
              <div className="flex h-[270px] w-[290px] items-center justify-center rounded-xl bg-[#F4F4FF] text-center text-sm text-[#7A7A9C]">
                QR Code indisponível
              </div>
            )}

            <p className="mt-4 break-all text-center text-xs text-[#7A7A9C]">
              {payment.id}
            </p>
          </div>

          {/* Informações do pagamento */}
          <div className="flex flex-col gap-5">

            {/* Valor */}
            <div>
              <p className="text-sm text-[#7A7A9C]">
                Valor a pagar
              </p>

              <strong className="text-4xl font-bold">
                {formattedAmount}
              </strong>
            </div>

            {/* Contagem regressiva */}
            <div>
              <p className="text-sm text-[#7A7A9C]">
                O código expira em
              </p>

              <strong className="text-3xl font-bold">
                {isPending
                  ? formatTime(remainingTime)
                  : isExpired
                    ? '00:00'
                    : payment.status === 'cancelled'
                      ? 'Cancelado'
                      : payment.status === 'paid'
                        ? 'Pago'
                        : 'Indisponível'}
              </strong>

              {/* Barra de progresso */}
              <div
                className="mt-3 h-[6px] w-full overflow-hidden rounded-full bg-[#DFDFE9]"
                role="progressbar"
                aria-label="Tempo restante para pagamento"
                aria-valuemin={0}
                aria-valuemax={PAYMENT_DURATION}
                aria-valuenow={remainingTime}
              >
                <div
                  className="h-full rounded-full bg-[#0300FF] transition-[width] duration-1000"
                  style={{
                    width: `${progressPercentage}%`,
                  }}
                />
              </div>
            </div>

            {/* Estabelecimento e venda */}
            <div className="flex items-center gap-4 rounded-2xl border border-[#E1E1F0] bg-white p-4">

              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FFE99A] font-bold text-[#795B00]">
                {businessInitials}
              </div>

              <div className="min-w-0">
                <strong className="block truncate">
                  {sale.merchant.name}
                </strong>

                <p className="mt-1 text-xs text-[#7A7A9C]">
                  Venda {sale.sale_id} · {sale.totals.items_count}{' '}
                  {sale.totals.items_count === 1 ? 'item' : 'itens'}
                </p>
              </div>
            </div>

            {/* Informação de atualização */}
            <div
              className={`rounded-xl p-4 text-sm ${
                isReconnecting
                  ? 'bg-[#FFF2D6] text-[#A66A00]'
                  : 'bg-[#E9E9FF] text-[#292970]'
              }`}
              role="status"
              aria-live="polite"
            >
              {isReconnecting ? (
                <span>
                  Reconectando ao servidor... Tentaremos novamente
                  automaticamente.
                </span>
              ) : (
                <span>
                  Esta tela atualiza automaticamente a cada 2 segundos.
                  Não precisa recarregar.
                </span>
              )}
            </div>

            {/* Mensagens de erro */}
            {error && (
              <p role="alert" className="text-sm text-red-600">
                {error}
              </p>
            )}

            {/* Botão de cancelamento */}
            {isPending && (
              <button
                type="button"
                onClick={handleCancel}
                disabled={cancelling || simulating}
                className="w-fit rounded-xl border border-[#F0B9B9] bg-white px-5 py-3 text-sm font-bold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {cancelling
                  ? 'Cancelando pagamento...'
                  : 'Cancelar pagamento'}
              </button>
            )}

            {user?.id && (isPending || payment.status === 'paid') && (
              <ReceiptCheckout
                key={payment.id}
                userId={user.id}
                sale={sale}
                payment={payment}
                onPayment={setPayment}
                cancelling={cancelling}
                onSimulating={setSimulating}
              />
            )}

            {/* Voltar ao checkout */}
            {(payment.status === 'cancelled' ||
              payment.status === 'failed' ||
              isExpired) && (
              <button
                type="button"
                onClick={() => router.push('/dashboard/checkout')}
                className="w-fit rounded-xl bg-[#0300FF] px-5 py-3 font-bold text-white transition hover:bg-blue-800"
              >
                Voltar ao checkout
              </button>
            )}

          </div>
        </div>
      </section>
    </main>
  );
}
