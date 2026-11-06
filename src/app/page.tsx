'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { usePrivy } from '@privy-io/react-auth';
import { getCompletedBusinessProfile } from '@/store/business-onboarding.store';
import AuthModal from '../components/AuthModal';

export default function Home() {
  const { ready, authenticated, user } = usePrivy();

  const router = useRouter();

  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    if (!ready || !authenticated) {
      return;
    }

    const hasProfile = user?.id ? !!getCompletedBusinessProfile(user.id) : false;

    if (hasProfile) {
      router.replace('/pdv');
    } else {
      router.replace('/onboarding/identity');
    }

  }, [ready, authenticated, router, user?.id]);

  if (!ready) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f8fafc]">
        <p className="text-sm text-gray-500">Carregando...</p>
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
            onClick={() =>  setAuthOpen(true)}
            className="w-full rounded-lg bg-[#0806FF] px-5 py-3 font-medium text-white transition hover:bg-[#0000ad] cursor-pointer"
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