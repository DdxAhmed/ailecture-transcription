import { sanitizeGroqApiKey } from './keyStorage';
import { classifySegmentQuality } from './quality';
import type { GroqModelId, GroqModelOption, LectureLanguage } from '../types';

/**
 * Direct Browser-to-Groq Speech-to-Text Client (100% Client-Side BYOK).
 * Endpoint: POST https://api.groq.com/openai/v1/audio/transcriptions (transcription only, never translation).
 */

export const GROQ_TRANSCRIPTIONS_ENDPOINT =
  'https://api.groq.com/openai/v1/audio/transcriptions';
export const GROQ_MODELS_ENDPOINT = 'https://api.groq.com/openai/v1/models';
export const GROQ_WHISPER_MODEL: GroqModelId = 'whisper-large-v3-turbo';

export const GROQ_MODEL_OPTIONS: GroqModelOption[] = [
  {
    id: 'whisper-large-v3-turbo',
    labelAr: 'Whisper Large V3 Turbo (الافتراضي — سريع وأقل هلوسة في الصمت)',
    labelEn: 'Whisper Large V3 Turbo (Default — Fast & Stable)',
    costNoteAr: '$0.04 لكل ساعة صوتية (حد أدنى 10 ثوانٍ للطلب)',
    costNoteEn: '$0.04 / audio hour (10s min billed per request)',
    hourlyRateUsd: 0.04,
    descAr:
      'نسخة مقطّرة سريعة واقتصادية، أقل عرضة للهلوسة أثناء الصمت وتعمل بكفاءة ممتازة مع العربية والإنجليزية.',
    descEn:
      'Fast distilled decoder with low quota usage and strong stability across Arabic, English, and pauses.',
  },
  {
    id: 'whisper-large-v3',
    labelAr: 'Whisper Large V3 (الكامل — للصوت الصعب مع تحسين الصوت)',
    labelEn: 'Whisper Large V3 (Full — Best Paired with Clean/Optimized Audio)',
    costNoteAr: '$0.111 لكل ساعة صوتية (حد أدنى 10 ثوانٍ للطلب)',
    costNoteEn: '$0.111 / audio hour (10s min billed per request)',
    hourlyRateUsd: 0.111,
    descAr:
      'الموديل الكامل بـ 32 طبقة؛ أدق في بعض اللهجات والمصطلحات المعقدة لكنه أكثر حساسية للصمت الطويل والضوضاء.',
    descEn:
      'Full 32-layer model; can capture subtle accents better, but is more sensitive to dead-air silence and low volume.',
  },
];

export interface GroqSegmentResult {
  start: number;
  end: number;
  text: string;
  avgLogprob?: number;
  noSpeechProb?: number;
  compressionRatio?: number;
  quality?: ReturnType<typeof classifySegmentQuality>;
}

export interface GroqChunkResult {
  text: string;
  segments: GroqSegmentResult[];
}

export class GroqApiError extends Error {
  public readonly status: number;
  public readonly retryAfterSeconds: number | null;
  public readonly responseBody: string;
  public readonly isAborted: boolean;
  public readonly isZeroStatusNetworkOrCors: boolean;

