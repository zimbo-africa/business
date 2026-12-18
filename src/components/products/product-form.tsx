'use client';

import { useState, type FormEvent } from 'react';
import { Button, FieldError, Input, Label, Modal, TextField } from '@heroui/react';

import { centsToText } from '@/lib/money';
import { validateProductFields, type ProductFields } from '@/lib/product-form';
import type { Product, ProductInput } from '@/lib/products';

const fields = [
  { key: 'name', label: 'Nome', placeholder: 'Ex.: Arroz', mode: 'text' },
  { key: 'price', label: 'Preço (R$)', placeholder: '0,00', mode: 'decimal' },
  { key: 'quantity', label: 'Quantidade em estoque', placeholder: '0', mode: 'numeric' },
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
  const [touched, setTouched] = useState<Partial<Record<keyof ProductFields, boolean>>>({});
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
    <form onSubmit={submit} noValidate aria-labelledby="product-form-title" className="product-modal-form">
      <Modal.Heading id="product-form-title" className="product-modal-title">
        {product ? 'Editar produto' : 'Novo produto'}
      </Modal.Heading>
      <div className="product-modal-fields">
        {fields.map(({ key, label, placeholder, mode }) => (
          <TextField key={key} name={key} value={values[key]} isRequired validationBehavior="aria"
            className={`product-modal-field${key === 'name' ? ' product-modal-name' : ''}`}
            isInvalid={(submitted || Boolean(touched[key])) && Boolean(errors[key])}
            onBlur={() => setTouched(current => ({ ...current, [key]: true }))}
            onChange={value => {
              setValues(current => ({ ...current, [key]: value }));
              setTouched(current => ({ ...current, [key]: true }));
              setSaveError('');
            }}>
            <Label className="product-modal-label">{label} <span aria-hidden="true">*</span></Label>
            <Input inputMode={mode} placeholder={placeholder} autoFocus={key === 'name'}
              autoComplete="off" className="product-modal-input" />
            <FieldError className="product-modal-error">{errors[key]}</FieldError>
          </TextField>
        ))}
      </div>
      {saveError && <p role="alert" className="product-modal-error">{saveError}</p>}
      <div className="product-modal-actions">
        <Button type="button" variant="secondary" className="product-modal-cancel" onPress={onCancel}>Cancelar</Button>
        <Button type="submit" isDisabled={!input} className="product-modal-save">Salvar</Button>
      </div>
    </form>
  );
}
