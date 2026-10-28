'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { usePrivy } from '@privy-io/react-auth';

import {
  businessOnboardingSchema,
  emptyBusinessOnboarding,
  type BusinessOnboarding,
} from '@/schemas/business-onboarding.schema';

import {
  getBusinessOnboarding,
  saveBusinessOnboarding,
} from '@/store/business-onboarding.store';

import LogoUploader from './LogoUploader';
import FormFieldError from './FormFieldError';

const identitySchema = businessOnboardingSchema.pick({
  logoUrl: true,
  businessName: true,
  legalName: true,
  cnpj: true,
  category: true,
  currency: true,
});

const categories = [
  'Restaurante e padaria',
  'Mercado e mercearia',
  'Moda e acessórios',
  'Beleza e cuidados pessoais',
  'Eletrônicos',
  'Casa e decoração',
  'Serviços',
  'Outros',
];

const currencies = [
  { value: 'BRL', label: 'Real brasileiro (BRL)' },
  { value: 'USD', label: 'Dólar americano (USD)' },
  { value: 'EUR', label: 'Euro (EUR)' },
];

type IdentityErrors = Partial<
  Record<keyof typeof identitySchema.shape, string>
>;

const inputClass =
  'mt-1.5 w-full rounded-lg border border-[#CECEEC] bg-white px-3 py-3 text-sm text-[#10104A] outline-none transition focus:border-[#0806FF] focus:ring-2 focus:ring-[#0806FF]/10';

const labelClass = 'text-xs font-medium text-[#10104A]';

type IdentityFormContentProps = {
  userId: string;
  initialData: BusinessOnboarding;
};

function IdentityFormContent({
  userId,
  initialData,
}: IdentityFormContentProps) {
  const router = useRouter();

  // O estado já começa com os dados recuperados.
  // Não precisamos chamar setForm dentro de um useEffect.
  const [form, setForm] = useState<BusinessOnboarding>(
    initialData,
  );

  const [errors, setErrors] = useState<IdentityErrors>({});
  const [storageError, setStorageError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Salva automaticamente as alterações no rascunho.
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const saved = saveBusinessOnboarding(userId, form);

      setStorageError(!saved);
    }, 400);

    return () => window.clearTimeout(timeout);
  }, [form, userId]);

  function updateField<K extends keyof BusinessOnboarding>(
    field: K,
    value: BusinessOnboarding[K],
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));

    setErrors((current) => ({
      ...current,
      [field]: undefined,
    }));
  }

  function handleSubmit(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    const result = identitySchema.safeParse({
      logoUrl: form.logoUrl ?? '',
      businessName: form.businessName,
      legalName: form.legalName ?? '',
      cnpj: form.cnpj ?? '',
      category: form.category ?? '',
      currency: form.currency,
    });

    if (!result.success) {
      const nextErrors: IdentityErrors = {};

      for (const issue of result.error.issues) {
        const field =
          issue.path[0] as keyof IdentityErrors;

        nextErrors[field] = issue.message;
      }

      setErrors(nextErrors);
      return;
    }

    setIsSaving(true);

    const saved = saveBusinessOnboarding(userId, form);

    setIsSaving(false);

    if (!saved) {
      setStorageError(true);
      return;
    }

    setStorageError(false);

    // Substitua pela rota real do segundo passo.
    router.push('/onboarding/address');
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <LogoUploader
        value={form.logoUrl ?? ''}
        onChange={(value) => updateField('logoUrl', value)}
      />

      <div className="mb-5">
        <label htmlFor="businessName" className={labelClass}>
          Nome do negócio{' '}
          <span className="text-[#0806FF]">*</span>
        </label>

        <input
          id="businessName"
          name="businessName"
          value={form.businessName}
          onChange={(event) =>
            updateField('businessName', event.target.value)
          }
          placeholder="Ex.: Padaria Estrela"
          className={inputClass}
          aria-invalid={!!errors.businessName}
          aria-describedby={
            errors.businessName
              ? 'businessName-error'
              : undefined
          }
        />

        {errors.businessName && (
          <div id="businessName-error">
            <FormFieldError message={errors.businessName} />
          </div>
        )}
      </div>

      <div className="mb-5">
        <label htmlFor="legalName" className={labelClass}>
          Razão social
        </label>

        <input
          id="legalName"
          name="legalName"
          value={form.legalName ?? ''}
          onChange={(event) =>
            updateField('legalName', event.target.value)
          }
          placeholder="Ex.: Estrela Alimentos LTDA"
          className={inputClass}
        />
      </div>

      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="cnpj" className={labelClass}>
            Documento (CNPJ)
          </label>

          <input
            id="cnpj"
            name="cnpj"
            inputMode="numeric"
            value={form.cnpj ?? ''}
            onChange={(event) =>
              updateField('cnpj', event.target.value)
            }
            placeholder="00.000.000/0000-00"
            className={inputClass}
            aria-invalid={!!errors.cnpj}
            aria-describedby={
              errors.cnpj ? 'cnpj-error' : undefined
            }
          />

          {errors.cnpj && (
            <div id="cnpj-error">
              <FormFieldError message={errors.cnpj} />
            </div>
          )}
        </div>

        <div>
          <label htmlFor="category" className={labelClass}>
            Categoria
          </label>

          <select
            id="category"
            name="category"
            value={form.category ?? ''}
            onChange={(event) =>
              updateField('category', event.target.value)
            }
            className={inputClass}
          >
            <option value="">Selecione uma categoria</option>

            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mb-6">
        <label htmlFor="currency" className={labelClass}>
          Moeda da loja{' '}
          <span className="text-[#0806FF]">*</span>
        </label>

        <select
          id="currency"
          name="currency"
          value={form.currency}
          onChange={(event) =>
            updateField('currency', event.target.value)
          }
          className={inputClass}
          aria-invalid={!!errors.currency}
          aria-describedby={
            errors.currency ? 'currency-error' : undefined
          }
        >
          {currencies.map((currency) => (
            <option
              key={currency.value}
              value={currency.value}
            >
              {currency.label}
            </option>
          ))}
        </select>

        {errors.currency && (
          <div id="currency-error">
            <FormFieldError message={errors.currency} />
          </div>
        )}

        <p className="mt-2 text-xs text-[#7777A6]">
          Define como os preços aparecem no PDV.
        </p>
      </div>

      {storageError && (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-red-50 p-3 text-xs text-red-700"
        >
          Não foi possível salvar o rascunho. Verifique o
          armazenamento do navegador.
        </p>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isSaving}
          className="cursor-pointer rounded-xl bg-[#0806FF] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0000AD] active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSaving ? 'Salvando...' : 'Continuar'}
        </button>
      </div>
    </form>
  );
}

export default function IdentityForm() {
  const router = useRouter();
  const { ready, authenticated, user, logout } = usePrivy();

  const userId = user?.id;

  useEffect(() => {
    if (ready && !authenticated) {
      router.replace('/');
    }
  }, [ready, authenticated, router]);

  if (!ready || !authenticated || !userId) {
    return (
      <p className="py-10 text-center text-sm text-[#7777A6]">
        Carregando onboarding...
      </p>
    );
  }

  return (
    <main>
        <IdentityFormContent
        key={userId}
        userId={userId}
        initialData={
            getBusinessOnboarding(userId) ?? {
            ...emptyBusinessOnboarding,
            }
        }
        />

        <button 
            onClick={logout} 
            className='cursor-pointer rounded-lg bg-[#0806FF] px-5 py-3 font-medium text-white transition hover:bg-[#0000ad] active:scale-95'
            >
            Logout
        </button>
    </main>

    
  );
}