'use client';

import { usePrivy } from '@privy-io/react-auth';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import ProtectedRoute from '@/navigation/ProtectedRoute';

export default function PageOnboarding() {
  const { ready, authenticated } = usePrivy();
  const router = useRouter();

  useEffect(() => {
    if (ready && !authenticated) {
      router.replace('/');
    }
  }, [ready, authenticated, router]);

  if (!ready || !authenticated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f8fafc]">
        <p className="text-sm text-gray-500">Carregando...</p>
      </main>
    );
  }

  return (
    <ProtectedRoute access="authenticated">
      <main className="flex min-h-screen items-center justify-center bg-white">
        <h1 className="text-xl font-medium text-gray-900">
          Acesso realizado com sucesso!
        </h1>
      </main>
    </ProtectedRoute>
  );
}
