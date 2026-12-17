'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { usePrivy } from '@privy-io/react-auth';

export default function AppNavigation() {
  const router = useRouter();

  const {
    ready,
    authenticated,
  } = usePrivy();

  // Simulação: o usuário ainda não possui perfil.
  const hasProfile = false;

  useEffect(() => {
    if (!ready) return;

    if (!authenticated) {
      router.replace('/');
      return;
    }

    if (!hasProfile) {
      router.replace('/dashboard');
      return;
    }

    router.replace('/pdv');
  }, [ready, authenticated, hasProfile, router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8fafc]">
      <p className="text-sm text-gray-500">Verificando acesso...</p>
    </main>
  );
}
