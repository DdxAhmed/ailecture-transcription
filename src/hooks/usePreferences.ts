import { useCallback, useEffect, useState } from 'react';
import { TRANSLATIONS } from '../i18n/translations';
import { getStoredKeyScope, setStoredKeyScope } from '../lib/keyStorage';
import type { AppRoute, ThemeMode, UserPreferences } from '../types';

export const PREFERENCES_STORAGE_KEY = 'tafreegh_preferences_v1';

export const DEFAULT_PREFERENCES: UserPreferences = {
  uiLanguage: 'ar',
  theme: 'dark',
  transcriptFontSize: 'md',
  includeTimestamps: true,
  keyStorageScope: getStoredKeyScope(),
  defaultEngine: 'groq',
  defaultGroqModel: 'whisper-large-v3-turbo',
  defaultXaiModel: 'grok-voice-transcribe-2.0',
  defaultAudioLanguage: 'ar',
  defaultOfflineModel: 'onnx-community/whisper-small',
  normalizeLoudness: true,
  noiseReduction: false,
};

function readStoredPreferences(): UserPreferences {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_PREFERENCES;
    const raw = localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Omit<
      Partial<UserPreferences>,
      'defaultAudioLanguage'
    > & {
      defaultAudioLanguage?: string;
    };

    const rawLang = parsed.defaultAudioLanguage;
    const audioLang =
      rawLang === 'en' ? 'en' : rawLang === 'mixed' || rawLang === 'auto' ? 'mixed' : 'ar';

    return {
      uiLanguage: parsed.uiLanguage === 'en' ? 'en' : 'ar',
      theme:
        parsed.theme === 'light' || parsed.theme === 'auto' ? parsed.theme : 'dark',
      transcriptFontSize:
        parsed.transcriptFontSize === 'sm' ||
        parsed.transcriptFontSize === 'md' ||
        parsed.transcriptFontSize === 'lg' ||
        parsed.transcriptFontSize === 'xl'
          ? parsed.transcriptFontSize
          : 'md',
      includeTimestamps:
        typeof parsed.includeTimestamps === 'boolean' ? parsed.includeTimestamps : true,
      keyStorageScope:
        parsed.keyStorageScope === 'session' ? 'session' : getStoredKeyScope(),
      defaultEngine:
        parsed.defaultEngine === 'offline' || parsed.defaultEngine === 'xai'
          ? parsed.defaultEngine
          : 'groq',
      defaultGroqModel:
        parsed.defaultGroqModel === 'whisper-large-v3'
          ? 'whisper-large-v3'
          : 'whisper-large-v3-turbo',
      defaultXaiModel: 'grok-voice-transcribe-2.0',
      defaultAudioLanguage: audioLang,
      defaultOfflineModel:
        parsed.defaultOfflineModel === 'onnx-community/whisper-tiny' ||
        parsed.defaultOfflineModel === 'onnx-community/whisper-base' ||
        parsed.defaultOfflineModel === 'onnx-community/whisper-small'
          ? parsed.defaultOfflineModel
          : 'onnx-community/whisper-small',
      normalizeLoudness:
        typeof parsed.normalizeLoudness === 'boolean' ? parsed.normalizeLoudness : true,
      noiseReduction:
        typeof parsed.noiseReduction === 'boolean' ? parsed.noiseReduction : false,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function resolveEffectiveTheme(mode: ThemeMode): 'dark' | 'light' {
  if (mode === 'dark' || mode === 'light') return mode;
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  return 'dark';
}

export function usePreferences(activeRoute: AppRoute = 'home') {
  const [preferences, setPreferences] = useState<UserPreferences>(readStoredPreferences);
  const [resolvedTheme, setResolvedTheme] = useState<'dark' | 'light'>(() =>
    resolveEffectiveTheme(readStoredPreferences().theme)
  );

  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    if (patch.keyStorageScope) {
      setStoredKeyScope(patch.keyStorageScope);
    }
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  // Sync 3-mode theme ('dark' | 'light' | 'auto') including system preference changes
  useEffect(() => {
    const applyTheme = () => {
      const effective = resolveEffectiveTheme(preferences.theme);
      setResolvedTheme(effective);
      document.documentElement.dataset.theme = effective;

      const themeColorMeta = document.querySelector('meta[name="theme-color"]');
      if (themeColorMeta) {
        themeColorMeta.setAttribute('content', effective === 'dark' ? '#080B18' : '#F4F6FC');
      }
    };

    applyTheme();

    if (preferences.theme === 'auto' && typeof window !== 'undefined' && window.matchMedia) {
      const media = window.matchMedia('(prefers-color-scheme: light)');
      media.addEventListener('change', applyTheme);
      return () => media.removeEventListener('change', applyTheme);
    }
    return undefined;
  }, [preferences.theme]);

  // Sync html lang, html dir, document.title, and meta description whenever UI language or route changes
  useEffect(() => {
    const html = document.documentElement;
    const t = TRANSLATIONS[preferences.uiLanguage];

    html.lang = preferences.uiLanguage;
    html.dir = preferences.uiLanguage === 'ar' ? 'rtl' : 'ltr';
    document.title = t.meta.routeTitles[activeRoute] || t.meta.siteTitle;

    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) {
      descMeta.setAttribute('content', t.meta.siteDescription);
    }
  }, [activeRoute, preferences.uiLanguage]);

  return {
    preferences,
    resolvedTheme,
    updatePreferences,
  };
}
