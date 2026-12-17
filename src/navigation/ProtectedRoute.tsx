'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { usePrivy } from '@privy-io/react-auth';

type ProtectedRouteProps = {
  children: React.ReactNode;
  access: 'authenticated' | 'profile';
};

export default function ProtectedRoute({
  children,
  access,
}: ProtectedRouteProps) {
  const router = useRouter();

  const {
    ready,
    authenticated,
  } = usePrivy();

  // Simulação temporária.
  const hasProfile = false;

  useEffect(() => {
    if (!ready) return;

    if (!authenticated) {
      router.replace('/');
      return;
    }

    if (access === 'profile' && !hasProfile) {
      router.replace('/onboarding');
      return;
    }

    if (access === 'authenticated' && hasProfile) {
      router.replace('/pdv');
    }
  }, [ready, authenticated, hasProfile, access, router]);

  if (!ready || !authenticated) {
    return null;
  }

  if (access === 'profile' && !hasProfile) {
    return null;
  }

  if (access === 'authenticated' && hasProfile) {
    return null;
  }

  return <>{children}</>;
}
