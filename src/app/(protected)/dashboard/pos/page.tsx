"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, Input } from "@heroui/react";
import { Square, ShoppingBag, Package, ReceiptText, Settings } from "lucide-react";
import "./pos.css";

const products = [
  { id: "bread", name: "Pão francês (un)", initials: "PF", stock: 120, price: 80, color: "yellow" },
  { id: "coffee", name: "Café coado 200 ml", initials: "CC", stock: 48, price: 650, color: "pink" },
  { id: "cheese", name: "Pão de queijo", initials: "PQ", stock: 30, price: 400, color: "orange" },
  { id: "juice", name: "Suco de laranja 300 ml", initials: "SJ", stock: 0, price: 800, color: "orange" },
  { id: "cake", name: "Bolo de cenoura (fatia)", initials: "BC", stock: 14, price: 900, color: "green" },
  { id: "water", name: "Água mineral 500 ml", initials: "AM", stock: 60, price: 350, color: "blue" },
];
const money = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const navigation = [
  { label: "PDV", href: "/dashboard/pos", icon: ShoppingBag },
  { label: "Produtos", href: "/dashboard/products", icon: Package },
  { label: "Vendas", href: "/dashboard/sales", icon: ReceiptText },
  { label: "Configurações", href: "/dashboard/settings", icon: Settings },
];

export default function PosPage() {
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [notice, setNotice] = useState("");
  const [checkout, setCheckout] = useState(false);
  const items = products.filter((product) => (cart[product.id] ?? 0) > 0);
  const total = items.reduce((sum, product) => sum + product.price * cart[product.id], 0);
  const filtered = products.filter((product) => product.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(query.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()));

  function changeQuantity(id: string, delta: number) {
    const product = products.find((item) => item.id === id)!;
    setCheckout(false);
    if ((cart[id] ?? 0) + delta > product.stock) {
      setNotice(`Limite de estoque atingido para ${product.name}.`);
      return;
    }
    setNotice("");
    setCart((current) => ({ ...current, [id]: Math.max(0, (current[id] ?? 0) + delta) }));
  }

  function remove(id: string) {
    setCart((current) => ({ ...current, [id]: 0 }));
    setNotice("");
    setCheckout(false);
  }

  return (
    <div className="pos-shell">
      <aside className="pos-sidebar">
        <Link href="/dashboard/pos" className="pos-brand" aria-label="Zimbo PDV"><span className="pos-logo">Z</span><strong>Zimbo</strong><span className="pos-brand-caption">PDV</span></Link>
        <nav aria-label="Menu principal">{navigation.map(({ label, href, icon: Icon }) => <Link key={href} href={href} className={`pos-nav-link ${label === "PDV" ? "is-active" : ""}`} aria-current={label === "PDV" ? "page" : undefined}><Icon size={21} strokeWidth={1.8} />{label}</Link>)}</nav>
        <div className="pos-account"><span className="pos-avatar yellow">PE</span><div><strong>Padaria Estrela</strong><Link href="/login">Sair</Link></div></div>
      </aside>
      <main className="pos-main">
        <header className="pos-header"><div><h1>Nova venda</h1><p>Toque num produto para adicionar ao carrinho.</p></div><Input aria-label="Buscar produto" className="pos-search" placeholder="Buscar produto..." value={query} onChange={(event) => setQuery(event.target.value)} /></header>
        <div className="pos-columns">
          <section className="pos-products" aria-label="Produtos disponíveis">
            {filtered.map((product) => (
              <article key={product.id} className={`pos-product${product.stock === 0 ? " is-unavailable" : ""}`}>
                <div className="pos-product-info">
                  <span className={`pos-avatar ${product.color}`} aria-hidden="true">{product.initials}</span>
                  <div>
                    <h2>{product.name}</h2>
                    {product.stock === 0 ? <span className="pos-stock-badge">Sem estoque</span> : <p>Estoque {product.stock}</p>}
                  </div>
                </div>
                <div className="pos-product-bottom">
                  <strong>{money(product.price)}</strong>
                  <Button className="pos-add" isDisabled={product.stock === 0} aria-label={`Adicionar ${product.name}`} onPress={() => changeQuantity(product.id, 1)}>Adicionar</Button>
                </div>
              </article>
            ))}
            {filtered.length === 0 && <p className="pos-empty">Nenhum produto encontrado para “{query}”.</p>}
          </section>
          <section className="pos-cart" aria-label="Carrinho de compras"><div className="pos-cart-title"><h2>Carrinho</h2><span>{items.length} {items.length === 1 ? "item" : "itens"}</span></div>
            <div className="pos-cart-items">{items.map((product) => <article className="pos-cart-item" key={product.id}><div className="pos-item-heading"><div><h3>{product.name}</h3><p>{money(product.price)} cada</p></div><strong>{money(product.price * cart[product.id])}</strong></div><div className="pos-item-actions"><div className="pos-stepper" role="group" aria-label={`Quantidade de ${product.name}`}><Button isIconOnly aria-label={`Diminuir ${product.name}`} onPress={() => changeQuantity(product.id, -1)}>−</Button><output aria-live="polite">{cart[product.id]}</output><Button isIconOnly aria-label={`Aumentar ${product.name}`} onPress={() => changeQuantity(product.id, 1)}>+</Button></div><Button className="pos-remove" onPress={() => remove(product.id)}>Remover</Button></div></article>)}{items.length === 0 && <div className="pos-empty-cart"><Square size={28} /><p>Seu carrinho está vazio.</p><span>Adicione um produto para começar.</span></div>}</div>
            {notice && <p className="pos-notice" role="status">{notice}</p>}
            {checkout && <div className="pos-checkout-message" role="status"><strong>Resumo da venda: {money(total)}</strong><p>Checkout demonstrativo. A integração com pagamentos ainda não está disponível.</p><Button onPress={() => setCheckout(false)}>Voltar à venda</Button></div>}
            <div className="pos-cart-footer"><div className="pos-total"><span>Total</span><strong aria-live="polite">{money(total)}</strong></div><Button className="pos-checkout" isDisabled={!items.length} onPress={() => setCheckout(true)}>Ir para o checkout</Button><Button className="pos-clear" isDisabled={!items.length} onPress={() => { setCart({}); setNotice(""); setCheckout(false); }}>Limpar carrinho</Button></div>
          </section>
        </div>
      </main>
    </div>
  );
}

