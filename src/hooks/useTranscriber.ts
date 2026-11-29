import { useCallback, useEffect, useRef, useState } from 'react';
import {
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
  GROQ_WHISPER_MODEL,
  GroqApiError,
  transcribeChunkWithGroq,
} from '../lib/groq';
import {
  deleteGroqApiKey,
  getStoredGroqApiKey,
  saveGroqApiKey,
} from '../lib/groqKeyStorage';
import {
  createSessionId,
  deleteTranscriptSession,
  loadTranscriptHistory,
  upsertTranscriptSession,
} from '../lib/historyStorage';
import { useWakeLock } from './useWakeLock';
import type {
  AudioWindow,
  CompletedStep,
  ExecutionBackend,
  GroqChunkPhase,
  GroqChunkState,
  LanguageOption,
  LectureLanguage,
  MappedAppError,
  ModelDownloadProgress,
  ModelOption,
  RateLimitCountdown,
  SelectedAudioInfo,
  TimelineStepKey,
  TranscriberStatus,
  TranscriptionEngine,
  TranscriptionProgress,
  TranscriptSegment,
  TranscriptSession,
  UserPreferences,
  WhisperModelId,
  WorkerRequestMessage,
  WorkerResponseMessage,
} from '../types';

export const MODEL_OPTIONS: ModelOption[] = [
  {
    id: 'onnx-community/whisper-small',
    shortTag: 'whisper-small',
    approxSizeAr: '~250 م.ب',
    approxSizeEn: '~250 MB',
    expectedSpeedAr: 'الأبطأ محلياً (1×–3×، الأفضل دقةً)',
    expectedSpeedEn: 'Slowest locally (1x–3x, best accuracy)',
    nameAr: 'دقيق — whisper-small (الافتراضي بدون إنترنت)',
    nameEn: 'Accurate — whisper-small (Offline Default)',
    descriptionAr: 'الخيار الموصى به في الوضع بدون إنترنت للحصول على دقة مقبولة مع العربية.',
    descriptionEn: 'Recommended offline model for usable Arabic transcription accuracy.',
    poorForArabic: false,
  },
  {
    id: 'onnx-community/whisper-base',
    shortTag: 'whisper-base',
    approxSizeAr: '~80 م.ب',
    approxSizeEn: '~80 MB',
    expectedSpeedAr: 'متوسط (3×–6×)',
    expectedSpeedEn: 'Medium (3x–6x)',
    nameAr: 'متوسط — whisper-base (ضعيف للعربية)',
    nameEn: 'Balanced — whisper-base (Poor for Arabic)',
    descriptionAr: 'ضعيف الدقة مع المحاضرات العربية؛ مناسب أكثر للتسجيلات الإنجليزية.',
    descriptionEn: 'Weak accuracy for Arabic lectures; better suited for English audio.',
    poorForArabic: true,
  },
  {
    id: 'onnx-community/whisper-tiny',
    shortTag: 'whisper-tiny',
    approxSizeAr: '~45 م.ب',
    approxSizeEn: '~45 MB',
    expectedSpeedAr: 'سريع جداً (5×–10×)',
    expectedSpeedEn: 'Fastest (5x–10x)',
    nameAr: 'سريع جداً — whisper-tiny (ضعيف جداً للعربية)',
    nameEn: 'Fastest — whisper-tiny (Very Poor for Arabic)',
    descriptionAr: 'الأخف على الذاكرة لكنه ضعيف جداً مع اللغة العربية ويكثر فيه الخطأ.',
    descriptionEn: 'Lightest memory footprint, but very weak for Arabic speech.',
    poorForArabic: true,
  },
];

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    id: 'ar',
    labelAr: 'العربية (الافتراضي)',
    labelEn: 'Arabic (Default)',
    hintAr: 'اللغة الافتراضية الموصى بها للمحاضرات العربية الفصحى أو العامية.',
    hintEn: 'Default choice for Modern Standard or dialectal Arabic lectures.',
  },
  {
    id: 'en',
    labelAr: 'الإنجليزية',
    labelEn: 'English',
    hintAr: 'للمحاضرات المشروحة بالكامل باللغة الإنجليزية.',
    hintEn: 'Best for lectures delivered completely in English.',
  },
  {
    id: 'auto',
    labelAr: 'تلقائي (اكتشاف اللغة)',
    labelEn: 'Auto-detect',
    hintAr: 'استخدمه للمحاضرات التي تتنقل باستمرار بين العربية والإنجليزية.',
    hintEn: 'Useful when the lecturer switches evenly between Arabic and English.',
  },
];

