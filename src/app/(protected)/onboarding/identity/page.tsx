import IdentityForm from './IdentityForm';

export default function OnboardingPage() {
  return (
    <main className="min-h-screen bg-[#F4F3FF] px-5 py-6 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-2xl">
        {/* Indicador de progresso */}
        <div
          className="mb-7 flex gap-1.5"
          aria-label="Passo 1 de 3"
        >
          <div className="h-1.5 flex-1 rounded-full bg-[#0806FF]" />
          <div className="h-1.5 flex-1 rounded-full bg-[#D9D8EE]" />
          <div className="h-1.5 flex-1 rounded-full bg-[#D9D8EE]" />
        </div>

        {/* Cabeçalho */}
        <header className="mb-6">
          <h1 className="text-xl font-bold tracking-tight text-[#10104A]">
            Passo 1 de 3 — Identidade
          </h1>

          <p className="mt-1 text-sm text-[#7777A6]">
            Como seus clientes vão ver o seu negócio no app Zimbo.
          </p>
        </header>

        {/* Formulário */}
        <IdentityForm />
      </div>
    </main>
  );
}