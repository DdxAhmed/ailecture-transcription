import { sanitizeProviderApiKey } from './keyStorage';
import { classifySegmentQuality } from './quality';
import type {
  CloudModelId,
  CloudModelOption,
  GroqModelId,
  LectureLanguage,
  WordTimestamp,
} from '../types';

/**
 * Direct Browser-to-Provider Cloud Speech-to-Text Abstraction (100% Client-Side BYOK).
 * Zero backend proxy, zero developer keys, HTTPS-only endpoints.
 */

export const GROQ_TRANSCRIPTIONS_ENDPOINT =
  'https://api.groq.com/openai/v1/audio/transcriptions';
export const GROQ_MODELS_ENDPOINT = 'https://api.groq.com/openai/v1/models';
export const GROQ_WHISPER_MODEL: GroqModelId = 'whisper-large-v3-turbo';

export const XAI_STT_ENDPOINT = 'https://api.x.ai/v1/stt';
export const XAI_MODELS_ENDPOINT = 'https://api.x.ai/v1/models';
export const XAI_DEFAULT_MODEL = 'grok-voice-transcribe-2.0' as const;

export const CLOUD_MODEL_OPTIONS: CloudModelOption[] = [
  {
    id: 'whisper-large-v3-turbo',
    provider: 'groq',
    labelAr: 'Groq · Whisper Large V3 Turbo (الافتراضي الاقتصادي)',
    labelEn: 'Groq · Whisper Large V3 Turbo (Default Economical)',
    costNoteAr: 'مجاني ضمن حصة Groq اليومية · أو $0.04 لكل ساعة صوتية',
    costNoteEn: 'Free within Groq daily quota · or $0.04 / audio hour',
    descAr: 'سريع جداً واقتصادي مع دقة ممتازة للمحاضرات الواضحة.',
    descEn: 'Very fast and economical with strong lecture accuracy.',
  },
  {
    id: 'whisper-large-v3',
    provider: 'groq',
    labelAr: 'Groq · Whisper Large V3 (الأعلى دقةً)',
    labelEn: 'Groq · Whisper Large V3 (Higher Accuracy)',
    costNoteAr: 'يستهلك حصة أكبر ($0.111 لكل ساعة صوتية في الحسابات المدفوعة)',
    costNoteEn: 'Higher quota usage ($0.111 / audio hour on paid plans)',
    descAr: 'دقة أعلى مع الصوت الصعب واللهجات والمحاضرات المختلطة، بتكلفة أعلى من Turbo.',
    descEn: 'Higher accuracy on noisy audio, dialects, and code-switching (higher cost than Turbo).',
  },
  {
    id: 'grok-voice-transcribe-2.0',
    provider: 'xai',
    labelAr: 'xAI · Grok Voice Transcribe 2.0',
    labelEn: 'xAI · Grok Voice Transcribe 2.0',
    costNoteAr: 'يتطلّب مفتاح xAI API مدفوع الرصيد حسب تسعيرة xAI',
    costNoteEn: 'Requires your xAI API key (billed per xAI STT rates)',
    descAr: 'يدعم العربية والإنجليزية وتوقيت الكلمات ومصطلحات المحاضرة عبر نقطة نهاية xAI المباشرة.',
    descEn: 'Supports Arabic, English, word-level confidence, and keyterm hints via xAI direct API.',
  },
];

export interface ProviderSegmentResult {
  start: number;
  end: number;
  text: string;
  avgLogprob?: number;
  noSpeechProb?: number;
  compressionRatio?: number;
  confidence?: number;
  speaker?: number;
  quality?: ReturnType<typeof classifySegmentQuality>;
}

export interface ProviderChunkResult {
  text: string;
  segments: ProviderSegmentResult[];
  words?: WordTimestamp[];
}

export class ProviderApiError extends Error {
  public readonly provider: 'groq' | 'xai';
  public readonly status: number;
  public readonly retryAfterSeconds: number | null;
  public readonly responseBody: string;
  public readonly isAborted: boolean;
  public readonly isZeroStatusNetworkOrCors: boolean;