const STALL_THRESHOLD_MS = 20_000;
const MAX_GROQ_429_AUTO_RETRIES = 4;

const STEP_LABELS: Record<TimelineStepKey, { ar: string; en: string }> = {
  'file-ready': {
    ar: 'تم اختيار ملف المحاضرة الصوتي',
    en: 'Audio file selected and validated',
  },
  'audio-decoded': {
    ar: 'تمت قراءة الصوت وتحويله إلى 16 كيلوهرتز أحادي القناة',
    en: 'Audio decoded to 16 kHz mono',
  },
  'model-downloaded': {
    ar: 'اكتمل تنزيل الموديل المحلي وحفظه للعمل دون إنترنت',
    en: 'Local model downloaded and cached for offline use',
  },
  'model-loaded': {
    ar: 'تم تجهيز الموديل المحلي في ذاكرة الجهاز',
    en: 'Local model initialized in memory',
  },
  'groq-uploaded': {
    ar: 'اكتمل رفع ومعالجة مقاطع الصوت عبر خادم Groq',
    en: 'All audio chunks uploaded and transcribed via Groq',
  },
  transcribed: {
    ar: 'اكتمل تفريغ المحاضرة وحُفظت الجلسة في السجل',
    en: 'Transcription completed and saved to history',
  },
};

const ACTIVE_WORKING_STATES: ReadonlySet<TranscriberStatus> = new Set([
  'downloading-model',
  'loading-model',
  'decoding-audio',
  'transcribing',
]);

