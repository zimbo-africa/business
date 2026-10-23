'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { usePrivy } from '@privy-io/react-auth';

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const {
    ready,
    authenticated,
  } = usePrivy();

  const router = useRouter();

  useEffect(() => {
    if (ready && !authenticated) {
      router.replace('/');
    }
  }, [ready, authenticated, router]);

  if (!ready || !authenticated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f8fafc]">
        <p className="text-sm text-gray-500">
          Verificando autenticação...
        </p>
      </main>
    );
  }

  return <>{children}</>;
}