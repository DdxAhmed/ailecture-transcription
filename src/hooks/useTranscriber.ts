import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CHUNK_OVERLAP_SECONDS,
  computeWaveformPeaks,
  decodeAudioTo16kHzMono,
  detectFileFormatLabel,
  encodeWav16BitMono,
  estimateWavByteLength,
  GROQ_WINDOW_MAX_SECONDS,
  GROQ_WINDOW_MIN_SEARCH_SECONDS,
  isSilentChunk,
  OFFLINE_WINDOW_MAX_SECONDS,
  OFFLINE_WINDOW_MIN_SEARCH_SECONDS,
  probeAudioDurationSeconds,
  splitAudioIntoWindows,
  TARGET_SAMPLE_RATE,
} from '../lib/audio';
import { checkBrowserCapabilities, mapToArabicError } from '../lib/errors';
import { countWords } from '../lib/format';
import {
  buildHistoryBackupJson,
  clearAllTranscriptHistory,
  createSessionId,
  deleteTranscriptSession,
  importHistoryBackupJson,
  loadTranscriptHistory,
  renameTranscriptSession,
  upsertTranscriptSession,
} from '../lib/historyStorage';
import {
  deleteProviderApiKey,
  getProviderApiKey,
  saveProviderApiKey,
} from '../lib/keyStorage';
import {
  CLOUD_MODEL_OPTIONS,
  ProviderApiError,
  transcribeChunkWithCloudProvider,
  XAI_DEFAULT_MODEL,
} from '../lib/providers';
import { countFlaggedSegments } from '../lib/quality';
import {
  buildWhisperPrompt,
  deleteTerminologyPreset,
  getStoredDraftTerminology,
  loadTerminologyPresets,
  mergeChunkTextWithoutDuplicates,
  saveTerminologyPreset,
  setStoredDraftTerminology,
} from '../lib/terminologyStorage';
import { useWakeLock } from './useWakeLock';
import type {
  AudioWindow,
  CloudModelId,
  CompletedStep,
  ExecutionBackend,
  GroqChunkPhase,
  GroqChunkState,
  GroqModelId,
  LanguageOption,
  LectureLanguage,
  MappedAppError,
  ModelDownloadProgress,
  ModelOption,
  ProviderComparisonRun,
  RateLimitCountdown,
  SelectedAudioInfo,
  TerminologyPreset,
  TimelineStepKey,
  TranscriberStatus,
  TranscriptionProviderId,
  TranscriptionProgress,
  TranscriptSegment,
  TranscriptSession,
  UserPreferences,
  WhisperModelId,
  WorkerRequestMessage,
  WorkerResponseMessage,
} from '../types';

export { CLOUD_MODEL_OPTIONS };

export const MODEL_OPTIONS: ModelOption[] = [
  {
    id: 'onnx-community/whisper-small',
    shortTag: 'whisper-small',
    approxSizeMB: 250,
    approxSizeAr: '~250 م.ب',
    approxSizeEn: '~250 MB',
    expectedSpeedAr: 'الأبطأ محلياً (1×–3×، الأفضل دقةً)',
    expectedSpeedEn: 'Slowest locally (1x–3x, best accuracy)',
    nameAr: 'دقيق — whisper-small (الافتراضي بدون إنترنت)',
    nameEn: 'Accurate — whisper-small (Offline Default)',
    descriptionAr: 'الخيار الموصى به في الوضع المحلي للحصول على دقة مقبولة مع العربية.',
    descriptionEn: 'Recommended offline model for usable Arabic transcription accuracy.',
    poorForArabic: false,
  },
  {
    id: 'onnx-community/whisper-base',
    shortTag: 'whisper-base',
    approxSizeMB: 80,
    approxSizeAr: '~80 م.ب',
    approxSizeEn: '~80 MB',
    expectedSpeedAr: 'متوسط (3×–6×)',
    expectedSpeedEn: 'Medium (3x–6x)',
    nameAr: 'متوسط — whisper-base (ضعيف للعربية)',
    nameEn: 'Balanced — whisper-base (Weak for Arabic)',
    descriptionAr: 'مناسب للتسجيلات الإنجليزية السريعة لكنه ضعيف مع المحاضرات العربية.',
    descriptionEn: 'Suitable for quick English audio, but weak on Arabic lectures.',
    poorForArabic: true,
  },
  {
    id: 'onnx-community/whisper-tiny',
    shortTag: 'whisper-tiny',
    approxSizeMB: 45,
    approxSizeAr: '~45 م.ب',
    approxSizeEn: '~45 MB',
    expectedSpeedAr: 'سريع جداً (5×–10×)',
    expectedSpeedEn: 'Fastest (5x–10x)',
    nameAr: 'سريع جداً — whisper-tiny (ضعيف جداً للعربية)',
    nameEn: 'Fastest — whisper-tiny (Very Weak for Arabic)',
    descriptionAr: 'الأخف على ذاكرة الهواتف القديمة لكنه يخطئ كثيراً مع العربية.',
    descriptionEn: 'Lightest memory footprint, but produces frequent errors in Arabic.',
    poorForArabic: true,
  },
];

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    id: 'ar',
    labelAr: 'العربية',
    labelEn: 'Arabic',
    hintAr: 'تثبيت اللغة على العربية للمحاضرات العربية الخالصة وتجنّب الترجمة.',
    hintEn: 'Forces Arabic recognition for primarily Arabic speech without translation.',
  },
  {
    id: 'mixed',
    labelAr: 'العربية + الإنجليزية (مختلط)',
    labelEn: 'Arabic + English (Mixed)',
    hintAr: 'مثالي للمحاضرات العلمية التي تتنقل بين الشرح العربي والمصطلحات الإنجليزية بالحروف اللاتينية.',
    hintEn: 'Ideal for bilingual code-switching lectures — keeps Arabic in Arabic script and technical terms in Latin script.',
  },
  {
    id: 'en',
    labelAr: 'الإنجليزية',
    labelEn: 'English',
    hintAr: 'للمحاضرات المشروحة بالكامل باللغة الإنجليزية.',
    hintEn: 'Best for lectures delivered completely in English.',
  },
];

const STALL_THRESHOLD_MS = 20_000;
const MAX_CLOUD_429_AUTO_RETRIES = 4;
const CACHED_MODELS_TRACKER_KEY = 'tafreegh_cached_offline_models_v1';

function getKnownCachedModels(): Set<string> {
  try {
    const raw = localStorage.getItem(CACHED_MODELS_TRACKER_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr) : new Set();
  } catch {
    return new Set();
  }
}

function recordModelCached(modelId: string): void {
  try {
    const current = getKnownCachedModels();
    current.add(modelId);
    localStorage.setItem(CACHED_MODELS_TRACKER_KEY, JSON.stringify(Array.from(current)));
  } catch {
    // ignore
  }
}

const STEP_LABELS: Record<TimelineStepKey, { ar: string; en: string }> = {
  'file-ready': {
    ar: 'تم اختيار ملف المحاضرة والتحقق منه',
    en: 'Audio file selected and validated',
  },
  'audio-decoded': {
    ar: 'تمت قراءة الصوت وتهيئته (16 كيلوهرتز أحادي القناة)',
    en: 'Audio decoded and conditioned at 16 kHz mono',
  },
  'model-downloaded': {
    ar: 'اكتمل تنزيل الموديل المحلي وحفظه للعمل دون إنترنت',
    en: 'Local model downloaded and cached for offline use',
  },
  'model-loaded': {
    ar: 'تم تجهيز الموديل المحلي في ذاكرة الجهاز',
    en: 'Local model initialized in memory',
  },
  'cloud-uploaded': {
    ar: 'اكتملت معالجة جميع مقاطع الصوت عبر المزوّد السحابي',
    en: 'All audio chunks processed via cloud provider',
  },
  transcribed: {
    ar: 'اكتمل تفريغ المحاضرة وحُفظت الجلسة محلياً',
    en: 'Transcription completed and saved locally',
  },
};

