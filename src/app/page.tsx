'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { usePrivy } from '@privy-io/react-auth';
import AuthModal from '@/components/AuthModal';

export default function HomePage() {
  const router = useRouter();
  const { ready, authenticated } = usePrivy();
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    if (ready && authenticated) {
      router.replace('/onboarding');
    }
  }, [ready, authenticated, router]);

  if (!ready) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f8fafc]">
        <p className="text-sm text-gray-500">Carregando...</p>
      </main>
    );
  }

  if (authenticated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f8fafc]">
        <p className="text-sm text-gray-500">Redirecionando...</p>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8fafc] px-6 text-gray-900">
      <div className="w-full max-w-md space-y-6 text-center">
        <h1 className="text-3xl font-bold">
          Bem-vindo!
        </h1>

        <p className="text-gray-500">
          Entre ou cadastre-se utilizando seu e-mail
        </p>

        <button
          type="button"
          onClick={() => setAuthOpen(true)}
          className="w-full cursor-pointer rounded-lg bg-[#0806FF] px-5 py-3 font-medium text-white transition hover:bg-[#0000ad]"
        >
          Entrar ou cadastrar-se
        </button>
      </div>

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
      />
    </main>
  );
}
