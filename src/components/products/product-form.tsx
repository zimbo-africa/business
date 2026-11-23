import { useState, type FormEvent } from 'react';
import { Button, FieldError, Input, Label, TextField } from '@heroui/react';

import { centsToText } from '@/lib/money';
import { validateProductFields, type ProductFields } from '@/lib/product-form';
import type { Product, ProductInput } from '@/lib/products';

const fields = [
  { key: 'name', label: 'Nome', placeholder: 'Ex.: Arroz', mode: 'text' },
  { key: 'price', label: 'Preço (R$)', placeholder: '0,00', mode: 'decimal' },
  { key: 'quantity', label: 'Quantidade', placeholder: '0', mode: 'numeric' },
] as const;

type ProductFormProps = {
  product?: Product;
  products: readonly Product[];
  onSave: (input: ProductInput, id?: string) => void;
  onCancel: () => void;
};

export function ProductForm({ product, products, onSave, onCancel }: ProductFormProps) {
  const [values, setValues] = useState<ProductFields>({
    name: product?.name ?? '',
    price: product ? centsToText(product.priceCents) : '',
    quantity: product ? String(product.quantity) : '',
  });
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState('');
  const { errors, input } = validateProductFields(values, products, product?.id);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    setSaveError('');
    if (!input) {
      const firstInvalid = fields.find(field => errors[field.key]);
      if (firstInvalid) {
        (event.currentTarget.elements.namedItem(firstInvalid.key) as HTMLInputElement | null)?.focus();
      }
      return;
    }
    try {
      onSave(input, product?.id);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Não foi possível salvar o produto.');
    }
  }

  return (
    <form onSubmit={submit} noValidate aria-labelledby="product-form-title"
      className="mb-6 space-y-4 rounded-2xl border border-gray-200 bg-white p-4">
      <h2 id="product-form-title" className="font-semibold text-gray-900">
        {product ? 'Editar produto' : 'Novo produto'}
      </h2>
      <div className="grid gap-4 sm:grid-cols-3">
        {fields.map(({ key, label, placeholder, mode }) => (
          <TextField key={key} name={key} value={values[key]} isRequired validationBehavior="aria"
            isInvalid={submitted && Boolean(errors[key])}
            onChange={value => {
              setValues(current => ({ ...current, [key]: value }));
              setSaveError('');
            }}>
            <Label>{label}</Label>
            <Input inputMode={mode} placeholder={placeholder} autoFocus={key === 'name'} className="w-full" />
            <FieldError>{errors[key]}</FieldError>
          </TextField>
        ))}
      </div>
      {saveError && <p role="alert" className="text-sm text-red-700">{saveError}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onPress={onCancel}>Cancelar</Button>
        <Button type="submit">Salvar produto</Button>
      </div>
    </form>
  );
}
