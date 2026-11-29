export type UiLanguage = 'ar' | 'en';
export type ThemeMode = 'dark' | 'light' | 'auto';
export type TranscriptFontSize = 'sm' | 'md' | 'lg' | 'xl';
export type AppRoute = 'home' | 'transcribe' | 'history' | 'settings' | 'about';
export type SettingsTab = 'keys' | 'transcription' | 'appearance' | 'data';

export type TranscriptionProviderId = 'groq' | 'xai' | 'offline';
/** Backwards-compatible alias */
export type TranscriptionEngine = TranscriptionProviderId;

export type GroqModelId = 'whisper-large-v3-turbo' | 'whisper-large-v3';
export type XaiModelId = 'grok-voice-transcribe-2.0';

export type WhisperModelId =
  | 'onnx-community/whisper-tiny'
  | 'onnx-community/whisper-base'
  | 'onnx-community/whisper-small';

export type CloudModelId = GroqModelId | XaiModelId;

/**
 * Three explicit recording language modes:
 * - 'ar': Arabic speech
 * - 'en': English speech
 * - 'mixed': Arabic + English code-switching (omits forced language parameter)
 */
export type LectureLanguage = 'ar' | 'en' | 'mixed';

export type KeyStorageScope = 'local' | 'session';

export type TranscriberStatus =
  | 'idle'
  | 'file-selected'
  | 'downloading-model'
  | 'loading-model'
  | 'decoding-audio'
  | 'transcribing'
  | 'done'
  | 'cancelled'
  | 'error';

export type ExecutionBackend = 'webgpu' | 'wasm';

export interface ModelOption {
  id: WhisperModelId;
  shortTag: string;
  approxSizeMB: number;
  approxSizeAr: string;
  approxSizeEn: string;
  expectedSpeedAr: string;
  expectedSpeedEn: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  poorForArabic?: boolean;
}

export interface CloudModelOption {
  id: CloudModelId;
  provider: 'groq' | 'xai';
  labelAr: string;
  labelEn: string;
  costNoteAr: string;
  costNoteEn: string;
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
  | 'file-ready'
  | 'audio-decoded'
  | 'model-downloaded'
  | 'model-loaded'
  | 'cloud-uploaded'
  | 'transcribed';

export interface CompletedStep {
  key: TimelineStepKey;
  labelAr: string;
  labelEn: string;
}

export interface SelectedAudioInfo {
  file: File;
  name: string;
  format: string;
  sizeBytes: number;
  durationSeconds: number | null;
}

export interface AudioProcessingOptions {
  normalizeLoudness: boolean;
  noiseReduction: boolean;
}

export interface TerminologyPreset {
  id: string;
  name: string;
  terms: string;
  createdAt: string;
}

export interface ModelDownloadProgress {
  loadedBytes: number;
  totalBytes: number;
  percent: number;
  speedBytesPerSec: number;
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
  wavSizeBytes: number;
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
}

export type SegmentQualityLevel =
  | 'good'
  | 'needs-review'
  | 'low-confidence'
  | 'possible-silence';

export interface WordTimestamp {
  word: string;
  startSec: number;
  endSec: number;
  confidence?: number;
  speaker?: number;
}

export interface TranscriptSegment {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
  avgLogprob?: number;
  noSpeechProb?: number;
  compressionRatio?: number;
  confidence?: number;
  speaker?: number;
  quality?: SegmentQualityLevel;
}

export interface QualityThresholds {
  reviewLogprob: number;
  lowLogprob: number;
  silenceProb: number;
  maxCompressionRatio: number;
  reviewConfidence: number;
  lowConfidence: number;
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
  engine: TranscriptionProviderId;
  modelUsed: string;
  audioLanguage: LectureLanguage;
  terminologyUsed?: string;
  transcript: string;
  segments: TranscriptSegment[];
  wordCount: number;
}

export interface ProviderComparisonRun {
  id: string;
  provider: 'groq' | 'xai';
  model: CloudModelId;
  durationMs: number;
  wordCount: number;
  reviewSegmentCount: number;
  transcript: string;
  error?: string;
}

export interface UserPreferences {
  uiLanguage: UiLanguage;
  theme: ThemeMode;
  transcriptFontSize: TranscriptFontSize;
  includeTimestamps: boolean;
  keyStorageScope: KeyStorageScope;
  defaultEngine: TranscriptionProviderId;
  defaultGroqModel: GroqModelId;
  defaultXaiModel: XaiModelId;
  defaultAudioLanguage: LectureLanguage;
  defaultOfflineModel: WhisperModelId;
  normalizeLoudness: boolean;
  noiseReduction: boolean;
}

export type ErrorCode =
  | 'AUDIO_DECODE_FAILED'
  | 'OUT_OF_MEMORY'
  | 'MODEL_DOWNLOAD_FAILED'
  | 'QUOTA_EXCEEDED'
  | 'WEBGPU_CRASHED'
  | 'WORKER_CRASHED'
  | 'BROWSER_NOT_SUPPORTED'
  | 'OFFLINE_UNCACHED'
  | 'GROQ_MISSING_OR_INVALID_KEY'
  | 'XAI_MISSING_OR_INVALID_KEY'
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
  suggestOfflineFallback?: boolean;
}

export interface AudioWindow {
  /** Sample index where encoded audio starts (includes overlap lead-in for chunks > 0) */
  start: number;
  /** Sample index where encoded audio ends */
  end: number;
  /** Authoritative non-overlapping start sample index in the lecture timeline */
  logicalStart: number;
}

export interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
}

export type WorkerRequestMessage =
  | { type: 'probe-backend' }
  | { type: 'prepare-model'; modelId: WhisperModelId; forceWasm?: boolean }
  | {
      type: 'transcribe-chunk';
      chunkId: number;
      samples: Float32Array;
      modelId: WhisperModelId;
      language: LectureLanguage;
    };

export type WorkerResponseMessage =
  | {
      type: 'backend-info';
      backend: ExecutionBackend;
      fellBackFromWebGpu?: boolean;
      fallbackReason?: string;
    }
  | {
      type: 'model-downloading';
      loadedBytes: number;
      totalBytes: number;
      percent: number;
      speedBytesPerSec: number;
    }
  | {
      type: 'model-loading';
      modelId: WhisperModelId;
    }
  | {
      type: 'model-ready';
      modelId: WhisperModelId;
      backend: ExecutionBackend;
      hadNetworkDownload: boolean;
    }
  | {
      type: 'chunk-complete';
      chunkId: number;
      text: string;
      backend: ExecutionBackend;
    }
  | {
      type: 'worker-error';
      stage: 'load' | 'transcribe';
      rawName: string;
      rawMessage: string;
      rawStack?: string;
    };
