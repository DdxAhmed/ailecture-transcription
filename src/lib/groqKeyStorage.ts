/**
 * تخزين مفتاح Groq محلياً في localStorage فقط على جهاز المستخدم.
 * لا يُضمَّن أي مفتاح في الشيفرة المصدرية أو المستودع إطلاقاً.
 */

export const GROQ_API_KEY_STORAGE_KEY = 'tafreegh_groq_api_key_v1';

export function getStoredGroqApiKey(): string {
  try {
    if (typeof localStorage === 'undefined') return '';
    return (localStorage.getItem(GROQ_API_KEY_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function saveGroqApiKey(rawKey: string): string {
  // Strip accidental surrounding quotes, whitespace, or stray newlines when pasting
  const cleaned = rawKey.trim().replace(/^["']+|["']+$/g, '').replace(/\s+/g, '');
  try {
    if (typeof localStorage !== 'undefined') {
      if (cleaned) {
        localStorage.setItem(GROQ_API_KEY_STORAGE_KEY, cleaned);
      } else {
        localStorage.removeItem(GROQ_API_KEY_STORAGE_KEY);
      }
    }
  } catch {
    // تجاهل أخطاء التصفح الخاص إن وجدت
  }
  return cleaned;
}

export function deleteGroqApiKey(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(GROQ_API_KEY_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function maskGroqApiKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 10) return '••••••••';
  return `${trimmed.slice(0, 4)}••••••••••••${trimmed.slice(-4)}`;
}
