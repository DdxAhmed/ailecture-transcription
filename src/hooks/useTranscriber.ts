import { useCallback, useEffect, useRef, useState } from 'react';
import {
  calculateGroqBilledSeconds,
  canSendAudioFileDirectlyToGroq,
  CHUNK_OVERLAP_SECONDS,
  computeWaveformPeaks,
  decodeNativeAudioBuffer,
  detectFileFormatLabel,
  getSafeDirectUploadBytes,
  GROQ_FLAC_CHUNK_MAX_SECONDS,
  GROQ_FLAC_CHUNK_MIN_SEARCH_SECONDS,
  isSilentChunk,
  probeAudioDurationSeconds,
  resampleAudioBufferTo16kMono,
  splitAudioIntoWindows,
  TARGET_SAMPLE_RATE,
} from '../lib/audio';
import {
  convertChannelsToMonoSafely,
  inspectDecodedAudioBuffer,
  runAdaptiveAudioPreprocessing,
} from '../lib/audioPreprocessor';
import {
  buildGroqContinuityPrompt,
  buildTranscriptFromSegments,
  isSegmentSafeForContinuityPrompt,
  mergeChunkSegmentsWithOverlap,
  mergeChunkTextWithoutDuplicates,
} from '../lib/chunkMerger';
import { checkBrowserCapabilities, mapToArabicError } from '../lib/errors';
import { encodeFlac16BitMono } from '../lib/flac';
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
  AudioInspectionReport,
  AudioSourceMode,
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
  TimelineAnchor,
  TimelineStepKey,
  TranscriberStatus,
  TranscriptionProgress,
  TranscriptSegment,
  TranscriptSession,
  UserPreferences,
} from '../types';

export { GROQ_MODEL_OPTIONS };

/**
 * Strictly 3 language options, with Auto Detect permanently first and selected by default
 * for every new transcription session.
 */
export const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    id: 'auto',
    labelAr: 'اكتشاف تلقائي',
    labelEn: 'Auto Detect',
    hintAr:
      'يتعرف تلقائياً على اللغة المنطوقة دون ترجمة، ويحافظ على العربية بالحروف العربية والإنجليزية بالحروف اللاتينية والتنقل الطبيعي بينهما.',
    hintEn:
      'Automatically identifies spoken language(s) without translating, preserving Arabic in Arabic script and English in Latin characters.',
  },
  {
    id: 'ar',
    labelAr: 'العربية فقط',
    labelEn: 'Arabic',
    hintAr: 'يُرسل معلمة اللغة العربية للتسجيلات المنطوقة بالعربية الخالصة.',
    hintEn: 'Explicitly sends the Arabic language parameter for purely Arabic speech.',
  },
  {
    id: 'en',
    labelAr: 'الإنجليزية فقط',
    labelEn: 'English',
    hintAr: 'يُرسل معلمة اللغة الإنجليزية للتسجيلات المنطوقة بالإنجليزية الخالصة.',
    hintEn: 'Explicitly sends the English language parameter for purely English speech.',
  },
];

const STALL_THRESHOLD_MS = 20_000;
const MAX_GROQ_429_AUTO_RETRIES = 4;

const STEP_LABELS: Record<TimelineStepKey, { ar: string; en: string }> = {
  'audio-inspected': {
    ar: 'اكتمل فحص خصائص الصوت ومستوى الإشارة والصمت',
    en: 'Audio signal, loudness, channels, and silence inspected',
  },
  'audio-preprocessed': {
    ar: 'تم تحسين الصوت وضغطه بدون فقدان (FLAC) مع حفظ خريطة التوقيت الأصلي',
    en: 'Audio conditioned and losslessly encoded (FLAC) with original timeline preserved',
  },
  'groq-uploaded': {
    ar: 'اكتمل رفع الصوت ومعالجته لدى Groq Whisper',
    en: 'Audio uploaded and transcribed by Groq Whisper',
  },
  transcribed: {
    ar: 'تمت مطابقة الطوابع الزمنية مع التسجيل الأصلي',
    en: 'Transcript segments aligned to original recording timestamps',
  },
  'transcript-processed': {
    ar: 'اكتمل تجهيز النص وحُفظت الجلسة محلياً',
    en: 'Transcript processed and saved locally',
  },
};

