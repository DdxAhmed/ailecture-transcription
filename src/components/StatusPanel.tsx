import { MODEL_OPTIONS } from '../hooks/useTranscriber';
import { interpolate, type Translations } from '../i18n/translations';
import {
  formatBytes,
  formatDurationClock,
  formatMegabytesPair,
  formatSpeed,
} from '../lib/format';
import { XAI_DEFAULT_MODEL } from '../lib/providers';
import type {
  CompletedStep,
  ExecutionBackend,
  GroqChunkPhase,
  GroqChunkState,
  GroqModelId,
  ModelDownloadProgress,
  RateLimitCountdown,
  SelectedAudioInfo,
  TranscriberStatus,
  TranscriptionProviderId,
  TranscriptionProgress,
  UiLanguage,
  WhisperModelId,
} from '../types';
import { ProgressBar } from './ProgressBar';

interface StatusPanelProps {
  t: Translations;
  uiLanguage: UiLanguage;
  engine: TranscriptionProviderId;
  groqModel: GroqModelId;
  status: TranscriberStatus;
  isStalled: boolean;
  selectedAudio: SelectedAudioInfo | null;
  modelId: WhisperModelId;
  backend: ExecutionBackend | null;
  webgpuFallbackNotice: boolean;
  onDismissWebgpuNotice: () => void;
  downloadProgress: ModelDownloadProgress;
  groqChunks: GroqChunkState[];
  rateLimitCountdown: RateLimitCountdown | null;
  onRetryRateLimitNow: () => void;
  transcriptionProgress: TranscriptionProgress;
  completedSteps: CompletedStep[];
  canResume: boolean;
  onCancel: () => void;
  onResume: () => void;
  onStartOver: () => void;
}

const WAVE_BAR_HEIGHTS = [32, 58, 86, 44, 96, 64, 40, 78, 92, 52, 68, 36, 84, 60, 46, 74];

