import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { GROQ_MODEL_OPTIONS, LANGUAGE_OPTIONS } from '../hooks/useTranscriber';
import { interpolate, type Translations } from '../i18n/translations';
import { testGroqApiConnection } from '../lib/groq';
import { maskGroqApiKey } from '../lib/keyStorage';
import type {
  AudioSourceMode,
  GroqAccountTier,
  GroqModelId,
  KeyStorageScope,
  LectureLanguage,
  SettingsTab,
  ThemeMode,
  TranscriptFontSize,
  UiLanguage,
  UserPreferences,
} from '../types';

interface SettingsPageProps {
  t: Translations;
  preferences: UserPreferences;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  savedGroqKey: string;
  onSaveGroqKey: (key: string) => void;
  onDeleteGroqKey: () => void;
  historyCount: number;
  onExportHistoryBackup: () => void;
  onImportHistoryBackup: (rawJson: string) => { ok: boolean; importedCount: number };
  onClearAllHistory: () => void;
  onSyncGroqModel: (model: GroqModelId) => void;
  onSyncAudioLanguage: (lang: LectureLanguage) => void;
  onSyncAudioMode: (mode: AudioSourceMode) => void;
  onShowToast: (message: string, tone?: 'info' | 'success' | 'warning' | 'danger') => void;
}

