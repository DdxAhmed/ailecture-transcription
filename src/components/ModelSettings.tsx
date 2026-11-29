import { GROQ_MODEL_OPTIONS, LANGUAGE_OPTIONS } from '../hooks/useTranscriber';
import type { Translations } from '../i18n/translations';
import type { GroqModelId, LectureLanguage, UiLanguage } from '../types';

interface ModelSettingsProps {
  t: Translations;
  uiLanguage: UiLanguage;
  groqModel: GroqModelId;
  hasGroqKey: boolean;
  language: LectureLanguage;
  disabled: boolean;
  onGroqModelChange: (model: GroqModelId) => void;
  onLanguageChange: (language: LectureLanguage) => void;
  onOpenSettings: () => void;
}

export function ModelSettings({
  t,
  uiLanguage,
  groqModel,
  hasGroqKey,
  language,
  disabled,
  onGroqModelChange,
  onLanguageChange,
  onOpenSettings,
}: ModelSettingsProps) {
  const activeLanguage =
    LANGUAGE_OPTIONS.find((l) => l.id === language) ?? LANGUAGE_OPTIONS[0];
  const activeGroqMeta =
    GROQ_MODEL_OPTIONS.find((m) => m.id === groqModel) ?? GROQ_MODEL_OPTIONS[0];

  return (
    <div className="settings-stack">
      {/* 1. Groq API Key Status Bar */}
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

      {/* 2. Transcription Mode (Arabic + English Mixed default) & Groq Model */}
      <div className="controls-grid">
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

        <div className="field">
          <label htmlFor="groq-model-select">{t.upload.groqModelLabel}</label>
          <select
            id="groq-model-select"
            className="select-control"
            value={groqModel}
            disabled={disabled}
            onChange={(e) => onGroqModelChange(e.target.value as GroqModelId)}
          >
            {GROQ_MODEL_OPTIONS.map((m) => (
              <option key={m.id} value={m.id}>
                {uiLanguage === 'ar' ? m.labelAr : m.labelEn}
              </option>
            ))}
          </select>
          <span className="field-hint">
            <bdi dir="ltr">
              {uiLanguage === 'ar' ? activeGroqMeta.costNoteAr : activeGroqMeta.costNoteEn}
            </bdi>{' '}
            — {uiLanguage === 'ar' ? activeGroqMeta.descAr : activeGroqMeta.descEn}
          </span>
        </div>
      </div>
    </div>
  );
}
