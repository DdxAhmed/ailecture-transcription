import { useState } from 'react';
import {
  CLOUD_MODEL_OPTIONS,
  LANGUAGE_OPTIONS,
  MODEL_OPTIONS,
} from '../hooks/useTranscriber';
import { interpolate, type Translations } from '../i18n/translations';
import { estimateWhisperTokens } from '../lib/terminologyStorage';
import type {
  GroqModelId,
  LectureLanguage,
  TerminologyPreset,
  TranscriptionProviderId,
  UiLanguage,
  WhisperModelId,
} from '../types';

interface ModelSettingsProps {
  t: Translations;
  uiLanguage: UiLanguage;
  engine: TranscriptionProviderId;
  groqModel: GroqModelId;
  hasGroqKey: boolean;
  hasXaiKey: boolean;
  modelId: WhisperModelId;
  language: LectureLanguage;
  terminology: string;
  terminologyPresets: TerminologyPreset[];
  normalizeLoudness: boolean;
  noiseReduction: boolean;
  pendingOfflineConfirm: boolean;
  disabled: boolean;
  onEngineChange: (engine: TranscriptionProviderId) => void;
  onGroqModelChange: (model: GroqModelId) => void;
  onModelChange: (modelId: WhisperModelId) => void;
  onLanguageChange: (language: LectureLanguage) => void;
  onTerminologyChange: (terms: string) => void;
  onSavePreset: (name: string) => void;
  onDeletePreset: (id: string) => void;
  onToggleNormalize: (enabled: boolean) => void;
  onToggleNoiseReduction: (enabled: boolean) => void;
  onConfirmOfflineDownload: () => void;
  onCancelOfflineDownload: () => void;
  onOpenSettings: () => void;
}

