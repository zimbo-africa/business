import type { ReactNode } from 'react';
export default function StepFrame({ step, title, description, children }: { step: number; title: string; description: string; children: ReactNode }) {
  return <main className="min-h-screen bg-[#F4F3FF] px-5 py-6 sm:px-8 sm:py-10">
    <div className="mx-auto max-w-2xl">
      <div className="mb-7 flex gap-1.5" aria-label={`Passo ${step} de 3`}>
        {[1,2,3].map(n => <div key={n} className={`h-1.5 flex-1 rounded-full ${n <= step ? 'bg-[#0806FF]' : 'bg-[#D9D8EE]'}`} />)}
      </div>
      <header className="mb-6"><h1 className="text-xl font-bold tracking-tight text-[#10104A]">Passo {step} de 3 — {title}</h1><p className="mt-1 text-sm text-[#7777A6]">{description}</p></header>
      {children}
    </div>
  </main>;
}