  constructor(params: {
    provider: 'groq' | 'xai';
    message: string;
    status: number;
    retryAfterSeconds?: number | null;
    responseBody?: string;
    isAborted?: boolean;
    isZeroStatusNetworkOrCors?: boolean;
  }) {
    super(params.message);
    this.name = 'ProviderApiError';
    this.provider = params.provider;
    this.status = params.status;
    this.retryAfterSeconds = params.retryAfterSeconds ?? null;
    this.responseBody = params.responseBody ?? '';
    this.isAborted = Boolean(params.isAborted);
    this.isZeroStatusNetworkOrCors = Boolean(params.isZeroStatusNetworkOrCors);
  }
}

export function parseRetryAfterSeconds(
  retryAfterHeader: string | null | undefined,
  responseBody: string = ''
): number {
  if (retryAfterHeader) {
    const trimmed = retryAfterHeader.trim();
    const numeric = Number(trimmed);
    if (Number.isFinite(numeric) && numeric > 0) {
      return Math.max(1, Math.ceil(numeric));
    }

    const parsedDate = Date.parse(trimmed);
    if (!Number.isNaN(parsedDate)) {
      const diffSec = Math.ceil((parsedDate - Date.now()) / 1000);
      if (diffSec > 0) return diffSec;
    }
  }

  const minSecMatch = responseBody.match(/try again in\s+(?:(\d+)m)?\s*(\d+(?:\.\d+)?)s/i);
  if (minSecMatch) {
    const mins = minSecMatch[1] ? Number(minSecMatch[1]) : 0;
    const secs = Number(minSecMatch[2]);
    const total = Math.ceil(mins * 60 + secs);
    if (Number.isFinite(total) && total > 0) {
      return Math.max(1, total);
    }
  }

  const msMatch = responseBody.match(/try again in\s+(\d+(?:\.\d+)?)ms/i);
  if (msMatch) {
    const ms = Number(msMatch[1]);
    if (Number.isFinite(ms) && ms > 0) {
      return Math.max(1, Math.ceil(ms / 1000));
    }
  }

  return 15;
}