export function SettingsPage({
  t,
  preferences,
  onUpdatePreferences,
  savedGroqKey,
  onSaveGroqKey,
  onDeleteGroqKey,
  historyCount,
  onExportHistoryBackup,
  onImportHistoryBackup,
  onClearAllHistory,
  onSyncGroqModel,
  onSyncAudioLanguage,
  onSyncAudioMode,
  onShowToast,
}: SettingsPageProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('keys');

  const [draftGroqKey, setDraftGroqKey] = useState(savedGroqKey);
  const [showGroqKey, setShowGroqKey] = useState(false);
  const [groqKeyError, setGroqKeyError] = useState('');
  const [testingGroq, setTestingGroq] = useState(false);
  const [groqConnResult, setGroqConnResult] = useState<{
    tone: 'success' | 'danger';
    message: string;
  } | null>(null);

  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraftGroqKey(savedGroqKey);
  }, [savedGroqKey]);

  const handleSaveGroq = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draftGroqKey.trim();
    if (!trimmed) {
      setGroqKeyError(t.settings.keyEmptyError);
      return;
    }
    setGroqKeyError('');
    setGroqConnResult(null);
    onSaveGroqKey(trimmed);
    onShowToast(t.settings.keySavedToast, 'success');
  };

  const handleDeleteGroq = () => {
    onDeleteGroqKey();
    setDraftGroqKey('');
    setGroqKeyError('');
    setGroqConnResult(null);
    onShowToast(t.settings.keyDeletedToast, 'info');
  };

  const handleTestGroq = async () => {
    const keyToTest = draftGroqKey.trim() || savedGroqKey.trim();
    if (!keyToTest) {
      setGroqKeyError(t.settings.keyEmptyError);
      return;
    }
    setGroqKeyError('');
    setTestingGroq(true);
    setGroqConnResult(null);
    const result = await testGroqApiConnection(keyToTest);
    setTestingGroq(false);

    if (result.ok) {
      setGroqConnResult({ tone: 'success', message: t.settings.testConnSuccess });
    } else if (result.status === 401 || result.status === 403) {
      setGroqConnResult({ tone: 'danger', message: t.settings.testConnInvalid });
    } else {
      setGroqConnResult({ tone: 'danger', message: t.settings.testConnFailed });
    }
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = onImportHistoryBackup(text);
      if (res.ok) {
        onShowToast(
          interpolate(t.history.backupImportedToast, { count: res.importedCount }),
          'success'
        );
      } else {
        onShowToast(t.history.backupImportError, 'danger');
      }
    } catch {
      onShowToast(t.history.backupImportError, 'danger');
    }
  };

  const uiLang = preferences.uiLanguage;

  const tabs: Array<{ id: SettingsTab; label: string }> = [
    { id: 'keys', label: t.settings.tabs.keys },
    { id: 'transcription', label: t.settings.tabs.transcription },
    { id: 'appearance', label: t.settings.tabs.appearance },
    { id: 'data', label: t.settings.tabs.data },
  ];

  return (
    <div className="page-stack page-enter">
      <header className="page-header">
        <div>
          <h1 className="page-title">{t.settings.pageTitle}</h1>
          <p className="page-subtitle">{t.settings.pageSubtitle}</p>
        </div>
      </header>

      <div className="settings-tabs-bar" role="tablist" aria-label={t.settings.pageTitle}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`settings-tab-btn ${activeTab === tab.id ? 'is-active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: GROQ API KEY & TIER LIMITS */}
      {activeTab === 'keys' && (
        <div className="page-stack">
          <section className="surface-card settings-section">
            <div className="controls-grid">
              <div className="field">
                <label htmlFor="key-storage-scope">{t.settings.storageScopeLabel}</label>
                <select
                  id="key-storage-scope"
                  className="select-control"
                  value={preferences.keyStorageScope}
                  onChange={(e) =>
                    onUpdatePreferences({ keyStorageScope: e.target.value as KeyStorageScope })
                  }
                >
                  <option value="local">{t.settings.storageScopeLocal}</option>
                  <option value="session">{t.settings.storageScopeSession}</option>
                </select>
                <span className="field-hint">{t.settings.storageScopeHint}</span>
              </div>

              <div className="field">
                <label htmlFor="groq-tier-select">{t.settings.groqTierLabel}</label>
                <select
                  id="groq-tier-select"
                  className="select-control"
                  value={preferences.groqTier}
                  onChange={(e) =>
                    onUpdatePreferences({ groqTier: e.target.value as GroqAccountTier })
                  }
                >
                  <option value="free">{t.settings.groqTierFree}</option>
                  <option value="developer">{t.settings.groqTierDeveloper}</option>
                </select>
                <span className="field-hint">{t.settings.groqTierHint}</span>
              </div>
            </div>

            <div className="settings-privacy-note" role="note">
              {t.settings.securityHonestNote}
            </div>
          </section>

          <section className="surface-card settings-section">
            <div className="settings-section-head">
              <h2 className="section-title">{t.settings.groqSectionTitle}</h2>
              <p className="muted-caption">{t.settings.groqSectionDesc}</p>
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
                    <bdi dir="ltr">console.groq.com/keys</bdi>
                  </a>{' '}
                  {t.settings.groqStep1After}
                </li>
                <li>{t.settings.groqStep2}</li>
                <li>{t.settings.groqStep3}</li>
              </ol>
            </div>

            <form className="settings-form" onSubmit={handleSaveGroq}>
              <div className="field">
                <label htmlFor="settings-groq-key">{t.settings.apiKeyLabel}</label>
                <div className="key-input-row">
                  <input
                    id="settings-groq-key"
                    type={showGroqKey ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="off"
                    spellCheck={false}
                    className="text-input text-input-ltr"
                    placeholder="gsk_..."
                    value={draftGroqKey}
                    onChange={(e) => setDraftGroqKey(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowGroqKey((s) => !s)}
                  >
                    {showGroqKey ? t.settings.hideKey : t.settings.showKey}
                  </button>
                </div>
                {savedGroqKey && (
                  <span className="field-hint">
                    {t.settings.savedKeyLabel}:{' '}
                    <code dir="ltr">{maskGroqApiKey(savedGroqKey)}</code>
                  </span>
                )}
              </div>

              <div className="inline-actions">
                <button type="submit" className="btn btn-primary btn-sm">
                  {savedGroqKey ? t.settings.updateKeyBtn : t.settings.saveKeyBtn}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={testingGroq}
                  onClick={() => void handleTestGroq()}
                >
                  {testingGroq ? t.settings.testingConn : t.settings.testConnBtn}
                </button>
                {savedGroqKey && (
                  <button
                    type="button"
                    className="btn btn-ghost-danger btn-sm"
                    onClick={handleDeleteGroq}
                  >
                    {t.settings.deleteKeyBtn}
                  </button>
                )}
              </div>

              <div className="validation-slot" aria-live="polite">
                {groqKeyError ? (
                  <span className="inline-validation-error" role="alert">
                    {groqKeyError}
                  </span>
                ) : groqConnResult ? (
                  <div className={`conn-result-box tone-${groqConnResult.tone}`} role="status">
                    {groqConnResult.message}
                  </div>
                ) : null}
              </div>
            </form>
          </section>
        </div>
      )}

      {/* TAB 2: TRANSCRIPTION & AUDIO DEFAULTS */}
      {activeTab === 'transcription' && (
        <section className="surface-card settings-section">
          <div className="settings-section-head">
            <h2 className="section-title">{t.settings.prefsSectionTitle}</h2>
            <p className="muted-caption">{t.settings.prefsSectionDesc}</p>
          </div>

          <div className="controls-grid">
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

            <div className="field">
              <label htmlFor="pref-groq-model">{t.settings.defaultGroqModelLabel}</label>
              <select
                id="pref-groq-model"
                className="select-control"
                value={preferences.defaultGroqModel}
                onChange={(e) => {
                  const val = e.target.value as GroqModelId;
                  onUpdatePreferences({ defaultGroqModel: val });
                  onSyncGroqModel(val);
                }}
              >
                {GROQ_MODEL_OPTIONS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {uiLang === 'ar' ? m.labelAr : m.labelEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="pref-audio-mode">{t.settings.defaultAudioModeLabel}</label>
            <select
              id="pref-audio-mode"
              className="select-control"
              value={preferences.defaultAudioMode}
              onChange={(e) => {
                const val = e.target.value as AudioSourceMode;
                onUpdatePreferences({ defaultAudioMode: val });
                onSyncAudioMode(val);
              }}
            >
              <option value="original">{t.upload.audioModeOriginalTitle}</option>
              <option value="optimized">{t.upload.audioModeOptimizedTitle}</option>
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
      )}

      {/* TAB 3: APPEARANCE & LANGUAGE */}
      {activeTab === 'appearance' && (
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
                <option value="auto">{t.settings.themeAuto}</option>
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
      )}

      {/* TAB 4: LOCAL DATA & JSON BACKUP */}
      {activeTab === 'data' && (
        <section className="surface-card settings-section">
          <div className="settings-section-head">
            <h2 className="section-title">{t.settings.dataSectionTitle}</h2>
            <p className="muted-caption">{t.settings.dataSectionDesc}</p>
          </div>

          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            className="visually-hidden-input"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => void handleImportFile(e)}
          />

          <div className="inline-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={historyCount === 0}
              onClick={() => {
                onExportHistoryBackup();
                onShowToast(t.history.backupExportedToast, 'success');
              }}
            >
              {t.history.exportBackupBtn}
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => importInputRef.current?.click()}
            >
              {t.history.importBackupBtn}
            </button>

            <button
              type="button"
              className="btn btn-ghost-danger btn-sm"
              disabled={historyCount === 0}
              onClick={() => setConfirmClearOpen(true)}
            >
              {t.settings.clearAllHistoryBtn}
            </button>
          </div>
        </section>
      )}

      {confirmClearOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-clear-all-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmClearOpen(false);
          }}
        >
          <div className="modal-card modal-card-sm">
            <h2 id="confirm-clear-all-title" className="modal-title">
              {t.settings.confirmClearAllTitle}
            </h2>
            <p className="modal-body-text">{t.settings.confirmClearAllBody}</p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  onClearAllHistory();
                  setConfirmClearOpen(false);
                  onShowToast(t.settings.clearedAllToast, 'info');
                }}
              >
                {t.settings.clearAllHistoryBtn}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmClearOpen(false)}
              >
                {t.history.cancelDeleteBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