const ACTIVE_WORKING_STATES: ReadonlySet<TranscriberStatus> = new Set([
  'downloading-model',
  'loading-model',
  'decoding-audio',
  'transcribing',
]);

export function useTranscriber(preferences: UserPreferences) {
  const [engine, setEngineState] = useState<TranscriptionProviderId>(preferences.defaultEngine);
  const [groqModel, setGroqModel] = useState<GroqModelId>(preferences.defaultGroqModel);
  const [groqApiKey, setGroqApiKeyState] = useState<string>(() => getProviderApiKey('groq'));
  const [xaiApiKey, setXaiApiKeyState] = useState<string>(() => getProviderApiKey('xai'));

  const [status, setStatus] = useState<TranscriberStatus>('idle');
  const [selectedAudio, setSelectedAudio] = useState<SelectedAudioInfo | null>(null);
  const [audioObjectUrl, setAudioObjectUrl] = useState<string | null>(null);
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>([]);

  const [modelId, setModelId] = useState<WhisperModelId>(preferences.defaultOfflineModel);
  const [language, setLanguage] = useState<LectureLanguage>(preferences.defaultAudioLanguage);
  const [terminology, setTerminologyState] = useState<string>(() => getStoredDraftTerminology());
  const [terminologyPresets, setTerminologyPresets] = useState<TerminologyPreset[]>(() =>
    loadTerminologyPresets()
  );

  const [pendingOfflineConfirm, setPendingOfflineConfirm] = useState<boolean>(false);
  const [backend, setBackend] = useState<ExecutionBackend | null>(null);
  const [webgpuFallbackNotice, setWebgpuFallbackNotice] = useState<boolean>(false);

  const [downloadProgress, setDownloadProgress] = useState<ModelDownloadProgress>({
    loadedBytes: 0,
    totalBytes: 0,
    percent: 0,
    speedBytesPerSec: 0,
  });

  const [groqChunks, setGroqChunks] = useState<GroqChunkState[]>([]);
  const [rateLimitCountdown, setRateLimitCountdown] = useState<RateLimitCountdown | null>(null);

  const [transcriptionProgress, setTranscriptionProgress] = useState<TranscriptionProgress>({
    percent: 0,
    hasExactProgress: false,
    currentChunk: 0,
    totalChunks: 0,
    processedSeconds: 0,
    totalAudioSeconds: 0,
    elapsedSeconds: 0,
    estimatedRemainingSeconds: null,
  });

  const [completedSteps, setCompletedSteps] = useState<CompletedStep[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [sessionTitle, setSessionTitle] = useState<string>('');
  const [transcript, setTranscriptState] = useState<string>('');
  const [segments, setSegments] = useState<TranscriptSegment[]>([]);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved');
  const [totalTimeTakenSeconds, setTotalTimeTakenSeconds] = useState<number>(0);
  const [appError, setAppError] = useState<MappedAppError | null>(null);
  const [isStalled, setIsStalled] = useState<boolean>(false);

  // Provider A/B Comparison State
  const [isComparing, setIsComparing] = useState<boolean>(false);
  const [comparisonRuns, setComparisonRuns] = useState<ProviderComparisonRun[]>([]);

  // Persistent History
  const initialHistory = useRef(loadTranscriptHistory());
  const [historySessions, setHistorySessions] = useState<TranscriptSession[]>(
    initialHistory.current.sessions
  );
  const [historyLoadError] = useState<boolean>(initialHistory.current.error);

  const workerRef = useRef<Worker | null>(null);
  const statusRef = useRef<TranscriberStatus>('idle');
  statusRef.current = status;

  const prefsRef = useRef(preferences);
  prefsRef.current = preferences;

  const decodedAudioRef = useRef<Float32Array | null>(null);
  const decodedForFileRef = useRef<File | null>(null);
  const windowsRef = useRef<AudioWindow[]>([]);
  const windowsEngineRef = useRef<TranscriptionProviderId | null>(null);
  const nextWindowIndexRef = useRef<number>(0);
  const runTokenRef = useRef<number>(0);
  const audioObjectUrlRef = useRef<string | null>(null);

  const cloudAbortRef = useRef<AbortController | null>(null);
  const skipRateLimitWaitRef = useRef<(() => void) | null>(null);

  const activeRunStartedAtRef = useRef<number>(0);
  const accumulatedElapsedSecRef = useRef<number>(0);
  const processedAudioAtRunStartRef = useRef<number>(0);
  const lastActivityAtRef = useRef<number>(Date.now());
  const autoSaveTimerRef = useRef<number | null>(null);

  const pendingModelReadyRef = useRef<{
    resolve: () => void;
    reject: (err: Error) => void;
  } | null>(null);

  const pendingChunkRef = useRef<{
    chunkId: number;
    resolve: (text: string) => void;
    reject: (err: Error) => void;
  } | null>(null);

  const isWorking = ACTIVE_WORKING_STATES.has(status);
  useWakeLock(isWorking);

  useEffect(() => {
    return () => {
      if (audioObjectUrlRef.current) {
        URL.revokeObjectURL(audioObjectUrlRef.current);
      }
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, []);

  const setTerminology = useCallback((value: string) => {
    setTerminologyState(value);
    setStoredDraftTerminology(value);
  }, []);

  const addTerminologyPreset = useCallback(
    (name: string) => {
      if (!terminology.trim() || !name.trim()) return;
      setTerminologyPresets((prev) => saveTerminologyPreset(prev, name, terminology));
    },
    [terminology]
  );

  const removeTerminologyPreset = useCallback((id: string) => {
    setTerminologyPresets((prev) => deleteTerminologyPreset(prev, id));
  }, []);

  const setManagedAudioUrl = useCallback((file: File | null) => {
    if (audioObjectUrlRef.current) {
      URL.revokeObjectURL(audioObjectUrlRef.current);
      audioObjectUrlRef.current = null;
    }
    if (file) {
      const nextUrl = URL.createObjectURL(file);
      audioObjectUrlRef.current = nextUrl;
      setAudioObjectUrl(nextUrl);
    } else {
      setAudioObjectUrl(null);
    }
  }, []);

  const touchActivity = useCallback(() => {
    lastActivityAtRef.current = Date.now();
    setIsStalled(false);
  }, []);

  const markStepCompleted = useCallback((key: TimelineStepKey) => {
    setCompletedSteps((prev) => {
      if (prev.some((s) => s.key === key)) return prev;
      return [
        ...prev,
        { key, labelAr: STEP_LABELS[key].ar, labelEn: STEP_LABELS[key].en },
      ];
    });
  }, []);

  const persistSessionSnapshot = useCallback(
    (params: {
      id: string;
      title: string;
      text: string;
      segs: TranscriptSegment[];
      sessionStatus: 'completed' | 'cancelled';
      targetEngine: TranscriptionProviderId;
      usedModel: string;
      lang: LectureLanguage;
      termsUsed?: string;
      audioInfo: SelectedAudioInfo | null;
      existingCreatedAt?: string;
    }) => {
      const nowIso = new Date().toISOString();
      const session: TranscriptSession = {
        id: params.id,
        title: params.title.trim() || params.audioInfo?.name || 'Lecture',
        fileName: params.audioInfo?.name || params.title || 'audio',
        fileFormat: params.audioInfo?.format || 'AUDIO',
        fileSizeBytes: params.audioInfo?.sizeBytes || 0,
        durationSeconds: params.audioInfo?.durationSeconds ?? null,
        createdAt: params.existingCreatedAt || nowIso,
        updatedAt: nowIso,
        status: params.sessionStatus,
        engine: params.targetEngine,
        modelUsed: params.usedModel,
        audioLanguage: params.lang,
        terminologyUsed: params.termsUsed?.trim() || undefined,
        transcript: params.text,
        segments: params.segs,
        wordCount: countWords(params.text),
      };
      setHistorySessions((prev) => upsertTranscriptSession(prev, session));
      setSaveStatus('saved');
    },
    []
  );

  const scheduleAutoSave = useCallback(
    (nextText: string, nextTitle: string, nextSegments?: TranscriptSegment[]) => {
      if (!activeSessionId || isWorking) return;
      setSaveStatus('saving');
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
      }
      autoSaveTimerRef.current = window.setTimeout(() => {
        setHistorySessions((prev) => {
          const existing = prev.find((s) => s.id === activeSessionId);
          if (!existing) return prev;
          const updated: TranscriptSession = {
            ...existing,
            title: nextTitle.trim() || existing.title,
            transcript: nextText,
            segments: nextSegments ?? existing.segments,
            wordCount: countWords(nextText),
            updatedAt: new Date().toISOString(),
          };
          return upsertTranscriptSession(prev, updated);
        });
        setSaveStatus('saved');
      }, 400);
    },
    [activeSessionId, isWorking]
  );

  const setTranscript = useCallback(
    (value: string) => {
      setTranscriptState(value);
      scheduleAutoSave(value, sessionTitle);
    },
    [scheduleAutoSave, sessionTitle]
  );

  const updateSegmentText = useCallback(
    (segmentId: string, newText: string) => {
      setSegments((prev) => {
        const nextSegs = prev.map((s) =>
          s.id === segmentId ? { ...s, text: newText, quality: 'good' as const } : s
        );
        const joined = nextSegs.map((s) => s.text.trim()).filter(Boolean).join('\n\n');
        setTranscriptState(joined);
        scheduleAutoSave(joined, sessionTitle, nextSegs);
        return nextSegs;
      });
    },
    [scheduleAutoSave, sessionTitle]
  );

  const updateSessionTitle = useCallback(
    (nextTitle: string) => {
      setSessionTitle(nextTitle);
      scheduleAutoSave(transcript, nextTitle);
    },
    [scheduleAutoSave, transcript]
  );

  const saveApiKey = useCallback(
    (rawKey: string) => {
      const cleaned = saveProviderApiKey('groq', rawKey, prefsRef.current.keyStorageScope);
      setGroqApiKeyState(cleaned);
      if (cleaned && appError?.code === 'GROQ_MISSING_OR_INVALID_KEY') {
        setAppError(null);
        setStatus(selectedAudio ? 'file-selected' : 'idle');
      }
    },
    [appError?.code, selectedAudio]
  );

  const removeApiKey = useCallback(() => {
    deleteProviderApiKey('groq');
    setGroqApiKeyState('');
  }, []);

  const saveXaiKey = useCallback(
    (rawKey: string) => {
      const cleaned = saveProviderApiKey('xai', rawKey, prefsRef.current.keyStorageScope);
      setXaiApiKeyState(cleaned);
      if (cleaned && appError?.code === 'XAI_MISSING_OR_INVALID_KEY') {
        setAppError(null);
        setStatus(selectedAudio ? 'file-selected' : 'idle');
      }
    },
    [appError?.code, selectedAudio]
  );

  const removeXaiKey = useCallback(() => {
    deleteProviderApiKey('xai');
    setXaiApiKeyState('');
  }, []);

  const terminateWorker = useCallback(() => {
    if (workerRef.current) {
      try {
        workerRef.current.terminate();
      } catch {
        // ignore
      }
      workerRef.current = null;
    }
    pendingModelReadyRef.current = null;
    pendingChunkRef.current = null;
  }, []);

  const ensureWorker = useCallback((): Worker => {
    if (workerRef.current) return workerRef.current;

    const worker = new Worker(new URL('../workers/whisper.worker.ts', import.meta.url), {
      type: 'module',
    });

    worker.onmessage = (event: MessageEvent<WorkerResponseMessage>) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;

      switch (msg.type) {
        case 'backend-info': {
          setBackend(msg.backend);
          if (msg.fellBackFromWebGpu) {
            setWebgpuFallbackNotice(true);
          }
          break;
        }

        case 'model-downloading': {
          touchActivity();
          if (statusRef.current === 'loading-model' || statusRef.current === 'downloading-model') {
            setStatus('downloading-model');
          }
          setDownloadProgress({
            loadedBytes: msg.loadedBytes,
            totalBytes: msg.totalBytes,
            percent: msg.percent,
            speedBytesPerSec: msg.speedBytesPerSec,
          });
          break;
        }

        case 'model-loading': {
          touchActivity();
          if (
            statusRef.current === 'downloading-model' ||
            statusRef.current === 'decoding-audio' ||
            statusRef.current === 'loading-model'
          ) {
            setStatus('loading-model');
          }
          break;
        }

        case 'model-ready': {
          touchActivity();
          setBackend(msg.backend);
          recordModelCached(msg.modelId);
          if (msg.hadNetworkDownload) {
            markStepCompleted('model-downloaded');
          }
          markStepCompleted('model-loaded');
          if (pendingModelReadyRef.current) {
            const { resolve } = pendingModelReadyRef.current;
            pendingModelReadyRef.current = null;
            resolve();
          }
          break;
        }

        case 'chunk-complete': {
          touchActivity();
          setBackend(msg.backend);
          if (pendingChunkRef.current && pendingChunkRef.current.chunkId === msg.chunkId) {
            const { resolve } = pendingChunkRef.current;
            pendingChunkRef.current = null;
            resolve(msg.text);
          }
          break;
        }

        case 'worker-error': {
          touchActivity();
          const synthetic = new Error(msg.rawMessage);
          synthetic.name = msg.rawName;
          if (msg.rawStack) synthetic.stack = msg.rawStack;

          if (pendingModelReadyRef.current) {
            const { reject } = pendingModelReadyRef.current;
            pendingModelReadyRef.current = null;
            reject(synthetic);
          } else if (pendingChunkRef.current) {
            const { reject } = pendingChunkRef.current;
            pendingChunkRef.current = null;
            reject(synthetic);
          }
          break;
        }
      }
    };

    worker.onerror = (event: ErrorEvent) => {
      event.preventDefault();
      const crashErr = new Error(
        event.message || 'Web Worker terminated unexpectedly in the background or ran out of memory.'
      );
      crashErr.name = 'WorkerCrashError';

      const pendingLoad = pendingModelReadyRef.current;
      const pendingChunk = pendingChunkRef.current;
      terminateWorker();

      if (pendingLoad) {
        pendingLoad.reject(crashErr);
      } else if (pendingChunk) {
        pendingChunk.reject(crashErr);
      } else if (ACTIVE_WORKING_STATES.has(statusRef.current)) {
        const mapped = mapToArabicError(crashErr, {
          engine: 'offline',
          stage: 'worker',
          explicitCode: 'WORKER_CRASHED',
          uiLanguage: prefsRef.current.uiLanguage,
        });
        setAppError(mapped);
        setStatus('error');
      }
    };

    workerRef.current = worker;
    const probeMsg: WorkerRequestMessage = { type: 'probe-backend' };
    worker.postMessage(probeMsg);
    return worker;
  }, [markStepCompleted, terminateWorker, touchActivity]);

  useEffect(() => {
    const caps = checkBrowserCapabilities('groq');
    if (!caps.supported) {
      setAppError(
        mapToArabicError(new Error(`Missing browser features: ${caps.missing.join(', ')}`), {
          engine: 'groq',
          stage: 'idle',
          explicitCode: 'BROWSER_NOT_SUPPORTED',
          uiLanguage: prefsRef.current.uiLanguage,
        })
      );
      setStatus('error');
      return;
    }

    return () => {
      cloudAbortRef.current?.abort();
      terminateWorker();
    };
  }, [terminateWorker]);

  useEffect(() => {
    if (engine === 'offline' && typeof Worker !== 'undefined') {
      ensureWorker();
    }
  }, [engine, ensureWorker]);

  const setEngine = useCallback(
    (nextEngine: TranscriptionProviderId) => {
      if (isWorking) return;
      setEngineState(nextEngine);
      setPendingOfflineConfirm(false);
      setAppError(null);
      setRateLimitCountdown(null);
      if (windowsEngineRef.current && windowsEngineRef.current !== nextEngine) {
        windowsRef.current = [];
        windowsEngineRef.current = null;
        nextWindowIndexRef.current = 0;
        setGroqChunks([]);
      }
      if (status === 'error') {
        setStatus(selectedAudio ? 'file-selected' : 'idle');
      }
    },
    [isWorking, selectedAudio, status]
  );

  useEffect(() => {
    if (!isWorking) {
      setIsStalled(false);
      return;
    }

    const timer = window.setInterval(() => {
      const now = Date.now();
      if (rateLimitCountdown === null && now - lastActivityAtRef.current >= STALL_THRESHOLD_MS) {
        setIsStalled(true);
      }

      if (statusRef.current === 'transcribing' && activeRunStartedAtRef.current > 0) {
        const currentRunElapsed = (now - activeRunStartedAtRef.current) / 1000;
        const totalElapsed = accumulatedElapsedSecRef.current + currentRunElapsed;

        setTranscriptionProgress((prev) => {
          const deltaAudioInThisRun = Math.max(
            0,
            prev.processedSeconds - processedAudioAtRunStartRef.current
          );
          let eta: number | null = prev.estimatedRemainingSeconds;
          if (deltaAudioInThisRun > 0 && prev.totalAudioSeconds > prev.processedSeconds) {
            const secPerAudioSec = currentRunElapsed / deltaAudioInThisRun;
            eta = secPerAudioSec * (prev.totalAudioSeconds - prev.processedSeconds);
          }
          return {
            ...prev,
            elapsedSeconds: totalElapsed,
            estimatedRemainingSeconds: eta,
          };
        });
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isWorking, rateLimitCountdown]);

  const selectFile = useCallback(
    async (file: File) => {
      runTokenRef.current += 1;
      cloudAbortRef.current?.abort();
      decodedAudioRef.current = null;
      decodedForFileRef.current = null;
      windowsRef.current = [];
      windowsEngineRef.current = null;
      nextWindowIndexRef.current = 0;
      accumulatedElapsedSecRef.current = 0;

      setPendingOfflineConfirm(false);
      setGroqChunks([]);
      setComparisonRuns([]);
      setRateLimitCountdown(null);
      setAppError(null);
      setTotalTimeTakenSeconds(0);
      setWaveformPeaks([]);
      setActiveSessionId(null);
      setSessionTitle(file.name.replace(/\.[^/.]+$/, ''));
      setTranscriptState('');
      setSegments([]);
      setCompletedSteps([
        {
          key: 'file-ready',
          labelAr: STEP_LABELS['file-ready'].ar,
          labelEn: STEP_LABELS['file-ready'].en,
        },
      ]);

      setManagedAudioUrl(file);
      const format = detectFileFormatLabel(file);
      setSelectedAudio({
        file,
        name: file.name,
        format,
        sizeBytes: file.size,
        durationSeconds: null,
      });
      setStatus('file-selected');

      const metaDuration = await probeAudioDurationSeconds(file);
      if (metaDuration !== null) {
        setSelectedAudio((prev) =>
          prev && prev.file === file ? { ...prev, durationSeconds: metaDuration } : prev
        );
      }
    },
    [setManagedAudioUrl]
  );

  const removeSelectedFile = useCallback(() => {
    if (isWorking) return;
    runTokenRef.current += 1;
    decodedAudioRef.current = null;
    decodedForFileRef.current = null;
    windowsRef.current = [];
    windowsEngineRef.current = null;
    nextWindowIndexRef.current = 0;
    setPendingOfflineConfirm(false);
    setComparisonRuns([]);
    setManagedAudioUrl(null);
    setSelectedAudio(null);
    setWaveformPeaks([]);
    setGroqChunks([]);
    setCompletedSteps([]);
    setAppError(null);
    setStatus('idle');
  }, [isWorking, setManagedAudioUrl]);

  const attachAudioToActiveSession = useCallback(
    async (file: File) => {
      setManagedAudioUrl(file);
      try {
        const samples = await decodeAudioTo16kHzMono(file);
        setWaveformPeaks(computeWaveformPeaks(samples, 96));
      } catch {
        setWaveformPeaks([]);
      }
    },
    [setManagedAudioUrl]
  );

  const loadHistorySession = useCallback(
    (session: TranscriptSession) => {
      if (isWorking) return;
      runTokenRef.current += 1;
      cloudAbortRef.current?.abort();
      decodedAudioRef.current = null;
      decodedForFileRef.current = null;
      windowsRef.current = [];
      windowsEngineRef.current = null;
      nextWindowIndexRef.current = 0;

      setManagedAudioUrl(null);
      setSelectedAudio(null);
      setWaveformPeaks([]);
      setGroqChunks([]);
      setComparisonRuns([]);
      setRateLimitCountdown(null);
      setAppError(null);
      setCompletedSteps([]);

      setActiveSessionId(session.id);
      setSessionTitle(session.title);
      setTranscriptState(session.transcript);
      setSegments(session.segments || []);
      setSaveStatus('saved');
      setStatus('done');
    },
    [isWorking, setManagedAudioUrl]
  );

  const renameHistorySession = useCallback(
    (sessionId: string, newTitle: string) => {
      setHistorySessions((prev) => renameTranscriptSession(prev, sessionId, newTitle));
      if (activeSessionId === sessionId) {
        setSessionTitle(newTitle.trim());
      }
    },
    [activeSessionId]
  );

  const removeHistorySession = useCallback(
    (sessionId: string) => {
      setHistorySessions((prev) => deleteTranscriptSession(prev, sessionId));
      if (activeSessionId === sessionId) {
        setActiveSessionId(null);
      }
    },
    [activeSessionId]
  );

  const clearAllHistory = useCallback(() => {
    setHistorySessions(clearAllTranscriptHistory());
    setActiveSessionId(null);
  }, []);

  const exportHistoryJson = useCallback((): string => {
    return buildHistoryBackupJson(historySessions);
  }, [historySessions]);

  const importHistoryJson = useCallback(
    (rawJson: string): number => {
      const { sessions, importedCount } = importHistoryBackupJson(rawJson, historySessions);
      setHistorySessions(sessions);
      return importedCount;
    },
    [historySessions]
  );

  const updateGroqChunkItem = useCallback(
    (index: number, patch: Partial<GroqChunkState>) => {
      setGroqChunks((prev) =>
        prev.map((item) => (item.index === index ? { ...item, ...patch } : item))
      );
    },
    []
  );

  const waitWithRateLimitCountdown = useCallback(
    (
      waitSeconds: number,
      chunkNumber: number,
      attempt: number,
      signal: AbortSignal
    ): Promise<void> => {
      return new Promise((resolve, reject) => {
        let remaining = Math.max(1, Math.ceil(waitSeconds));
        setRateLimitCountdown({
          secondsRemaining: remaining,
          totalWaitSeconds: remaining,
          chunkNumber,
          attempt,
        });

        const cleanup = () => {
          window.clearInterval(intervalId);
          signal.removeEventListener('abort', onAbort);
          skipRateLimitWaitRef.current = null;
          setRateLimitCountdown(null);
        };

        const finish = () => {
          cleanup();
          touchActivity();
          resolve();
        };

        const onAbort = () => {
          cleanup();
          reject(
            new ProviderApiError({
              provider: 'groq',
              message: 'Rate-limit wait aborted by user',
              status: 0,
              isAborted: true,
            })
          );
        };

        signal.addEventListener('abort', onAbort, { once: true });
        skipRateLimitWaitRef.current = finish;

        const intervalId = window.setInterval(() => {
          remaining -= 1;
          touchActivity();
          if (remaining <= 0) {
            finish();
          } else {
            setRateLimitCountdown({
              secondsRemaining: remaining,
              totalWaitSeconds: Math.max(1, Math.ceil(waitSeconds)),
              chunkNumber,
              attempt,
            });
          }
        }, 1000);
      });
    },
    [touchActivity]
  );

  const retryRateLimitNow = useCallback(() => {
    skipRateLimitWaitRef.current?.();
  }, []);

  const executePipeline = useCallback(
    async (
      mode: 'fresh' | 'resume',
      targetEngine: TranscriptionProviderId = engine,
      bypassOfflineDownloadGate = false
    ) => {
      if (!selectedAudio || isWorking) return;

      // Offline download confirmation gate when model hasn't been cached before
      if (
        targetEngine === 'offline' &&
        !bypassOfflineDownloadGate &&
        !getKnownCachedModels().has(modelId)
      ) {
        setPendingOfflineConfirm(true);
        return;
      }
      setPendingOfflineConfirm(false);

      const caps = checkBrowserCapabilities(targetEngine);
      if (!caps.supported) {
        setAppError(
          mapToArabicError(new Error(`Missing: ${caps.missing.join(', ')}`), {
            engine: targetEngine,
            stage: 'idle',
            explicitCode: 'BROWSER_NOT_SUPPORTED',
            uiLanguage: prefsRef.current.uiLanguage,
          })
        );
        setStatus('error');
        return;
      }

      const activeKey =
        targetEngine === 'xai'
          ? getProviderApiKey('xai') || xaiApiKey.trim()
          : getProviderApiKey('groq') || groqApiKey.trim();

      if ((targetEngine === 'groq' || targetEngine === 'xai') && !activeKey) {
        const missingCode =
          targetEngine === 'xai' ? 'XAI_MISSING_OR_INVALID_KEY' : 'GROQ_MISSING_OR_INVALID_KEY';
        setAppError(
          mapToArabicError(
            new ProviderApiError({
              provider: targetEngine,
              message: `Missing ${targetEngine.toUpperCase()} API key`,
              status: 401,
            }),
            {
              engine: targetEngine,
              stage: targetEngine,
              modelId: targetEngine === 'xai' ? XAI_DEFAULT_MODEL : groqModel,
              backend: targetEngine === 'xai' ? 'xai-cloud' : 'groq-cloud',
              fileName: selectedAudio.name,
              fileSizeBytes: selectedAudio.sizeBytes,
              explicitCode: missingCode,
              uiLanguage: prefsRef.current.uiLanguage,
            }
          )
        );
        setStatus('error');
        return;
      }

      const myToken = runTokenRef.current + 1;
      runTokenRef.current = myToken;
      cloudAbortRef.current?.abort();
      setAppError(null);
      setRateLimitCountdown(null);
      touchActivity();

      let currentSessionId = activeSessionId;
      let runningTranscript = transcript;
      let runningSegments = segments;

      if (mode === 'fresh') {
        currentSessionId = createSessionId();
        setActiveSessionId(currentSessionId);
        setSessionTitle(selectedAudio.name.replace(/\.[^/.]+$/, ''));
        runningTranscript = '';
        runningSegments = [];
        setTranscriptState('');
        setSegments([]);
        nextWindowIndexRef.current = 0;
        accumulatedElapsedSecRef.current = 0;
        setTotalTimeTakenSeconds(0);
        setCompletedSteps([
          {
            key: 'file-ready',
            labelAr: STEP_LABELS['file-ready'].ar,
            labelEn: STEP_LABELS['file-ready'].en,
          },
        ]);
      } else if (!currentSessionId) {
        currentSessionId = createSessionId();
        setActiveSessionId(currentSessionId);
      }

      // 1. Decode to 16 kHz mono + optional loudness/rumble conditioning
      let samples = decodedAudioRef.current;
      let updatedAudioInfo = selectedAudio;

      if (!samples || decodedForFileRef.current !== selectedAudio.file) {
        setStatus('decoding-audio');
        touchActivity();

        try {
          samples = await decodeAudioTo16kHzMono(selectedAudio.file, {
            normalizeLoudness: prefsRef.current.normalizeLoudness,
            noiseReduction: prefsRef.current.noiseReduction,
          });
        } catch (decodeErr) {
          if (runTokenRef.current !== myToken) return;
          setAppError(
            mapToArabicError(decodeErr, {
              engine: targetEngine,
              stage: 'decoding-audio',
              modelId:
                targetEngine === 'groq'
                  ? groqModel
                  : targetEngine === 'xai'
                  ? XAI_DEFAULT_MODEL
                  : modelId,
              fileName: selectedAudio.name,
              fileSizeBytes: selectedAudio.sizeBytes,
              uiLanguage: prefsRef.current.uiLanguage,
            })
          );
          setStatus('error');
          return;
        }

        if (runTokenRef.current !== myToken) return;
        decodedAudioRef.current = samples;
        decodedForFileRef.current = selectedAudio.file;
        setWaveformPeaks(computeWaveformPeaks(samples, 96));

        const exactDuration = samples.length / TARGET_SAMPLE_RATE;
        updatedAudioInfo = { ...selectedAudio, durationSeconds: exactDuration };
        setSelectedAudio(updatedAudioInfo);
      }

      // Build speech-aligned windows with 1.5s boundary overlap
      let windows = windowsRef.current;
      if (windows.length === 0 || windowsEngineRef.current !== targetEngine) {
        windows =
          targetEngine === 'offline'
            ? splitAudioIntoWindows(
                samples,
                TARGET_SAMPLE_RATE,
                OFFLINE_WINDOW_MAX_SECONDS,
                OFFLINE_WINDOW_MIN_SEARCH_SECONDS,
                CHUNK_OVERLAP_SECONDS
              )
            : splitAudioIntoWindows(
                samples,
                TARGET_SAMPLE_RATE,
                GROQ_WINDOW_MAX_SECONDS,
                GROQ_WINDOW_MIN_SEARCH_SECONDS,
                CHUNK_OVERLAP_SECONDS
              );
        windowsRef.current = windows;
        windowsEngineRef.current = targetEngine;
        if (mode === 'fresh') {
          nextWindowIndexRef.current = 0;
        }
      }

      markStepCompleted('audio-decoded');

      const totalAudioSeconds = samples.length / TARGET_SAMPLE_RATE;
      const totalChunks = windows.length;
      const startIndex = Math.min(nextWindowIndexRef.current, totalChunks);
      const initialProcessedSec =
        startIndex > 0 ? windows[startIndex - 1].end / TARGET_SAMPLE_RATE : 0;

      // =========================================================================
      // Cloud Providers: Groq (whisper-large-v3-turbo / whisper-large-v3) & xAI
      // =========================================================================
      if (targetEngine === 'groq' || targetEngine === 'xai') {
        const cloudModel: CloudModelId =
          targetEngine === 'xai' ? XAI_DEFAULT_MODEL : groqModel;
        const abortController = new AbortController();
        cloudAbortRef.current = abortController;

        const initialChunkStates: GroqChunkState[] = windows.map((w, i) => ({
          index: i,
          startSec: w.logicalStart / TARGET_SAMPLE_RATE,
          endSec: w.end / TARGET_SAMPLE_RATE,
          wavSizeBytes: estimateWavByteLength(w.end - w.start),
          phase: (i < startIndex ? 'done' : 'pending') as GroqChunkPhase,
          uploadPercent: i < startIndex ? 100 : 0,
        }));
        setGroqChunks(initialChunkStates);

        activeRunStartedAtRef.current = Date.now();
        processedAudioAtRunStartRef.current = initialProcessedSec;

        setTranscriptionProgress({
          percent:
            totalAudioSeconds > 0
              ? Math.min(100, Math.round((initialProcessedSec / totalAudioSeconds) * 100))
              : 0,
          hasExactProgress: true,
          currentChunk: Math.min(startIndex + 1, totalChunks),
          totalChunks,
          processedSeconds: initialProcessedSec,
          totalAudioSeconds,
          elapsedSeconds: accumulatedElapsedSecRef.current,
          estimatedRemainingSeconds: null,
        });

        setStatus('transcribing');
        touchActivity();

        let previousChunkRawText = runningTranscript.slice(-300);

        try {
          for (let idx = startIndex; idx < totalChunks; idx++) {
            if (runTokenRef.current !== myToken || abortController.signal.aborted) return;

            const win = windows[idx];
            const chunkStartSec = win.start / TARGET_SAMPLE_RATE;
            const logicalStartSec = win.logicalStart / TARGET_SAMPLE_RATE;

            setTranscriptionProgress((prev) => ({
              ...prev,
              currentChunk: idx + 1,
              totalChunks,
            }));

            const chunkSamples = samples.slice(win.start, win.end);
            let chunkText = '';
            let chunkSegments: TranscriptSegment[] = [];

            if (isSilentChunk(chunkSamples)) {
              updateGroqChunkItem(idx, { phase: 'done', uploadPercent: 100 });
            } else {
              const wavBlob = encodeWav16BitMono(chunkSamples, TARGET_SAMPLE_RATE);
              // Build <=224-token prompt carrying Lecture Terminology + concise rolling tail context
              const whisperPrompt = buildWhisperPrompt(terminology, previousChunkRawText);

              for (let attempt = 0; attempt <= MAX_CLOUD_429_AUTO_RETRIES; attempt++) {
                if (runTokenRef.current !== myToken || abortController.signal.aborted) return;

                updateGroqChunkItem(idx, { phase: 'uploading', uploadPercent: 0 });
                setTranscriptionProgress((prev) => ({ ...prev, hasExactProgress: true }));
                touchActivity();

                try {
                  const res = await transcribeChunkWithCloudProvider({
                    provider: targetEngine,
                    model: cloudModel,
                    wavBlob,
                    chunkIndex: idx,
                    apiKey: activeKey,
                    language,
                    prompt: whisperPrompt,
                    terminology,
                    includeTimestamps: prefsRef.current.includeTimestamps,
                    signal: abortController.signal,
                    onUploadProgress: (pct) => {
                      touchActivity();
                      updateGroqChunkItem(idx, { phase: 'uploading', uploadPercent: pct });
                      const chunkFraction = (pct / 100) * 0.5;
                      const approxSec =
                        (win.logicalStart + (win.end - win.logicalStart) * chunkFraction) /
                        TARGET_SAMPLE_RATE;
                      setTranscriptionProgress((prev) => ({
                        ...prev,
                        hasExactProgress: true,
                        percent: Math.min(99, Math.round((approxSec / totalAudioSeconds) * 100)),
                      }));
                    },
                    onUploadFinished: () => {
                      touchActivity();
                      updateGroqChunkItem(idx, { phase: 'transcribing', uploadPercent: 100 });
                      if (totalChunks === 1) {
                        setTranscriptionProgress((prev) => ({ ...prev, hasExactProgress: false }));
                      }
                    },
                  });

                  chunkText = res.text;
                  if (prefsRef.current.includeTimestamps && res.segments.length > 0) {
                    chunkSegments = res.segments
                      // Drop overlap duplicate segments whose end falls strictly before logicalStartSec
                      .filter((seg) => idx === 0 || chunkStartSec + seg.end > logicalStartSec + 0.35)
                      .map((seg, sIdx) => ({
                        id: `seg_${idx}_${sIdx}`,
                        startSec: Math.max(logicalStartSec, chunkStartSec + seg.start),
                        endSec: chunkStartSec + seg.end,
                        text: seg.text,
                        avgLogprob: seg.avgLogprob,
                        noSpeechProb: seg.noSpeechProb,
                        compressionRatio: seg.compressionRatio,
                        confidence: seg.confidence,
                        speaker: seg.speaker,
                        quality: seg.quality,
                      }));
                  }
                  break;
                } catch (cloudErr) {
                  if (cloudErr instanceof ProviderApiError && cloudErr.isAborted) {
                    return;
                  }
                  if (
                    cloudErr instanceof ProviderApiError &&
                    cloudErr.status === 429 &&
                    attempt < MAX_CLOUD_429_AUTO_RETRIES
                  ) {
                    const waitSec = cloudErr.retryAfterSeconds ?? 15;
                    updateGroqChunkItem(idx, { phase: 'rate-limited' });
                    await waitWithRateLimitCountdown(
                      waitSec,
                      idx + 1,
                      attempt + 1,
                      abortController.signal
                    );
                    continue;
                  }
                  updateGroqChunkItem(idx, { phase: 'failed' });
                  throw cloudErr;
                }
              }

              updateGroqChunkItem(idx, { phase: 'done', uploadPercent: 100 });
            }

            if (runTokenRef.current !== myToken) return;

            nextWindowIndexRef.current = idx + 1;
            const processedSeconds = win.end / TARGET_SAMPLE_RATE;
            const currentRunSec = (Date.now() - activeRunStartedAtRef.current) / 1000;
            const totalElapsedSec = accumulatedElapsedSecRef.current + currentRunSec;
            const deltaAudio = Math.max(0.01, processedSeconds - processedAudioAtRunStartRef.current);
            const remainingSec =
              totalAudioSeconds > processedSeconds
                ? (currentRunSec / deltaAudio) * (totalAudioSeconds - processedSeconds)
                : 0;

            setTranscriptionProgress({
              percent: Math.min(100, Math.round((processedSeconds / totalAudioSeconds) * 100)),
              hasExactProgress: true,
              currentChunk: idx + 1,
              totalChunks,
              processedSeconds,
              totalAudioSeconds,
              elapsedSeconds: totalElapsedSec,
              estimatedRemainingSeconds: remainingSec,
            });

            if (chunkText) {
              previousChunkRawText = chunkText;
              runningTranscript = mergeChunkTextWithoutDuplicates(
                runningTranscript,
                chunkText,
                '\n\n'
              );
              setTranscriptState(runningTranscript);
            }
            if (chunkSegments.length > 0) {
              runningSegments = [...runningSegments, ...chunkSegments];
              setSegments(runningSegments);
            }
          }

          if (runTokenRef.current !== myToken) return;

          const finalElapsed =
            accumulatedElapsedSecRef.current + (Date.now() - activeRunStartedAtRef.current) / 1000;
          accumulatedElapsedSecRef.current = finalElapsed;
          setTotalTimeTakenSeconds(finalElapsed);

          decodedAudioRef.current = null;
          windowsRef.current = [];
          nextWindowIndexRef.current = 0;

          markStepCompleted('cloud-uploaded');
          markStepCompleted('transcribed');

          persistSessionSnapshot({
            id: currentSessionId,
            title: updatedAudioInfo.name.replace(/\.[^/.]+$/, ''),
            text: runningTranscript,
            segs: runningSegments,
            sessionStatus: 'completed',
            targetEngine,
            usedModel: cloudModel,
            lang: language,
            termsUsed: terminology,
            audioInfo: updatedAudioInfo,
          });

          setStatus('done');
        } catch (err) {
          if (runTokenRef.current !== myToken) return;
          if (err instanceof ProviderApiError && err.isAborted) return;

          if (activeRunStartedAtRef.current > 0) {
            accumulatedElapsedSecRef.current +=
              (Date.now() - activeRunStartedAtRef.current) / 1000;
            activeRunStartedAtRef.current = 0;
          }

          // Persist any partial chunks completed before failure so nothing is lost
          if (runningTranscript.trim().length > 0 && currentSessionId) {
            persistSessionSnapshot({
              id: currentSessionId,
              title: updatedAudioInfo.name.replace(/\.[^/.]+$/, ''),
              text: runningTranscript,
              segs: runningSegments,
              sessionStatus: 'cancelled',
              targetEngine,
              usedModel: cloudModel,
              lang: language,
              termsUsed: terminology,
              audioInfo: updatedAudioInfo,
            });
          }

          setAppError(
            mapToArabicError(err, {
              engine: targetEngine,
              stage: targetEngine,
              modelId: cloudModel,
              backend: targetEngine === 'xai' ? 'xai-cloud' : 'groq-cloud',
              fileName: updatedAudioInfo.name,
              fileSizeBytes: updatedAudioInfo.sizeBytes,
              uiLanguage: prefsRef.current.uiLanguage,
            })
          );
          setStatus('error');
        }

        return;
      }

      // =========================================================================
      // Engine 3: Offline Mode (On-Device Transformers.js Whisper)
      // =========================================================================
      const worker = ensureWorker();
      setDownloadProgress({ loadedBytes: 0, totalBytes: 0, percent: 0, speedBytesPerSec: 0 });
      setStatus('loading-model');
      touchActivity();

      try {
        await new Promise<void>((resolve, reject) => {
          pendingModelReadyRef.current = { resolve, reject };
          const prepareMsg: WorkerRequestMessage = {
            type: 'prepare-model',
            modelId,
          };
          worker.postMessage(prepareMsg);
        });
      } catch (loadErr) {
        if (runTokenRef.current !== myToken) return;
        const explicitCode =
          (loadErr as Error)?.name === 'WorkerCrashError' ? 'WORKER_CRASHED' : undefined;
        setAppError(
          mapToArabicError(loadErr, {
            engine: 'offline',
            stage: statusRef.current === 'downloading-model' ? 'downloading-model' : 'load',
            modelId,
            backend,
            fileName: updatedAudioInfo.name,
            fileSizeBytes: updatedAudioInfo.sizeBytes,
            explicitCode,
            uiLanguage: prefsRef.current.uiLanguage,
          })
        );
        setStatus('error');
        return;
      }

      if (runTokenRef.current !== myToken) return;

      activeRunStartedAtRef.current = Date.now();
      processedAudioAtRunStartRef.current = initialProcessedSec;

      setTranscriptionProgress({
        percent:
          totalAudioSeconds > 0
            ? Math.min(100, Math.round((initialProcessedSec / totalAudioSeconds) * 100))
            : 0,
        hasExactProgress: totalChunks > 1,
        currentChunk: Math.min(startIndex + 1, totalChunks),
        totalChunks,
        processedSeconds: initialProcessedSec,
        totalAudioSeconds,
        elapsedSeconds: accumulatedElapsedSecRef.current,
        estimatedRemainingSeconds: null,
      });

      setStatus('transcribing');
      touchActivity();

      try {
        for (let idx = startIndex; idx < totalChunks; idx++) {
          if (runTokenRef.current !== myToken) return;

          const win = windows[idx];
          setTranscriptionProgress((prev) => ({
            ...prev,
            currentChunk: idx + 1,
            totalChunks,
          }));

          const chunkSlice = samples.slice(win.start, win.end);
          const chunkId = myToken * 100_000 + idx;

          const chunkText = await new Promise<string>((resolve, reject) => {
            pendingChunkRef.current = { chunkId, resolve, reject };
            const chunkMsg: WorkerRequestMessage = {
              type: 'transcribe-chunk',
              chunkId,
              samples: chunkSlice,
              modelId,
              language,
            };
            worker.postMessage(chunkMsg, [chunkSlice.buffer]);
          });

          if (runTokenRef.current !== myToken) return;

          nextWindowIndexRef.current = idx + 1;
          const processedSeconds = win.end / TARGET_SAMPLE_RATE;
          const currentRunSec = (Date.now() - activeRunStartedAtRef.current) / 1000;
          const totalElapsedSec = accumulatedElapsedSecRef.current + currentRunSec;
          const deltaAudio = Math.max(0.01, processedSeconds - processedAudioAtRunStartRef.current);
          const remainingSec =
            totalAudioSeconds > processedSeconds
              ? (currentRunSec / deltaAudio) * (totalAudioSeconds - processedSeconds)
              : 0;

          setTranscriptionProgress({
            percent: Math.min(100, Math.round((processedSeconds / totalAudioSeconds) * 100)),
            hasExactProgress: true,
            currentChunk: idx + 1,
            totalChunks,
            processedSeconds,
            totalAudioSeconds,
            elapsedSeconds: totalElapsedSec,
            estimatedRemainingSeconds: remainingSec,
          });

          if (chunkText) {
            runningTranscript = mergeChunkTextWithoutDuplicates(runningTranscript, chunkText, ' ');
            setTranscriptState(runningTranscript);

            if (prefsRef.current.includeTimestamps) {
              const seg: TranscriptSegment = {
                id: `off_${idx}`,
                startSec: win.logicalStart / TARGET_SAMPLE_RATE,
                endSec: win.end / TARGET_SAMPLE_RATE,
                text: chunkText,
                quality: 'good',
              };
              runningSegments = [...runningSegments, seg];
              setSegments(runningSegments);
            }
          }
        }

        if (runTokenRef.current !== myToken) return;

        const finalElapsed =
          accumulatedElapsedSecRef.current + (Date.now() - activeRunStartedAtRef.current) / 1000;
        accumulatedElapsedSecRef.current = finalElapsed;
        setTotalTimeTakenSeconds(finalElapsed);

        decodedAudioRef.current = null;
        windowsRef.current = [];
        nextWindowIndexRef.current = 0;

        markStepCompleted('transcribed');

        persistSessionSnapshot({
          id: currentSessionId,
          title: updatedAudioInfo.name.replace(/\.[^/.]+$/, ''),
          text: runningTranscript,
          segs: runningSegments,
          sessionStatus: 'completed',
          targetEngine: 'offline',
          usedModel: modelId,
          lang: language,
          audioInfo: updatedAudioInfo,
        });

        setStatus('done');
      } catch (transcribeErr) {
        if (runTokenRef.current !== myToken) return;

        if (activeRunStartedAtRef.current > 0) {
          accumulatedElapsedSecRef.current +=
            (Date.now() - activeRunStartedAtRef.current) / 1000;
          activeRunStartedAtRef.current = 0;
        }

        const explicitCode =
          (transcribeErr as Error)?.name === 'WorkerCrashError' ? 'WORKER_CRASHED' : undefined;
        setAppError(
          mapToArabicError(transcribeErr, {
            engine: 'offline',
            stage: 'transcribing',
            modelId,
            backend,
            fileName: updatedAudioInfo.name,
            fileSizeBytes: updatedAudioInfo.sizeBytes,
            explicitCode,
            uiLanguage: prefsRef.current.uiLanguage,
          })
        );
        setStatus('error');
      }
    },
    [
      activeSessionId,
      backend,
      engine,
      ensureWorker,
      groqApiKey,
      groqModel,
      isWorking,
      language,
      markStepCompleted,
      modelId,
      persistSessionSnapshot,
      segments,
      selectedAudio,
      terminology,
      touchActivity,
      transcript,
      updateGroqChunkItem,
      waitWithRateLimitCountdown,
      xaiApiKey,
    ]
  );

  /**
   * Reproducible A/B comparison across available cloud models on the first 60s of the selected audio.
   */
  const runProviderComparison = useCallback(async () => {
    if (!selectedAudio || isWorking || isComparing) return;
    const gKey = getProviderApiKey('groq') || groqApiKey.trim();
    const xKey = getProviderApiKey('xai') || xaiApiKey.trim();
    if (!gKey && !xKey) return;

    setIsComparing(true);
    setComparisonRuns([]);

    try {
      const samples = await decodeAudioTo16kHzMono(selectedAudio.file, {
        normalizeLoudness: prefsRef.current.normalizeLoudness,
        noiseReduction: prefsRef.current.noiseReduction,
      });
      const sampleSlice = samples.slice(0, Math.min(samples.length, 60 * TARGET_SAMPLE_RATE));
      const wavBlob = encodeWav16BitMono(sampleSlice, TARGET_SAMPLE_RATE);
      const prompt = buildWhisperPrompt(terminology, '');

      const targets: Array<{ provider: 'groq' | 'xai'; model: CloudModelId; key: string }> = [];
      if (gKey) {
        targets.push({ provider: 'groq', model: 'whisper-large-v3-turbo', key: gKey });
        targets.push({ provider: 'groq', model: 'whisper-large-v3', key: gKey });
      }
      if (xKey) {
        targets.push({ provider: 'xai', model: 'grok-voice-transcribe-2.0', key: xKey });
      }

      const results: ProviderComparisonRun[] = [];
      for (const target of targets) {
        const t0 = performance.now();
        try {
          const res = await transcribeChunkWithCloudProvider({
            provider: target.provider,
            model: target.model,
            wavBlob,
            chunkIndex: 0,
            apiKey: target.key,
            language,
            prompt,
            terminology,
            includeTimestamps: true,
          });
          const elapsedMs = Math.round(performance.now() - t0);
          const mappedSegs: TranscriptSegment[] = res.segments.map((s, idx) => ({
            id: `cmp_${idx}`,
            startSec: s.start,
            endSec: s.end,
            text: s.text,
            avgLogprob: s.avgLogprob,
            noSpeechProb: s.noSpeechProb,
            compressionRatio: s.compressionRatio,
            confidence: s.confidence,
            quality: s.quality,
          }));
          const flagged = countFlaggedSegments(mappedSegs).totalFlagged;
          results.push({
            id: `${target.provider}_${target.model}`,
            provider: target.provider,
            model: target.model,
            durationMs: elapsedMs,
            wordCount: countWords(res.text),
            reviewSegmentCount: flagged,
            transcript: res.text,
          });
        } catch (err) {
          results.push({
            id: `${target.provider}_${target.model}`,
            provider: target.provider,
            model: target.model,
            durationMs: Math.round(performance.now() - t0),
            wordCount: 0,
            reviewSegmentCount: 0,
            transcript: '',
            error: String((err as Error)?.message || err).slice(0, 120),
          });
        }
        setComparisonRuns([...results]);
      }
    } finally {
      setIsComparing(false);
    }
  }, [groqApiKey, isComparing, isWorking, language, selectedAudio, terminology, xaiApiKey]);

  const startTranscription = useCallback(() => {
    void executePipeline('fresh', engine, false);
  }, [engine, executePipeline]);

  const confirmOfflineDownloadAndStart = useCallback(() => {
    void executePipeline('fresh', 'offline', true);
  }, [executePipeline]);

  const cancelOfflineDownloadPrompt = useCallback(() => {
    setPendingOfflineConfirm(false);
  }, []);

  const resumeTranscription = useCallback(() => {
    const hasRemaining =
      decodedAudioRef.current !== null &&
      windowsEngineRef.current === engine &&
      nextWindowIndexRef.current > 0 &&
      nextWindowIndexRef.current < windowsRef.current.length;

    void executePipeline(hasRemaining ? 'resume' : 'fresh', engine, true);
  }, [engine, executePipeline]);

  const retryAfterError = useCallback(() => {
    const canResumePartial =
      decodedAudioRef.current !== null &&
      windowsEngineRef.current === engine &&
      transcript.trim().length > 0 &&
      nextWindowIndexRef.current > 0 &&
      nextWindowIndexRef.current < windowsRef.current.length;

    void executePipeline(canResumePartial ? 'resume' : 'fresh', engine, true);
  }, [engine, executePipeline, transcript]);

  const switchToOfflineFallback = useCallback(() => {
    cloudAbortRef.current?.abort();
    setEngineState('offline');
    windowsRef.current = [];
    windowsEngineRef.current = null;
    nextWindowIndexRef.current = 0;
    setGroqChunks([]);
    setRateLimitCountdown(null);
    setAppError(null);
    setStatus(selectedAudio ? 'file-selected' : 'idle');
  }, [selectedAudio]);

  const cancelTranscription = useCallback(() => {
    if (!ACTIVE_WORKING_STATES.has(statusRef.current)) return;

    runTokenRef.current += 1;
    cloudAbortRef.current?.abort();
    setRateLimitCountdown(null);

    if (activeRunStartedAtRef.current > 0 && statusRef.current === 'transcribing') {
      accumulatedElapsedSecRef.current += (Date.now() - activeRunStartedAtRef.current) / 1000;
      activeRunStartedAtRef.current = 0;
    }

    if (engine === 'offline') {
      terminateWorker();
    }

    if (transcript.trim().length > 0 && activeSessionId) {
      persistSessionSnapshot({
        id: activeSessionId,
        title: sessionTitle || selectedAudio?.name.replace(/\.[^/.]+$/, '') || 'Lecture',
        text: transcript,
        segs: segments,
        sessionStatus: 'cancelled',
        targetEngine: engine,
        usedModel:
          engine === 'groq'
            ? groqModel
            : engine === 'xai'
            ? XAI_DEFAULT_MODEL
            : modelId,
        lang: language,
        termsUsed: terminology,
        audioInfo: selectedAudio,
      });
    }

    setIsStalled(false);
    setStatus('cancelled');
  }, [
    activeSessionId,
    engine,
    groqModel,
    language,
    modelId,
    persistSessionSnapshot,
    segments,
    selectedAudio,
    sessionTitle,
    terminateWorker,
    terminology,
    transcript,
  ]);

  const startOver = useCallback(() => {
    runTokenRef.current += 1;
    cloudAbortRef.current?.abort();
    nextWindowIndexRef.current = 0;
    accumulatedElapsedSecRef.current = 0;
    setGroqChunks([]);
    setRateLimitCountdown(null);
    setTranscriptState('');
    setSegments([]);
    setAppError(null);
    setTotalTimeTakenSeconds(0);
    setIsStalled(false);

    if (selectedAudio) {
      setCompletedSteps([
        {
          key: 'file-ready',
          labelAr: STEP_LABELS['file-ready'].ar,
          labelEn: STEP_LABELS['file-ready'].en,
        },
      ]);
      setStatus('file-selected');
    } else {
      decodedAudioRef.current = null;
      windowsRef.current = [];
      windowsEngineRef.current = null;
      setCompletedSteps([]);
      setStatus('idle');
    }
  }, [selectedAudio]);

  const clearTranscript = useCallback(() => {
    setTranscriptState('');
    setSegments([]);
    if (status === 'done' || status === 'cancelled') {
      nextWindowIndexRef.current = 0;
      accumulatedElapsedSecRef.current = 0;
      setGroqChunks([]);
      setTotalTimeTakenSeconds(0);
      setStatus(selectedAudio ? 'file-selected' : 'idle');
      setCompletedSteps(
        selectedAudio
          ? [
              {
                key: 'file-ready',
                labelAr: STEP_LABELS['file-ready'].ar,
                labelEn: STEP_LABELS['file-ready'].en,
              },
            ]
          : []
      );
    }
  }, [selectedAudio, status]);

  const canResume =
    decodedAudioRef.current !== null &&
    windowsEngineRef.current === engine &&
    nextWindowIndexRef.current < windowsRef.current.length &&
    windowsRef.current.length > 0;

  return {
    engine,
    setEngine,
    groqModel,
    setGroqModel,
    groqApiKey,
    hasGroqKey: groqApiKey.trim().length > 0,
    saveApiKey,
    removeApiKey,
    xaiApiKey,
    hasXaiKey: xaiApiKey.trim().length > 0,
    saveXaiKey,
    removeXaiKey,
    status,
    isWorking,
    isStalled,
    selectedAudio,
    audioObjectUrl,
    waveformPeaks,
    modelId,
    setModelId,
    language,
    setLanguage,
    terminology,
    setTerminology,
    terminologyPresets,
    addTerminologyPreset,
    removeTerminologyPreset,
    pendingOfflineConfirm,
    confirmOfflineDownloadAndStart,
    cancelOfflineDownloadPrompt,
    backend,
    webgpuFallbackNotice,
    dismissWebgpuNotice: () => setWebgpuFallbackNotice(false),
    downloadProgress,
    groqChunks,
    rateLimitCountdown,
    retryRateLimitNow,
    transcriptionProgress,
    completedSteps,
    activeSessionId,
    sessionTitle,
    updateSessionTitle,
    transcript,
    setTranscript,
    segments,
    updateSegmentText,
    saveStatus,
    totalTimeTakenSeconds,
    appError,
    canResume,
    isComparing,
    comparisonRuns,
    clearComparisonRuns: () => setComparisonRuns([]),
    runProviderComparison,
    historySessions,
    historyLoadError,
    selectFile,
    removeSelectedFile,
    attachAudioToActiveSession,
    loadHistorySession,
    renameHistorySession,
    removeHistorySession,
    clearAllHistory,
    exportHistoryJson,
    importHistoryJson,
    startTranscription,
    resumeTranscription,
    retryAfterError,
    switchToOfflineFallback,
    cancelTranscription,
    startOver,
    clearTranscript,
  };
}