export async function testProviderConnection(
  provider: 'groq' | 'xai',
  apiKey: string
): Promise<{ ok: boolean; status: number }> {
  const cleanedKey = sanitizeProviderApiKey(apiKey);
  if (!cleanedKey) {
    return { ok: false, status: 401 };
  }
  const url = provider === 'xai' ? XAI_MODELS_ENDPOINT : GROQ_MODELS_ENDPOINT;
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${cleanedKey}`,
      },
    });
    return { ok: response.ok, status: response.status };
  } catch {
    return { ok: false, status: 0 };
  }
}

function buildGroqFormData(params: {
  wavBlob: Blob;
  chunkIndex: number;
  model: GroqModelId;
  language: LectureLanguage;
  prompt?: string;
  includeTimestamps: boolean;
}): FormData {
  const formData = new FormData();
  formData.append('file', params.wavBlob, `lecture-chunk-${params.chunkIndex + 1}.wav`);
  formData.append('model', params.model);
  formData.append('response_format', params.includeTimestamps ? 'verbose_json' : 'json');
  formData.append('temperature', '0');

  // In 'mixed' mode, deliberately omit `language` so Whisper performs multilingual code-switching
  if (params.language === 'ar' || params.language === 'en') {
    formData.append('language', params.language);
  }
  if (params.prompt && params.prompt.trim().length > 0) {
    formData.append('prompt', params.prompt.trim());
  }
  return formData;
}

/**
 * xAI STT rule: ALL option parameters MUST be appended BEFORE `file` in multipart/form-data!
 */
function buildXaiFormData(params: {
  wavBlob: Blob;
  chunkIndex: number;
  language: LectureLanguage;
  terminology?: string;
}): FormData {
  const formData = new FormData();
  formData.append('model', XAI_DEFAULT_MODEL);
  formData.append('format', 'true');
  if (params.language === 'ar' || params.language === 'en') {
    formData.append('language', params.language);
  }
  if (params.terminology && params.terminology.trim().length > 0) {
    formData.append('keyterm', params.terminology.trim().slice(0, 500));
  }
  // `file` MUST be last per https://docs.x.ai/developers/model-capabilities/audio/speech-to-text
  formData.append('file', params.wavBlob, `lecture-chunk-${params.chunkIndex + 1}.wav`);
  return formData;
}

function parseGroqResponse(bodyText: string): ProviderChunkResult {
  const parsed = JSON.parse(bodyText) as {
    text?: string;
    segments?: Array<{
      start?: number;
      end?: number;
      text?: string;
      avg_logprob?: number;
      no_speech_prob?: number;
      compression_ratio?: number;
    }>;
    words?: Array<{ word?: string; start?: number; end?: number }>;
  };

  const text = typeof parsed?.text === 'string' ? parsed.text.trim() : '';
  const segments: ProviderSegmentResult[] = Array.isArray(parsed?.segments)
    ? parsed.segments
        .filter(
          (s) =>
            typeof s?.start === 'number' &&
            typeof s?.end === 'number' &&
            typeof s?.text === 'string' &&
            s.text.trim().length > 0
        )
        .map((s) => {
          const seg: ProviderSegmentResult = {
            start: Number(s.start),
            end: Number(s.end),
            text: String(s.text).trim(),
            avgLogprob: typeof s.avg_logprob === 'number' ? s.avg_logprob : undefined,
            noSpeechProb: typeof s.no_speech_prob === 'number' ? s.no_speech_prob : undefined,
            compressionRatio:
              typeof s.compression_ratio === 'number' ? s.compression_ratio : undefined,
          };
          seg.quality = classifySegmentQuality(seg);
          return seg;
        })
    : [];

  const words: WordTimestamp[] | undefined = Array.isArray(parsed?.words)
    ? parsed.words
        .filter(
          (w) =>
            typeof w?.word === 'string' &&
            typeof w?.start === 'number' &&
            typeof w?.end === 'number'
        )
        .map((w) => ({
          word: String(w.word),
          startSec: Number(w.start),
          endSec: Number(w.end),
        }))
    : undefined;

  return { text, segments, words };
}

/**
 * Group xAI's word-level timestamps & confidence into readable sentence-level segments.
 */
function parseXaiResponse(bodyText: string): ProviderChunkResult {
  const parsed = JSON.parse(bodyText) as {
    text?: string;
    words?: Array<{
      text?: string;
      word?: string;
      start?: number;
      end?: number;
      confidence?: number;
      speaker?: number;
    }>;
  };

  const text = typeof parsed?.text === 'string' ? parsed.text.trim() : '';
  const rawWords = Array.isArray(parsed?.words) ? parsed.words : [];

  const words: WordTimestamp[] = rawWords
    .filter(
      (w) =>
        (typeof w?.text === 'string' || typeof w?.word === 'string') &&
        typeof w?.start === 'number' &&
        typeof w?.end === 'number'
    )
    .map((w) => ({
      word: String(w.text ?? w.word ?? '').trim(),
      startSec: Number(w.start),
      endSec: Number(w.end),
      confidence: typeof w.confidence === 'number' ? w.confidence : undefined,
      speaker: typeof w.speaker === 'number' ? w.speaker : undefined,
    }))
    .filter((w) => w.word.length > 0);

  const segments: ProviderSegmentResult[] = [];
  if (words.length > 0) {
    let bucket: WordTimestamp[] = [];
    const flushBucket = () => {
      if (bucket.length === 0) return;
      const segText = bucket.map((b) => b.word).join(' ').trim();
      const confValues = bucket
        .map((b) => b.confidence)
        .filter((c): c is number => typeof c === 'number');
      const meanConf =
        confValues.length > 0
          ? confValues.reduce((sum, c) => sum + c, 0) / confValues.length
          : undefined;

      const seg: ProviderSegmentResult = {
        start: bucket[0].startSec,
        end: bucket[bucket.length - 1].endSec,
        text: segText,
        confidence: meanConf,
        speaker: bucket[0].speaker,
      };
      seg.quality = classifySegmentQuality(seg);
      segments.push(seg);
      bucket = [];
    };

    for (const w of words) {
      bucket.push(w);
      const endsSentence = /[.!؟?]$/.test(w.word);
      const spanSec = w.endSec - bucket[0].startSec;
      if ((endsSentence && spanSec >= 4) || spanSec >= 18 || bucket.length >= 36) {
        flushBucket();
      }
    }
    flushBucket();
  }

  return { text, segments, words };
}

function sendMultipartWithXhr(params: {
  provider: 'groq' | 'xai';
  endpoint: string;
  formData: FormData;
  apiKey: string;
  parsePayload: (bodyText: string) => ProviderChunkResult;
  signal?: AbortSignal;
  onUploadProgress?: (percent: number) => void;
  onUploadFinished?: () => void;
}): Promise<ProviderChunkResult> {
  const {
    provider,
    endpoint,
    formData,
    apiKey,
    parsePayload,
    signal,
    onUploadProgress,
    onUploadFinished,
  } = params;

  return new Promise<ProviderChunkResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint, true);
    xhr.setRequestHeader('Authorization', `Bearer ${apiKey}`);

    const handleAbort = () => xhr.abort();
    signal?.addEventListener('abort', handleAbort, { once: true });
    const cleanup = () => signal?.removeEventListener('abort', handleAbort);

    if (xhr.upload) {
      xhr.upload.onprogress = (event: ProgressEvent) => {
        if (event.lengthComputable && event.total > 0) {
          const pct = Math.min(100, Math.round((event.loaded / event.total) * 100));
          onUploadProgress?.(pct);
        }
      };
      xhr.upload.onload = () => {
        onUploadProgress?.(100);
        onUploadFinished?.();
      };
    }

    xhr.onload = () => {
      cleanup();
      const status = xhr.status;
      const bodyText = xhr.responseText || '';

      if (status >= 200 && status < 300) {
        try {
          resolve(parsePayload(bodyText));
        } catch (parseErr) {
          reject(
            new ProviderApiError({
              provider,
              message: `Invalid JSON from ${provider}: ${String(
                (parseErr as Error)?.message || parseErr
              )}`,
              status: 502,
              responseBody: bodyText.slice(0, 400),
            })
          );
        }
        return;
      }

      const retryHeader = xhr.getResponseHeader('retry-after');
      const retryAfterSeconds =
        status === 429 ? parseRetryAfterSeconds(retryHeader, bodyText) : null;

      reject(
        new ProviderApiError({
          provider,
          message: `${provider.toUpperCase()} HTTP ${status}: ${bodyText.slice(0, 350)}`,
          status,
          retryAfterSeconds,
          responseBody: bodyText.slice(0, 500),
        })
      );
    };

    xhr.onerror = () => {
      cleanup();
      reject(
        new ProviderApiError({
          provider,
          message: `${provider.toUpperCase()} XHR failed with status 0 (network drop, QUIC reset, or CORS block)`,
          status: 0,
          isZeroStatusNetworkOrCors: true,
        })
      );
    };

    xhr.onabort = () => {
      cleanup();
      reject(
        new ProviderApiError({
          provider,
          message: 'Upload aborted by user',
          status: 0,
          isAborted: true,
        })
      );
    };

    xhr.send(formData);
  });
}

async function sendMultipartWithFetchFallback(params: {
  provider: 'groq' | 'xai';
  endpoint: string;
  formData: FormData;
  apiKey: string;
  parsePayload: (bodyText: string) => ProviderChunkResult;
  signal?: AbortSignal;
  onUploadFinished?: () => void;
}): Promise<ProviderChunkResult> {
  const { provider, endpoint, formData, apiKey, parsePayload, signal, onUploadFinished } = params;
  try {
    onUploadFinished?.();
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: formData,
      signal,
    });

    const bodyText = await response.text();
    if (response.ok) {
      return parsePayload(bodyText);
    }

    const retryHeader = response.headers.get('retry-after');
    const retryAfterSeconds =
      response.status === 429 ? parseRetryAfterSeconds(retryHeader, bodyText) : null;

    throw new ProviderApiError({
      provider,
      message: `${provider.toUpperCase()} HTTP ${response.status}: ${bodyText.slice(0, 350)}`,
      status: response.status,
      retryAfterSeconds,
      responseBody: bodyText.slice(0, 500),
    });
  } catch (err) {
    if (err instanceof ProviderApiError) throw err;
    if ((err as Error)?.name === 'AbortError' || signal?.aborted) {
      throw new ProviderApiError({
        provider,
        message: 'Upload aborted by user',
        status: 0,
        isAborted: true,
      });
    }
    throw new ProviderApiError({
      provider,
      message: `${provider.toUpperCase()} fetch fallback failed: ${String(
        (err as Error)?.message || err
      )}`,
      status: 0,
      isZeroStatusNetworkOrCors: true,
    });
  }
}

export interface TranscribeCloudChunkParams {
  provider: 'groq' | 'xai';
  model: CloudModelId;
  wavBlob: Blob;
  chunkIndex: number;
  apiKey: string;
  language: LectureLanguage;
  prompt?: string;
  terminology?: string;
  includeTimestamps?: boolean;
  signal?: AbortSignal;
  onUploadProgress?: (percent: number) => void;
  onUploadFinished?: () => void;
}

export async function transcribeChunkWithCloudProvider(
  params: TranscribeCloudChunkParams
): Promise<ProviderChunkResult> {
  const cleanedKey = sanitizeProviderApiKey(params.apiKey);
  if (!cleanedKey) {
    throw new ProviderApiError({
      provider: params.provider,
      message: `${params.provider.toUpperCase()} API key is empty`,
      status: 401,
    });
  }

  if (params.signal?.aborted) {
    throw new ProviderApiError({
      provider: params.provider,
      message: 'Aborted before upload',
      status: 0,
      isAborted: true,
    });
  }

  const endpoint =
    params.provider === 'xai' ? XAI_STT_ENDPOINT : GROQ_TRANSCRIPTIONS_ENDPOINT;
  const parsePayload =
    params.provider === 'xai' ? parseXaiResponse : parseGroqResponse;

  const makeForm = () =>
    params.provider === 'xai'
      ? buildXaiFormData({
          wavBlob: params.wavBlob,
          chunkIndex: params.chunkIndex,
          language: params.language,
          terminology: params.terminology,
        })
      : buildGroqFormData({
          wavBlob: params.wavBlob,
          chunkIndex: params.chunkIndex,
          model: (params.model as GroqModelId) || GROQ_WHISPER_MODEL,
          language: params.language,
          prompt: params.prompt,
          includeTimestamps: params.includeTimestamps ?? true,
        });

  try {
    return await sendMultipartWithXhr({
      provider: params.provider,
      endpoint,
      formData: makeForm(),
      apiKey: cleanedKey,
      parsePayload,
      signal: params.signal,
      onUploadProgress: params.onUploadProgress,
      onUploadFinished: params.onUploadFinished,
    });
  } catch (err) {
    if (
      err instanceof ProviderApiError &&
      !err.isAborted &&
      err.isZeroStatusNetworkOrCors &&
      (typeof navigator === 'undefined' || navigator.onLine !== false)
    ) {
      await new Promise((resolve) => window.setTimeout(resolve, 1200));
      if (params.signal?.aborted) {
        throw new ProviderApiError({
          provider: params.provider,
          message: 'Aborted during retry',
          status: 0,
          isAborted: true,
        });
      }
      return sendMultipartWithFetchFallback({
        provider: params.provider,
        endpoint,
        formData: makeForm(),
        apiKey: cleanedKey,
        parsePayload,
        signal: params.signal,
        onUploadFinished: params.onUploadFinished,
      });
    }
    throw err;
  }
}
