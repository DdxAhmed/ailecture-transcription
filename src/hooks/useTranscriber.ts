import { useCallback, useEffect, useRef, useState } from 'react';
import {
  canSendAudioFileDirectlyToGroq,
  CHUNK_OVERLAP_SECONDS,
  computeWaveformPeaks,
  decodeAudioTo16kHzMono,
  detectFileFormatLabel,
  encodeWav16BitMono,
  estimateWavByteLength,
  GROQ_WINDOW_MAX_SECONDS,
  GROQ_WINDOW_MIN_SEARCH_SECONDS,
  isSilentChunk,
  probeAudioDurationSeconds,
  splitAudioIntoWindows,
  TARGET_SAMPLE_RATE,
} from '../lib/audio';
import {
  buildGroqContinuityPrompt,
  buildTranscriptFromSegments,
  mergeChunkSegmentsWithOverlap,
  mergeChunkTextWithoutDuplicates,
} from '../lib/chunkMerger';
import { checkBrowserCapabilities, mapToArabicError } from '../lib/errors';
import { countWords } from '../lib/format';
import {
  GROQ_MODEL_OPTIONS,
  GroqApiError,
  transcribeChunkWithGroq,
} from '../lib/groq';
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
  deleteGroqApiKey,
  getGroqApiKey,
  saveGroqApiKey,
} from '../lib/keyStorage';
import {
  countFlaggedSegments,
  evaluateTranscriptAgainstReference,
} from '../lib/quality';
import { useWakeLock } from './useWakeLock';
import type {
  AudioWindow,
  CompletedStep,
  GroqChunkPhase,
  GroqChunkState,
  GroqModelComparisonRun,
  GroqModelId,
  LanguageOption,
  LectureLanguage,
  MappedAppError,
  RateLimitCountdown,
  SelectedAudioInfo,
  TimelineStepKey,
  TranscriberStatus,
  TranscriptionProgress,
  TranscriptSegment,
  TranscriptSession,
  UserPreferences,
} from '../types';

export { GROQ_MODEL_OPTIONS };

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    id: 'mixed',
    labelAr: 'العربية + الإنجليزية (مختلط — الافتراضي)',
    labelEn: 'Arabic + English Mixed (Default)',
    hintAr:
      'مثالي للمحاضرات العربية التي تتضمن مصطلحات وجُملاً إنجليزية؛ يحافظ على العربية بالحروف العربية والإنجليزية بالحروف اللاتينية دون تعريب أو ترجمة.',
    hintEn:
      'Ideal for Arabic lectures containing English technical terms and code-switching; keeps Arabic in Arabic script and English in Latin script.',
  },
  {
    id: 'ar',
    labelAr: 'العربية فقط',
    labelEn: 'Arabic',
    hintAr: 'يثبّت التعرّف على اللغة العربية للتسجيلات العربية الخالصة.',
    hintEn: 'Explicitly sets Arabic recognition for purely Arabic recordings.',
  },
  {
    id: 'en',
    labelAr: 'الإنجليزية فقط',
    labelEn: 'English',
    hintAr: 'يثبّت التعرّف على اللغة الإنجليزية للمحاضرات الإنجليزية بالكامل.',
    hintEn: 'Explicitly sets English recognition for purely English lectures.',
  },
  {
    id: 'auto',
    labelAr: 'اكتشاف تلقائي (لغات أخرى)',
    labelEn: 'Auto Detect (Any Language)',
    hintAr: 'اكتشاف تلقائي حر للغة التسجيل دون توجيه مسبق للعربية والإنجليزية.',
    hintEn: 'Unprimed automatic language detection for recordings in any other language.',
  },
];

const STALL_THRESHOLD_MS = 20_000;
const MAX_GROQ_429_AUTO_RETRIES = 4;

const STEP_LABELS: Record<TimelineStepKey, { ar: string; en: string }> = {
  'file-ready': {
    ar: 'تم اختيار الملف الصوتي والتحقق من صيغته',
    en: 'Audio file selected and validated',
  },
  'audio-prepared': {
    ar: 'تم تجهيز المقاطع الصوتية مع الحفاظ على التوقيت الأصلي',
    en: 'Audio prepared with original timeline preserved',
  },
  'groq-uploaded': {
    ar: 'اكتملت معالجة جميع المقاطع عبر Groq Whisper',
    en: 'All audio chunks processed via Groq Whisper',
  },
  transcribed: {
    ar: 'اكتمل التفريغ وحُفظت الجلسة محلياً',
    en: 'Transcription completed and saved locally',
  },
};

