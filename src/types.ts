export type UiLanguage = 'ar' | 'en';
export type ThemeMode = 'dark' | 'light' | 'auto';
export type TranscriptFontSize = 'sm' | 'md' | 'lg' | 'xl';
export type AppRoute = 'home' | 'transcribe' | 'history' | 'settings' | 'about';
export type SettingsTab = 'keys' | 'transcription' | 'appearance' | 'data';

export type GroqModelId = 'whisper-large-v3-turbo' | 'whisper-large-v3';

/**
 * Exactly three recording language options:
 * - 'auto' (PERMANENT DEFAULT): Automatic language detection (omits `language` parameter;
 *   preserves Arabic in Arabic script, English in Latin script, and natural code-switching).
 * - 'ar': Arabic only (`language: "ar"`).
 * - 'en': English only (`language: "en"`).
 */
export type LectureLanguage = 'auto' | 'ar' | 'en';

export type AudioSourceMode = 'original' | 'optimized';
export type GroqAccountTier = 'free' | 'developer';
export type KeyStorageScope = 'local' | 'session';

export type TranscriberStatus =
  | 'idle'
  | 'inspecting-audio'
  | 'file-selected'
  | 'preprocessing-audio'
  | 'transcribing'
  | 'processing-transcript'
  | 'done'
  | 'cancelled'
  | 'error';

export interface GroqModelOption {
  id: GroqModelId;
  labelAr: string;
  labelEn: string;
  costNoteAr: string;
  costNoteEn: string;
  hourlyRateUsd: number;
  descAr: string;
  descEn: string;
}

export interface LanguageOption {
  id: LectureLanguage;
  labelAr: string;
  labelEn: string;
  hintAr: string;
  hintEn: string;
}

export type TimelineStepKey =
  | 'audio-inspected'
  | 'audio-preprocessed'
  | 'groq-uploaded'
  | 'transcribed'
  | 'transcript-processed';

export interface CompletedStep {
  key: TimelineStepKey;
  labelAr: string;
  labelEn: string;
}

export interface AudioInspectionReport {
  durationSeconds: number;
  sizeBytes: number;
  sampleRateHz: number;
  channels: number;
  stereoCorrelation: number | null;
  hasPhaseCancellationRisk: boolean;
  peakLinear: number;
  peakDbFs: number;
  rmsLinear: number;
  rmsDbFs: number;
  clippedSamples: number;
  hasClippingWarning: boolean;
  isQuietRecording: boolean;
  hasLowFrequencyRumble: boolean;
  longSilenceCount: number;
  longSilenceSeconds: number;
  recommendedMode: AudioSourceMode;
  operationsNeeded: Array<
    'stereo-to-mono' | 'phase-align' | 'resample-16k' | 'normalize-volume' | 'hum-filter' | 'trim-long-silence' | 'flac-compress'
  >;
}

export interface TimelineAnchor {
  compactedSec: number;
  originalSec: number;
}

export interface SelectedAudioInfo {
  file: File;
  name: string;
  format: string;
  sizeBytes: number;
  durationSeconds: number | null;
  inspection?: AudioInspectionReport | null;
}

export type GroqChunkPhase =
  | 'pending'
  | 'uploading'
  | 'transcribing'
  | 'rate-limited'
  | 'failed'
  | 'done';

export interface GroqChunkState {
  index: number;
  startSec: number;
  endSec: number;
  byteLength: number;
  phase: GroqChunkPhase;
  uploadPercent: number;
}

export interface RateLimitCountdown {
  secondsRemaining: number;
  totalWaitSeconds: number;
  chunkNumber: number;
  attempt: number;
}

export interface TranscriptionProgress {
  percent: number;
  hasExactProgress: boolean;
  currentChunk: number;
  totalChunks: number;
  processedSeconds: number;
  totalAudioSeconds: number;
  elapsedSeconds: number;
  estimatedRemainingSeconds: number | null;
  apiRequestsUsed: number;
  billedSecondsUsed: number;
}

export type SegmentQualityLevel =
  | 'good'
  | 'needs-review'
  | 'low-confidence'
  | 'possible-silence';

export interface TranscriptSegment {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
  avgLogprob?: number;
  noSpeechProb?: number;
  compressionRatio?: number;
  quality?: SegmentQualityLevel;
}

export interface QualityThresholds {
  reviewLogprob: number;
  lowLogprob: number;
  silenceProb: number;
  maxCompressionRatio: number;
}

export interface TranscriptEvaluationMetrics {
  wordErrorRate: number;
  characterErrorRate: number;
  arabicWordAccuracy: number;
  englishTermAccuracy: number;
  missingWordCount: number;
  duplicatedWordCount: number;
}

export interface GroqModelComparisonRun {
  id: string;
  label: string;
  model: GroqModelId;
  audioMode: AudioSourceMode;
  durationMs: number;
  uploadBytes: number;
  apiRequests: number;
  billedSeconds: number;
  wordCount: number;
  reviewSegmentCount: number;
  transcript: string;
  metrics?: TranscriptEvaluationMetrics;
  error?: string;
}

export interface TranscriptSession {
  id: string;
  title: string;
  fileName: string;
  fileFormat: string;
  fileSizeBytes: number;
  durationSeconds: number | null;
  createdAt: string;
  updatedAt: string;
  status: 'completed' | 'cancelled';
  modelUsed: string;
  audioLanguage: LectureLanguage;
  audioModeUsed?: AudioSourceMode;
  transcript: string;
  segments: TranscriptSegment[];
  wordCount: number;
}

export interface UserPreferences {
  uiLanguage: UiLanguage;
  theme: ThemeMode;
  transcriptFontSize: TranscriptFontSize;
  includeTimestamps: boolean;
  keyStorageScope: KeyStorageScope;
  groqTier: GroqAccountTier;
  defaultGroqModel: GroqModelId;
  defaultAudioLanguage: LectureLanguage;
  defaultAudioMode: AudioSourceMode;
}

export type ErrorCode =
  | 'AUDIO_DECODE_FAILED'
  | 'OUT_OF_MEMORY'
  | 'QUOTA_EXCEEDED'
  | 'BROWSER_NOT_SUPPORTED'
  | 'GROQ_MISSING_OR_INVALID_KEY'
  | 'GROQ_RATE_LIMITED'
  | 'GROQ_FILE_TOO_LARGE'
  | 'GROQ_NETWORK_OFFLINE'
  | 'GROQ_CORS_BLOCKED'
  | 'GROQ_SERVER_ERROR'
  | 'UNKNOWN_ERROR';

export interface MappedAppError {
  code: ErrorCode;
  title: string;
  reason: string;
  fix: string;
  technicalDetails: string;
  suggestOpenSettings?: boolean;
  suggestOriginalAudioRetry?: boolean;
}

export interface AudioWindow {
  /** Sample index where encoded audio starts (includes overlap lead-in for chunks > 0) */
  start: number;
  /** Sample index where encoded audio ends */
  end: number;
  /** Authoritative non-overlapping start sample index in the timeline */
  logicalStart: number;
}

export interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
}
