'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { usePrivy } from '@privy-io/react-auth';

export default function PageLoginPrivy() {
  const router = useRouter();
  const { ready, authenticated } = usePrivy();

  useEffect(() => {
    if (!ready) return;
    if (authenticated) {
      router.replace('/onboarding');
    } else {
      router.replace('/');
    }
  }, [ready, authenticated, router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8fafc]">
      <p className="text-sm text-gray-500">Carregando...</p>
    </main>
  );
}
