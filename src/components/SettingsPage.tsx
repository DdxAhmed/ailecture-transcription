import { useEffect, useState, type FormEvent } from 'react';
import { LANGUAGE_OPTIONS, MODEL_OPTIONS } from '../hooks/useTranscriber';
import type { Translations } from '../i18n/translations';
import { testGroqApiConnection } from '../lib/groq';
import { maskGroqApiKey } from '../lib/groqKeyStorage';
import type {
  LectureLanguage,
  ThemeMode,
  TranscriptFontSize,
  TranscriptionEngine,
  UiLanguage,
  UserPreferences,
  WhisperModelId,
} from '../types';

interface SettingsPageProps {
  t: Translations;
  preferences: UserPreferences;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  savedApiKey: string;
  onSaveApiKey: (key: string) => void;
  onDeleteApiKey: () => void;
  onSyncEngine: (engine: TranscriptionEngine) => void;
  onSyncAudioLanguage: (lang: LectureLanguage) => void;
  onSyncOfflineModel: (model: WhisperModelId) => void;
  onShowToast: (message: string, tone?: 'info' | 'success' | 'warning' | 'danger') => void;
}

export function SettingsPage({
  t,
  preferences,
  onUpdatePreferences,
  savedApiKey,
  onSaveApiKey,
  onDeleteApiKey,
  onSyncEngine,
  onSyncAudioLanguage,
  onSyncOfflineModel,
  onShowToast,
}: SettingsPageProps) {
  const [draftKey, setDraftKey] = useState(savedApiKey);
  const [showKey, setShowKey] = useState(false);
  const [keyError, setKeyError] = useState('');
  const [testingConn, setTestingConn] = useState(false);
  const [connResult, setConnResult] = useState<{
    tone: 'success' | 'danger';
    message: string;
  } | null>(null);

  useEffect(() => {
    setDraftKey(savedApiKey);
  }, [savedApiKey]);

  const handleSaveKey = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draftKey.trim();
    if (!trimmed) {
      setKeyError(t.settings.keyEmptyError);
      return;
    }
    setKeyError('');
    setConnResult(null);
    onSaveApiKey(trimmed);
    onShowToast(t.settings.keySavedToast, 'success');
  };

  const handleDeleteKey = () => {
    onDeleteApiKey();
    setDraftKey('');
    setKeyError('');
    setConnResult(null);
    onShowToast(t.settings.keyDeletedToast, 'info');
  };

  const handleTestConnection = async () => {
    const keyToTest = draftKey.trim() || savedApiKey.trim();
    if (!keyToTest) {
      setKeyError(t.settings.keyEmptyError);
      return;
    }
    setKeyError('');
    setTestingConn(true);
    setConnResult(null);
    const result = await testGroqApiConnection(keyToTest);
    setTestingConn(false);

    if (result.ok) {
      setConnResult({ tone: 'success', message: t.settings.testConnSuccess });
    } else if (result.status === 401 || result.status === 403) {
      setConnResult({ tone: 'danger', message: t.settings.testConnInvalid });
    } else {
      setConnResult({ tone: 'danger', message: t.settings.testConnFailed });
    }
  };

  const uiLang = preferences.uiLanguage;

  return (
    <div className="page-stack page-enter">
      <header className="page-header">
        <div>
          <h1 className="page-title">{t.settings.pageTitle}</h1>
          <p className="page-subtitle">{t.settings.pageSubtitle}</p>
        </div>
      </header>

      {/* Section 1: API Configuration */}
      <section className="surface-card settings-section">
        <div className="settings-section-head">
          <h2 className="section-title">{t.settings.apiSectionTitle}</h2>
          <p className="muted-caption">{t.settings.apiSectionDesc}</p>
        </div>

        <div className="settings-guide-box">
          <p className="settings-guide-heading">{t.settings.groqStepsTitle}</p>
          <ol className="settings-steps-list">
            <li>
              {t.settings.groqStep1Before}{' '}
              <a
                href="https://console.groq.com/keys"
                target="_blank"
                rel="noopener noreferrer"
                className="external-link"
              >
                console.groq.com/keys
              </a>{' '}
              {t.settings.groqStep1After}
            </li>
            <li>{t.settings.groqStep2}</li>
            <li>{t.settings.groqStep3}</li>
          </ol>
        </div>

        <form className="settings-form" onSubmit={handleSaveKey}>
          <div className="field">
            <label htmlFor="settings-groq-key">{t.settings.apiKeyLabel}</label>
            <div className="key-input-row">
              <input
                id="settings-groq-key"
                type={showKey ? 'text' : 'password'}
                dir="ltr"
                autoComplete="off"
                spellCheck={false}
                className="text-input text-input-ltr"
                placeholder={t.settings.apiKeyPlaceholder}
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowKey((s) => !s)}
              >
                {showKey ? t.settings.hideKey : t.settings.showKey}
              </button>
            </div>
            {savedApiKey && (
              <span className="field-hint">
                {t.settings.savedKeyLabel}: <code dir="ltr">{maskGroqApiKey(savedApiKey)}</code>
              </span>
            )}
            {keyError && (
              <span className="inline-validation-error" role="alert">
                {keyError}
              </span>
            )}
          </div>

          <div className="inline-actions">
            <button type="submit" className="btn btn-primary btn-sm">
              {savedApiKey ? t.settings.updateKeyBtn : t.settings.saveKeyBtn}
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={testingConn}
              onClick={() => void handleTestConnection()}
            >
              {testingConn ? t.settings.testingConn : t.settings.testConnBtn}
            </button>

            {savedApiKey && (
              <button
                type="button"
                className="btn btn-ghost-danger btn-sm"
                onClick={handleDeleteKey}
              >
                {t.settings.deleteKeyBtn}
              </button>
            )}
          </div>

          {connResult && (
            <div className={`conn-result-box tone-${connResult.tone}`} role="status">
              {connResult.message}
            </div>
          )}
        </form>

        <div className="settings-privacy-note" role="note">
          <strong>{t.settings.privacyNoteTitle}:</strong> {t.settings.privacyNoteBody}
        </div>
      </section>

      {/* Section 2: Transcription Preferences */}
      <section className="surface-card settings-section">
        <div className="settings-section-head">
          <h2 className="section-title">{t.settings.prefsSectionTitle}</h2>
          <p className="muted-caption">{t.settings.prefsSectionDesc}</p>
        </div>

        <div className="controls-grid">
          <div className="field">
            <label htmlFor="pref-engine">{t.settings.defaultEngineLabel}</label>
            <select
              id="pref-engine"
              className="select-control"
              value={preferences.defaultEngine}
              onChange={(e) => {
                const val = e.target.value as TranscriptionEngine;
                onUpdatePreferences({ defaultEngine: val });
                onSyncEngine(val);
              }}
            >
              <option value="groq">{t.upload.engineGroqTitle}</option>
              <option value="offline">{t.upload.engineOfflineTitle}</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="pref-audio-lang">{t.settings.defaultAudioLangLabel}</label>
            <select
              id="pref-audio-lang"
              className="select-control"
              value={preferences.defaultAudioLanguage}
              onChange={(e) => {
                const val = e.target.value as LectureLanguage;
                onUpdatePreferences({ defaultAudioLanguage: val });
                onSyncAudioLanguage(val);
              }}
            >
              {LANGUAGE_OPTIONS.map((l) => (
                <option key={l.id} value={l.id}>
                  {uiLang === 'ar' ? l.labelAr : l.labelEn}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="pref-offline-model">{t.settings.defaultOfflineModelLabel}</label>
          <select
            id="pref-offline-model"
            className="select-control"
            value={preferences.defaultOfflineModel}
            onChange={(e) => {
              const val = e.target.value as WhisperModelId;
              onUpdatePreferences({ defaultOfflineModel: val });
              onSyncOfflineModel(val);
            }}
          >
            {MODEL_OPTIONS.map((m) => (
              <option key={m.id} value={m.id}>
                {uiLang === 'ar'
                  ? `${m.nameAr} (${m.approxSizeAr})`
                  : `${m.nameEn} (${m.approxSizeEn})`}
              </option>
            ))}
          </select>
        </div>

        <label className="toggle-row">
          <div className="toggle-text">
            <strong>{t.settings.timestampsPrefLabel}</strong>
            <span>{t.settings.timestampsPrefDesc}</span>
          </div>
          <input
            type="checkbox"
            className="toggle-checkbox"
            checked={preferences.includeTimestamps}
            onChange={(e) => onUpdatePreferences({ includeTimestamps: e.target.checked })}
          />
        </label>
      </section>

      {/* Section 3: Appearance */}
      <section className="surface-card settings-section">
        <div className="settings-section-head">
          <h2 className="section-title">{t.settings.appearanceSectionTitle}</h2>
          <p className="muted-caption">{t.settings.appearanceSectionDesc}</p>
        </div>

        <div className="controls-grid">
          <div className="field">
            <label htmlFor="pref-theme">{t.settings.themeLabel}</label>
            <select
              id="pref-theme"
              className="select-control"
              value={preferences.theme}
              onChange={(e) => onUpdatePreferences({ theme: e.target.value as ThemeMode })}
            >
              <option value="dark">{t.settings.themeDark}</option>
              <option value="light">{t.settings.themeLight}</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="pref-ui-lang">{t.settings.uiLangLabel}</label>
            <select
              id="pref-ui-lang"
              className="select-control"
              value={preferences.uiLanguage}
              onChange={(e) => onUpdatePreferences({ uiLanguage: e.target.value as UiLanguage })}
            >
              <option value="ar">{t.settings.uiLangAr}</option>
              <option value="en">{t.settings.uiLangEn}</option>
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor="pref-font-size">{t.settings.fontSizeLabel}</label>
          <select
            id="pref-font-size"
            className="select-control"
            value={preferences.transcriptFontSize}
            onChange={(e) =>
              onUpdatePreferences({ transcriptFontSize: e.target.value as TranscriptFontSize })
            }
          >
            <option value="sm">{t.settings.fontSizes.sm}</option>
            <option value="md">{t.settings.fontSizes.md}</option>
            <option value="lg">{t.settings.fontSizes.lg}</option>
            <option value="xl">{t.settings.fontSizes.xl}</option>
          </select>
        </div>
      </section>
    </div>
  );
}