const ACTIVE_WORKING_STATES: ReadonlySet<TranscriberStatus> = new Set([
  'inspecting-audio',
  'preprocessing-audio',
  'transcribing',
  'processing-transcript',
]);

interface PreparedUploadItem {
  blob: Blob;
  fileName: string;
  chunkStartSec: number;
  logicalStartSec: number;
  endSec: number;
  durationSec: number;
}

export function useTranscriber(preferences: UserPreferences) {
  const [groqModel, setGroqModel] = useState<GroqModelId>(preferences.defaultGroqModel);
  const [groqApiKey, setGroqApiKeyState] = useState<string>(() => getGroqApiKey());

  const [status, setStatus] = useState<TranscriberStatus>('idle');
  const [selectedAudio, setSelectedAudio] = useState<SelectedAudioInfo | null>(null);
  const [audioObjectUrl, setAudioObjectUrl] = useState<string | null>(null);
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>([]);

  // Auto Detect is ALWAYS the default for new transcription sessions
  const [language, setLanguage] = useState<LectureLanguage>('auto');
  const [audioMode, setAudioMode] = useState<AudioSourceMode>(preferences.defaultAudioMode);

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
    apiRequestsUsed: 0,
    billedSecondsUsed: 0,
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

  // Model & Original-vs-Optimized Comparison State
  const [isComparing, setIsComparing] = useState<boolean>(false);
  const [comparisonRuns, setComparisonRuns] = useState<GroqModelComparisonRun[]>([]);

  // Persistent History
  const initialHistory = useRef(loadTranscriptHistory());
  const [historySessions, setHistorySessions] = useState<TranscriptSession[]>(
    initialHistory.current.sessions
  );
  const [historyLoadError] = useState<boolean>(initialHistory.current.error);

  const statusRef = useRef<TranscriberStatus>('idle');
  statusRef.current = status;

  const prefsRef = useRef(preferences);
  prefsRef.current = preferences;

  // Cached decoded native AudioBuffer for the currently selected original file (avoids repeated decoding!)
  const nativeBufferRef = useRef<AudioBuffer | null>(null);
  const nativeBufferFileRef = useRef<File | null>(null);

  // Prepared upload queue for resume/retry without re-processing completed chunks
  const preparedItemsRef = useRef<PreparedUploadItem[]>([]);
  const preparedAnchorsRef = useRef<TimelineAnchor[] | null>(null);
  const preparedModeKeyRef = useRef<string>('');
  const nextChunkIndexRef = useRef<number>(0);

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
      modeUsed: AudioSourceMode;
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
        audioModeUsed: params.modeUsed,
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

  /**
   * Select an audio file, preserve the original File untouched, reset language to Auto Detect
   * for the new session, and run client-side Audio Inspection so the user sees objective
   * diagnostics (duration, sample rate, channels, loudness, clipping, long silence) before starting!
   */
  const selectFile = useCallback(
    async (file: File) => {
      const myToken = runTokenRef.current + 1;
      runTokenRef.current = myToken;
      groqAbortRef.current?.abort();

      nativeBufferRef.current = null;
      nativeBufferFileRef.current = null;
      preparedItemsRef.current = [];
      preparedAnchorsRef.current = null;
      preparedModeKeyRef.current = '';
      nextChunkIndexRef.current = 0;
      accumulatedElapsedSecRef.current = 0;

      // Permanent rule: Auto Detect must always be the default selection for new transcription sessions
      setLanguage('auto');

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
      setCompletedSteps([]);

      // Original audio URL is preserved throughout the session
      setManagedAudioUrl(file);
      const format = detectFileFormatLabel(file);
      setSelectedAudio({
        file,
        name: file.name,
        format,
        sizeBytes: file.size,
        durationSeconds: null,
        inspection: null,
      });
      setStatus('inspecting-audio');

      // Fast metadata duration probe first
      const metaDuration = await probeAudioDurationSeconds(file);
      if (runTokenRef.current !== myToken) return;
      if (metaDuration !== null) {
        setSelectedAudio((prev) =>
          prev && prev.file === file ? { ...prev, durationSeconds: metaDuration } : prev
        );
      }

      // Perform acoustic inspection if file size <= 120 MB (avoids OOM on huge files on low-RAM phones)
      if (file.size <= 120 * 1024 * 1024) {
        try {
          const decoded = await decodeNativeAudioBuffer(file);
          if (runTokenRef.current !== myToken) return;

          nativeBufferRef.current = decoded;
          nativeBufferFileRef.current = file;

          const safeLimit = getSafeDirectUploadBytes(prefsRef.current.groqTier);
          const inspection: AudioInspectionReport = inspectDecodedAudioBuffer(
            decoded,
            file.size,
            safeLimit
          );

          const monoPreview = convertChannelsToMonoSafely(decoded);
          setWaveformPeaks(computeWaveformPeaks(monoPreview, 96));

          setSelectedAudio({
            file,
            name: file.name,
            format,
            sizeBytes: file.size,
            durationSeconds: inspection.durationSeconds,
            inspection,
          });
          setAudioMode(inspection.recommendedMode);
          markStepCompleted('audio-inspected');
        } catch {
          // If browser cannot pre-decode a rare container (e.g., some .ogg/.flac variants on older Safari)
          // but Groq natively supports it, still allow direct Original Audio upload!
          if (runTokenRef.current !== myToken) return;
          setAudioMode('original');
        }
      }

      if (runTokenRef.current === myToken) {
        setStatus('file-selected');
      }
    },
    [markStepCompleted, setManagedAudioUrl]
  );

  const removeSelectedFile = useCallback(() => {
    if (isWorking) return;
    runTokenRef.current += 1;
    nativeBufferRef.current = null;
    nativeBufferFileRef.current = null;
    preparedItemsRef.current = [];
    preparedAnchorsRef.current = null;
    preparedModeKeyRef.current = '';
    nextChunkIndexRef.current = 0;
    setLanguage('auto');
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
        const decoded = await decodeNativeAudioBuffer(file);
        const mono = convertChannelsToMonoSafely(decoded);
        setWaveformPeaks(computeWaveformPeaks(mono, 96));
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
      preparedItemsRef.current = [];
      preparedAnchorsRef.current = null;
      preparedModeKeyRef.current = '';
      nextChunkIndexRef.current = 0;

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

  /**
   * Build upload payload(s) for either 'original' or 'optimized' mode while strictly
   * respecting Groq's tier size limit and minimizing request count.
   */
  const buildUploadPlan = useCallback(
    async (
      audioInfo: SelectedAudioInfo,
      targetMode: AudioSourceMode
    ): Promise<{
      items: PreparedUploadItem[];
      anchors: TimelineAnchor[] | null;
      didPreprocess: boolean;
      resolvedDurationSec: number;
    }> => {
      const tier = prefsRef.current.groqTier;
      const safeLimitBytes = getSafeDirectUploadBytes(tier);

      // 1. ORIGINAL AUDIO MODE: Upload untouched file as a SINGLE request whenever supported & <= tier limit!
      if (
        targetMode === 'original' &&
        canSendAudioFileDirectlyToGroq(audioInfo.file, tier)
      ) {
        const dur = audioInfo.durationSeconds ?? audioInfo.inspection?.durationSeconds ?? 60;
        return {
          items: [
            {
              blob: audioInfo.file,
              fileName: audioInfo.name,
              chunkStartSec: 0,
              logicalStartSec: 0,
              endSec: dur,
              durationSec: dur,
            },
          ],
          anchors: null,
          didPreprocess: false,
          resolvedDurationSec: dur,
        };
      }

      // 2. Otherwise (Optimized Audio selected, OR Original file > tier limit / raw .aac container):
      let decoded = nativeBufferRef.current;
      if (!decoded || nativeBufferFileRef.current !== audioInfo.file) {
        decoded = await decodeNativeAudioBuffer(audioInfo.file);
        nativeBufferRef.current = decoded;
        nativeBufferFileRef.current = audioInfo.file;
      }

      let workingSamples: Float32Array;
      let anchors: TimelineAnchor[] | null = null;

      if (targetMode === 'optimized') {
        const inspection =
          audioInfo.inspection ??
          inspectDecodedAudioBuffer(decoded, audioInfo.sizeBytes, safeLimitBytes);

        // If Optimized mode was chosen, run only the beneficial conditioning steps
        const prep = runAdaptiveAudioPreprocessing(decoded, inspection);
        workingSamples = prep.samples16kMono;
        anchors = prep.anchors;
      } else {
        // Original mode on an oversize file -> lossless 16 kHz mono conversion without gain/silence alteration
        workingSamples = await resampleAudioBufferTo16kMono(decoded);
      }

      const workingDurationSec = workingSamples.length / TARGET_SAMPLE_RATE;

      // Try encoding the entire recording as a single lossless FLAC first!
      // A 20-minute 16 kHz mono FLAC is typically ~17–19 MB — fits in ONE single Free-Tier request!
      const estMaxSingleFlacSamples =
        tier === 'developer' ? 5400 * TARGET_SAMPLE_RATE : 1320 * TARGET_SAMPLE_RATE;

      if (workingSamples.length <= estMaxSingleFlacSamples) {
        const singleFlac = encodeFlac16BitMono(workingSamples, TARGET_SAMPLE_RATE);
        if (singleFlac.size <= safeLimitBytes) {
          // If Original file was ALREADY smaller than the FLAC and in Original mode, use Original;
          // in Optimized mode, use the conditioned lossless FLAC!
          return {
            items: [
              {
                blob: singleFlac,
                fileName: `${audioInfo.name.replace(/\.[^/.]+$/, '')}-optimized.flac`,
                chunkStartSec: 0,
                logicalStartSec: 0,
                endSec: workingDurationSec,
                durationSec: workingDurationSec,
              },
            ],
            anchors,
            didPreprocess: true,
            resolvedDurationSec: decoded.duration,
          };
        }
      }

      // 3. Recording still exceeds tier size limit -> split into large ~10-minute lossless FLAC chunks
      const windows: AudioWindow[] = splitAudioIntoWindows(
        workingSamples,
        TARGET_SAMPLE_RATE,
        GROQ_FLAC_CHUNK_MAX_SECONDS,
        GROQ_FLAC_CHUNK_MIN_SEARCH_SECONDS,
        CHUNK_OVERLAP_SECONDS
      );

      const items: PreparedUploadItem[] = [];
      for (let i = 0; i < windows.length; i++) {
        const w = windows[i];
        const slice = workingSamples.slice(w.start, w.end);
        const flacBlob = isSilentChunk(slice)
          ? new Blob([], { type: 'audio/flac' })
          : encodeFlac16BitMono(slice, TARGET_SAMPLE_RATE);

        items.push({
          blob: flacBlob,
          fileName: `lecture-part-${i + 1}.flac`,
          chunkStartSec: w.start / TARGET_SAMPLE_RATE,
          logicalStartSec: w.logicalStart / TARGET_SAMPLE_RATE,
          endSec: w.end / TARGET_SAMPLE_RATE,
          durationSec: (w.end - w.start) / TARGET_SAMPLE_RATE,
        });
      }

      return {
        items,
        anchors,
        didPreprocess: true,
        resolvedDurationSec: decoded.duration,
      };
    },
    []
  );

  const executePipeline = useCallback(
    async (mode: 'fresh' | 'resume', overrideAudioMode?: AudioSourceMode) => {
      if (!selectedAudio || isWorking) return;

      const effectiveAudioMode = overrideAudioMode ?? audioMode;
      if (overrideAudioMode && overrideAudioMode !== audioMode) {
        setAudioMode(overrideAudioMode);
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

      const planKey = `${selectedAudio.name}_${selectedAudio.sizeBytes}_${effectiveAudioMode}_${prefsRef.current.groqTier}`;

      if (mode === 'fresh' || preparedModeKeyRef.current !== planKey) {
        currentSessionId = createSessionId();
        setActiveSessionId(currentSessionId);
        setSessionTitle(selectedAudio.name.replace(/\.[^/.]+$/, ''));
        runningTranscript = '';
        runningSegments = [];
        setTranscriptState('');
        setSegments([]);
        nextChunkIndexRef.current = 0;
        accumulatedElapsedSecRef.current = 0;
        setTotalTimeTakenSeconds(0);
        setCompletedSteps(
          selectedAudio.inspection
            ? [
                {
                  key: 'audio-inspected',
                  labelAr: STEP_LABELS['audio-inspected'].ar,
                  labelEn: STEP_LABELS['audio-inspected'].en,
                },
              ]
            : []
        );

        setStatus('preprocessing-audio');
        touchActivity();

        try {
          const plan = await buildUploadPlan(selectedAudio, effectiveAudioMode);
          if (runTokenRef.current !== myToken) return;

          preparedItemsRef.current = plan.items;
          preparedAnchorsRef.current = plan.anchors;
          preparedModeKeyRef.current = planKey;

          if (plan.didPreprocess) {
            markStepCompleted('audio-preprocessed');
          }
          if (selectedAudio.durationSeconds === null && plan.resolvedDurationSec > 0) {
            setSelectedAudio((prev) =>
              prev ? { ...prev, durationSeconds: plan.resolvedDurationSec } : prev
            );
          }
        } catch (prepErr) {
          if (runTokenRef.current !== myToken) return;
          const mapped = mapToArabicError(prepErr, {
            stage: 'decoding-audio',
            modelId: groqModel,
            fileName: selectedAudio.name,
            fileSizeBytes: selectedAudio.sizeBytes,
            uiLanguage: prefsRef.current.uiLanguage,
          });
          if (effectiveAudioMode === 'optimized') {
            mapped.suggestOriginalAudioRetry = true;
          }
          setAppError(mapped);
          setStatus('error');
          return;
        }
      } else if (!currentSessionId) {
        currentSessionId = createSessionId();
        setActiveSessionId(currentSessionId);
      }

      const items = preparedItemsRef.current;
      const anchors = preparedAnchorsRef.current;
      const totalChunks = items.length;
      const startIndex = Math.min(nextChunkIndexRef.current, totalChunks);
      const totalPlanSeconds =
        items.length > 0 ? Math.max(1, items[items.length - 1].endSec) : 1;
      const initialProcessedSec = startIndex > 0 ? items[startIndex - 1].endSec : 0;

      const abortController = new AbortController();
      groqAbortRef.current = abortController;

      const initialChunkStates: GroqChunkState[] = items.map((it, i) => ({
        index: i,
        startSec: it.logicalStartSec,
        endSec: it.endSec,
        byteLength: it.blob.size,
        phase: (i < startIndex ? 'done' : 'pending') as GroqChunkPhase,
        uploadPercent: i < startIndex ? 100 : 0,
      }));
      setGroqChunks(initialChunkStates);

      activeRunStartedAtRef.current = Date.now();
      processedAudioAtRunStartRef.current = initialProcessedSec;

      let requestsSentCount = startIndex;
      const completedDurations = items.slice(0, startIndex).map((it) => it.durationSec);

      setTranscriptionProgress({
        percent: Math.min(100, Math.round((initialProcessedSec / totalPlanSeconds) * 100)),
        hasExactProgress: true,
        currentChunk: Math.min(startIndex + 1, totalChunks),
        totalChunks,
        processedSeconds: initialProcessedSec,
        totalAudioSeconds: totalPlanSeconds,
        elapsedSeconds: accumulatedElapsedSecRef.current,
        estimatedRemainingSeconds: null,
        apiRequestsUsed: requestsSentCount,
        billedSecondsUsed: calculateGroqBilledSeconds(completedDurations),
      });

      setStatus('transcribing');
      touchActivity();

      try {
        for (let idx = startIndex; idx < totalChunks; idx++) {
          if (runTokenRef.current !== myToken || abortController.signal.aborted) return;

          const item = items[idx];
          setTranscriptionProgress((prev) => ({
            ...prev,
            currentChunk: idx + 1,
            totalChunks,
          }));

          if (item.blob.size === 0) {
            updateGroqChunkItem(idx, { phase: 'done', uploadPercent: 100 });
          } else {
            // Chunk 0 sends NO synthetic prompt; chunk > 0 sends rolling tail ONLY if last segment is reliable!
            const lastPriorSeg =
              runningSegments.length > 0
                ? runningSegments[runningSegments.length - 1]
                : undefined;
            const safePrompt =
              idx === 0
                ? ''
                : buildGroqContinuityPrompt(
                    runningTranscript.slice(-260),
                    runningSegments.length === 0 || isSegmentSafeForContinuityPrompt(lastPriorSeg)
                  );

            for (let attempt = 0; attempt <= MAX_GROQ_429_AUTO_RETRIES; attempt++) {
              if (runTokenRef.current !== myToken || abortController.signal.aborted) return;

              updateGroqChunkItem(idx, { phase: 'uploading', uploadPercent: 0 });
              setTranscriptionProgress((prev) => ({ ...prev, hasExactProgress: true }));
              touchActivity();

              try {
                const res = await transcribeChunkWithGroq({
                  audioBlob: item.blob,
                  fileName: item.fileName,
                  chunkIndex: idx,
                  model: groqModel,
                  apiKey: activeKey,
                  language,
                  prompt: safePrompt,
                  includeTimestamps: prefsRef.current.includeTimestamps,
                  signal: abortController.signal,
                  onUploadProgress: (pct) => {
                    touchActivity();
                    updateGroqChunkItem(idx, { phase: 'uploading', uploadPercent: pct });
                    const approxSec =
                      item.logicalStartSec + (item.endSec - item.logicalStartSec) * (pct / 100) * 0.5;
                    setTranscriptionProgress((prev) => ({
                      ...prev,
                      hasExactProgress: true,
                      percent: Math.min(99, Math.round((approxSec / totalPlanSeconds) * 100)),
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

                requestsSentCount += 1;
                completedDurations.push(item.durationSec);

                setStatus('processing-transcript');
                if (prefsRef.current.includeTimestamps && res.segments.length > 0) {
                  runningSegments = mergeChunkSegmentsWithOverlap({
                    existingSegments: runningSegments,
                    incomingSegments: res.segments,
                    chunkIndex: idx,
                    chunkStartSec: item.chunkStartSec,
                    logicalStartSec: item.logicalStartSec,
                    timelineAnchors: anchors,
                  });
                  runningTranscript = buildTranscriptFromSegments(runningSegments);
                  setSegments(runningSegments);
                  setTranscriptState(runningTranscript);
                } else if (res.text) {
                  runningTranscript = mergeChunkTextWithoutDuplicates(runningTranscript, res.text);
                  setTranscriptState(runningTranscript);
                }
                if (idx + 1 < totalChunks) {
                  setStatus('transcribing');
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

          nextChunkIndexRef.current = idx + 1;
          const processedSeconds = item.endSec;
          const currentRunSec = (Date.now() - activeRunStartedAtRef.current) / 1000;
          const totalElapsedSec = accumulatedElapsedSecRef.current + currentRunSec;
          const deltaAudio = Math.max(0.01, processedSeconds - processedAudioAtRunStartRef.current);
          const remainingSec =
            totalPlanSeconds > processedSeconds
              ? (currentRunSec / deltaAudio) * (totalPlanSeconds - processedSeconds)
              : 0;

          setTranscriptionProgress({
            percent: Math.min(100, Math.round((processedSeconds / totalPlanSeconds) * 100)),
            hasExactProgress: true,
            currentChunk: idx + 1,
            totalChunks,
            processedSeconds,
            totalAudioSeconds: totalPlanSeconds,
            elapsedSeconds: totalElapsedSec,
            estimatedRemainingSeconds: remainingSec,
            apiRequestsUsed: requestsSentCount,
            billedSecondsUsed: calculateGroqBilledSeconds(completedDurations),
          });
        }

        if (runTokenRef.current !== myToken) return;

        const finalElapsed =
          accumulatedElapsedSecRef.current + (Date.now() - activeRunStartedAtRef.current) / 1000;
        accumulatedElapsedSecRef.current = finalElapsed;
        setTotalTimeTakenSeconds(finalElapsed);

        preparedItemsRef.current = [];
        nextChunkIndexRef.current = 0;

        markStepCompleted('groq-uploaded');
        markStepCompleted('transcribed');
        markStepCompleted('transcript-processed');

        persistSessionSnapshot({
          id: currentSessionId,
          title: selectedAudio.name.replace(/\.[^/.]+$/, ''),
          text: runningTranscript,
          segs: runningSegments,
          sessionStatus: 'completed',
          usedModel: groqModel,
          lang: language,
          modeUsed: effectiveAudioMode,
          audioInfo: selectedAudio,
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
            title: selectedAudio.name.replace(/\.[^/.]+$/, ''),
            text: runningTranscript,
            segs: runningSegments,
            sessionStatus: 'cancelled',
            usedModel: groqModel,
            lang: language,
            modeUsed: effectiveAudioMode,
            audioInfo: selectedAudio,
          });
        }

        const mapped = mapToArabicError(err, {
          stage: 'groq',
          modelId: groqModel,
          fileName: selectedAudio.name,
          fileSizeBytes: selectedAudio.sizeBytes,
          uiLanguage: prefsRef.current.uiLanguage,
        });
        if (effectiveAudioMode === 'optimized') {
          mapped.suggestOriginalAudioRetry = true;
        }
        setAppError(mapped);
        setStatus('error');
      }
    },
    [
      activeSessionId,
      audioMode,
      buildUploadPlan,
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
    ]
  );

  /**
   * Reproducible Evaluation Bench:
   * Compares `whisper-large-v3-turbo` vs `whisper-large-v3` across `Original Audio` and `Optimized Audio`
   * on the selected recording (up to 90s excerpt on long files, or full file when <= 90s),
   * measuring WER, CER, Arabic accuracy, English accuracy, missing/duplicated words, upload bytes,
   * API requests, billed seconds, and latency.
   */
  const runGroqModelComparison = useCallback(
    async (referenceTranscript?: string, includeAudioModes: boolean = false) => {
      if (!selectedAudio || isWorking || isComparing) return;
      const gKey = getGroqApiKey() || groqApiKey.trim();
      if (!gKey) return;

      setIsComparing(true);
      setComparisonRuns([]);

      try {
        let decoded = nativeBufferRef.current;
        if (!decoded || nativeBufferFileRef.current !== selectedAudio.file) {
          decoded = await decodeNativeAudioBuffer(selectedAudio.file);
          nativeBufferRef.current = decoded;
          nativeBufferFileRef.current = selectedAudio.file;
        }

        const isShortDirect =
          decoded.duration <= 90 &&
          canSendAudioFileDirectlyToGroq(selectedAudio.file, prefsRef.current.groqTier);

        let origBlob: Blob;
        let origName: string;
        let origDurSec: number;

        if (isShortDirect) {
          origBlob = selectedAudio.file;
          origName = selectedAudio.name;
          origDurSec = decoded.duration;
        } else {
          const mono16k = await resampleAudioBufferTo16kMono(decoded);
          const slice = mono16k.slice(0, Math.min(mono16k.length, 90 * TARGET_SAMPLE_RATE));
          origBlob = encodeFlac16BitMono(slice, TARGET_SAMPLE_RATE);
          origName = 'sample-original.flac';
          origDurSec = slice.length / TARGET_SAMPLE_RATE;
        }

        let optBlob = origBlob;
        let optDurSec = origDurSec;
        if (includeAudioModes) {
          const safeLimit = getSafeDirectUploadBytes(prefsRef.current.groqTier);
          const insp =
            selectedAudio.inspection ??
            inspectDecodedAudioBuffer(decoded, selectedAudio.sizeBytes, safeLimit);
          const prep = runAdaptiveAudioPreprocessing(decoded, insp);
          const optSlice = prep.samples16kMono.slice(
            0,
            Math.min(prep.samples16kMono.length, 90 * TARGET_SAMPLE_RATE)
          );
          optBlob = encodeFlac16BitMono(optSlice, TARGET_SAMPLE_RATE);
          optDurSec = optSlice.length / TARGET_SAMPLE_RATE;
        }

        const matrix: Array<{
          id: string;
          label: string;
          model: GroqModelId;
          mode: AudioSourceMode;
          blob: Blob;
          fileName: string;
          durSec: number;
        }> = [
          {
            id: 'turbo_orig',
            label: 'Turbo · Original Audio',
            model: 'whisper-large-v3-turbo',
            mode: 'original',
            blob: origBlob,
            fileName: origName,
            durSec: origDurSec,
          },
          {
            id: 'v3_orig',
            label: 'Large V3 · Original Audio',
            model: 'whisper-large-v3',
            mode: 'original',
            blob: origBlob,
            fileName: origName,
            durSec: origDurSec,
          },
        ];

        if (includeAudioModes) {
          matrix.push(
            {
              id: 'turbo_opt',
              label: 'Turbo · Optimized Audio (FLAC)',
              model: 'whisper-large-v3-turbo',
              mode: 'optimized',
              blob: optBlob,
              fileName: 'sample-optimized.flac',
              durSec: optDurSec,
            },
            {
              id: 'v3_opt',
              label: 'Large V3 · Optimized Audio (FLAC)',
              model: 'whisper-large-v3',
              mode: 'optimized',
              blob: optBlob,
              fileName: 'sample-optimized.flac',
              durSec: optDurSec,
            }
          );
        }

        const cleanRef = referenceTranscript?.trim() || '';
        const results: GroqModelComparisonRun[] = [];

        for (const entry of matrix) {
          const t0 = performance.now();
          try {
            const res = await transcribeChunkWithGroq({
              audioBlob: entry.blob,
              fileName: entry.fileName,
              chunkIndex: 0,
              model: entry.model,
              apiKey: gKey,
              language,
              prompt: '',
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
              id: entry.id,
              label: entry.label,
              model: entry.model,
              audioMode: entry.mode,
              durationMs: elapsedMs,
              uploadBytes: entry.blob.size,
              apiRequests: 1,
              billedSeconds: calculateGroqBilledSeconds([entry.durSec]),
              wordCount: countWords(res.text),
              reviewSegmentCount: flagged,
              transcript: res.text,
              metrics,
            });
          } catch (err) {
            results.push({
              id: entry.id,
              label: entry.label,
              model: entry.model,
              audioMode: entry.mode,
              durationMs: Math.round(performance.now() - t0),
              uploadBytes: entry.blob.size,
              apiRequests: 1,
              billedSeconds: 0,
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

  const retryWithOriginalAudio = useCallback(() => {
    void executePipeline('fresh', 'original');
  }, [executePipeline]);

  const resumeTranscription = useCallback(() => {
    void executePipeline('resume');
  }, [executePipeline]);

  const retryAfterError = useCallback(() => {
    const canResumePartial =
      preparedItemsRef.current.length > 0 &&
      nextChunkIndexRef.current > 0 &&
      nextChunkIndexRef.current < preparedItemsRef.current.length;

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
        modeUsed: audioMode,
        audioInfo: selectedAudio,
      });
    }

    setIsStalled(false);
    setStatus('cancelled');
  }, [
    activeSessionId,
    audioMode,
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
    nextChunkIndexRef.current = 0;
    accumulatedElapsedSecRef.current = 0;
    setGroqChunks([]);
    setRateLimitCountdown(null);
    setTranscriptState('');
    setSegments([]);
    setAppError(null);
    setTotalTimeTakenSeconds(0);
    setIsStalled(false);

    if (selectedAudio) {
      setStatus('file-selected');
    } else {
      preparedItemsRef.current = [];
      setCompletedSteps([]);
      setStatus('idle');
    }
  }, [selectedAudio]);

  const clearTranscript = useCallback(() => {
    setTranscriptState('');
    setSegments([]);
    if (status === 'done' || status === 'cancelled') {
      nextChunkIndexRef.current = 0;
      accumulatedElapsedSecRef.current = 0;
      setGroqChunks([]);
      setTotalTimeTakenSeconds(0);
      setStatus(selectedAudio ? 'file-selected' : 'idle');
    }
  }, [selectedAudio, status]);

  const canResume =
    preparedItemsRef.current.length > 0 &&
    nextChunkIndexRef.current < preparedItemsRef.current.length;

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
    audioMode,
    setAudioMode,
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
    retryWithOriginalAudio,
    resumeTranscription,
    retryAfterError,
    cancelTranscription,
    startOver,
    clearTranscript,
  };
}
