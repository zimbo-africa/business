import {
  businessOnboardingSchema,
  addressSchema,
  businessOnboardingDraftSchema,
  emptyBusinessOnboarding,
  type BusinessOnboarding,
} from '@/schemas/business-onboarding.schema';

import {
  getStorageItem,
  setStorageItem,
  removeStorageItem,
} from '@/lib/storage';

const STORAGE_PREFIX = 'zimbo:business-onboarding';

function getStorageKey(privyUserId: string): string {
  return `${STORAGE_PREFIX}:${privyUserId}`;
}

export function getBusinessOnboarding(
  privyUserId: string,
): BusinessOnboarding | null {
  if (!privyUserId) {
    return null;
  }

  const storedData = getStorageItem<unknown>(
    getStorageKey(privyUserId),
    null,
  );

  if (storedData === null) {
    return null;
  }

  const result =
    businessOnboardingDraftSchema.safeParse(storedData);

  if (!result.success) {
    console.error(
    'Erro ao validar os dados do onboarding:',
    result.error.issues,
  );
  return null;
  }

  return {
    ...emptyBusinessOnboarding,
    ...result.data,
  };
}

export function saveBusinessOnboarding(
  privyUserId: string,
  data: Partial<BusinessOnboarding>,
): boolean {
  if (!privyUserId) {
    return false;
  }

  const result =
    businessOnboardingDraftSchema.safeParse(data);

  if (!result.success) {
    return false;
  }

  const currentData =
    getBusinessOnboarding(privyUserId) ??
    emptyBusinessOnboarding;

  const updatedData = {
    ...currentData,
    ...result.data,
  };

  return setStorageItem(
    getStorageKey(privyUserId),
    updatedData,
  );
}

export function completeBusinessOnboarding(
  privyUserId: string,
): boolean {
  if (!privyUserId) {
    return false;
  }

  const data = getBusinessOnboarding(privyUserId);

  if (!data) {
    return false;
  }

  return saveBusinessProfile(privyUserId, data);
}

export function saveBusinessProfile(
  privyUserId: string,
  data: BusinessOnboarding,
): boolean {
  if (!privyUserId) return false;

  const result = businessOnboardingSchema.safeParse(data);

  if (!result.success) {
    return false;
  }

  if (!addressSchema.safeParse(result.data).success) return false;

  return setStorageItem(`${STORAGE_PREFIX}:profile:${privyUserId}`, result.data);
}

export function clearBusinessOnboarding(
  privyUserId: string,
): boolean {
  if (!privyUserId) {
    return false;
  }

  return removeStorageItem(getStorageKey(privyUserId));
}

export function getCompletedBusinessProfile(privyUserId: string): BusinessOnboarding | null {
  if (!privyUserId) return null;
  const stored = getStorageItem<unknown>(`${STORAGE_PREFIX}:profile:${privyUserId}`, null);
  const result = businessOnboardingSchema.safeParse(stored);
  return result.success && addressSchema.safeParse(result.data).success ? result.data : null;
}
