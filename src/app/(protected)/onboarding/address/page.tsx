'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, TextField, Label, Input, FieldError } from '@heroui/react';
import StepFrame from '@/components/onboarding/StepFrame';
import OnboardingSession from '@/components/onboarding/OnboardingSession';
import { addressSchema, identitySchema, type BusinessOnboarding } from '@/schemas/business-onboarding.schema';
import { saveBusinessOnboarding } from '@/store/business-onboarding.store';
import { formatPhone, formatZipCode, isBrazil } from '@/utils/contact';

type Field = keyof typeof addressSchema._input;
const fields: { key: Field; label: string; autoComplete: string; required?: boolean; type?: 'email' | 'tel'; placeholder?: string }[] = [
  { key:'zipCode', label:'CEP / Código postal', autoComplete:'postal-code', required:true, placeholder:'00000-000' },
  { key:'country', label:'País', autoComplete:'country-name', required:true },
  { key:'street', label:'Rua', autoComplete:'address-line1', required:true },
  { key:'number', label:'Número', autoComplete:'off', required:true, placeholder:'120 ou s/n' },
  { key:'complement', label:'Complemento', autoComplete:'address-line2' },
  { key:'neighborhood', label:'Bairro', autoComplete:'address-level3', required:true },
  { key:'city', label:'Cidade', autoComplete:'address-level2', required:true },
  { key:'state', label:'Estado / Província', autoComplete:'address-level1', required:true, placeholder:'MG' },
  { key:'phone', label:'Telefone com código do país', autoComplete:'tel', required:true, type:'tel', placeholder:'+55 31 99999-0000' },
  { key:'contactEmail', label:'E-mail de contato (opcional)', autoComplete:'email', type:'email', placeholder:'contato@negocio.com' },
];
function AddressForm({ userId, initialData }: { userId:string; initialData:BusinessOnboarding }) {
  const router = useRouter();
  const [form,setForm] = useState(initialData);
  const [touched,setTouched] = useState<Partial<Record<Field,boolean>>>({});
  const [storageError,setStorageError] = useState(false);
  const validIdentity = identitySchema.safeParse(initialData).success;
  useEffect(() => { if (!validIdentity) router.replace('/onboarding/identity'); }, [validIdentity,router]);
  const validation = addressSchema.safeParse(form);
  const errors: Partial<Record<Field,string>> = {};
  if (!validation.success) for (const issue of validation.error.issues) errors[issue.path[0] as Field] ??= issue.message;
  function persist(data: BusinessOnboarding) {
    const saved = saveBusinessOnboarding(userId,data);
    setStorageError(!saved);
    return saved;
  }
  function update(key:Field,value:string) {
    let nextValue = value;
    if (key === 'zipCode' && isBrazil(form.country)) nextValue = formatZipCode(value);
    if (key === 'phone') nextValue = formatPhone(value);
    if (key === 'state' && isBrazil(form.country)) nextValue = value.replace(/[^a-z]/gi,'').slice(0,2).toUpperCase();
    const next = { ...form,[key]:nextValue };
    setForm(next);
    persist(next);
  }
  function submit(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(Object.fromEntries(fields.map(f => [f.key,true])));
    if (!validation.success) return;
    if (persist({ ...form,...validation.data })) router.push('/onboarding/review');
  }
  if (!validIdentity) return <p role="status">Retornando ao primeiro passo...</p>;
  return <form onSubmit={submit} noValidate className="space-y-5">
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
      {fields.map(field => <TextField key={field.key} name={field.key} type={field.type ?? 'text'} value={form[field.key] ?? ''}
        onChange={value => update(field.key,value)} onBlur={() => setTouched(current => ({ ...current,[field.key]:true }))}
        isRequired={field.required} isInvalid={!!touched[field.key] && !!errors[field.key]} validationBehavior="aria"
        className={field.key === 'street' || field.key === 'contactEmail' ? 'sm:col-span-2' : ''}>
        <Label>{field.label}</Label>
        <Input autoComplete={field.autoComplete} placeholder={field.placeholder} maxLength={field.key === 'contactEmail' ? 254 : 200}
          className="w-full rounded-lg border border-[#CECEEC] bg-white px-3 py-3 text-sm text-[#10104A] focus:border-[#0806FF]" />
        <FieldError>{errors[field.key]}</FieldError>
      </TextField>)}
    </div>
    <p className="text-xs text-[#7777A6]">Use o código do país no telefone. Para o Brasil: +55 DDD número. O e-mail é opcional.</p>
    {storageError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Não foi possível salvar o rascunho. Libere o armazenamento do navegador e tente novamente.</p>}
    <div className="flex items-center justify-between gap-3">
      <Button type="button" variant="secondary" onPress={() => { if (persist(form)) router.push('/onboarding/identity'); }}>Voltar</Button>
      <Button type="submit" isDisabled={!validation.success} className="bg-[#0806FF] text-white">Continuar</Button>
    </div>
  </form>;
}
export default function AddressPage() {
  return <StepFrame step={2} title="Endereço e contato" description="Esses dados aparecem no comprovante e na tela de pagamento do cliente.">
    <OnboardingSession>{(userId,data) => <AddressForm key={userId} userId={userId} initialData={data} />}</OnboardingSession>
  </StepFrame>;
}
