type StorageListener = (available: boolean) => void;

const listeners = new Set<StorageListener>();

let storageAvailable = true;

function notifyStorageStatus(available: boolean) {
  storageAvailable = available;

  listeners.forEach((listener) => {
    listener(available);
  });
}

export function subscribeStorageStatus(
  listener: StorageListener
) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function isStorageAvailable() {
  return storageAvailable;
}

export function getStorageItem<T>(
  key: string,
  defaultValue: T
): T {
  try {
    if (typeof window === 'undefined') {
      return defaultValue;
    }

    const value = window.localStorage.getItem(key);

    if (value === null) {
      return defaultValue;
    }

    notifyStorageStatus(true);

    return JSON.parse(value) as T;
  } catch {
    notifyStorageStatus(false);

    return defaultValue;
  }
}

export function setStorageItem<T>(
  key: string,
  value: T
): boolean {
  try {
    if (typeof window === 'undefined') {
      notifyStorageStatus(false);
      return false;
    }

    window.localStorage.setItem(
      key,
      JSON.stringify(value)
    );

    notifyStorageStatus(true);

    return true;
  } catch {
    notifyStorageStatus(false);

    return false;
  }
}

export function removeStorageItem(key: string): boolean {
  try {
    if (typeof window === 'undefined') {
      notifyStorageStatus(false);
      return false;
    }

    window.localStorage.removeItem(key);

    notifyStorageStatus(true);

    return true;
  } catch {
    notifyStorageStatus(false);

    return false;
  }
}