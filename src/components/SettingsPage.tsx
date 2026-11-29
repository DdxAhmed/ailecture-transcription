import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CLOUD_MODEL_OPTIONS,
  LANGUAGE_OPTIONS,
  MODEL_OPTIONS,
} from '../hooks/useTranscriber';
import { interpolate, type Translations } from '../i18n/translations';
import { maskApiKey } from '../lib/keyStorage';
import { testProviderConnection } from '../lib/providers';
import type {
  GroqModelId,
  KeyStorageScope,
  LectureLanguage,
  SettingsTab,
  ThemeMode,
  TranscriptFontSize,
  TranscriptionProviderId,
  UiLanguage,
  UserPreferences,
  WhisperModelId,
} from '../types';

interface SettingsPageProps {
  t: Translations;
  preferences: UserPreferences;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  savedGroqKey: string;
  onSaveGroqKey: (key: string) => void;
  onDeleteGroqKey: () => void;
  savedXaiKey: string;
  onSaveXaiKey: (key: string) => void;
  onDeleteXaiKey: () => void;
  historyCount: number;
  onExportHistoryBackup: () => void;
  onImportHistoryBackup: (rawJson: string) => { ok: boolean; importedCount: number };
  onClearAllHistory: () => void;
  onSyncEngine: (engine: TranscriptionProviderId) => void;
  onSyncGroqModel: (model: GroqModelId) => void;
  onSyncAudioLanguage: (lang: LectureLanguage) => void;
  onSyncOfflineModel: (model: WhisperModelId) => void;
  onShowToast: (message: string, tone?: 'info' | 'success' | 'warning' | 'danger') => void;
}

