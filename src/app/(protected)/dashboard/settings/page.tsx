'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { usePrivy } from '@privy-io/react-auth';
import LogoUploader from '../../onboarding/identity/LogoUploader';
import {
  addressSchema,
  emptyBusinessOnboarding,
  identitySchema,
  type BusinessOnboarding,
} from '@/schemas/business-onboarding.schema';
import {
  getBusinessOnboarding,
  getCompletedBusinessProfile,
  saveBusinessProfile,
} from '@/store/business-onboarding.store';
import { formatPhone, formatZipCode, isBrazil } from '@/utils/contact';

type Field = keyof BusinessOnboarding;
type FieldConfig = {
  name: Field;
  label: string;
  placeholder?: string;
  required?: boolean;
  type?: 'email' | 'tel';
  inputMode?: 'numeric';
  wide?: boolean;
};

const identityFields: FieldConfig[] = [
  { name: 'businessName', label: 'Nome do negócio', placeholder: 'Padaria Estrela', required: true, wide: true },
  { name: 'legalName', label: 'Razão social', placeholder: 'Estrela Alimentos LTDA', wide: true },
  { name: 'cnpj', label: 'Documento (CNPJ)', placeholder: '12.345.678/0001-90', inputMode: 'numeric' },
  { name: 'category', label: 'Categoria', placeholder: 'Restaurante e padaria' },
  { name: 'currency', label: 'Moeda da loja', required: true, wide: true },
];

const addressFields: FieldConfig[] = [
  { name: 'zipCode', label: 'CEP', placeholder: '01001-000', required: true },
  { name: 'country', label: 'País', placeholder: 'Brasil', required: true },
  { name: 'street', label: 'Rua', placeholder: 'Rua das Flores', required: true },
  { name: 'number', label: 'Número', placeholder: '120', required: true },
  { name: 'complement', label: 'Complemento', placeholder: 'Loja, sala...' },
  { name: 'neighborhood', label: 'Bairro', placeholder: 'Centro', required: true },
  { name: 'city', label: 'Cidade', placeholder: 'São Paulo', required: true },
  { name: 'state', label: 'Estado', placeholder: 'SP', required: true },
  { name: 'phone', label: 'Telefone', placeholder: '+55 11 99999-0000', required: true, type: 'tel' },
  { name: 'contactEmail', label: 'E-mail de contato', placeholder: 'contato@padariaestrela.com', type: 'email' },
];

const currencies = {
  BRL: 'Real brasileiro (BRL)',
  USD: 'Dólar americano (USD)',
  EUR: 'Euro (EUR)',
};

const inputClass = 'mt-2 block w-full rounded-xl border border-[#CECEEC] bg-white px-3 text-base leading-6 text-[#10104A] outline-none placeholder:text-[#7777A6] focus:border-[#0806FF] focus:ring-2 focus:ring-[#0806FF]/10 aria-invalid:border-red-600';
const steps = [
  { title: 'Identidade', description: 'Como seus clientes vão ver o seu negócio no app Zimbo.' },
  { title: 'Endereço e contato', description: 'Aparece no cupom e na tela de pagamento do cliente.' },
  { title: 'Revisão e salvar', description: 'Confira os dados do negócio antes de salvar.' },
] as const;

const primaryButton = 'cursor-pointer rounded-xl bg-[#0806FF] px-5 py-3 text-base font-semibold text-white hover:bg-[#0000AD] disabled:cursor-not-allowed disabled:bg-[#D9D8EE]';
const secondaryButton = 'cursor-pointer rounded-xl border border-[#CECEEC] bg-white px-5 py-3 font-semibold text-[#0806FF]';

