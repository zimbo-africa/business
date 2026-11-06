'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Button } from '@heroui/react';
import StepFrame from '@/components/onboarding/StepFrame';
import OnboardingSession from '@/components/onboarding/OnboardingSession';
import { addressSchema, identitySchema, type BusinessOnboarding } from '@/schemas/business-onboarding.schema';
import { completeBusinessOnboarding } from '@/store/business-onboarding.store';

function Review({ userId, data }: { userId:string; data:BusinessOnboarding }) {
  const router = useRouter();
  const [error,setError] = useState(false);
  const [saving,setSaving] = useState(false);
  const identityValid = identitySchema.safeParse(data).success;
  const addressValid = addressSchema.safeParse(data).success;
  useEffect(() => {
    if (!identityValid) router.replace('/onboarding/identity');
    else if (!addressValid) router.replace('/onboarding/address');
  }, [identityValid,addressValid,router]);
  function save() {
    if (saving) return;
    setSaving(true);
    if (!completeBusinessOnboarding(userId)) {
      setError(true); setSaving(false); return;
    }
    router.replace('/pdv');
  }
  if (!identityValid || !addressValid) return <p role="status">Retornando para corrigir os dados...</p>;
  const sections = [
    { title:'Identidade do negócio', route:'/onboarding/identity', rows:[
      ['Nome do negócio',data.businessName], ['Razão social',data.legalName], ['CNPJ',data.cnpj], ['Categoria',data.category], ['Moeda',data.currency],
    ] },
    { title:'Endereço e contato', route:'/onboarding/address', rows:[
      ['País',data.country], ['CEP / Código postal',data.zipCode], ['Rua',data.street], ['Número',data.number], ['Complemento',data.complement],
      ['Bairro',data.neighborhood], ['Cidade',data.city], ['Estado / Província',data.state], ['Telefone',data.phone], ['E-mail',data.contactEmail],
    ] },
  ];
  const safeLogo = data.logoUrl && /^data:image\/(png|jpeg|webp);base64,/.test(data.logoUrl) ? data.logoUrl : null;
  return <div className="space-y-5">
    {safeLogo && <Image src={safeLogo} alt={`Logo de ${data.businessName}`} width={72} height={72} unoptimized className="rounded-xl object-contain" />}
    {sections.map(section => <section key={section.title} className="rounded-xl border border-[#D9D8EE] bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold text-[#10104A]">{section.title}</h2>
        <Button variant="secondary" onPress={() => router.push(section.route)} aria-label={`Corrigir ${section.title.toLowerCase()}`}>Corrigir</Button></div>
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">{section.rows.map(([label,value]) => <div key={label} className="min-w-0">
        <dt className="text-xs text-[#7777A6]">{label}</dt><dd className="mt-1 break-words text-sm text-[#10104A]">{value?.trim() || 'Não informado'}</dd>
      </div>)}</dl>
    </section>)}
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Não foi possível salvar o cadastro. Confira os dados e o armazenamento do navegador e tente novamente.</p>}
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Button variant="secondary" isDisabled={saving} onPress={() => router.push('/onboarding/address')}>Voltar</Button>
      <Button className="bg-[#0806FF] text-white" isDisabled={saving} onPress={save}>{saving ? 'Salvando...' : 'Salvar e ir para o PDV'}</Button>
    </div>
  </div>;
}
export default function ReviewPage() {
  return <StepFrame step={3} title="Revisão e salvar" description="Confira os dados do negócio. Você pode voltar para corrigir antes de salvar.">
    <OnboardingSession>{(userId,data) => <Review key={userId} userId={userId} data={data} />}</OnboardingSession>
  </StepFrame>;
}
