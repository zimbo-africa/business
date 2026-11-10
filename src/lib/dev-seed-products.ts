import { productStore } from '@/lib/product-store';
import { productNameKey } from '@/lib/products';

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

export function seedExampleProducts() {
  const existingProducts = productStore.list();

  const existingNames = new Set(
    existingProducts.map(product => productNameKey(product.name))
  );

  let added = 0;

  exampleProducts.forEach(product => {
    const key = productNameKey(product.name);

    if (!existingNames.has(key)) {
      productStore.create(product);
      existingNames.add(key);
      added++;
    }
  });

  return added;
}