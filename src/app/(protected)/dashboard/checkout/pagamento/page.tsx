'use client';
import { useEffect, useRef, useState } from 'react';
import { usePrivy } from '@privy-io/react-auth';
import { useRouter } from 'next/navigation';
import { readCheckout, type CheckoutSession } from '@/lib/checkout';
import type { Payment } from '@/types/payment';
import { cancelPendingSale, findPendingSale, paymentPath } from '@/lib/pending-sale';
import { PendingSaleNotice } from '@/components/checkout/pending-sale-notice';

const methods = [['Z','Zimbo'],['CC','Cartão de crédito'],['PX','PIX'],['DB','Débito'],['$','Dinheiro']];
export default function PaymentMethodPage() {
  const { ready, authenticated, user } = usePrivy();
  const router = useRouter();
  const [stored,setSession] = useState<CheckoutSession|null>(null);
  const [owner,setOwner] = useState<string|null>(null);
  const session = authenticated && owner === user?.id ? stored : null;
  const [loaded,setLoaded] = useState(false);
  const [error,setError] = useState('');
  const [pending,setPending] = useState(false);
  const busy = useRef(false);
  const [previous,setPrevious] = useState<Payment|null>(null);
  useEffect(() => {
    if (!ready || !authenticated || !user?.id) return;
    let disposed = false;
    const userId = user.id;
    async function load() {
      await Promise.resolve();
      if (disposed) return;
      try { setSession(readCheckout(userId)); } catch { setError('Não foi possível recuperar a venda.'); }
      setOwner(userId); setLoaded(true);
    }
    void load();
    return () => { disposed = true; };
  },[ready,authenticated,user?.id]);
  async function pay() {
    if (!session || !user?.id || busy.current) return;
    busy.current = true; setPending(true); setError('');
    try {
      const sale = session.sale;
      const key = `business:payment:v1:${user.id}:${sale.sale_id}`;
      const active = await findPendingSale(window.sessionStorage, user.id);
      // A consulta pode encerrar e remover o checkout de um pagamento antigo.
      // Revalide a compra no carrinho antes de criar outro pedido.
      const currentCheckout = readCheckout(user.id);
      if (!currentCheckout || currentCheckout.sale.sale_id !== sale.sale_id) {
        router.replace('/dashboard/pos');
        return;
      }
      if (active && active.id !== window.sessionStorage.getItem(key)) {
        setPrevious(active); busy.current=false; setPending(false); return;
      }
      let id = active?.id;
      if (!id) {
        const response = await fetch('/api/payments',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({amount:sale.totals.total_cents,currency:sale.currency,description:`Venda ${sale.sale_id}`})});
        if (!response.ok) throw new Error('Não foi possível criar o pedido de pagamento.');
        const payment: Payment = await response.json();
        if (typeof payment.id !== 'string' || !payment.id.startsWith('pay_')) throw new Error('Pedido de pagamento inválido.');
        id = payment.id;
        window.sessionStorage.setItem(key,id);
      }
      // Rota prevista no mockup RF-QR. A implementação da tela pertence à próxima task.
      router.push(paymentPath(id));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Falha no pagamento.'); busy.current=false; setPending(false); }
  }
  async function cancelPrevious() {
    if (!previous || !user?.id || busy.current) return;
    busy.current = true; setPending(true); setError('');
    try {
      await cancelPendingSale(window.sessionStorage, user.id, previous.id);
      router.replace('/dashboard/pos');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível cancelar o pagamento anterior.');
    } finally { busy.current = false; setPending(false); }
  }
  if (!loaded || owner !== user?.id) return <p role="status">Carregando venda...</p>;
  if (!session) return <section className="p-6"><p role="alert">{error || 'Finalize a compra primeiro.'}</p><button onClick={()=>router.push('/dashboard/checkout')}>Voltar ao checkout</button></section>;
  if (previous) return <PendingSaleNotice previous={previous} pending={pending} error={error} onView={()=>router.push(paymentPath(previous.id))} onCancel={()=>void cancelPrevious()} />;
  const sale = session.sale;
  return <main className="min-h-screen bg-[#F4F4FF] p-6 text-[#0A0A3C]">
    <header className="flex justify-between items-center mb-5"><div><h1 className="text-2xl font-bold">Como o cliente vai pagar?</h1><p className="text-sm text-[#7A7A9C]">Venda {sale.sale_id} · {sale.totals.items_count} itens</p></div><div className="text-right"><p className="text-sm text-[#7A7A9C]">Total</p><strong className="text-2xl">{new Intl.NumberFormat('pt-BR',{style:'currency',currency:sale.currency}).format(sale.totals.total_cents/100)}</strong></div></header>
    <div role="group" aria-label="Formas de pagamento" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
      {methods.map(([icon,label],i)=><button key={label} type="button" disabled={i!==0} aria-disabled={i!==0} aria-pressed={i===0?true:undefined} className={`flex flex-col items-start text-left gap-2 min-h-[150px] rounded-[14px] px-[14px] py-[18px] ${i===0?'border-2 border-[#0300FF] bg-white shadow-sm':'border border-[#E1E1F0] bg-[#F0F0F7] text-[#8A8AA8] cursor-not-allowed'}`}><span aria-hidden="true" className={`rounded-lg p-2 font-bold ${i===0?'bg-[#E8E8FF] text-[#0300FF]':'bg-[#E6E6F2]'}`}>{icon}</span><b>{label}</b><span className="text-[13px]">{i===0?'O cliente escaneia o QR Code no app Zimbo e paga com PIN.':'Indisponível nesta versão.'}</span><span className={`mt-auto rounded-full px-2 py-1 text-xs ${i===0?'bg-[#E8E8FF] text-[#0300FF]':'bg-[#E6E6F2]'}`}>{i===0?'Disponível':'Em breve'}</span></button>)}
    </div>
    {error && <p role="alert" className="mt-4 text-red-600">{error}</p>}
    <footer className="flex justify-between mt-6"><button disabled={pending} className="rounded-xl border border-[#E1E1F0] bg-white px-5 py-3 font-bold text-[#0300FF]" onClick={()=>router.push('/dashboard/checkout')}>Voltar</button><button disabled={pending} className="rounded-xl bg-[#0300FF] px-[26px] py-3 font-bold text-white disabled:opacity-50" onClick={pay}>{pending?'Criando pedido...':'Pagar com Zimbo'}</button></footer>
  </main>;
}
