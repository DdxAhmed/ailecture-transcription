import { interpolate, type Translations } from '../i18n/translations';
import { formatBytes, formatDurationClock } from '../lib/format';
import type {
  CompletedStep,
  GroqChunkPhase,
  GroqChunkState,
  GroqModelId,
  RateLimitCountdown,
  SelectedAudioInfo,
  TranscriberStatus,
  TranscriptionProgress,
  UiLanguage,
} from '../types';
import { ProgressBar } from './ProgressBar';

interface StatusPanelProps {
  t: Translations;
  uiLanguage: UiLanguage;
  groqModel: GroqModelId;
  status: TranscriberStatus;
  isStalled: boolean;
  selectedAudio: SelectedAudioInfo | null;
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
  groqModel,
  status,
  isStalled,
  selectedAudio,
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
  const isBusy =
    status === 'inspecting-audio' ||
    status === 'preprocessing-audio' ||
    status === 'transcribing' ||
    status === 'processing-transcript';

  const statusMeta: Record<
    TranscriberStatus,
    { label: string; tone: 'neutral' | 'active' | 'success' | 'warning' | 'danger' }
  > = {
    idle: { label: t.processing.statusIdle, tone: 'neutral' },
    'inspecting-audio': { label: t.processing.statusInspecting, tone: 'active' },
    'file-selected': { label: t.processing.statusFileSelected, tone: 'neutral' },
    'preprocessing-audio': { label: t.processing.statusPreprocessing, tone: 'active' },
    transcribing: { label: t.processing.statusTranscribing, tone: 'active' },
    'processing-transcript': { label: t.processing.statusProcessingTranscript, tone: 'active' },
    done: { label: t.processing.statusDone, tone: 'success' },
    cancelled: { label: t.processing.statusCancelled, tone: 'warning' },
    error: { label: t.processing.statusError, tone: 'danger' },
  };

  const badge = statusMeta[status];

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
            {t.processing.providerChip}: <bdi dir="ltr">{t.processing.providerGroq}</bdi>
          </span>
          <span className="runtime-chip">
            {t.processing.modelChip}: <bdi dir="ltr">{groqModel}</bdi>
          </span>
          {transcriptionProgress.apiRequestsUsed > 0 && (
            <span className="runtime-chip">
              {t.processing.apiRequestsLabel}:{' '}
              <bdi dir="ltr">{transcriptionProgress.apiRequestsUsed}</bdi> ·{' '}
              {t.processing.billedDurationLabel}:{' '}
              <bdi dir="ltr">{formatDurationClock(transcriptionProgress.billedSecondsUsed)}</bdi>
            </span>
          )}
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

          {status !== 'inspecting-audio' && (
            <button type="button" className="btn btn-ghost-danger btn-sm" onClick={onCancel}>
              {t.processing.cancelBtn}
            </button>
          )}
        </div>
      )}

      <div className="status-body">
        {status === 'inspecting-audio' && (
          <div className="status-stack">
            <ProgressBar indeterminate label={t.processing.inspectingTitle} />
            <p className="status-subnote">{t.processing.inspectingNote}</p>
          </div>
        )}

        {status === 'preprocessing-audio' && (
          <div className="status-stack">
            <ProgressBar indeterminate label={t.processing.preprocessingTitle} />
            <p className="status-subnote">{t.processing.preprocessingNote}</p>
          </div>
        )}

        {status === 'processing-transcript' && (
          <div className="status-stack">
            <ProgressBar indeterminate label={t.processing.processingTranscriptTitle} />
          </div>
        )}

        {status === 'transcribing' && (
          <div className="status-stack">
            <ProgressBar
              percent={transcriptionProgress.percent}
              indeterminate={!transcriptionProgress.hasExactProgress}
              label={interpolate(t.processing.transcribingChunk, {
                current: transcriptionProgress.currentChunk,
                total: transcriptionProgress.totalChunks,
              })}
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

            {groqChunks.length > 0 && (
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
                        {formatBytes(chunk.byteLength, uiLanguage)})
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

      {isBusy && status !== 'inspecting-audio' && (
        <div className="keep-open-warning">{t.processing.keepOpenWarning}</div>
      )}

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
