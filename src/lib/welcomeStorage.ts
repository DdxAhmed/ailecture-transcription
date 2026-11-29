/**
 * Persists whether the user has already seen/dismissed the first-visit developer welcome modal.
 */

export const WELCOME_SEEN_STORAGE_KEY = 'tafreegh_welcome_seen_v1';

export function hasSeenWelcomeModal(storage: Pick<Storage, 'getItem'> | undefined = getSafeStorage()): boolean {
  try {
    if (!storage) return false;
    return storage.getItem(WELCOME_SEEN_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markWelcomeModalSeen(storage: Pick<Storage, 'setItem'> | undefined = getSafeStorage()): void {
  try {
    storage?.setItem(WELCOME_SEEN_STORAGE_KEY, '1');
  } catch {
    // Ignore private browsing / storage errors; never block access
  }
}

function getSafeStorage(): Storage | undefined {
  return typeof localStorage !== 'undefined' ? localStorage : undefined;
}