export function SettingsPage({
  t,
  preferences,
  onUpdatePreferences,
  savedGroqKey,
  onSaveGroqKey,
  onDeleteGroqKey,
  savedXaiKey,
  onSaveXaiKey,
  onDeleteXaiKey,
  historyCount,
  onExportHistoryBackup,
  onImportHistoryBackup,
  onClearAllHistory,
  onSyncEngine,
  onSyncGroqModel,
  onSyncAudioLanguage,
  onSyncOfflineModel,
  onShowToast,
}: SettingsPageProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('keys');

  // Groq Key State
  const [draftGroqKey, setDraftGroqKey] = useState(savedGroqKey);
  const [showGroqKey, setShowGroqKey] = useState(false);
  const [groqKeyError, setGroqKeyError] = useState('');
  const [testingGroq, setTestingGroq] = useState(false);
  const [groqConnResult, setGroqConnResult] = useState<{
    tone: 'success' | 'danger';
    message: string;
  } | null>(null);

  // xAI Key State
  const [draftXaiKey, setDraftXaiKey] = useState(savedXaiKey);
  const [showXaiKey, setShowXaiKey] = useState(false);
  const [xaiKeyError, setXaiKeyError] = useState('');
  const [testingXai, setTestingXai] = useState(false);
  const [xaiConnResult, setXaiConnResult] = useState<{
    tone: 'success' | 'danger';
    message: string;
  } | null>(null);

  // Clear All History Confirmation
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraftGroqKey(savedGroqKey);
  }, [savedGroqKey]);

  useEffect(() => {
    setDraftXaiKey(savedXaiKey);
  }, [savedXaiKey]);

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
    const result = await testProviderConnection('groq', keyToTest);
    setTestingGroq(false);

    if (result.ok) {
      setGroqConnResult({ tone: 'success', message: t.settings.testConnSuccess });
    } else if (result.status === 401 || result.status === 403) {
      setGroqConnResult({ tone: 'danger', message: t.settings.testConnInvalid });
    } else {
      setGroqConnResult({ tone: 'danger', message: t.settings.testConnFailed });
    }
  };

  const handleSaveXai = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draftXaiKey.trim();
    if (!trimmed) {
      setXaiKeyError(t.settings.keyEmptyError);
      return;
    }
    setXaiKeyError('');
    setXaiConnResult(null);
    onSaveXaiKey(trimmed);
    onShowToast(t.settings.keySavedToast, 'success');
  };

  const handleDeleteXai = () => {
    onDeleteXaiKey();
    setDraftXaiKey('');
    setXaiKeyError('');
    setXaiConnResult(null);
    onShowToast(t.settings.keyDeletedToast, 'info');
  };

  const handleTestXai = async () => {
    const keyToTest = draftXaiKey.trim() || savedXaiKey.trim();
    if (!keyToTest) {
      setXaiKeyError(t.settings.keyEmptyError);
      return;
    }
    setXaiKeyError('');
    setTestingXai(true);
    setXaiConnResult(null);
    const result = await testProviderConnection('xai', keyToTest);
    setTestingXai(false);

    if (result.ok) {
      setXaiConnResult({ tone: 'success', message: t.settings.testConnSuccess });
    } else if (result.status === 401 || result.status === 403) {
      setXaiConnResult({ tone: 'danger', message: t.settings.testConnInvalid });
    } else {
      setXaiConnResult({ tone: 'danger', message: t.settings.testConnFailed });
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
  const groqModels = CLOUD_MODEL_OPTIONS.filter((m) => m.provider === 'groq');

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

      {/* Mobile-Friendly Settings Tab Bar */}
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

      {/* TAB 1: API KEYS & BYOK SECURITY */}
      {activeTab === 'keys' && (
        <div className="page-stack">
          <section className="surface-card settings-section">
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

            <div className="settings-privacy-note" role="note">
              {t.settings.securityHonestNote}
            </div>
          </section>

          {/* Groq API Key Card */}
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
                    <code dir="ltr">{maskApiKey(savedGroqKey)}</code>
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

              {/* Reserved stable validation slot to prevent layout shift */}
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

          {/* xAI API Key Card */}
          <section className="surface-card settings-section">
            <div className="settings-section-head">
              <h2 className="section-title">{t.settings.xaiSectionTitle}</h2>
              <p className="muted-caption">{t.settings.xaiSectionDesc}</p>
            </div>

            <p className="field-hint">
              {t.settings.xaiStepsNote}{' '}
              <a
                href="https://console.x.ai"
                target="_blank"
                rel="noopener noreferrer"
                className="external-link"
              >
                <bdi dir="ltr">console.x.ai</bdi>
              </a>
            </p>

            <form className="settings-form" onSubmit={handleSaveXai}>
              <div className="field">
                <label htmlFor="settings-xai-key">{t.settings.xaiKeyLabel}</label>
                <div className="key-input-row">
                  <input
                    id="settings-xai-key"
                    type={showXaiKey ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete="off"
                    spellCheck={false}
                    className="text-input text-input-ltr"
                    placeholder="xai-..."
                    value={draftXaiKey}
                    onChange={(e) => setDraftXaiKey(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowXaiKey((s) => !s)}
                  >
                    {showXaiKey ? t.settings.hideKey : t.settings.showKey}
                  </button>
                </div>
                {savedXaiKey && (
                  <span className="field-hint">
                    {t.settings.savedKeyLabel}:{' '}
                    <code dir="ltr">{maskApiKey(savedXaiKey)}</code>
                  </span>
                )}
              </div>

              <div className="inline-actions">
                <button type="submit" className="btn btn-primary btn-sm">
                  {savedXaiKey ? t.settings.updateKeyBtn : t.settings.saveKeyBtn}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={testingXai}
                  onClick={() => void handleTestXai()}
                >
                  {testingXai ? t.settings.testingConn : t.settings.testConnBtn}
                </button>
                {savedXaiKey && (
                  <button
                    type="button"
                    className="btn btn-ghost-danger btn-sm"
                    onClick={handleDeleteXai}
                  >
                    {t.settings.deleteKeyBtn}
                  </button>
                )}
              </div>

              <div className="validation-slot" aria-live="polite">
                {xaiKeyError ? (
                  <span className="inline-validation-error" role="alert">
                    {xaiKeyError}
                  </span>
                ) : xaiConnResult ? (
                  <div className={`conn-result-box tone-${xaiConnResult.tone}`} role="status">
                    {xaiConnResult.message}
                  </div>
                ) : null}
              </div>
            </form>
          </section>
        </div>
      )}

      {/* TAB 2: TRANSCRIPTION & AUDIO CONDITIONING */}
      {activeTab === 'transcription' && (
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
                  const val = e.target.value as TranscriptionProviderId;
                  onUpdatePreferences({ defaultEngine: val });
                  onSyncEngine(val);
                }}
              >
                <option value="groq">{t.upload.engineGroqTitle}</option>
                <option value="xai">{t.upload.engineXaiTitle}</option>
                <option value="offline">{t.upload.engineOfflineTitle}</option>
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
                {groqModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {uiLang === 'ar'
                      ? `${m.labelAr} (${m.costNoteAr})`
                      : `${m.labelEn} (${m.costNoteEn})`}
                  </option>
                ))}
              </select>
            </div>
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

          <label className="toggle-row">
            <div className="toggle-text">
              <strong>{t.settings.normalizePrefLabel}</strong>
              <span>{t.settings.normalizePrefDesc}</span>
            </div>
            <input
              type="checkbox"
              className="toggle-checkbox"
              checked={preferences.normalizeLoudness}
              onChange={(e) => onUpdatePreferences({ normalizeLoudness: e.target.checked })}
            />
          </label>

          <label className="toggle-row">
            <div className="toggle-text">
              <strong>{t.settings.noisePrefLabel}</strong>
              <span>{t.settings.noisePrefDesc}</span>
            </div>
            <input
              type="checkbox"
              className="toggle-checkbox"
              checked={preferences.noiseReduction}
              onChange={(e) => onUpdatePreferences({ noiseReduction: e.target.checked })}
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
