'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { usePrivy } from '@privy-io/react-auth';
import {
  emptyBusinessOnboarding,
  type BusinessOnboarding,
} from '@/schemas/business-onboarding.schema';
import {
  getBusinessOnboarding,
  saveBusinessOnboarding,
} from '@/store/business-onboarding.store';

const fields: {
  name: keyof BusinessOnboarding;
  label: string;
  type?: string;
  section: string;
}[] = [
  { name: 'businessName', label: 'Nome do negócio', section: 'Identificação' },
  { name: 'legalName', label: 'Razão social', section: 'Identificação' },
  { name: 'cnpj', label: 'CNPJ', section: 'Identificação' },
  { name: 'category', label: 'Categoria', section: 'Identificação' },
  { name: 'currency', label: 'Moeda', section: 'Identificação' },
  { name: 'zipCode', label: 'CEP', section: 'Endereço e contato' },
  { name: 'country', label: 'País', section: 'Endereço e contato' },
  { name: 'street', label: 'Rua', section: 'Endereço e contato' },
  { name: 'number', label: 'Número', section: 'Endereço e contato' },
  { name: 'complement', label: 'Complemento', section: 'Endereço e contato' },
  { name: 'neighborhood', label: 'Bairro', section: 'Endereço e contato' },
  { name: 'city', label: 'Cidade', section: 'Endereço e contato' },
  { name: 'state', label: 'Estado', section: 'Endereço e contato' },
  { name: 'phone', label: 'Telefone', type: 'tel', section: 'Endereço e contato' },
  { name: 'contactEmail', label: 'E-mail de contato', type: 'email', section: 'Endereço e contato' },
];

export default function SettingsPage() {
  const { user } = usePrivy();
  const [profile, setProfile] = useState<BusinessOnboarding>(emptyBusinessOnboarding);
  const [loaded, setLoaded] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user?.id) return;
    setProfile(getBusinessOnboarding(user.id) ?? emptyBusinessOnboarding);
    setLoaded(true);
  }, [user?.id]);

  function updateField(name: keyof BusinessOnboarding, value: string) {
    setProfile((current) => ({ ...current, [name]: value }));
    setMessage('');
    setError('');
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user?.id) {
      setError('Não foi possível identificar sua conta. Entre novamente e tente de novo.');
      return;
    }
    if (!saveBusinessOnboarding(user.id, profile)) {
      setError('Não foi possível salvar o perfil. Verifique o armazenamento do navegador e tente novamente.');
      return;
    }
    setMessage('Perfil atualizado com sucesso.');
    setError('');
  }

  if (!loaded) {
    return <main className="mx-auto max-w-4xl p-6 text-sm text-slate-500">Carregando perfil...</main>;
  }

  return (
    <main className="mx-auto max-w-4xl space-y-8 p-6 text-slate-900">
      <header>
        <p className="text-sm font-medium text-blue-700">Configurações</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Perfil do negócio</h1>
        <p className="mt-2 text-sm text-slate-600">
          Atualize os dados que identificam seu negócio e as informações de contato.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="space-y-8">
        {['Identificação', 'Endereço e contato'].map((section) => (
          <section key={section} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-5 text-lg font-semibold">{section}</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              {fields.filter((field) => field.section === section).map((field) => (
                <label key={field.name} className="grid gap-2 text-sm font-medium text-slate-700">
                  {field.label}
                  <input
                    type={field.type ?? 'text'}
                    value={String(profile[field.name] ?? '')}
                    onChange={(event) => updateField(field.name, event.target.value)}
                    className="h-10 rounded-lg border border-slate-300 bg-white px-3 font-normal text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                  />
                </label>
              ))}
            </div>
          </section>
        ))}

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="submit"
            className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-300"
          >
            Salvar alterações
          </button>
          {message && <p role="status" className="text-sm text-green-700">{message}</p>}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        </div>
      </form>
    </main>
  );
}
