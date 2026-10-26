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
