'use client';

import { usePrivy } from '@privy-io/react-auth';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function HomePage() {
  const { ready, authenticated } = usePrivy();
  const router = useRouter();

  useEffect(() => {
    if (ready && !authenticated) {
      router.replace('/');
    }
  }, [ready, authenticated, router]);

  if (!ready || !authenticated) {
    return null;
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-white">
      <h1 className="text-xl font-medium text-gray-900">
        Acesso realizado com sucesso!
      </h1>
    </main>
  );
}