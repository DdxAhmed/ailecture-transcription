import type { KeyStorageScope } from '../types';

/**
 * BYOK API Key Storage supporting both localStorage (persistent) and sessionStorage (tab-only).
 * Never logs, transmits to third parties, or embeds developer keys.
 */

export type KeyProvider = 'groq' | 'xai';

export const GROQ_KEY_STORAGE_NAME = 'tafreegh_groq_api_key_v1';
export const XAI_KEY_STORAGE_NAME = 'tafreegh_xai_api_key_v1';
export const KEY_SCOPE_STORAGE_NAME = 'tafreegh_key_storage_scope_v1';

const KEY_NAMES: Record<KeyProvider, string> = {
  groq: GROQ_KEY_STORAGE_NAME,
  xai: XAI_KEY_STORAGE_NAME,
};

export function sanitizeProviderApiKey(rawKey: string): string {
  return rawKey.trim().replace(/^["']+|["']+$/g, '').replace(/\s+/g, '');
}

export function getStoredKeyScope(): KeyStorageScope {
  try {
    if (typeof localStorage === 'undefined') return 'local';
    return localStorage.getItem(KEY_SCOPE_STORAGE_NAME) === 'session' ? 'session' : 'local';
  } catch {
    return 'local';
  }
}

export function setStoredKeyScope(scope: KeyStorageScope): void {
  try {
    if (typeof localStorage === 'undefined' || typeof sessionStorage === 'undefined') return;
    localStorage.setItem(KEY_SCOPE_STORAGE_NAME, scope);

    // Migrate any currently stored keys into the chosen storage scope cleanly
    for (const provider of ['groq', 'xai'] as const) {
      const storageKey = KEY_NAMES[provider];
      const existing =
        sessionStorage.getItem(storageKey) || localStorage.getItem(storageKey) || '';
      localStorage.removeItem(storageKey);
      sessionStorage.removeItem(storageKey);
      if (existing) {
        const target = scope === 'session' ? sessionStorage : localStorage;
        target.setItem(storageKey, existing);
      }
    }
  } catch {
    // ignore private-mode storage restrictions
  }
}

export function getProviderApiKey(provider: KeyProvider): string {
  const storageKey = KEY_NAMES[provider];
  try {
    const fromSession =
      typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(storageKey) : null;
    if (fromSession) return sanitizeProviderApiKey(fromSession);

    const fromLocal =
      typeof localStorage !== 'undefined' ? localStorage.getItem(storageKey) : null;
    if (fromLocal) return sanitizeProviderApiKey(fromLocal);

    return '';
  } catch {
    return '';
  }
}

export function saveProviderApiKey(
  provider: KeyProvider,
  rawKey: string,
  scope: KeyStorageScope = getStoredKeyScope()
): string {
  const cleaned = sanitizeProviderApiKey(rawKey);
  const storageKey = KEY_NAMES[provider];
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(storageKey);
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(storageKey);

    if (cleaned) {
      const target =
        scope === 'session'
          ? typeof sessionStorage !== 'undefined'
            ? sessionStorage
            : undefined
          : typeof localStorage !== 'undefined'
          ? localStorage
          : undefined;
      target?.setItem(storageKey, cleaned);
    }
  } catch {
    // ignore quota/private-mode errors
  }
  return cleaned;
}

export function deleteProviderApiKey(provider: KeyProvider): void {
  const storageKey = KEY_NAMES[provider];
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(storageKey);
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(storageKey);
  } catch {
    // ignore
  }
}

export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 10) return '••••••••';
  return `${trimmed.slice(0, 4)}••••••••••••${trimmed.slice(-4)}`;
}

/**
 * Redacts any API-key-shaped tokens (gsk_*, xai-*, sk-*, Bearer tokens) from error/debug output
 * so keys are NEVER exposed in console logs or technical error details.
 */
export function redactSecrets(input: string, knownKeys: string[] = []): string {
  if (!input) return '';
  let result = input;
  for (const k of knownKeys) {
    const trimmed = k.trim();
    if (trimmed.length >= 6) {
      result = result.split(trimmed).join('[REDACTED_KEY]');
    }
  }
  result = result.replace(/\b(gsk_|xai-|sk-)[A-Za-z0-9_-]{8,}\b/g, '$1[REDACTED]');
  result = result.replace(/Bearer\s+[A-Za-z0-9._-]{8,}/gi, 'Bearer [REDACTED]');
  return result;
}
