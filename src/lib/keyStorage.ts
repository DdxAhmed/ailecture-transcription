import type { KeyStorageScope } from '../types';

/**
 * Client-Side BYOK Key Manager for Groq API Keys.
 * Supports:
 * - 'local': persistent across browser restarts (localStorage)
 * - 'session': cleared automatically as soon as the browser tab closes (sessionStorage)
 *
 * Security invariants:
 * - Never logged to console or error stack traces.
 * - Never included in exported transcripts or JSON history backups.
 */

export const GROQ_API_KEY_STORAGE_KEY = 'tafreegh_groq_api_key_v1';
export const KEY_STORAGE_SCOPE_KEY = 'tafreegh_key_storage_scope_v1';

export function sanitizeGroqApiKey(raw: string): string {
  return raw.replace(/[\s\u200B-\u200D\uFEFF\u200E\u200F]+/g, '').trim();
}

export function getStoredKeyScope(): KeyStorageScope {
  try {
    if (typeof localStorage !== 'undefined') {
      const val = localStorage.getItem(KEY_STORAGE_SCOPE_KEY);
      if (val === 'session') return 'session';
    }
  } catch {
    // ignore
  }
  return 'local';
}

export function setStoredKeyScope(scope: KeyStorageScope): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(KEY_STORAGE_SCOPE_KEY, scope);
    }
    const currentVal = getGroqApiKey();
    deleteGroqApiKey();
    if (currentVal) {
      saveGroqApiKey(currentVal, scope);
    }
  } catch {
    // ignore
  }
}

export function getGroqApiKey(): string {
  try {
    if (typeof sessionStorage !== 'undefined') {
      const sessionVal = sessionStorage.getItem(GROQ_API_KEY_STORAGE_KEY);
      if (sessionVal) return sanitizeGroqApiKey(sessionVal);
    }
    if (typeof localStorage !== 'undefined') {
      const localVal = localStorage.getItem(GROQ_API_KEY_STORAGE_KEY);
      if (localVal) return sanitizeGroqApiKey(localVal);
    }
    return '';
  } catch {
    return '';
  }
}

export function saveGroqApiKey(rawKey: string, scope?: KeyStorageScope): string {
  const cleaned = sanitizeGroqApiKey(rawKey);
  const targetScope = scope ?? getStoredKeyScope();

  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(GROQ_API_KEY_STORAGE_KEY);
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(GROQ_API_KEY_STORAGE_KEY);
    }

    if (cleaned) {
      if (targetScope === 'session' && typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(GROQ_API_KEY_STORAGE_KEY, cleaned);
      } else if (typeof localStorage !== 'undefined') {
        localStorage.setItem(GROQ_API_KEY_STORAGE_KEY, cleaned);
      }
    }
  } catch {
    // ignore storage errors in private mode
  }
  return cleaned;
}

export function deleteGroqApiKey(): void {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(GROQ_API_KEY_STORAGE_KEY);
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(GROQ_API_KEY_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function maskGroqApiKey(key: string): string {
  const cleaned = sanitizeGroqApiKey(key);
  if (!cleaned) return '';
  if (cleaned.length <= 10) return '••••••••';
  return `${cleaned.slice(0, 4)}••••••••••••${cleaned.slice(-4)}`;
}

/** Alias kept for UI callers */
export const maskApiKey = maskGroqApiKey;

/**
 * Redact any API key patterns (gsk_..., Bearer tokens) from error messages, logs, or technical details.
 */
export function redactSecrets(input: string): string {
  if (!input) return '';
  let scrubbed = input
    .replace(/\bgsk_[A-Za-z0-9_-]{8,}\b/g, 'gsk_[REDACTED]')
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]{8,}/gi, '$1[REDACTED]');

  const activeGroq = getGroqApiKey();
  if (activeGroq && activeGroq.length >= 8) {
    scrubbed = scrubbed.split(activeGroq).join('[REDACTED_KEY]');
  }
  return scrubbed;
}
