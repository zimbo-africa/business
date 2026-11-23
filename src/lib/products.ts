/** Product prices use safe integer cents, as in lib/money.ts (T3). */
export type ProductInput = {
  name: string;
  priceCents: number;
  quantity: number;
};

export type Product = ProductInput & { id: string };

export function normalizeProductName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').normalize('NFC');
}

export function productNameKey(name: string): string {
  return normalizeProductName(name).toLocaleLowerCase('pt-BR');
}

export function hasDuplicateProductName(
  products: readonly Product[], name: string, exceptId?: string,
): boolean {
  const key = productNameKey(name);
  return products.some(product => product.id !== exceptId && productNameKey(product.name) === key);
}

/** Validate untrusted input, including data restored from localStorage. */
export function parseProductInput(value: unknown): ProductInput {
  if (!value || typeof value !== 'object') {
    throw new TypeError('Produto inválido.');
  }
  const input = value as Record<string, unknown>;
  if (typeof input.name !== 'string' || !normalizeProductName(input.name)) {
    throw new TypeError('Informe o nome do produto.');
  }
  if (typeof input.priceCents !== 'number' ||
      !Number.isSafeInteger(input.priceCents) || input.priceCents <= 0) {
    throw new RangeError('O preço deve ser maior que zero e informado em centavos inteiros.');
  }
  if (typeof input.quantity !== 'number' ||
      !Number.isSafeInteger(input.quantity) || input.quantity < 0) {
    throw new RangeError('A quantidade deve ser um inteiro maior ou igual a zero.');
  }
  return {
    name: normalizeProductName(input.name),
    priceCents: input.priceCents,
    quantity: input.quantity,
  };
}

export function parseProducts(value: unknown): Product[] {
  if (!Array.isArray(value)) throw new TypeError('Lista de produtos inválida.');
  const ids = new Set<string>();
  const names = new Set<string>();
  return value.map((item: unknown) => {
    const input = parseProductInput(item);
    const id = (item as Record<string, unknown>).id;
    const nameKey = productNameKey(input.name);
    if (typeof id !== 'string' || !id.trim() || ids.has(id)) {
      throw new TypeError('Identificador de produto inválido ou repetido.');
    }
    if (names.has(nameKey)) throw new TypeError('Já existe um produto com esse nome.');
    ids.add(id);
    names.add(nameKey);
    return { id, ...input };
  });
}

