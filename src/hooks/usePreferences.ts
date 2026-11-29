import { useCallback, useEffect, useState } from 'react';
import type { UserPreferences } from '../types';

export const PREFERENCES_STORAGE_KEY = 'tafreegh_preferences_v1';

export const DEFAULT_PREFERENCES: UserPreferences = {
  uiLanguage: 'ar', // Arabic default UI
  theme: 'dark', // Dark-first premium SaaS default
  transcriptFontSize: 'md',
  includeTimestamps: true,
  defaultEngine: 'groq', // Fast mode (Groq) default
  defaultAudioLanguage: 'ar', // Arabic default audio language (never auto-detect by default)
  defaultOfflineModel: 'onnx-community/whisper-small', // whisper-small default for offline Arabic
};

function readStoredPreferences(): UserPreferences {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_PREFERENCES;
    const raw = localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      uiLanguage: parsed.uiLanguage === 'en' ? 'en' : 'ar',
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      transcriptFontSize:
        parsed.transcriptFontSize === 'sm' ||
        parsed.transcriptFontSize === 'md' ||
        parsed.transcriptFontSize === 'lg' ||
        parsed.transcriptFontSize === 'xl'
          ? parsed.transcriptFontSize
          : 'md',
      includeTimestamps:
        typeof parsed.includeTimestamps === 'boolean' ? parsed.includeTimestamps : true,
      defaultEngine: parsed.defaultEngine === 'offline' ? 'offline' : 'groq',
      defaultAudioLanguage:
        parsed.defaultAudioLanguage === 'en' || parsed.defaultAudioLanguage === 'auto'
          ? parsed.defaultAudioLanguage
          : 'ar',
      defaultOfflineModel:
        parsed.defaultOfflineModel === 'onnx-community/whisper-tiny' ||
        parsed.defaultOfflineModel === 'onnx-community/whisper-base' ||
        parsed.defaultOfflineModel === 'onnx-community/whisper-small'
          ? parsed.defaultOfflineModel
          : 'onnx-community/whisper-small',
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function usePreferences() {
  const [preferences, setPreferences] = useState<UserPreferences>(readStoredPreferences);

  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage write failures
      }
      return next;
    });
  }, []);

  // Synchronize HTML lang, dir, and theme data attribute on every change
  useEffect(() => {
    const html = document.documentElement;
    html.lang = preferences.uiLanguage;
    html.dir = preferences.uiLanguage === 'ar' ? 'rtl' : 'ltr';
    html.dataset.theme = preferences.theme;

    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute(
        'content',
        preferences.theme === 'dark' ? '#080B18' : '#F6F7FB'
      );
    }
  }, [preferences.theme, preferences.uiLanguage]);

  return {
    preferences,
    updatePreferences,
  };
}
