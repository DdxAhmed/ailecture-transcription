export type UiLanguage = 'ar' | 'en';
export type ThemeMode = 'dark' | 'light';
export type TranscriptFontSize = 'sm' | 'md' | 'lg' | 'xl';
export type AppRoute = 'home' | 'transcribe' | 'history' | 'settings';

export type TranscriptionEngine = 'groq' | 'offline';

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

export type WhisperModelId =
  | 'onnx-community/whisper-tiny'
  | 'onnx-community/whisper-base'
  | 'onnx-community/whisper-small';

export type LectureLanguage = 'ar' | 'en' | 'auto';

export type ExecutionBackend = 'webgpu' | 'wasm';

export interface ModelOption {
  id: WhisperModelId;
  shortTag: string;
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
  | 'groq-uploaded'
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

export interface TranscriptSegment {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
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
  engine: TranscriptionEngine;
  modelUsed: string;
  audioLanguage: LectureLanguage;
  transcript: string;
  segments: TranscriptSegment[];
  wordCount: number;
}

export interface UserPreferences {
  uiLanguage: UiLanguage;
  theme: ThemeMode;
  transcriptFontSize: TranscriptFontSize;
  includeTimestamps: boolean;
  defaultEngine: TranscriptionEngine;
  defaultAudioLanguage: LectureLanguage;
  defaultOfflineModel: WhisperModelId;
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
  start: number;
  end: number;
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