  constructor(params: {
    message: string;
    status: number;
    retryAfterSeconds?: number | null;
    responseBody?: string;
    isAborted?: boolean;
    isZeroStatusNetworkOrCors?: boolean;
  }) {
    super(params.message);
    this.name = 'GroqApiError';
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

export async function testGroqApiConnection(
  apiKey: string
): Promise<{ ok: boolean; status: number }> {
  const cleanedKey = sanitizeGroqApiKey(apiKey);
  if (!cleanedKey) {
    return { ok: false, status: 401 };
  }
  try {
    const response = await fetch(GROQ_MODELS_ENDPOINT, {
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

/**
 * Construct multipart FormData for Groq `/openai/v1/audio/transcriptions`:
 * - Auto Detect ('auto'): omits `language` so Groq Whisper detects spoken language(s) automatically
 *   without translating, preserving Arabic in Arabic script and English in Latin script.
 * - Arabic ('ar'): sets `language="ar"`.
 * - English ('en'): sets `language="en"`.
 */
export function buildGroqFormData(params: {
  audioBlob: Blob;
  fileName: string;
  model: GroqModelId;
  language: LectureLanguage;
  prompt?: string;
  includeTimestamps: boolean;
}): FormData {
  const formData = new FormData();
  formData.append('file', params.audioBlob, params.fileName);
  formData.append('model', params.model);
  formData.append('response_format', params.includeTimestamps ? 'verbose_json' : 'json');
  formData.append('temperature', '0');

  if (params.language === 'ar' || params.language === 'en') {
    formData.append('language', params.language);
  }

  if (params.prompt && params.prompt.trim().length > 0) {
    formData.append('prompt', params.prompt.trim());
  }
  return formData;
}

/**
 * Parse Groq response and filter extreme dead-air Whisper Large V3 silence artifacts
 * while preserving genuine speech and actual acoustic metadata (`avg_logprob`, `no_speech_prob`, `compression_ratio`).
 */
export function parseGroqResponse(bodyText: string): GroqChunkResult {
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
  };

  if (!Array.isArray(parsed?.segments)) {
    const text = typeof parsed?.text === 'string' ? parsed.text.trim() : '';
    return { text, segments: [] };
  }

  const segments: GroqSegmentResult[] = [];
  for (const s of parsed.segments) {
    if (
      typeof s?.start !== 'number' ||
      typeof s?.end !== 'number' ||
      typeof s?.text !== 'string'
    ) {
      continue;
    }

    const cleanText = s.text.trim();
    if (!cleanText) continue;

    const avgLogprob =
      typeof s.avg_logprob === 'number' && Number.isFinite(s.avg_logprob)
        ? s.avg_logprob
        : undefined;
    const noSpeechProb =
      typeof s.no_speech_prob === 'number' && Number.isFinite(s.no_speech_prob)
        ? s.no_speech_prob
        : undefined;
    const compressionRatio =
      typeof s.compression_ratio === 'number' && Number.isFinite(s.compression_ratio)
        ? s.compression_ratio
        : undefined;

    // Drop extreme non-speech hallucinations (e.g. V3 dead-air phantom text when no_speech_prob >= 0.88 & avg_logprob <= -1.0)
    if (
      typeof noSpeechProb === 'number' &&
      noSpeechProb >= 0.88 &&
      typeof avgLogprob === 'number' &&
      avgLogprob <= -1.0
    ) {
      continue;
    }
    if (
      typeof noSpeechProb === 'number' &&
      noSpeechProb >= 0.75 &&
      /^[\s.,!؟?…\-_]+$/.test(cleanText)
    ) {
      continue;
    }

    const seg: GroqSegmentResult = {
      start: Number(s.start),
      end: Number(s.end),
      text: cleanText,
      avgLogprob,
      noSpeechProb,
      compressionRatio,
    };
    seg.quality = classifySegmentQuality(seg);
    segments.push(seg);
  }

  // Reconstruct chunk text from surviving segments if segments were returned so filtered dead-air artifacts don't linger
  const reconstructedText =
    segments.length > 0
      ? segments.map((s) => s.text).join(' ').trim()
      : typeof parsed?.text === 'string'
      ? parsed.text.trim()
      : '';

  return { text: reconstructedText, segments };
}

function sendGroqWithXhr(params: {
  formData: FormData;
  apiKey: string;
  signal?: AbortSignal;
  onUploadProgress?: (percent: number) => void;
  onUploadFinished?: () => void;
}): Promise<GroqChunkResult> {
  const { formData, apiKey, signal, onUploadProgress, onUploadFinished } = params;

  return new Promise<GroqChunkResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', GROQ_TRANSCRIPTIONS_ENDPOINT, true);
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
          resolve(parseGroqResponse(bodyText));
        } catch (parseErr) {
          reject(
            new GroqApiError({
              message: `Invalid JSON from Groq: ${String(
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
        new GroqApiError({
          message: `Groq HTTP ${status}: ${bodyText.slice(0, 350)}`,
          status,
          retryAfterSeconds,
          responseBody: bodyText.slice(0, 500),
        })
      );
    };

    xhr.onerror = () => {
      cleanup();
      reject(
        new GroqApiError({
          message: 'Groq XHR failed with status 0 (network drop, QUIC reset, or CORS block)',
          status: 0,
          isZeroStatusNetworkOrCors: true,
        })
      );
    };

    xhr.onabort = () => {
      cleanup();
      reject(
        new GroqApiError({
          message: 'Upload aborted by user',
          status: 0,
          isAborted: true,
        })
      );
    };

    xhr.send(formData);
  });
}

async function sendGroqWithFetchFallback(params: {
  formData: FormData;
  apiKey: string;
  signal?: AbortSignal;
  onUploadFinished?: () => void;
}): Promise<GroqChunkResult> {
  const { formData, apiKey, signal, onUploadFinished } = params;
  try {
    onUploadFinished?.();
    const response = await fetch(GROQ_TRANSCRIPTIONS_ENDPOINT, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: formData,
      signal,
    });

    const bodyText = await response.text();
    if (response.ok) {
      return parseGroqResponse(bodyText);
    }

    const retryHeader = response.headers.get('retry-after');
    const retryAfterSeconds =
      response.status === 429 ? parseRetryAfterSeconds(retryHeader, bodyText) : null;

    throw new GroqApiError({
      message: `Groq HTTP ${response.status}: ${bodyText.slice(0, 350)}`,
      status: response.status,
      retryAfterSeconds,
      responseBody: bodyText.slice(0, 500),
    });
  } catch (err) {
    if (err instanceof GroqApiError) throw err;
    if ((err as Error)?.name === 'AbortError' || signal?.aborted) {
      throw new GroqApiError({
        message: 'Upload aborted by user',
        status: 0,
        isAborted: true,
      });
    }
    throw new GroqApiError({
      message: `Groq fetch fallback failed: ${String((err as Error)?.message || err)}`,
      status: 0,
      isZeroStatusNetworkOrCors: true,
    });
  }
}

export interface TranscribeGroqChunkParams {
  audioBlob: Blob;
  fileName?: string;
  chunkIndex: number;
  model?: GroqModelId;
  apiKey: string;
  language: LectureLanguage;
  prompt?: string;
  includeTimestamps?: boolean;
  signal?: AbortSignal;
  onUploadProgress?: (percent: number) => void;
  onUploadFinished?: () => void;
}

export async function transcribeChunkWithGroq(
  params: TranscribeGroqChunkParams
): Promise<GroqChunkResult> {
  const cleanedKey = sanitizeGroqApiKey(params.apiKey);
  if (!cleanedKey) {
    throw new GroqApiError({
      message: 'Groq API key is empty',
      status: 401,
    });
  }

  if (params.signal?.aborted) {
    throw new GroqApiError({
      message: 'Aborted before upload',
      status: 0,
      isAborted: true,
    });
  }

  const effectiveFileName =
    params.fileName || `lecture-chunk-${params.chunkIndex + 1}.flac`;
  const effectiveModel = params.model || GROQ_WHISPER_MODEL;

  let uploadCompleted = false;

  const makeForm = () =>
    buildGroqFormData({
      audioBlob: params.audioBlob,
      fileName: effectiveFileName,
      model: effectiveModel,
      language: params.language,
      prompt: params.prompt,
      includeTimestamps: params.includeTimestamps ?? true,
    });

  try {
    return await sendGroqWithXhr({
      formData: makeForm(),
      apiKey: cleanedKey,
      signal: params.signal,
      onUploadProgress: params.onUploadProgress,
      onUploadFinished: () => {
        uploadCompleted = true;
        params.onUploadFinished?.();
      },
    });
  } catch (err) {
    // IMPORTANT BILLING GUARD: Only auto-fallback to fetch() if XHR failed BEFORE upload completed!
    // If upload already completed, Groq may have already received and billed the request — do NOT
    // automatically re-submit; let the user explicitly decide whether to retry.
    if (
      !uploadCompleted &&
      err instanceof GroqApiError &&
      !err.isAborted &&
      err.isZeroStatusNetworkOrCors &&
      (typeof navigator === 'undefined' || navigator.onLine !== false)
    ) {
      await new Promise((resolve) => window.setTimeout(resolve, 900));
      if (params.signal?.aborted) {
        throw new GroqApiError({
          message: 'Aborted during retry',
          status: 0,
          isAborted: true,
        });
      }
      return sendGroqWithFetchFallback({
        formData: makeForm(),
        apiKey: cleanedKey,
        signal: params.signal,
        onUploadFinished: params.onUploadFinished,
      });
    }
    throw err;
  }
}
