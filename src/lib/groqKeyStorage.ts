import {
  deleteProviderApiKey,
  getProviderApiKey,
  GROQ_KEY_STORAGE_NAME,
  maskApiKey,
  saveProviderApiKey,
} from './keyStorage';

export const GROQ_API_KEY_STORAGE_KEY = GROQ_KEY_STORAGE_NAME;

export function getStoredGroqApiKey(): string {
  return getProviderApiKey('groq');
}

export function saveGroqApiKey(rawKey: string): string {
  return saveProviderApiKey('groq', rawKey);
}

export function deleteGroqApiKey(): void {
  deleteProviderApiKey('groq');
}

export function maskGroqApiKey(key: string): string {
  return maskApiKey(key);
}
