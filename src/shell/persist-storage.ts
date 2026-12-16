const ASKED_KEY = 'swk-persist-asked';

export type PersistResult = 'granted' | 'denied' | 'unsupported';

function alreadyAsked(): boolean {
  try {
    return localStorage.getItem(ASKED_KEY) === '1';
  } catch {
    return false;
  }
}

function markAsked(): void {
  try {
    localStorage.setItem(ASKED_KEY, '1');
  } catch {
    // Storage blocked: the request may repeat, which is harmless.
  }
}

/** Asks the browser to keep this site's data. Once per device, and it never throws. */
export async function requestPersistentStorage(): Promise<PersistResult> {
  const storage = typeof navigator === 'undefined' ? undefined : navigator.storage;
  if (!storage || typeof storage.persist !== 'function') return 'unsupported';
  if (alreadyAsked()) return 'denied';
  markAsked();
  try {
    return (await storage.persist()) ? 'granted' : 'denied';
  } catch {
    return 'denied';
  }
}