const ACTIVE_WORKING_STATES: ReadonlySet<TranscriberStatus> = new Set([
  'decoding-audio',
  'transcribing',
]);

export function useTranscriber(preferences: UserPreferences) {
  const [groqModel, setGroqModel] = useState<GroqModelId>(preferences.defaultGroqModel);
  const [groqApiKey, setGroqApiKeyState] = useState<string>(() => getGroqApiKey());

  const [status, setStatus] = useState<TranscriberStatus>('idle');
  const [selectedAudio, setSelectedAudio] = useState<SelectedAudioInfo | null>(null);
  const [audioObjectUrl, setAudioObjectUrl] = useState<string | null>(null);
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>([]);

  const [language, setLanguage] = useState<LectureLanguage>(preferences.defaultAudioLanguage);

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

  // Groq Model Comparison State (Large V3 Turbo vs Large V3)
  const [isComparing, setIsComparing] = useState<boolean>(false);
  const [comparisonRuns, setComparisonRuns] = useState<GroqModelComparisonRun[]>([]);

  // Persistent Local History
  const initialHistory = useRef(loadTranscriptHistory());
  const [historySessions, setHistorySessions] = useState<TranscriptSession[]>(
    initialHistory.current.sessions
  );
  const [historyLoadError] = useState<boolean>(initialHistory.current.error);

  const statusRef = useRef<TranscriberStatus>('idle');
  statusRef.current = status;

  const prefsRef = useRef(preferences);
  prefsRef.current = preferences;

  const decodedAudioRef = useRef<Float32Array | null>(null);
  const decodedForFileRef = useRef<File | null>(null);
  const windowsRef = useRef<AudioWindow[]>([]);
  const directSingleFileRef = useRef<boolean>(false);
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

  const isWorking = ACTIVE_WORKING_STATES.has(status);
  useWakeLock(isWorking);

  useEffect(() => {
    const caps = checkBrowserCapabilities();
    if (!caps.supported) {
      setAppError(
        mapToArabicError(new Error(`Missing browser features: ${caps.missing.join(', ')}`), {
          stage: 'idle',
          explicitCode: 'BROWSER_NOT_SUPPORTED',
          uiLanguage: prefsRef.current.uiLanguage,
        })
      );
      setStatus('error');
    }

    return () => {
      groqAbortRef.current?.abort();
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

  /**
   * Edit an individual transcript segment while strictly preserving its startSec & endSec timestamps.
   */
  const updateSegmentText = useCallback(
    (segmentId: string, newText: string) => {
      setSegments((prev) => {
        const nextSegs = prev.map((s) =>
          s.id === segmentId
            ? {
                ...s,
                text: newText,
                startSec: s.startSec,
                endSec: s.endSec,
                quality: 'good' as const,
              }
            : s
        );
        const joined = buildTranscriptFromSegments(nextSegs);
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
      const cleaned = saveGroqApiKey(rawKey, prefsRef.current.keyStorageScope);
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
      directSingleFileRef.current = false;
      nextWindowIndexRef.current = 0;
      accumulatedElapsedSecRef.current = 0;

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
    directSingleFileRef.current = false;
    nextWindowIndexRef.current = 0;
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
      groqAbortRef.current?.abort();
      decodedAudioRef.current = null;
      decodedForFileRef.current = null;
      windowsRef.current = [];
      directSingleFileRef.current = false;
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
    async (mode: 'fresh' | 'resume') => {
      if (!selectedAudio || isWorking) return;

      const caps = checkBrowserCapabilities();
      if (!caps.supported) {
        setAppError(
          mapToArabicError(new Error(`Missing: ${caps.missing.join(', ')}`), {
            stage: 'idle',
            explicitCode: 'BROWSER_NOT_SUPPORTED',
            uiLanguage: prefsRef.current.uiLanguage,
          })
        );
        setStatus('error');
        return;
      }

      const activeKey = getGroqApiKey() || groqApiKey.trim();
      if (!activeKey) {
        setAppError(
          mapToArabicError(
            new GroqApiError({
              message: 'Missing Groq API key',
              status: 401,
            }),
            {
              stage: 'groq',
              modelId: groqModel,
              fileName: selectedAudio.name,
              fileSizeBytes: selectedAudio.sizeBytes,
              explicitCode: 'GROQ_MISSING_OR_INVALID_KEY',
              uiLanguage: prefsRef.current.uiLanguage,
            }
          )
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

      let updatedAudioInfo = selectedAudio;
      const useDirectOriginalFile = canSendAudioFileDirectlyToGroq(
        selectedAudio.file,
        selectedAudio.durationSeconds
      );

      let samples: Float32Array | null = decodedAudioRef.current;
      let windows: AudioWindow[] = windowsRef.current;

      if (useDirectOriginalFile) {
        // FAST PATH: Send original file untouched so zero re-encoding / resampling loss occurs!
        directSingleFileRef.current = true;
        const durSec = selectedAudio.durationSeconds ?? 1;
        windows = [
          {
            start: 0,
            end: Math.max(1, Math.round(durSec * TARGET_SAMPLE_RATE)),
            logicalStart: 0,
          },
        ];
        windowsRef.current = windows;

        // Compute visual waveform bars non-blockingly in the background for the audio player
        if (waveformPeaks.length === 0) {
          void decodeAudioTo16kHzMono(selectedAudio.file)
            .then((bgSamples) => {
              if (runTokenRef.current === myToken) {
                setWaveformPeaks(computeWaveformPeaks(bgSamples, 96));
              }
            })
            .catch(() => {
              // fallback waveform bars used automatically
            });
        }
      } else {
        // CHUNKED PATH (> 18 MiB, > 10 minutes, unknown duration, or raw .aac):
        directSingleFileRef.current = false;
        if (!samples || decodedForFileRef.current !== selectedAudio.file) {
          setStatus('decoding-audio');
          touchActivity();

          try {
            samples = await decodeAudioTo16kHzMono(selectedAudio.file);
          } catch (decodeErr) {
            if (runTokenRef.current !== myToken) return;
            setAppError(
              mapToArabicError(decodeErr, {
                stage: 'decoding-audio',
                modelId: groqModel,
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

        if (windows.length === 0 || mode === 'fresh') {
          windows = splitAudioIntoWindows(
            samples,
            TARGET_SAMPLE_RATE,
            GROQ_WINDOW_MAX_SECONDS,
            GROQ_WINDOW_MIN_SEARCH_SECONDS,
            CHUNK_OVERLAP_SECONDS
          );
          windowsRef.current = windows;
          if (mode === 'fresh') {
            nextWindowIndexRef.current = 0;
          }
        }
      }

      markStepCompleted('audio-prepared');

      const totalAudioSeconds =
        updatedAudioInfo.durationSeconds && updatedAudioInfo.durationSeconds > 0
          ? updatedAudioInfo.durationSeconds
          : samples
          ? samples.length / TARGET_SAMPLE_RATE
          : 1;
      const totalChunks = windows.length;
      const startIndex = Math.min(nextWindowIndexRef.current, totalChunks);
      const initialProcessedSec =
        startIndex > 0 ? windows[startIndex - 1].end / TARGET_SAMPLE_RATE : 0;

      const abortController = new AbortController();
      groqAbortRef.current = abortController;

      const initialChunkStates: GroqChunkState[] = windows.map((w, i) => ({
        index: i,
        startSec: w.logicalStart / TARGET_SAMPLE_RATE,
        endSec: w.end / TARGET_SAMPLE_RATE,
        byteLength: useDirectOriginalFile
          ? selectedAudio.sizeBytes
          : estimateWavByteLength(w.end - w.start),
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

      let previousChunkTail = runningTranscript.slice(-300);

      try {
        for (let idx = startIndex; idx < totalChunks; idx++) {
          if (runTokenRef.current !== myToken || abortController.signal.aborted) return;

          const win = windows[idx];
          const chunkStartSec = useDirectOriginalFile ? 0 : win.start / TARGET_SAMPLE_RATE;
          const logicalStartSec = useDirectOriginalFile ? 0 : win.logicalStart / TARGET_SAMPLE_RATE;

          setTranscriptionProgress((prev) => ({
            ...prev,
            currentChunk: idx + 1,
            totalChunks,
          }));

          let uploadBlob: Blob | null = null;
          let uploadFileName = `lecture-chunk-${idx + 1}.wav`;

          if (useDirectOriginalFile) {
            uploadBlob = selectedAudio.file;
            uploadFileName = selectedAudio.name;
          } else if (samples) {
            const chunkSamples = samples.slice(win.start, win.end);
            if (!isSilentChunk(chunkSamples)) {
              uploadBlob = encodeWav16BitMono(chunkSamples, TARGET_SAMPLE_RATE);
            }
          }

          if (!uploadBlob) {
            updateGroqChunkItem(idx, { phase: 'done', uploadPercent: 100 });
          } else {
            const continuityPrompt = buildGroqContinuityPrompt(language, previousChunkTail);

            for (let attempt = 0; attempt <= MAX_GROQ_429_AUTO_RETRIES; attempt++) {
              if (runTokenRef.current !== myToken || abortController.signal.aborted) return;

              updateGroqChunkItem(idx, { phase: 'uploading', uploadPercent: 0 });
              setTranscriptionProgress((prev) => ({ ...prev, hasExactProgress: true }));
              touchActivity();

              try {
                const res = await transcribeChunkWithGroq({
                  audioBlob: uploadBlob,
                  fileName: uploadFileName,
                  chunkIndex: idx,
                  model: groqModel,
                  apiKey: activeKey,
                  language,
                  prompt: continuityPrompt,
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

                if (runTokenRef.current !== myToken) return;

                if (prefsRef.current.includeTimestamps && res.segments.length > 0) {
                  runningSegments = mergeChunkSegmentsWithOverlap({
                    existingSegments: runningSegments,
                    incomingSegments: res.segments,
                    chunkIndex: idx,
                    chunkStartSec,
                    logicalStartSec,
                  });
                  runningTranscript = buildTranscriptFromSegments(runningSegments);
                  setSegments(runningSegments);
                  setTranscriptState(runningTranscript);
                  previousChunkTail = runningTranscript.slice(-300);
                } else if (res.text) {
                  previousChunkTail = res.text;
                  runningTranscript = mergeChunkTextWithoutDuplicates(runningTranscript, res.text);
                  setTranscriptState(runningTranscript);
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
                updateGroqChunkItem(idx, { phase: 'failed' });
                throw groqErr;
              }
            }

            updateGroqChunkItem(idx, { phase: 'done', uploadPercent: 100 });
          }

          if (runTokenRef.current !== myToken) return;

          nextWindowIndexRef.current = idx + 1;
          const processedSeconds = Math.min(totalAudioSeconds, win.end / TARGET_SAMPLE_RATE);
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
          usedModel: groqModel,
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

        if (runningTranscript.trim().length > 0 && currentSessionId) {
          persistSessionSnapshot({
            id: currentSessionId,
            title: updatedAudioInfo.name.replace(/\.[^/.]+$/, ''),
            text: runningTranscript,
            segs: runningSegments,
            sessionStatus: 'cancelled',
            usedModel: groqModel,
            lang: language,
            audioInfo: updatedAudioInfo,
          });
        }

        setAppError(
          mapToArabicError(err, {
            stage: 'groq',
            modelId: groqModel,
            fileName: updatedAudioInfo.name,
            fileSizeBytes: updatedAudioInfo.sizeBytes,
            uiLanguage: prefsRef.current.uiLanguage,
          })
        );
        setStatus('error');
      }
    },
    [
      activeSessionId,
      groqApiKey,
      groqModel,
      isWorking,
      language,
      markStepCompleted,
      persistSessionSnapshot,
      segments,
      selectedAudio,
      touchActivity,
      transcript,
      updateGroqChunkItem,
      waitWithRateLimitCountdown,
      waveformPeaks.length,
    ]
  );

  /**
   * Compare `whisper-large-v3-turbo` vs `whisper-large-v3` on the uploaded recording
   * (up to 90s excerpt on long files, or native file when <= 90s & <= 18 MiB),
   * optionally computing WER, CER, Arabic accuracy, English term accuracy, and missing/duplicated words
   * against a user-supplied reference transcript.
   */
  const runGroqModelComparison = useCallback(
    async (referenceTranscript?: string) => {
      if (!selectedAudio || isWorking || isComparing) return;
      const gKey = getGroqApiKey() || groqApiKey.trim();
      if (!gKey) return;

      setIsComparing(true);
      setComparisonRuns([]);

      try {
        let sampleBlob: Blob;
        let sampleName: string;

        if (
          selectedAudio.durationSeconds !== null &&
          selectedAudio.durationSeconds <= 90 &&
          canSendAudioFileDirectlyToGroq(selectedAudio.file, selectedAudio.durationSeconds)
        ) {
          sampleBlob = selectedAudio.file;
          sampleName = selectedAudio.name;
        } else {
          const samples = await decodeAudioTo16kHzMono(selectedAudio.file);
          const slice = samples.slice(0, Math.min(samples.length, 90 * TARGET_SAMPLE_RATE));
          sampleBlob = encodeWav16BitMono(slice, TARGET_SAMPLE_RATE);
          sampleName = 'comparison-sample.wav';
        }

        const prompt = buildGroqContinuityPrompt(language, '');
        const models: GroqModelId[] = ['whisper-large-v3-turbo', 'whisper-large-v3'];
        const results: GroqModelComparisonRun[] = [];
        const cleanRef = referenceTranscript?.trim() || '';

        for (const candidateModel of models) {
          const t0 = performance.now();
          try {
            const res = await transcribeChunkWithGroq({
              audioBlob: sampleBlob,
              fileName: sampleName,
              chunkIndex: 0,
              model: candidateModel,
              apiKey: gKey,
              language,
              prompt,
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
              quality: s.quality,
            }));
            const flagged = countFlaggedSegments(mappedSegs).totalFlagged;
            const metrics = cleanRef
              ? evaluateTranscriptAgainstReference(res.text, cleanRef)
              : undefined;

            results.push({
              id: candidateModel,
              model: candidateModel,
              durationMs: elapsedMs,
              wordCount: countWords(res.text),
              reviewSegmentCount: flagged,
              transcript: res.text,
              metrics,
            });
          } catch (err) {
            results.push({
              id: candidateModel,
              model: candidateModel,
              durationMs: Math.round(performance.now() - t0),
              wordCount: 0,
              reviewSegmentCount: 0,
              transcript: '',
              error: String((err as Error)?.message || err).slice(0, 140),
            });
          }
          setComparisonRuns([...results]);
        }
      } finally {
        setIsComparing(false);
      }
    },
    [groqApiKey, isComparing, isWorking, language, selectedAudio]
  );

  const startTranscription = useCallback(() => {
    void executePipeline('fresh');
  }, [executePipeline]);

  const resumeTranscription = useCallback(() => {
    void executePipeline('resume');
  }, [executePipeline]);

  const retryAfterError = useCallback(() => {
    const canResumePartial =
      windowsRef.current.length > 0 &&
      nextWindowIndexRef.current > 0 &&
      nextWindowIndexRef.current < windowsRef.current.length &&
      (directSingleFileRef.current || decodedAudioRef.current !== null);

    void executePipeline(canResumePartial ? 'resume' : 'fresh');
  }, [executePipeline]);

  const cancelTranscription = useCallback(() => {
    if (!ACTIVE_WORKING_STATES.has(statusRef.current)) return;

    runTokenRef.current += 1;
    groqAbortRef.current?.abort();
    setRateLimitCountdown(null);

    if (activeRunStartedAtRef.current > 0 && statusRef.current === 'transcribing') {
      accumulatedElapsedSecRef.current += (Date.now() - activeRunStartedAtRef.current) / 1000;
      activeRunStartedAtRef.current = 0;
    }

    if (transcript.trim().length > 0 && activeSessionId) {
      persistSessionSnapshot({
        id: activeSessionId,
        title: sessionTitle || selectedAudio?.name.replace(/\.[^/.]+$/, '') || 'Lecture',
        text: transcript,
        segs: segments,
        sessionStatus: 'cancelled',
        usedModel: groqModel,
        lang: language,
        audioInfo: selectedAudio,
      });
    }

    setIsStalled(false);
    setStatus('cancelled');
  }, [
    activeSessionId,
    groqModel,
    language,
    persistSessionSnapshot,
    segments,
    selectedAudio,
    sessionTitle,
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
    windowsRef.current.length > 0 &&
    nextWindowIndexRef.current < windowsRef.current.length &&
    (directSingleFileRef.current || decodedAudioRef.current !== null);

  return {
    groqModel,
    setGroqModel,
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
    language,
    setLanguage,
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
    runGroqModelComparison,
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
    cancelTranscription,
    startOver,
    clearTranscript,
  };
}
