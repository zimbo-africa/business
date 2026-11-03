'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { usePrivy } from '@privy-io/react-auth';
import { emptyBusinessOnboarding, type BusinessOnboarding } from '@/schemas/business-onboarding.schema';
import { getBusinessOnboarding } from '@/store/business-onboarding.store';

function Loaded({ userId, children }: { userId: string; children: (userId: string, data: BusinessOnboarding) => ReactNode }) {
  const [data, setData] = useState<BusinessOnboarding | null>(null);
  useEffect(() => {
    // Storage is read after hydration, never during server rendering.
    const timer = window.setTimeout(() => setData(getBusinessOnboarding(userId) ?? { ...emptyBusinessOnboarding }), 0);
    return () => window.clearTimeout(timer);
  }, [userId]);
  return data ? children(userId, data) : <p role="status">Carregando cadastro...</p>;
}
export default function OnboardingSession({ children }: { children: (userId: string, data: BusinessOnboarding) => ReactNode }) {
  const { ready, authenticated, user } = usePrivy();
  if (!ready || !authenticated || !user?.id) return <p role="status">Carregando cadastro...</p>;
  return <Loaded key={user.id} userId={user.id}>{children}</Loaded>;
}
