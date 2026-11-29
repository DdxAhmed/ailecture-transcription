import { LANGUAGE_OPTIONS, MODEL_OPTIONS } from '../hooks/useTranscriber';
import type { Translations } from '../i18n/translations';
import type {
  LectureLanguage,
  TranscriptionEngine,
  UiLanguage,
  WhisperModelId,
} from '../types';

interface ModelSettingsProps {
  t: Translations;
  uiLanguage: UiLanguage;
  engine: TranscriptionEngine;
  hasGroqKey: boolean;
  modelId: WhisperModelId;
  language: LectureLanguage;
  disabled: boolean;
  onEngineChange: (engine: TranscriptionEngine) => void;
  onModelChange: (modelId: WhisperModelId) => void;
  onLanguageChange: (language: LectureLanguage) => void;
  onOpenSettings: () => void;
}

export function ModelSettings({
  t,
  uiLanguage,
  engine,
  hasGroqKey,
  modelId,
  language,
  disabled,
  onEngineChange,
  onModelChange,
  onLanguageChange,
  onOpenSettings,
}: ModelSettingsProps) {
  const activeModel = MODEL_OPTIONS.find((m) => m.id === modelId) ?? MODEL_OPTIONS[0];
  const activeLanguage =
    LANGUAGE_OPTIONS.find((l) => l.id === language) ?? LANGUAGE_OPTIONS[0];

  return (
    <div className="settings-stack">
      <fieldset className="engine-fieldset" disabled={disabled}>
        <legend className="field-legend">{t.upload.engineLabel}</legend>
        <div className="engine-cards">
          <button
            type="button"
            role="radio"
            aria-checked={engine === 'groq'}
            className={`engine-card ${engine === 'groq' ? 'is-selected' : ''}`}
            disabled={disabled}
            onClick={() => onEngineChange('groq')}
          >
            <div className="engine-card-top">
              <span className="engine-title">{t.upload.engineGroqTitle}</span>
              <span className="engine-tag tag-recommended">{t.upload.engineGroqBadge}</span>
            </div>
            <span className="engine-desc">{t.upload.engineGroqDesc}</span>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={engine === 'offline'}
            className={`engine-card ${engine === 'offline' ? 'is-selected' : ''}`}
            disabled={disabled}
            onClick={() => onEngineChange('offline')}
          >
            <div className="engine-card-top">
              <span className="engine-title">{t.upload.engineOfflineTitle}</span>
              <span className="engine-tag tag-offline">{t.upload.engineOfflineBadge}</span>
            </div>
            <span className="engine-desc">{t.upload.engineOfflineDesc}</span>
          </button>
        </div>
      </fieldset>

      {engine === 'groq' && (
        <div className={`groq-key-bar ${hasGroqKey ? 'has-key' : 'needs-key'}`}>
          <div className="groq-key-bar-text">
            <strong>
              {hasGroqKey ? t.upload.groqKeyReadyTitle : t.upload.groqKeyMissingTitle}
            </strong>
            <span>{hasGroqKey ? t.upload.groqKeyReadyDesc : t.upload.groqKeyMissingDesc}</span>
          </div>
          <button
            type="button"
            className={`btn ${hasGroqKey ? 'btn-secondary' : 'btn-primary'} btn-sm`}
            disabled={disabled}
            onClick={onOpenSettings}
          >
            {hasGroqKey ? t.upload.manageKeyBtn : t.upload.addKeyBtn}
          </button>
        </div>
      )}

      {engine === 'offline' && (
        <div className="offline-arabic-note" role="note">
          {t.upload.offlineArabicWarning}
        </div>
      )}

      <div className={engine === 'offline' ? 'controls-grid' : 'controls-single'}>
        {engine === 'offline' && (
          <div className="field">
            <label htmlFor="model-select">{t.upload.offlineModelLabel}</label>
            <select
              id="model-select"
              className="select-control"
              value={modelId}
              disabled={disabled}
              onChange={(e) => onModelChange(e.target.value as WhisperModelId)}
            >
              {MODEL_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {uiLanguage === 'ar'
                    ? `${opt.nameAr} · ${opt.approxSizeAr}`
                    : `${opt.nameEn} · ${opt.approxSizeEn}`}
                </option>
              ))}
            </select>
            <span className="field-hint">
              {uiLanguage === 'ar'
                ? `${activeModel.approxSizeAr} — ${activeModel.descriptionAr}`
                : `${activeModel.approxSizeEn} — ${activeModel.descriptionEn}`}
            </span>
          </div>
        )}

        <div className="field">
          <label htmlFor="language-select">{t.upload.audioLangLabel}</label>
          <select
            id="language-select"
            className="select-control"
            value={language}
            disabled={disabled}
            onChange={(e) => onLanguageChange(e.target.value as LectureLanguage)}
          >
            {LANGUAGE_OPTIONS.map((lang) => (
              <option key={lang.id} value={lang.id}>
                {uiLanguage === 'ar' ? lang.labelAr : lang.labelEn}
              </option>
            ))}
          </select>
          <span className="field-hint">
            {uiLanguage === 'ar' ? activeLanguage.hintAr : activeLanguage.hintEn}{' '}
            {t.upload.audioLangIndependentNote}
          </span>
        </div>
      </div>
    </div>
  );
}
