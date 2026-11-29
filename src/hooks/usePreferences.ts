import { useCallback, useEffect, useState } from 'react';
import { TRANSLATIONS } from '../i18n/translations';
import { getStoredKeyScope, setStoredKeyScope } from '../lib/keyStorage';
import type { AppRoute, LectureLanguage, ThemeMode, UserPreferences } from '../types';

export const PREFERENCES_STORAGE_KEY = 'tafreegh_preferences_v2';
const LEGACY_PREFERENCES_KEY = 'tafreegh_preferences_v1';

export const DEFAULT_PREFERENCES: UserPreferences = {
  uiLanguage: 'ar',
  theme: 'dark',
  transcriptFontSize: 'md',
  includeTimestamps: true,
  keyStorageScope: getStoredKeyScope(),
  defaultGroqModel: 'whisper-large-v3-turbo',
  defaultAudioLanguage: 'mixed',
};

function parseAudioLanguage(val: unknown, fallback: LectureLanguage): LectureLanguage {
  if (val === 'mixed' || val === 'ar' || val === 'en' || val === 'auto') {
    return val;
  }
  return fallback;
}

function readStoredPreferences(): UserPreferences {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_PREFERENCES;
    const rawV2 = localStorage.getItem(PREFERENCES_STORAGE_KEY);
    const rawLegacy = rawV2 ? null : localStorage.getItem(LEGACY_PREFERENCES_KEY);
    const sourceRaw = rawV2 || rawLegacy;
    if (!sourceRaw) return DEFAULT_PREFERENCES;

    const parsed = JSON.parse(sourceRaw) as Partial<UserPreferences>;

    // In v2, 'mixed' (Arabic + English Mixed) is the default unless explicitly changed in v2
    const audioLang: LectureLanguage = rawV2
      ? parseAudioLanguage(parsed.defaultAudioLanguage, 'mixed')
      : 'mixed';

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
      defaultGroqModel:
        parsed.defaultGroqModel === 'whisper-large-v3'
          ? 'whisper-large-v3'
          : 'whisper-large-v3-turbo',
      defaultAudioLanguage: audioLang,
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
