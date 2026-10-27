import {
  businessOnboardingSchema,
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

  const result = businessOnboardingSchema.safeParse(data);

  if (!result.success) {
    return false;
  }

  // O cadastro é válido, mas ainda precisamos
  // persistir ou enviar os dados definitivos.
  return true;
}

export function clearBusinessOnboarding(
  privyUserId: string,
): boolean {
  if (!privyUserId) {
    return false;
  }

  return removeStorageItem(getStorageKey(privyUserId));
}