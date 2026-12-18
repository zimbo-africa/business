"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, Input } from "@heroui/react";
import { Square } from "lucide-react";
import { useRouter } from "next/navigation";

import { PendingSaleGuard } from "@/components/checkout/pending-sale-guard";

import { useCart } from "@/hooks/use-cart";
import { cartStore } from "@/lib/cart-store";
import { formatMoney as money } from "@/lib/money";

export default function PosPage() {
  return <PendingSaleGuard><PosContent /></PendingSaleGuard>;
}

function PosContent() {
  const router = useRouter();

  const [query, setQuery] = useState("");

  const { products, items, totalCents: total, error } = useCart();

  const [notice, setNotice] = useState("");
  const stockLimitNames = items
    .filter(({ product, quantity }) => quantity >= product.quantity)
    .map(({ product }) => product.name);

  const filtered = products.filter((product) =>
    product.name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .includes(
        query
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
      )
  );

  function perform(action: () => unknown) {
    try {
      action();
      setNotice("");
    } catch (cause) {
      setNotice(
        cause instanceof Error
          ? cause.message
          : "Falha ao atualizar o carrinho."
      );
    }
  }

  function changeQuantity(id: string, delta: number) {
    perform(() => {
      if (delta > 0) return cartStore.add(id);

      const item = cartStore
        .refresh()
        .items.find((item) => item.productId === id);

      if (item) {
        return cartStore.setQuantity(id, item.quantity + delta);
      }
    });
  }

  function startCheckout() {
    try {
      const current = cartStore.refresh();

      if (current.items.length === 0) {
        setNotice("Adicione um produto com estoque ao carrinho.");
        return;
      }

      router.push("/dashboard/checkout");
    } catch (cause) {

      setNotice(
        cause instanceof Error
          ? cause.message
          : "Falha ao validar o carrinho."
      );
    }
  }

  function clearCart() {
    if (window.confirm("Limpar o carrinho? Todos os itens serão removidos.")) {
      perform(() => cartStore.clear());
    }
  }

  function remove(id: string) {
    perform(() => cartStore.remove(id));
  }

  return (
    <main className="pos-main">
      {/* Cabeçalho */}
      <header className="pos-header">
        <div>
          <h1>Nova venda</h1>
          <p>Toque num produto para adicionar ao carrinho.</p>
        </div>

        <Input
          aria-label="Buscar produto"
          className="pos-search"
          placeholder="Buscar produto..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </header>

      {/* Produtos e carrinho */}
      <div className="pos-columns">

        {/* Produtos disponíveis */}
        <section
          className="pos-products"
          aria-label="Produtos disponíveis"
        >
          {filtered.map((product) => (
            <article
              key={product.id}
              className={`pos-product${
                product.quantity === 0 ? " is-unavailable" : ""
              }`}
            >
              <div className="pos-product-info">
                <span className="pos-avatar yellow" aria-hidden="true">
                  {product.name.slice(0, 2).toLocaleUpperCase("pt-BR")}
                </span>

                <div>
                  <h2>{product.name}</h2>

                  {product.quantity === 0 ? (
                    <span className="pos-stock-badge">
                      Sem estoque
                    </span>
                  ) : (
                    <p>Estoque {product.quantity}</p>
                  )}
                </div>
              </div>

              <div className="pos-product-bottom">
                <strong>{money(product.priceCents)}</strong>

                <Button
                  className="pos-add"
                  isDisabled={
                    product.quantity === 0 ||
                    (items.find(
                      (item) => item.productId === product.id
                    )?.quantity ?? 0) >= product.quantity
                  }
                  aria-label={`Adicionar ${product.name}`}
                  onPress={() => changeQuantity(product.id, 1)}
                >
                  Adicionar
                </Button>
              </div>
            </article>
          ))}

          {products.length === 0 && (
            <p className="pos-empty">
              Cadastre produtos em{" "}
              <Link href="/dashboard/products">Produtos</Link>{" "}
              para iniciar uma venda.
            </p>
          )}

          {products.length > 0 && filtered.length === 0 && (
            <p className="pos-empty">
              Nenhum produto encontrado para “{query}”.
            </p>
          )}
        </section>

        {/* Carrinho */}
        <section
          className="pos-cart"
          aria-label="Carrinho de compras"
        >
          <div className="pos-cart-title">
            <h2>Carrinho</h2>

            <span>
              {items.length} {items.length === 1 ? "item" : "itens"}
            </span>
          </div>

          <div className="pos-cart-items">
            {items.map(
              ({ product, quantity, subtotalCents }) => (
                <article
                  className="pos-cart-item"
                  key={product.id}
                >
                  <div className="pos-item-heading">
                    <div>
                      <h3>{product.name}</h3>
                      <p>{money(product.priceCents)} cada</p>
                    </div>

                    <strong>{money(subtotalCents)}</strong>
                  </div>

                  <div className="pos-item-actions">
                    <div
                      className="pos-stepper"
                      role="group"
                      aria-label={`Quantidade de ${product.name}`}
                    >
                      <Button
                        isIconOnly
                        isDisabled={quantity <= 1}
                        aria-label={`Diminuir ${product.name}`}
                        onPress={() =>
                          changeQuantity(product.id, -1)
                        }
                      >
                        −
                      </Button>

                      <output aria-live="polite">
                        {quantity}
                      </output>

                      <Button
                        isIconOnly
                        isDisabled={quantity >= product.quantity}
                        aria-label={`Aumentar ${product.name}`}
                        onPress={() =>
                          changeQuantity(product.id, 1)
                        }
                      >
                        +
                      </Button>
                    </div>

                    <Button
                      className="pos-remove"
                      onPress={() => remove(product.id)}
                    >
                      Remover
                    </Button>
                  </div>
                </article>
              )
            )}

            {items.length === 0 && (
              <div className="pos-empty-cart">
                <Square size={28} />
                <p>Seu carrinho está vazio.</p>
                <span>Adicione um produto para começar.</span>
              </div>
            )}
          </div>

          {(notice || error) && (
            <p className="pos-notice" role="alert">
              {notice || error}
            </p>
          )}

          <div aria-live="polite">
            {stockLimitNames.length > 0 && (
              <p className="pos-notice">
                Limite de estoque atingido para {new Intl.ListFormat("pt-BR").format(stockLimitNames)}.
              </p>
            )}
          </div>

          {/* Rodapé do carrinho */}
          <div className="pos-cart-footer">
            <div className="pos-total">
              <span>Total</span>

              <strong aria-live="polite">
                {money(total)}
              </strong>
            </div>

            <Button
              className="pos-checkout"
              isDisabled={!items.length}
              onPress={startCheckout}
            >
              Ir para o checkout
            </Button>

            <Button
              className="pos-clear"
              isDisabled={!items.length}
              onPress={clearCart}
            >
              Limpar carrinho
            </Button>
          </div>
        </section>
      </div>
    </main>
  );
}