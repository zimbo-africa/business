This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## T3 — Money utilities

`src/lib/money.ts` exports `parseMoneyToCents(text)`, `centsToText(cents)` and `formatMoney(cents)` (BRL). Values are safe integer cents. Parsing and formatting use digit strings, without fractional monetary arithmetic.

Input uses Brazilian notation: `12`, `12,5`, `12,50`, `1.234,56`; surrounding whitespace and negative amounts are accepted. Currency symbols, decimal dots, malformed grouping, empty input and more than two decimal places are rejected. No implicit rounding. Negative zero is normalized. Unsafe amounts throw RangeError.

Run `npm test` with Node.js 22.13+ (or Node.js 24 LTS). Tests use the built-in runner and TypeScript stripping; no additional dependencies. Existing dev/build/lint commands are unchanged.

## T12 — Schema e store de produtos

O schema em `src/lib/products.ts` valida entradas em runtime. Um produto tem
`id`, `name`, `priceCents` e `quantity`. O preço deve ser um inteiro seguro
positivo em centavos (T3); a quantidade deve ser um inteiro seguro não negativo.
Os nomes são normalizados com trim, espaços internos e Unicode NFC; a unicidade
ignora maiúsculas/minúsculas.

`src/lib/product-store.ts` exporta `productStore` com `list()`,
`create(input)`, `update(id, input)` e `remove(id)`. Update recebe os três
campos completos e preserva o ID. As mutações devem ser chamadas no navegador.
A persistência usa a T4 com a chave `business:products:v1`. Falhas de gravação
lançam erro e acionam o estado de aviso da T4. Dados JSON com schema inválido
são rejeitados; JSON ilegível e armazenamento indisponível usam o fallback da T4.
Os dados são locais ao navegador e compartilhados pelos usuários nessa origem.

Exemplo para um handler de componente cliente:

```ts
import { productStore } from '@/lib/product-store';
import { parseMoneyToCents } from '@/lib/money';

const product = productStore.create({
  name: 'Arroz',
  priceCents: parseMoneyToCents('12,50'),
  quantity: 0,
});
const products = productStore.list();
productStore.update(product.id, { ...product, quantity: 5 });
productStore.remove(product.id);
```

O store não inclui telas nem assinatura reativa: após uma mutação, a interface
pode chamar `list()` e atualizar seu estado. Os testes da T12 são executados por
`npm test`.
## T20 — Sale JSON

`buildSale(input)` in `src/lib/sale.ts` builds a JSON-serializable draft using the checkout mockup's fields: `sale_id`, `currency`, `merchant`, `items`, `totals`, `payment`. The complete requirements schema was not included in this repository; this implementation follows the supplied mockup example.

Pass the sale ID, uppercase three-letter currency code, merchant details and non-empty items with positive integer quantities and unit prices in cents. IDs are supplied by the caller, so the function is deterministic and has no I/O. `items_count` counts units, not distinct lines. Currency syntax is checked; currency availability and merchant document validity are external concerns.

Line totals and aggregate totals are calculated using safe integer cents (T3). Optional item `total_cents` and `expected_totals` are checked and rejected if inconsistent. Empty carts, invalid values and arithmetic overflow throw errors; nothing is rounded or silently corrected. Only defined output fields are copied, with no shared input references. Payment always starts as `{ method: null, status: 'draft' }`. Discounts, taxes and currency conversion are not part of this mockup contract; total equals subtotal.

```ts
import { buildSale } from '@/lib/sale';

const sale = buildSale({
  sale_id: 'sale_example',
  currency: 'BRL',
  merchant: {
    name: 'Padaria Estrela',
    document: '12.345.678/0001-90',
    address: { street: 'Rua das Flores', number: '120', city: 'São Paulo', state: 'SP' },
  },
  items: [{ name: 'Café', quantity: 2, unit_price_cents: 650 }],
});
// sale.totals: { items_count: 2, subtotal_cents: 1300, total_cents: 1300 }
```

Run `npm test` for money and sale tests (Node.js 22.13+). This utility performs structural and arithmetic checks, not authentication, stock verification, authoritative price validation, HTML sanitization or payment confirmation. The API must independently validate prices, inventory, merchant authorization and totals before charging. Render text safely in consuming interfaces.

## T9 e T10 — Endereço, contato e conclusão do cadastro

O fluxo mantém o passo de identidade existente e continua em `/onboarding/address` e `/onboarding/review`.

- Endereço: CEP/código postal, país, rua, número (aceita s/n), complemento opcional, bairro, cidade e estado/província.
- Brasil: máscara de CEP com oito dígitos e validação de UF. Outros países mantêm código postal e estado livres.
- Telefone: formato internacional com `+` e código do país. Para Brasil, aceita telefone fixo ou celular com DDD e aplica máscara. Para outros países, valida a estrutura internacional de 8 a 15 dígitos; não verifica se o número existe.
- E-mail opcional, validado quando preenchido. Os erros aparecem após sair do campo; Continuar fica desabilitado enquanto houver campos inválidos.
- O rascunho é salvo a cada edição pelo armazenamento existente, separado pelo ID do usuário Privy. Falhas de armazenamento são apresentadas na tela.
- Revisão: mostra identidade, endereço e contato, permite corrigir qualquer etapa e valida novamente antes de concluir. O perfil definitivo é salvo em `zimbo:business-onboarding:profile:<userId>`; o rascunho é preservado para permitir correções.
- Somente após salvar com sucesso há redirecionamento para `/pdv`. A página inicial reconhece o perfil salvo nos acessos seguintes.
- Persistência local neste navegador, conforme o escopo do protótipo; não há envio para servidor nem consulta automática de CEP.

Execute `npm test` para os testes de máscaras, validação e armazenamento (Node 22.13+). Os testes cobrem também separação entre usuários, preservação do rascunho, confirmação explícita do perfil e falha ao gravar.

## T31 — Conclusão da venda, estoque e histórico

Na tela paga da T28, **Nova venda** confirma o pagamento na API mock, baixa o estoque, registra a venda e limpa o carrinho comprado. A mesma venda é processada uma única vez. O retorno direto ao PDV também conclui pagamentos pagos antes de liberar a sessão anterior.

`src/lib/sale-completion.ts` exporta `completeSale(userId, saleId, paymentId)`, `recoverSaleCompletion(userId)` e `listCompletedSales(userId)`. O histórico fica em `business:sales:v1:<userId>`, com valores em centavos, preços da venda original e pagamento `paid`/`zimbo`, sem armazenar seu token. A persistência continua local ao navegador.

Um registro temporário permite retomar falhas de gravação sem baixar estoque duas vezes. Durante a conclusão pendente, edições no catálogo/carrinho são bloqueadas; a conclusão atualiza os caches das interfaces. Veja o comportamento, os limites e o roteiro de teste em [docs/T31-verificacao.md](docs/T31-verificacao.md).

A área de pagamento concluído segue a tela 8 do mockup fornecido: tipografia, cores, espaçamentos, tabela e botões. Os estilos de `src/components/checkout/sale-completed.css` ficam limitados a essa área; os dados continuam vindo da venda e do pagamento.