function SettingsForm({ userId }: { userId: string }) {
  const [form, setForm] = useState(() =>
    getCompletedBusinessProfile(userId) ?? getBusinessOnboarding(userId) ?? emptyBusinessOnboarding,
  );
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [saveError, setSaveError] = useState(false);
  const identity = identitySchema.safeParse(form);
  const address = addressSchema.safeParse(form);
  const errors: Partial<Record<Field, string>> = {};

  for (const result of [identity, address]) {
    if (!result.success) {
      for (const issue of result.error.issues) {
        const field = issue.path[0] as Field;
        errors[field] ??= issue.message;
      }
    }
  }

  function update(name: Field, value: string) {
    if (name === 'phone') value = formatPhone(value);
    if (isBrazil(form.country)) {
      if (name === 'zipCode') value = formatZipCode(value);
      if (name === 'state') value = value.replace(/[^a-z]/gi, '').slice(0, 2).toUpperCase();
    }

    setForm(current => ({ ...current, [name]: value }));
    setSaveError(false);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 1) {
      if (identity.success) setStep(2);
      return;
    }
    if (step === 2) {
      if (address.success) setStep(3);
      return;
    }
    if (!identity.success || !address.success) return;

    if (saveBusinessProfile(userId, { ...identity.data, ...address.data })) {
      router.replace('/dashboard/pos');
    } else {
      setSaveError(true);
    }
  }

  function renderField(field: FieldConfig) {
    const { name, label, required, placeholder, wide, type, inputMode } = field;
    const error = touched[name] ? errors[name] : undefined;
    const helpId = name === 'currency' ? 'currency-help' : undefined;
    const props = {
      id: name,
      name,
      value: form[name] ?? '',
      required,
      className: inputClass + (name === 'currency' ? ' h-[46px]' : ' h-[50px]'),
      onBlur: () => setTouched(current => ({ ...current, [name]: true })),
      'aria-invalid': !!error,
      'aria-describedby': error ? name + '-error' : helpId,
    };

    return (
      <div key={name} className={wide ? 'sm:col-span-2' : undefined}>
        <label htmlFor={name} className="text-sm font-medium">
          {label}{required && ' *'}
        </label>
        {name === 'currency' ? (
          <select {...props} onChange={event => update(name, event.target.value)}>
            {!Object.hasOwn(currencies, form.currency) && (
              <option value={form.currency}>{form.currency || 'Selecione uma moeda'}</option>
            )}
            {Object.entries(currencies).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        ) : (
          <input
            {...props}
            type={type ?? 'text'}
            inputMode={inputMode}
            placeholder={placeholder}
            onChange={event => update(name, event.target.value)}
          />
        )}
        {error && <p id={name + '-error'} className="mt-2 text-sm text-red-700">{error}</p>}
        {helpId && <p id={helpId} className="mt-2 text-sm text-[#646493]">Define como os preços aparecem no PDV.</p>}
      </div>
    );
  }

  const { title, description } = steps[step - 1];
  const validStep = step === 1 ? identity.success : step === 2 ? address.success : identity.success && address.success;

  return (
    <form noValidate onSubmit={submit} className="space-y-8">
      <div
        role="progressbar"
        aria-label="Etapas da configuração"
        aria-valuemin={0}
        aria-valuemax={3}
        aria-valuenow={step}
        className="flex gap-2"
      >
        {[1, 2, 3].map(number => (
          <span key={number} className={`h-1.5 flex-1 rounded-full ${number <= step ? 'bg-[#0806FF]' : 'bg-[#D9D8EE]'}`} />
        ))}
      </div>
      <header>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Passo {step} de 3 — {title}</h1>
        <p className="mt-1 text-base text-[#646493]">{description}</p>
      </header>

      {step === 1 && (
        <div>
          <LogoUploader highlighted value={form.logoUrl ?? ''} onChange={value => update('logoUrl', value)} />
          <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2">{identityFields.map(renderField)}</div>
        </div>
      )}
      {step === 2 && (
        <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2">{addressFields.map(renderField)}</div>
      )}
      {step === 3 && (
        <div className="space-y-5">
          {form.logoUrl && /^data:image\/(png|jpeg|webp);base64,/.test(form.logoUrl) && (
            <Image src={form.logoUrl} alt={`Logo de ${form.businessName}`} width={72} height={72} unoptimized className="rounded-xl object-contain" />
          )}
          {([1, 2] as const).map(number => (
            <section key={number} className="rounded-xl border border-[#CECEEC] bg-white p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-semibold">{steps[number - 1].title}</h2>
                <button type="button" onClick={() => setStep(number)} aria-label={`Corrigir ${steps[number - 1].title.toLowerCase()}`} className={secondaryButton}>
                  Corrigir
                </button>
              </div>
              <dl className="grid gap-4 sm:grid-cols-2">
                {(number === 1 ? identityFields : addressFields).map(({ name, label }) => (
                  <div key={name} className="min-w-0">
                    <dt className="text-sm text-[#646493]">{label}</dt>
                    <dd className="mt-1 break-words">{name === 'currency' ? currencies[form.currency as keyof typeof currencies] ?? form.currency : form[name]?.trim() || 'Não informado'}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      )}
      {saveError && step === 3 && (
        <p role="alert" className="text-red-700">Não foi possível salvar as configurações no navegador. Tente novamente.</p>
      )}
      <div className="flex flex-wrap justify-end gap-3">
        {step > 1 && (
          <button type="button" onClick={() => setStep(step === 3 ? 2 : 1)} className={`mr-auto ${secondaryButton}`}>
            Voltar
          </button>
        )}
        <button type="submit" disabled={!validStep} className={primaryButton}>
          {step === 3 ? 'Salvar e ir para o PDV' : 'Continuar'}
        </button>
      </div>
    </form>
  );
}

export default function SettingsPage() {
  const { user } = usePrivy();

  return (
    <main className="min-w-0 flex-1 bg-[#F4F3FF] px-5 py-8 text-[#10104A] sm:px-8 lg:pt-[72px]">
      <div className="mx-auto max-w-[608px]">
        <header className="mb-6 text-sm leading-5">
          <Link href="/dashboard/pos" className="text-sm font-semibold text-[#0806FF] hover:underline">
            Voltar ao PDV
          </Link>
        </header>
        {user?.id ? <SettingsForm key={user.id} userId={user.id} /> : <p role="status">Carregando configurações...</p>}
      </div>
    </main>
  );
}