export function StatusPanel({
  t,
  uiLanguage,
  engine,
  groqModel,
  status,
  isStalled,
  selectedAudio,
  modelId,
  backend,
  webgpuFallbackNotice,
  onDismissWebgpuNotice,
  downloadProgress,
  groqChunks,
  rateLimitCountdown,
  onRetryRateLimitNow,
  transcriptionProgress,
  completedSteps,
  canResume,
  onCancel,
  onResume,
  onStartOver,
}: StatusPanelProps) {
  const modelMeta = MODEL_OPTIONS.find((m) => m.id === modelId) ?? MODEL_OPTIONS[0];
  const isBusy =
    status === 'decoding-audio' ||
    status === 'downloading-model' ||
    status === 'loading-model' ||
    status === 'transcribing';

  const statusMeta: Record<
    TranscriberStatus,
    { label: string; tone: 'neutral' | 'active' | 'success' | 'warning' | 'danger' }
  > = {
    idle: { label: t.processing.statusIdle, tone: 'neutral' },
    'file-selected': { label: t.processing.statusFileSelected, tone: 'neutral' },
    'decoding-audio': { label: t.processing.statusDecoding, tone: 'active' },
    'downloading-model': { label: t.processing.statusDownloading, tone: 'active' },
    'loading-model': { label: t.processing.statusLoading, tone: 'active' },
    transcribing: { label: t.processing.statusTranscribing, tone: 'active' },
    done: { label: t.processing.statusDone, tone: 'success' },
    cancelled: { label: t.processing.statusCancelled, tone: 'warning' },
    error: { label: t.processing.statusError, tone: 'danger' },
  };

  const badge = statusMeta[status];
  const speedText = formatSpeed(downloadProgress.speedBytesPerSec, uiLanguage);

  const chunkPhaseText = (phase: GroqChunkPhase, pct: number) => {
    switch (phase) {
      case 'pending':
        return t.processing.chunkPending;
      case 'uploading':
        return interpolate(t.processing.chunkUploading, { pct });
      case 'transcribing':
        return t.processing.chunkTranscribing;
      case 'rate-limited':
        return t.processing.chunkRateLimited;
      case 'failed':
        return t.processing.chunkFailed;
      case 'done':
        return t.processing.chunkDone;
    }
  };

  const activeModelDisplay =
    engine === 'groq'
      ? groqModel
      : engine === 'xai'
      ? XAI_DEFAULT_MODEL
      : modelMeta.shortTag;

  const backendDisplay =
    engine === 'groq'
      ? t.processing.backendGroq
      : engine === 'xai'
      ? t.processing.backendXai
      : backend === 'webgpu'
      ? t.processing.backendWebGpu
      : backend === 'wasm'
      ? t.processing.backendWasm
      : t.processing.backendChecking;

  return (
    <section
      className="surface-card processing-card"
      aria-label={t.processing.panelTitle}
      aria-live="polite"
    >
      <div className="status-panel-top">
        <div className="status-heading-group">
          <span className={`status-dot tone-${badge.tone}`} aria-hidden="true" />
          <h2 className="section-title-sm">{t.processing.panelTitle}</h2>
          <span className={`status-pill tone-${badge.tone}`}>{badge.label}</span>
        </div>

        <div className="runtime-chips">
          <span className="runtime-chip">
            {t.processing.modelChip}: <bdi dir="ltr">{activeModelDisplay}</bdi>
          </span>
          <span className="runtime-chip">
            {t.processing.backendChip}: {backendDisplay}
          </span>
        </div>
      </div>

      {isBusy && (
        <div className="processing-hero-strip">
          <div className="processing-file-info">
            {selectedAudio && (
              <>
                <strong dir="auto">{selectedAudio.name}</strong>
                <span>
                  <bdi dir="ltr">{selectedAudio.format}</bdi> ·{' '}
                  <bdi dir="ltr">{formatBytes(selectedAudio.sizeBytes, uiLanguage)}</bdi>
                  {selectedAudio.durationSeconds !== null ? (
                    <>
                      {' · '}
                      <bdi dir="ltr">{formatDurationClock(selectedAudio.durationSeconds)}</bdi>
                    </>
                  ) : null}
                </span>
              </>
            )}
          </div>

          <div className="processing-wave-viz" aria-hidden="true">
            {WAVE_BAR_HEIGHTS.map((h, i) => (
              <span
                key={i}
                className="processing-wave-bar"
                style={{
                  height: `${h}%`,
                  animationDelay: `${(i % 8) * 110}ms`,
                }}
              />
            ))}
          </div>

          <button type="button" className="btn btn-ghost-danger btn-sm" onClick={onCancel}>
            {t.processing.cancelBtn}
          </button>
        </div>
      )}

      {engine === 'offline' && webgpuFallbackNotice && (
        <div className="fallback-notice" role="status">
          <p>{t.processing.webgpuFallbackNotice}</p>
          <button type="button" className="btn-link-dismiss" onClick={onDismissWebgpuNotice}>
            {t.processing.dismiss}
          </button>
        </div>
      )}

      <div className="status-body">
        {status === 'decoding-audio' && (
          <div className="status-stack">
            <ProgressBar indeterminate label={t.processing.decodingTitle} />
            <p className="status-subnote">
              {engine === 'offline'
                ? t.processing.decodingOfflineNote
                : t.processing.decodingCloudNote}
            </p>
          </div>
        )}

        {status === 'downloading-model' && (
          <div className="status-stack">
            <ProgressBar
              percent={downloadProgress.percent}
              indeterminate={downloadProgress.totalBytes <= 0}
              label={t.processing.downloadingTitle}
              startMeta={formatMegabytesPair(
                downloadProgress.loadedBytes,
                downloadProgress.totalBytes,
                uiLanguage
              )}
              endMeta={
                speedText
                  ? `${t.processing.speed}: ${speedText}`
                  : t.processing.calculating
              }
            />
            <p className="status-subnote">{t.processing.downloadingOnceNote}</p>
          </div>
        )}

        {status === 'loading-model' && (
          <div className="status-stack">
            <ProgressBar indeterminate label={t.processing.loadingTitle} />
            <p className="status-subnote">{t.processing.loadingNote}</p>
          </div>
        )}

        {status === 'transcribing' && (
          <div className="status-stack">
            <ProgressBar
              percent={transcriptionProgress.percent}
              indeterminate={!transcriptionProgress.hasExactProgress}
              label={interpolate(
                engine === 'offline'
                  ? t.processing.transcribingOfflineChunk
                  : t.processing.transcribingCloudChunk,
                {
                  current: transcriptionProgress.currentChunk,
                  total: transcriptionProgress.totalChunks,
                }
              )}
              startMeta={`${t.processing.elapsed}: ${formatDurationClock(
                transcriptionProgress.elapsedSeconds
              )}`}
              endMeta={
                transcriptionProgress.estimatedRemainingSeconds !== null
                  ? `${t.processing.remaining}: ${formatDurationClock(
                      transcriptionProgress.estimatedRemainingSeconds
                    )}`
                  : !transcriptionProgress.hasExactProgress
                  ? t.processing.indeterminateNote
                  : `${t.processing.remaining}: ${t.processing.calculating}`
              }
            />

            {rateLimitCountdown && (
              <div className="rate-limit-box" role="status">
                <span>
                  {interpolate(t.processing.rateLimitBanner, {
                    chunk: rateLimitCountdown.chunkNumber,
                    sec: rateLimitCountdown.secondsRemaining,
                  })}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={onRetryRateLimitNow}
                >
                  {t.processing.retryNowBtn}
                </button>
              </div>
            )}

            {engine !== 'offline' && groqChunks.length > 0 && (
              <ul className="groq-chunks-list">
                {groqChunks.map((chunk) => (
                  <li key={chunk.index} className={`groq-chunk-row phase-${chunk.phase}`}>
                    <div className="groq-chunk-info">
                      <strong>
                        {t.processing.chunkLabel}{' '}
                        <bdi dir="ltr">{chunk.index + 1}</bdi>
                      </strong>
                      <span dir="ltr">
                        ({formatDurationClock(chunk.startSec)} – {formatDurationClock(chunk.endSec)} ·{' '}
                        {formatBytes(chunk.wavSizeBytes, uiLanguage)})
                      </span>
                    </div>
                    <span className={`groq-chunk-status phase-${chunk.phase}`}>
                      {chunkPhaseText(chunk.phase, chunk.uploadPercent)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {status === 'cancelled' && (
          <div className="cancelled-summary">
            <p className="status-message-strong">{t.processing.cancelledTitle}</p>
            <p className="status-subnote">{t.processing.cancelledDesc}</p>
            <div className="inline-actions">
              {canResume && (
                <button type="button" className="btn btn-primary btn-sm" onClick={onResume}>
                  {t.processing.resumeBtn}
                </button>
              )}
              <button type="button" className="btn btn-secondary btn-sm" onClick={onStartOver}>
                {t.processing.startOverBtn}
              </button>
            </div>
          </div>
        )}
      </div>

      {isBusy && isStalled && !rateLimitCountdown && (
        <div className="stall-reassurance" role="status">
          {t.processing.stallNotice}
        </div>
      )}

      {isBusy && <div className="keep-open-warning">{t.processing.keepOpenWarning}</div>}

      {completedSteps.length > 0 && (
        <ul className="steps-timeline" aria-label={t.processing.completedStepsTitle}>
          {completedSteps.map((step) => (
            <li key={step.key} className="timeline-item">
              <span className="timeline-check" aria-hidden="true">
                ✓
              </span>
              <span>{uiLanguage === 'ar' ? step.labelAr : step.labelEn}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
