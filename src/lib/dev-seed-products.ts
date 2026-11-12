import { productStore } from '@/lib/product-store';

const exampleProducts = [
  {
    name: 'Coxinha de frango',
    priceCents: 750,
    quantity: 3,
  },
  {
    name: 'Refrigerante 350ml',
    priceCents: 600,
    quantity: 0,
  },
  {
    name: 'Pastel de carne',
    priceCents: 900,
    quantity: 25,
  },
];

export function seedExampleProducts(): boolean {
  const existingProducts = productStore.list();

  if (existingProducts.length > 0) {
    return false;
  }

  exampleProducts.forEach(product => {
    productStore.create(product);
  });

  return true;
}