export function ModelSettings({
  t,
  uiLanguage,
  engine,
  groqModel,
  hasGroqKey,
  hasXaiKey,
  modelId,
  language,
  terminology,
  terminologyPresets,
  normalizeLoudness,
  noiseReduction,
  pendingOfflineConfirm,
  disabled,
  onEngineChange,
  onGroqModelChange,
  onModelChange,
  onLanguageChange,
  onTerminologyChange,
  onSavePreset,
  onDeletePreset,
  onToggleNormalize,
  onToggleNoiseReduction,
  onConfirmOfflineDownload,
  onCancelOfflineDownload,
  onOpenSettings,
}: ModelSettingsProps) {
  const [presetName, setPresetName] = useState('');

  const activeOfflineModel = MODEL_OPTIONS.find((m) => m.id === modelId) ?? MODEL_OPTIONS[0];
  const activeLanguage =
    LANGUAGE_OPTIONS.find((l) => l.id === language) ?? LANGUAGE_OPTIONS[0];
  const groqModels = CLOUD_MODEL_OPTIONS.filter((m) => m.provider === 'groq');
  const activeGroqMeta =
    groqModels.find((m) => m.id === groqModel) ?? groqModels[0];

  const terminologyTokens = estimateWhisperTokens(terminology);

  const handleCreatePreset = () => {
    const trimmedName = presetName.trim();
    if (!trimmedName || !terminology.trim()) return;
    onSavePreset(trimmedName);
    setPresetName('');
  };

  return (
    <div className="settings-stack">
      {/* 1. Provider Selection (Groq default, xAI optional, Offline local) */}
      <fieldset className="engine-fieldset" disabled={disabled}>
        <legend className="field-legend">{t.upload.engineLabel}</legend>
        <div className="engine-cards engine-cards-three" role="radiogroup" aria-label={t.upload.engineLabel}>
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
            aria-checked={engine === 'xai'}
            className={`engine-card ${engine === 'xai' ? 'is-selected' : ''}`}
            disabled={disabled}
            onClick={() => onEngineChange('xai')}
          >
            <div className="engine-card-top">
              <span className="engine-title">{t.upload.engineXaiTitle}</span>
              <span className="engine-tag tag-secondary">{t.upload.engineXaiBadge}</span>
            </div>
            <span className="engine-desc">{t.upload.engineXaiDesc}</span>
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

      {/* 2. Provider Key Status Bar or Offline Privacy Banner */}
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

      {engine === 'xai' && (
        <div className={`groq-key-bar ${hasXaiKey ? 'has-key' : 'needs-key'}`}>
          <div className="groq-key-bar-text">
            <strong>
              {hasXaiKey ? t.upload.xaiKeyReadyTitle : t.upload.xaiKeyMissingTitle}
            </strong>
            <span>{hasXaiKey ? t.upload.xaiKeyReadyDesc : t.upload.xaiKeyMissingDesc}</span>
          </div>
          <button
            type="button"
            className={`btn ${hasXaiKey ? 'btn-secondary' : 'btn-primary'} btn-sm`}
            disabled={disabled}
            onClick={onOpenSettings}
          >
            {hasXaiKey ? t.upload.manageKeyBtn : t.upload.addKeyBtn}
          </button>
        </div>
      )}

      {engine === 'offline' && (
        <div className="offline-arabic-note" role="note">
          {t.upload.offlinePrivacyBanner}
        </div>
      )}

      {/* 3. Model & Language Controls */}
      <div className={engine === 'xai' ? 'controls-single' : 'controls-grid'}>
        {engine === 'groq' && (
          <div className="field">
            <label htmlFor="groq-model-select">{t.upload.cloudModelLabel}</label>
            <select
              id="groq-model-select"
              className="select-control"
              value={groqModel}
              disabled={disabled}
              onChange={(e) => onGroqModelChange(e.target.value as GroqModelId)}
            >
              {groqModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {uiLanguage === 'ar'
                    ? `${m.labelAr} (${m.costNoteAr})`
                    : `${m.labelEn} (${m.costNoteEn})`}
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
        )}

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
                    ? `${opt.nameAr} · ${opt.approxSizeAr} · ${opt.expectedSpeedAr}`
                    : `${opt.nameEn} · ${opt.approxSizeEn} · ${opt.expectedSpeedEn}`}
                </option>
              ))}
            </select>
            <span className="field-hint">
              <bdi dir="ltr">
                {uiLanguage === 'ar' ? activeOfflineModel.approxSizeAr : activeOfflineModel.approxSizeEn}
              </bdi>{' '}
              — {uiLanguage === 'ar' ? activeOfflineModel.descriptionAr : activeOfflineModel.descriptionEn}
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

      {/* 4. Bilingual Lecture Terminology Biasing + Local Presets */}
      {engine !== 'offline' && (
        <div className="field terminology-box">
          <div className="terminology-label-row">
            <label htmlFor="lecture-terminology-input">{t.upload.terminologyLabel}</label>
            <span className="token-budget-pill">
              <bdi dir="ltr">{Math.min(224, terminologyTokens)} / 224 tokens</bdi>
            </span>
          </div>

          <textarea
            id="lecture-terminology-input"
            className="text-input terminology-textarea"
            dir="auto"
            rows={2}
            disabled={disabled}
            value={terminology}
            onChange={(e) => onTerminologyChange(e.target.value)}
            placeholder={t.upload.terminologyPlaceholder}
          />
          <span className="field-hint">{t.upload.terminologyHint}</span>

          <div className="preset-save-row">
            <input
              type="text"
              className="text-input preset-name-input"
              dir="auto"
              disabled={disabled || !terminology.trim()}
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder={t.upload.terminologyPresetNamePlaceholder}
              aria-label={t.upload.terminologyPresetNamePlaceholder}
            />
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={disabled || !terminology.trim() || !presetName.trim()}
              onClick={handleCreatePreset}
            >
              {t.upload.savePresetBtn}
            </button>
          </div>

          {terminologyPresets.length > 0 && (
            <div className="preset-pills-row" aria-label={t.upload.applyPresetLabel}>
              <span className="preset-row-caption">{t.upload.applyPresetLabel}</span>
              {terminologyPresets.map((preset) => (
                <span key={preset.id} className="preset-chip">
                  <button
                    type="button"
                    className="preset-chip-apply"
                    disabled={disabled}
                    onClick={() => onTerminologyChange(preset.terms)}
                  >
                    {preset.name}
                  </button>
                  <button
                    type="button"
                    className="preset-chip-delete"
                    disabled={disabled}
                    aria-label={`${t.upload.deletePresetAria}: ${preset.name}`}
                    onClick={() => onDeletePreset(preset.id)}
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. Non-destructive Audio Conditioning Controls */}
      <div className="audio-enhance-bar" role="group" aria-label={t.upload.audioEnhanceTitle}>
        <span className="audio-enhance-heading">{t.upload.audioEnhanceTitle}:</span>
        <label className="inline-check-label">
          <input
            type="checkbox"
            checked={normalizeLoudness}
            disabled={disabled}
            onChange={(e) => onToggleNormalize(e.target.checked)}
          />
          <span>{t.upload.normalizeLabel}</span>
        </label>
        <label className="inline-check-label">
          <input
            type="checkbox"
            checked={noiseReduction}
            disabled={disabled}
            onChange={(e) => onToggleNoiseReduction(e.target.checked)}
          />
          <span>{t.upload.noiseReductionLabel}</span>
        </label>
      </div>

      {/* 6. Offline First-Time Model Download Confirmation Dialog */}
      {pendingOfflineConfirm && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="offline-confirm-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCancelOfflineDownload();
          }}
        >
          <div className="modal-card modal-card-sm">
            <h2 id="offline-confirm-title" className="modal-title">
              {t.upload.offlineConfirmTitle}
            </h2>
            <p className="modal-body-text">
              {interpolate(t.upload.offlineConfirmBody, {
                size:
                  uiLanguage === 'ar'
                    ? activeOfflineModel.approxSizeAr
                    : activeOfflineModel.approxSizeEn,
              })}
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={onConfirmOfflineDownload}
              >
                {t.upload.offlineConfirmDownloadBtn}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onCancelOfflineDownload}
              >
                {t.upload.offlineConfirmCancelBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
