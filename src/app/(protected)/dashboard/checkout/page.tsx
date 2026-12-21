'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { finalizeCheckout, readCheckout, type CheckoutSession } from '@/lib/checkout';
import { usePrivy } from '@privy-io/react-auth';

import { useCart } from '@/hooks/use-cart';
import { getCompletedBusinessProfile } from '@/store/business-onboarding.store';

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value / 100);
}

export default function CheckoutPage() {
  const cart = useCart();
  const { error } = cart;
  const router = useRouter();
  const [stored, setSession] = useState<CheckoutSession | null>(null);
  const [owner, setOwner] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failure, setFailure] = useState('');
  const [showJson, setShowJson] = useState(false);
  const [copied, setCopied] = useState(false);
  const busy = useRef(false);


  const { ready, authenticated, user } = usePrivy();
  const session = authenticated && owner === user?.id ? stored : null;
  const { items, totalCents } = session?.snapshot ?? cart;

  // Recupera os dados do negócio cadastrado no onboarding.
  const business =
    ready && authenticated && user?.id
      ? getCompletedBusinessProfile(user.id)
      : null;

  useEffect(() => {
    if (!ready || !authenticated || !user?.id) return;
    try { setSession(readCheckout(user.id)); setOwner(user.id); setLoaded(true); }
    catch { setFailure('Não foi possível recuperar a venda.'); }
  }, [ready, authenticated, user?.id]);

  function finalize() {
    if (busy.current || !loaded || owner !== user?.id || !user?.id || !business || session || error) return;
    busy.current = true;
    try {
      const saved = finalizeCheckout(user.id, cart, { name: business.businessName, document: business.cnpj ?? '', address: { street: business.street, number: business.number, city: business.city, state: business.state } }, business.currency);
      setSession(saved);
      router.push('/dashboard/checkout/pagamento');
    } catch (cause) { setFailure(cause instanceof Error ? cause.message : 'Falha ao finalizar.'); }
    finally { busy.current = false; }
  }

  // Calcula a quantidade total de unidades.
  const totalItems = items.reduce(
    (total, item) => total + item.quantity,
    0,
  );

  // Formata o endereço.
  const address = business
    ? [
        business.street,
        business.number,
        business.complement,
      ]
        .filter(Boolean)
        .join(', ')
    : '';

  const location = business
    ? [
        business.city,
        business.state,
      ]
        .filter(Boolean)
        .join(', ')
    : '';

  return (
    <main className="min-h-screen bg-[#F5F5FF] p-6">
      <div className="mx-auto max-w-6xl">

        {/* Cabeçalho */}
        <header className="mb-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[#101033]">
              Checkout
            </h1>

            <p className="text-sm text-[#8585A5]">
              Confira a compra antes de finalizar.
            </p>
          </div>

          {/* Botão voltar ao carrinho */}
          {!session && <Link
            href="/dashboard/pos"
            className="rounded-xl border border-[#DEDEF0] bg-white px-4 py-3 text-sm font-semibold text-[#1800FF] transition hover:bg-[#F8F8FF]"
          >
            Voltar ao carrinho
          </Link>}
        </header>

        {/* Conteúdo principal */}
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1.6fr_1fr]">

          {/* Tabela de produtos */}
          <section className="rounded-2xl border border-[#DEDEF0] bg-white p-5">

            {error && (
              <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">
                Erro ao carregar o carrinho: {error}
              </div>
            )}

            {/* Cabeçalho da tabela */}
            <div className="grid grid-cols-[1.5fr_0.5fr_1fr_0.7fr] gap-2 border-b border-[#DEDEF0] px-0 pb-2 text-xs font-medium text-[#8585A5]">
              <span>Item</span>
              <span className="text-center">Qtd.</span>
              <span className="text-center">Preço unitário</span>
              <span className="text-right">Total</span>
            </div>

            {/* Produtos do carrinho */}
            {items.length > 0 ? (
              <div>
                {items.map((item) => (
                  <div
                    key={item.productId}
                    className="grid grid-cols-[1.5fr_0.5fr_1fr_0.7fr] gap-2 border-b border-[#DEDEF0] py-3 text-sm text-[#101033]"
                  >
                    <span className="break-words">
                      {item.product.name}
                    </span>

                    <span className="text-center">
                      {item.quantity}
                    </span>

                    <span className="text-center">
                      {formatCurrency(item.product.priceCents)}
                    </span>

                    <span className="text-right font-bold">
                      {formatCurrency(item.subtotalCents)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center">
                <p className="text-sm text-[#8585A5]">
                  Nenhum produto foi adicionado ao carrinho.
                </p>
              </div>
            )}

            {/* Resumo da compra */}
            <div className="mt-4 space-y-3 text-sm">

              <div className="flex justify-between text-[#555575]">
                <span>Itens</span>
                <span>{totalItems}</span>
              </div>

              <div className="flex justify-between text-[#555575]">
                <span>Subtotal</span>
                <span>{formatCurrency(totalCents)}</span>
              </div>

              <div className="flex justify-between text-[#555575]">
                <span>Desconto</span>
                <span>{formatCurrency(0)}</span>
              </div>

              {/* Total */}
              <div className="flex items-center justify-between border-t border-dashed border-[#CFCFE5] pt-3">
                <span className="font-bold text-[#101033]">
                  Total da compra
                </span>

                <span className="text-2xl font-bold text-[#101033]">
                  {formatCurrency(totalCents)}
                </span>
              </div>

            </div>
          </section>

          {/* Coluna do negócio e botões */}
          <div className="space-y-3">

            {/* Informações do negócio */}
            <section className="rounded-2xl border border-[#DEDEF0] bg-white p-4">

              <p className="mb-3 text-xs text-[#8585A5]">
                Negócio
              </p>

              {!ready ? (
                <p className="text-sm text-[#8585A5]">
                  Carregando dados do negócio...
                </p>
              ) : !authenticated ? (
                <p className="text-sm text-[#8585A5]">
                  Usuário não autenticado.
                </p>
              ) : business ? (
                <div className="flex items-center gap-3">

                  {/* Identificação do negócio */}
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FFE58A] font-bold text-[#713F12]">
                    {business.businessName
                      .slice(0, 2)
                      .toUpperCase()}
                  </div>

                  {/* Nome e endereço */}
                  <div className="min-w-0">

                    <h2 className="text-sm font-bold text-[#101033]">
                      {business.businessName}
                    </h2>

                    {address && (
                      <p className="text-xs text-[#8585A5]">
                        {address}
                      </p>
                    )}

                    {business.neighborhood && (
                      <p className="text-xs text-[#8585A5]">
                        {business.neighborhood}
                      </p>
                    )}

                    <p className="text-xs text-[#8585A5]">
                      {[location, business.zipCode]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>

                  </div>
                </div>
              ) : (
                <p className="text-sm text-gray-500">
                  Dados do negócio não encontrados.
                </p>
              )}

            </section>

            {failure && <p role="alert" className="text-sm text-red-600">{failure}</p>}
            {/* Finalização da venda */}
            <button
              type="button"
              disabled={!loaded || owner !== user?.id || !business || !items.length || !!error}
              onClick={() => session ? router.push('/dashboard/checkout/pagamento') : finalize()}
              className="disabled:opacity-50 w-full rounded-xl bg-[#1800FF] px-5 py-4 text-sm font-bold text-white transition hover:bg-[#1200CC]"
            >
              {session ? 'Escolher forma de pagamento' : 'Finalizar compra'}
            </button>

            {/* Botão visualizar JSON - apenas visual */}
            <button
              type="button"
              disabled={!session}
              aria-expanded={showJson}
              onClick={() => setShowJson(v => !v)}
              className="disabled:opacity-50 w-full rounded-xl border border-[#DEDEF0] bg-white px-5 py-3 text-sm font-bold text-[#1800FF] transition hover:bg-[#F8F8FF]"
            >
              Ver JSON da venda
            </button>

          </div>

        </div>
        {session && showJson && <section className="mt-4 rounded-2xl border border-[#DEDEF0] bg-white p-4">
          <div className="flex justify-between items-center mb-3"><h2 className="font-bold">JSON da venda</h2><button type="button" onClick={async () => { try { await navigator.clipboard.writeText(JSON.stringify(session.sale, null, 2)); setCopied(true); } catch { setFailure('Não foi possível copiar o JSON.'); } }}>{copied ? 'Copiado' : 'Copiar JSON'}</button></div>
          <pre tabIndex={0} className="overflow-auto rounded-xl bg-[#0A0A3C] p-4 text-white text-xs">{JSON.stringify(session.sale, null, 2)}</pre>
        </section>}
      </div>
    </main>
  );
}