export function useTranscriber(preferences: UserPreferences) {
  const [engine, setEngineState] = useState<TranscriptionEngine>(preferences.defaultEngine);
  const [groqApiKey, setGroqApiKeyState] = useState<string>(() => getStoredGroqApiKey());
  const [status, setStatus] = useState<TranscriberStatus>('idle');
  const [selectedAudio, setSelectedAudio] = useState<SelectedAudioInfo | null>(null);
  const [audioObjectUrl, setAudioObjectUrl] = useState<string | null>(null);
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>([]);

  const [modelId, setModelId] = useState<WhisperModelId>(preferences.defaultOfflineModel);
  const [language, setLanguage] = useState<LectureLanguage>(preferences.defaultAudioLanguage);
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

  // Persistent History State
  const initialHistory = useRef(loadTranscriptHistory());
  const [historySessions, setHistorySessions] = useState<TranscriptSession[]>(
    initialHistory.current.sessions
  );
  const [historyLoadError] = useState<boolean>(initialHistory.current.error);

  // Internal refs
  const workerRef = useRef<Worker | null>(null);
  const statusRef = useRef<TranscriberStatus>('idle');
  statusRef.current = status;

  const uiLanguageRef = useRef(preferences.uiLanguage);
  uiLanguageRef.current = preferences.uiLanguage;

  const includeTimestampsRef = useRef(preferences.includeTimestamps);
  includeTimestampsRef.current = preferences.includeTimestamps;

  const decodedAudioRef = useRef<Float32Array | null>(null);
  const decodedForFileRef = useRef<File | null>(null);
  const windowsRef = useRef<AudioWindow[]>([]);
  const windowsEngineRef = useRef<TranscriptionEngine | null>(null);
  const nextWindowIndexRef = useRef<number>(0);
  const runTokenRef = useRef<number>(0);
  const audioObjectUrlRef = useRef<string | null>(null);

  const groqAbortRef = useRef<AbortController | null>(null);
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

  // Clean up object URL on unmount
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
      targetEngine: TranscriptionEngine;
      usedModel: string;
      lang: LectureLanguage;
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
        transcript: params.text,
        segments: params.segs,
        wordCount: countWords(params.text),
      };
      setHistorySessions((prev) => upsertTranscriptSession(prev, session));
      setSaveStatus('saved');
    },
    []
  );

  // Auto-save manual edits to active session in history
  const scheduleAutoSave = useCallback(
    (nextText: string, nextTitle: string) => {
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
            wordCount: countWords(nextText),
            updatedAt: new Date().toISOString(),
          };
          return upsertTranscriptSession(prev, updated);
        });
        setSaveStatus('saved');
      }, 450);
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

  const updateSessionTitle = useCallback(
    (nextTitle: string) => {
      setSessionTitle(nextTitle);
      scheduleAutoSave(transcript, nextTitle);
    },
    [scheduleAutoSave, transcript]
  );

  const saveApiKey = useCallback(
    (rawKey: string) => {
      const cleaned = saveGroqApiKey(rawKey);
      setGroqApiKeyState(cleaned);
      if (cleaned && appError?.code === 'GROQ_MISSING_OR_INVALID_KEY') {
        setAppError(null);
        setStatus(selectedAudio ? 'file-selected' : 'idle');
      }
    },
    [appError?.code, selectedAudio]
  );

  const removeApiKey = useCallback(() => {
    deleteGroqApiKey();
    setGroqApiKeyState('');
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
          uiLanguage: uiLanguageRef.current,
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
          uiLanguage: uiLanguageRef.current,
        })
      );
      setStatus('error');
      return;
    }

    return () => {
      groqAbortRef.current?.abort();
      terminateWorker();
    };
  }, [terminateWorker]);

  useEffect(() => {
    if (engine === 'offline' && typeof Worker !== 'undefined') {
      ensureWorker();
    }
  }, [engine, ensureWorker]);

  const setEngine = useCallback(
    (nextEngine: TranscriptionEngine) => {
      if (isWorking) return;
      setEngineState(nextEngine);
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

  // Elapsed timer + 20s stall detector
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
      groqAbortRef.current?.abort();
      decodedAudioRef.current = null;
      decodedForFileRef.current = null;
      windowsRef.current = [];
      windowsEngineRef.current = null;
      nextWindowIndexRef.current = 0;
      accumulatedElapsedSecRef.current = 0;

      setGroqChunks([]);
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
      groqAbortRef.current?.abort();
      decodedAudioRef.current = null;
      decodedForFileRef.current = null;
      windowsRef.current = [];
      windowsEngineRef.current = null;
      nextWindowIndexRef.current = 0;

      setManagedAudioUrl(null);
      setSelectedAudio(null);
      setWaveformPeaks([]);
      setGroqChunks([]);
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

  const removeHistorySession = useCallback(
    (sessionId: string) => {
      setHistorySessions((prev) => deleteTranscriptSession(prev, sessionId));
      if (activeSessionId === sessionId) {
        setActiveSessionId(null);
      }
    },
    [activeSessionId]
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
            new GroqApiError({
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
    async (mode: 'fresh' | 'resume', targetEngine: TranscriptionEngine = engine) => {
      if (!selectedAudio) return;

      const caps = checkBrowserCapabilities(targetEngine);
      if (!caps.supported) {
        setAppError(
          mapToArabicError(new Error(`Missing: ${caps.missing.join(', ')}`), {
            engine: targetEngine,
            stage: 'idle',
            explicitCode: 'BROWSER_NOT_SUPPORTED',
            uiLanguage: uiLanguageRef.current,
          })
        );
        setStatus('error');
        return;
      }

      const currentKey = getStoredGroqApiKey() || groqApiKey.trim();
      if (targetEngine === 'groq' && !currentKey) {
        setAppError(
          mapToArabicError(new GroqApiError({ message: 'Missing Groq API key', status: 401 }), {
            engine: 'groq',
            stage: 'groq',
            modelId: GROQ_WHISPER_MODEL,
            backend: 'groq-cloud',
            fileName: selectedAudio.name,
            fileSizeBytes: selectedAudio.sizeBytes,
            explicitCode: 'GROQ_MISSING_OR_INVALID_KEY',
            uiLanguage: uiLanguageRef.current,
          })
        );
        setStatus('error');
        return;
      }

      const myToken = runTokenRef.current + 1;
      runTokenRef.current = myToken;
      groqAbortRef.current?.abort();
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

      // 1. Decode to 16 kHz mono + compute real waveform peaks for the player
      let samples = decodedAudioRef.current;
      let updatedAudioInfo = selectedAudio;

      if (!samples || decodedForFileRef.current !== selectedAudio.file) {
        setStatus('decoding-audio');
        touchActivity();

        try {
          samples = await decodeAudioTo16kHzMono(selectedAudio.file);
        } catch (decodeErr) {
          if (runTokenRef.current !== myToken) return;
          setAppError(
            mapToArabicError(decodeErr, {
              engine: targetEngine,
              stage: 'decoding-audio',
              modelId: targetEngine === 'groq' ? GROQ_WHISPER_MODEL : modelId,
              backend: targetEngine === 'groq' ? 'groq-cloud' : backend,
              fileName: selectedAudio.name,
              fileSizeBytes: selectedAudio.sizeBytes,
              uiLanguage: uiLanguageRef.current,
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

      let windows = windowsRef.current;
      if (windows.length === 0 || windowsEngineRef.current !== targetEngine) {
        windows =
          targetEngine === 'groq'
            ? splitAudioIntoWindows(
                samples,
                TARGET_SAMPLE_RATE,
                GROQ_WINDOW_MAX_SECONDS,
                GROQ_WINDOW_MIN_SEARCH_SECONDS
              )
            : splitAudioIntoWindows(
                samples,
                TARGET_SAMPLE_RATE,
                OFFLINE_WINDOW_MAX_SECONDS,
                OFFLINE_WINDOW_MIN_SEARCH_SECONDS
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
      // Engine 1: Fast Mode (Groq whisper-large-v3-turbo)
      // =========================================================================
      if (targetEngine === 'groq') {
        const abortController = new AbortController();
        groqAbortRef.current = abortController;

        const initialChunkStates: GroqChunkState[] = windows.map((w, i) => ({
          index: i,
          startSec: w.start / TARGET_SAMPLE_RATE,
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

        try {
          for (let idx = startIndex; idx < totalChunks; idx++) {
            if (runTokenRef.current !== myToken || abortController.signal.aborted) return;

            const win = windows[idx];
            const chunkOffsetSec = win.start / TARGET_SAMPLE_RATE;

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

              for (let attempt = 0; attempt <= MAX_GROQ_429_AUTO_RETRIES; attempt++) {
                if (runTokenRef.current !== myToken || abortController.signal.aborted) return;

                updateGroqChunkItem(idx, { phase: 'uploading', uploadPercent: 0 });
                setTranscriptionProgress((prev) => ({ ...prev, hasExactProgress: true }));
                touchActivity();

                try {
                  const res = await transcribeChunkWithGroq({
                    wavBlob,
                    chunkIndex: idx,
                    apiKey: currentKey,
                    language,
                    includeTimestamps: includeTimestampsRef.current,
                    signal: abortController.signal,
                    onUploadProgress: (pct) => {
                      touchActivity();
                      updateGroqChunkItem(idx, { phase: 'uploading', uploadPercent: pct });
                      const chunkFraction = (pct / 100) * 0.5;
                      const approxSec =
                        (win.start + (win.end - win.start) * chunkFraction) / TARGET_SAMPLE_RATE;
                      setTranscriptionProgress((prev) => ({
                        ...prev,
                        hasExactProgress: true,
                        percent: Math.min(99, Math.round((approxSec / totalAudioSeconds) * 100)),
                      }));
                    },
                    onUploadFinished: () => {
                      touchActivity();
                      updateGroqChunkItem(idx, { phase: 'transcribing', uploadPercent: 100 });
                      // While Groq server runs inference on a single-chunk file, show honest indeterminate state
                      if (totalChunks === 1) {
                        setTranscriptionProgress((prev) => ({ ...prev, hasExactProgress: false }));
                      }
                    },
                  });

                  chunkText = res.text;
                  if (includeTimestampsRef.current && res.segments.length > 0) {
                    chunkSegments = res.segments.map((seg, sIdx) => ({
                      id: `seg_${idx}_${sIdx}`,
                      startSec: chunkOffsetSec + seg.start,
                      endSec: chunkOffsetSec + seg.end,
                      text: seg.text,
                    }));
                  }
                  break;
                } catch (groqErr) {
                  if (groqErr instanceof GroqApiError && groqErr.isAborted) {
                    return;
                  }
                  if (
                    groqErr instanceof GroqApiError &&
                    groqErr.status === 429 &&
                    attempt < MAX_GROQ_429_AUTO_RETRIES
                  ) {
                    const waitSec = groqErr.retryAfterSeconds ?? 15;
                    updateGroqChunkItem(idx, { phase: 'rate-limited' });
                    await waitWithRateLimitCountdown(
                      waitSec,
                      idx + 1,
                      attempt + 1,
                      abortController.signal
                    );
                    continue;
                  }
                  throw groqErr;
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
              runningTranscript = runningTranscript.trimEnd()
                ? `${runningTranscript.trimEnd()}\n\n${chunkText}`
                : chunkText;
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

          markStepCompleted('groq-uploaded');
          markStepCompleted('transcribed');

          persistSessionSnapshot({
            id: currentSessionId,
            title: updatedAudioInfo.name.replace(/\.[^/.]+$/, ''),
            text: runningTranscript,
            segs: runningSegments,
            sessionStatus: 'completed',
            targetEngine: 'groq',
            usedModel: GROQ_WHISPER_MODEL,
            lang: language,
            audioInfo: updatedAudioInfo,
          });

          setStatus('done');
        } catch (err) {
          if (runTokenRef.current !== myToken) return;
          if (err instanceof GroqApiError && err.isAborted) return;

          if (activeRunStartedAtRef.current > 0) {
            accumulatedElapsedSecRef.current +=
              (Date.now() - activeRunStartedAtRef.current) / 1000;
            activeRunStartedAtRef.current = 0;
          }

          setAppError(
            mapToArabicError(err, {
              engine: 'groq',
              stage: 'groq',
              modelId: GROQ_WHISPER_MODEL,
              backend: 'groq-cloud',
              fileName: updatedAudioInfo.name,
              fileSizeBytes: updatedAudioInfo.sizeBytes,
              uiLanguage: uiLanguageRef.current,
            })
          );
          setStatus('error');
        }

        return;
      }

      // =========================================================================
      // Engine 2: Offline Mode (On-Device Transformers.js Whisper)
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
            uiLanguage: uiLanguageRef.current,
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
            runningTranscript = runningTranscript.trimEnd()
              ? `${runningTranscript.trimEnd()} ${chunkText}`
              : chunkText;
            setTranscriptState(runningTranscript);

            if (includeTimestampsRef.current) {
              const seg: TranscriptSegment = {
                id: `off_${idx}`,
                startSec: win.start / TARGET_SAMPLE_RATE,
                endSec: win.end / TARGET_SAMPLE_RATE,
                text: chunkText,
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
            uiLanguage: uiLanguageRef.current,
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
      language,
      markStepCompleted,
      modelId,
      persistSessionSnapshot,
      segments,
      selectedAudio,
      touchActivity,
      transcript,
      updateGroqChunkItem,
      waitWithRateLimitCountdown,
    ]
  );

  const startTranscription = useCallback(() => {
    void executePipeline('fresh', engine);
  }, [engine, executePipeline]);

  const resumeTranscription = useCallback(() => {
    const hasRemaining =
      decodedAudioRef.current !== null &&
      windowsEngineRef.current === engine &&
      nextWindowIndexRef.current > 0 &&
      nextWindowIndexRef.current < windowsRef.current.length;

    void executePipeline(hasRemaining ? 'resume' : 'fresh', engine);
  }, [engine, executePipeline]);

  const retryAfterError = useCallback(() => {
    const canResumePartial =
      decodedAudioRef.current !== null &&
      windowsEngineRef.current === engine &&
      transcript.trim().length > 0 &&
      nextWindowIndexRef.current > 0 &&
      nextWindowIndexRef.current < windowsRef.current.length;

    void executePipeline(canResumePartial ? 'resume' : 'fresh', engine);
  }, [engine, executePipeline, transcript]);

  const switchToOfflineFallback = useCallback(() => {
    groqAbortRef.current?.abort();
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
    groqAbortRef.current?.abort();
    setRateLimitCountdown(null);

    if (activeRunStartedAtRef.current > 0 && statusRef.current === 'transcribing') {
      accumulatedElapsedSecRef.current += (Date.now() - activeRunStartedAtRef.current) / 1000;
      activeRunStartedAtRef.current = 0;
    }

    if (engine === 'offline') {
      terminateWorker();
    }

    // Persist partial transcript if user cancelled mid-way
    if (transcript.trim().length > 0 && activeSessionId) {
      persistSessionSnapshot({
        id: activeSessionId,
        title: sessionTitle || selectedAudio?.name.replace(/\.[^/.]+$/, '') || 'Lecture',
        text: transcript,
        segs: segments,
        sessionStatus: 'cancelled',
        targetEngine: engine,
        usedModel: engine === 'groq' ? GROQ_WHISPER_MODEL : modelId,
        lang: language,
        audioInfo: selectedAudio,
      });
    }

    setIsStalled(false);
    setStatus('cancelled');
  }, [
    activeSessionId,
    engine,
    language,
    modelId,
    persistSessionSnapshot,
    segments,
    selectedAudio,
    sessionTitle,
    terminateWorker,
    transcript,
  ]);

  const startOver = useCallback(() => {
    runTokenRef.current += 1;
    groqAbortRef.current?.abort();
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
    groqApiKey,
    hasGroqKey: groqApiKey.trim().length > 0,
    saveApiKey,
    removeApiKey,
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
    saveStatus,
    totalTimeTakenSeconds,
    appError,
    canResume,
    historySessions,
    historyLoadError,
    selectFile,
    removeSelectedFile,
    attachAudioToActiveSession,
    loadHistorySession,
    removeHistorySession,
    startTranscription,
    resumeTranscription,
    retryAfterError,
    switchToOfflineFallback,
    cancelTranscription,
    startOver,
    clearTranscript,
  };
}
