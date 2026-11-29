import { GROQ_MODEL_OPTIONS, LANGUAGE_OPTIONS } from '../hooks/useTranscriber';
import type { Translations } from '../i18n/translations';
import {
  GROQ_DEV_TIER_LIMIT_MB,
  GROQ_FREE_TIER_LIMIT_MB,
} from '../lib/audio';
import type {
  AudioSourceMode,
  GroqAccountTier,
  GroqModelId,
  LectureLanguage,
  SelectedAudioInfo,
  UiLanguage,
} from '../types';

interface ModelSettingsProps {
  t: Translations;
  uiLanguage: UiLanguage;
  selectedAudio: SelectedAudioInfo | null;
  isInspecting: boolean;
  groqTier: GroqAccountTier;
  groqModel: GroqModelId;
  hasGroqKey: boolean;
  language: LectureLanguage;
  audioMode: AudioSourceMode;
  disabled: boolean;
  onGroqModelChange: (model: GroqModelId) => void;
  onLanguageChange: (language: LectureLanguage) => void;
  onAudioModeChange: (mode: AudioSourceMode) => void;
  onOpenSettings: () => void;
}

export function ModelSettings({
  t,
  uiLanguage,
  selectedAudio,
  isInspecting,
  groqTier,
  groqModel,
  hasGroqKey,
  language,
  audioMode,
  disabled,
  onGroqModelChange,
  onLanguageChange,
  onAudioModeChange,
  onOpenSettings,
}: ModelSettingsProps) {
  const activeLanguage =
    LANGUAGE_OPTIONS.find((l) => l.id === language) ?? LANGUAGE_OPTIONS[0];
  const activeGroqMeta =
    GROQ_MODEL_OPTIONS.find((m) => m.id === groqModel) ?? GROQ_MODEL_OPTIONS[0];
  const tierLimitMb =
    groqTier === 'developer' ? GROQ_DEV_TIER_LIMIT_MB : GROQ_FREE_TIER_LIMIT_MB;

  const inspection = selectedAudio?.inspection;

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

      {/* 2. Pre-Upload Audio Inspection Summary */}
      {selectedAudio && (
        <div className="inspection-box" role="region" aria-label={t.upload.inspectionTitle}>
          <div className="inspection-head">
            <strong className="inspection-heading">{t.upload.inspectionTitle}</strong>
            <span className="token-budget-pill">
              {t.upload.inspectionTierLimit}: <bdi dir="ltr">{tierLimitMb} MB</bdi>
            </span>
          </div>

          {isInspecting ? (
            <p className="muted-caption">{t.upload.inspectionInspecting}</p>
          ) : inspection ? (
            <>
              <div className="inspection-metrics-grid">
                <div className="inspection-metric">
                  <span>{t.upload.inspectionSampleRate}</span>
                  <strong dir="ltr">{inspection.sampleRateHz} Hz</strong>
                </div>
                <div className="inspection-metric">
                  <span>{t.upload.inspectionChannels}</span>
                  <strong>
                    {inspection.channels === 1
                      ? t.upload.inspectionMono
                      : t.upload.inspectionStereo}
                  </strong>
                </div>
                <div className="inspection-metric">
                  <span>{t.upload.inspectionLoudness}</span>
                  <strong dir="ltr">{inspection.rmsDbFs} dBFS</strong>
                </div>
                <div className="inspection-metric">
                  <span>{t.upload.inspectionPeak}</span>
                  <strong dir="ltr">{inspection.peakDbFs} dBFS</strong>
                </div>
                <div className="inspection-metric">
                  <span>{t.upload.inspectionSilence}</span>
                  <strong dir="ltr">{inspection.longSilenceSeconds}s</strong>
                </div>
              </div>

              <div className="inspection-badges-row">
                {inspection.hasPhaseCancellationRisk && (
                  <span className="status-pill tone-danger">{t.upload.inspectionPhaseBadge}</span>
                )}
                {inspection.isQuietRecording && (
                  <span className="status-pill tone-warning">{t.upload.inspectionQuietBadge}</span>
                )}
                {inspection.hasClippingWarning && (
                  <span className="status-pill tone-warning">{t.upload.inspectionClipBadge}</span>
                )}
                {inspection.longSilenceSeconds >= 10 && (
                  <span className="status-pill tone-warning">
                    {t.upload.inspectionSilenceBadge}
                  </span>
                )}
                {!inspection.hasPhaseCancellationRisk &&
                  !inspection.isQuietRecording &&
                  !inspection.hasClippingWarning &&
                  inspection.longSilenceSeconds < 10 && (
                    <span className="status-pill tone-success">
                      {t.upload.inspectionCleanBadge}
                    </span>
                  )}
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* 3. Original Audio vs Optimized Audio Selector */}
      {selectedAudio && (
        <fieldset className="engine-fieldset" disabled={disabled}>
          <legend className="field-legend">{t.upload.audioModeLabel}</legend>
          <div className="engine-cards" role="radiogroup" aria-label={t.upload.audioModeLabel}>
            <button
              type="button"
              role="radio"
              aria-checked={audioMode === 'original'}
              className={`engine-card ${audioMode === 'original' ? 'is-selected' : ''}`}
              disabled={disabled}
              onClick={() => onAudioModeChange('original')}
            >
              <div className="engine-card-top">
                <span className="engine-title">{t.upload.audioModeOriginalTitle}</span>
              </div>
              <span className="engine-desc">{t.upload.audioModeOriginalDesc}</span>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={audioMode === 'optimized'}
              className={`engine-card ${audioMode === 'optimized' ? 'is-selected' : ''}`}
              disabled={disabled}
              onClick={() => onAudioModeChange('optimized')}
            >
              <div className="engine-card-top">
                <span className="engine-title">{t.upload.audioModeOptimizedTitle}</span>
                {inspection?.recommendedMode === 'optimized' && (
                  <span className="engine-tag tag-recommended">
                    {uiLanguage === 'ar' ? 'مُقترح لهذا الملف' : 'Suggested'}
                  </span>
                )}
              </div>
              <span className="engine-desc">{t.upload.audioModeOptimizedDesc}</span>
            </button>
          </div>
          <span className="field-hint">{t.upload.audioModeHonestNote}</span>
        </fieldset>
      )}

      {/* 4. Recording Language (Auto Detect Permanent Default) & Groq Model */}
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
