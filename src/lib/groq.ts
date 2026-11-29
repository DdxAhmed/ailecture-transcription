import type { LectureLanguage } from '../types';

export const GROQ_TRANSCRIPTIONS_ENDPOINT =
  'https://api.groq.com/openai/v1/audio/transcriptions';
export const GROQ_MODELS_ENDPOINT = 'https://api.groq.com/openai/v1/models';
export const GROQ_WHISPER_MODEL = 'whisper-large-v3-turbo';

export interface GroqRawSegment {
  start: number;
  end: number;
  text: string;
}

export interface GroqChunkTranscriptionResult {
  text: string;
  segments: GroqRawSegment[];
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

/**
 * Extract wait duration in seconds on HTTP 429 from retry-after header or Groq JSON error body.
 */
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

function sanitizeApiKey(raw: string): string {
  return raw.trim().replace(/^["']+|["']+$/g, '').replace(/\s+/g, '');
}

/**
 * Lightweight API key validation against Groq's OpenAI-compatible /models endpoint.
 */
export async function testGroqApiConnection(
  apiKey: string
): Promise<{ ok: boolean; status: number }> {
  const cleanedKey = sanitizeApiKey(apiKey);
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

export interface GroqTranscribeChunkParams {
  wavBlob: Blob;
  chunkIndex: number;
  apiKey: string;
  language: LectureLanguage;
  includeTimestamps?: boolean;
  signal?: AbortSignal;
  onUploadProgress?: (percent: number) => void;
  onUploadFinished?: () => void;
}

function buildGroqFormData(
  wavBlob: Blob,
  chunkIndex: number,
  language: LectureLanguage,
  includeTimestamps: boolean
): FormData {
  const formData = new FormData();
  formData.append('file', wavBlob, `lecture-chunk-${chunkIndex + 1}.wav`);
  formData.append('model', GROQ_WHISPER_MODEL);
  formData.append('response_format', includeTimestamps ? 'verbose_json' : 'json');
  if (language === 'ar' || language === 'en') {
    formData.append('language', language);
  }
  return formData;
}

function parseGroqSuccessPayload(bodyText: string): GroqChunkTranscriptionResult {
  const parsed = JSON.parse(bodyText) as {
    text?: string;
    segments?: Array<{ start?: number; end?: number; text?: string }>;
  };
  const text = typeof parsed?.text === 'string' ? parsed.text.trim() : '';
  const segments: GroqRawSegment[] = Array.isArray(parsed?.segments)
    ? parsed.segments
        .filter(
          (s) =>
            typeof s?.start === 'number' &&
            typeof s?.end === 'number' &&
            typeof s?.text === 'string' &&
            s.text.trim().length > 0
        )
        .map((s) => ({
          start: Number(s.start),
          end: Number(s.end),
          text: String(s.text).trim(),
        }))
    : [];
  return { text, segments };
}

function uploadViaXhr(params: {
  formData: FormData;
  apiKey: string;
  signal?: AbortSignal;
  onUploadProgress?: (percent: number) => void;
  onUploadFinished?: () => void;
}): Promise<GroqChunkTranscriptionResult> {
  const { formData, apiKey, signal, onUploadProgress, onUploadFinished } = params;

  return new Promise<GroqChunkTranscriptionResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', GROQ_TRANSCRIPTIONS_ENDPOINT, true);
    xhr.setRequestHeader('Authorization', `Bearer ${apiKey}`);

    const handleAbortSignal = () => {
      xhr.abort();
    };
    signal?.addEventListener('abort', handleAbortSignal, { once: true });

    const cleanup = () => {
      signal?.removeEventListener('abort', handleAbortSignal);
    };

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
          resolve(parseGroqSuccessPayload(bodyText));
        } catch (parseErr) {
          reject(
            new GroqApiError({
              message: `Invalid JSON from Groq: ${String((parseErr as Error)?.message || parseErr)}`,
              status: 502,
              responseBody: bodyText.slice(0, 500),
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
          message: `Groq HTTP ${status}: ${bodyText.slice(0, 400)}`,
          status,
          retryAfterSeconds,
          responseBody: bodyText.slice(0, 600),
        })
      );
    };

    xhr.onerror = () => {
      cleanup();
      reject(
        new GroqApiError({
          message: 'XMLHttpRequest failed with status 0 (network drop, QUIC reset, or CORS block)',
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

async function uploadViaFetchFallback(params: {
  formData: FormData;
  apiKey: string;
  signal?: AbortSignal;
  onUploadFinished?: () => void;
}): Promise<GroqChunkTranscriptionResult> {
  const { formData, apiKey, signal, onUploadFinished } = params;
  try {
    onUploadFinished?.();
    const response = await fetch(GROQ_TRANSCRIPTIONS_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: formData,
      signal,
    });

    const bodyText = await response.text();
    if (response.ok) {
      return parseGroqSuccessPayload(bodyText);
    }

    const retryHeader = response.headers.get('retry-after');
    const retryAfterSeconds =
      response.status === 429 ? parseRetryAfterSeconds(retryHeader, bodyText) : null;

    throw new GroqApiError({
      message: `Groq HTTP ${response.status}: ${bodyText.slice(0, 400)}`,
      status: response.status,
      retryAfterSeconds,
      responseBody: bodyText.slice(0, 600),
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
      message: `Fetch fallback failed: ${String((err as Error)?.message || err)}`,
      status: 0,
      isZeroStatusNetworkOrCors: true,
    });
  }
}

/**
 * Upload a single <=25 MB WAV chunk to Groq's OpenAI-compatible transcriptions endpoint.
 * Uses XHR for live upload progress, and automatically falls back to fetch() on transient status-0
 * QUIC/XHR upload resets before surfacing a network/CORS error.
 */
export async function transcribeChunkWithGroq({
  wavBlob,
  chunkIndex,
  apiKey,
  language,
  includeTimestamps = true,
  signal,
  onUploadProgress,
  onUploadFinished,
}: GroqTranscribeChunkParams): Promise<GroqChunkTranscriptionResult> {
  const cleanedKey = sanitizeApiKey(apiKey);
  if (!cleanedKey) {
    throw new GroqApiError({
      message: 'Groq API key is empty',
      status: 401,
    });
  }

  if (signal?.aborted) {
    throw new GroqApiError({
      message: 'Aborted before upload',
      status: 0,
      isAborted: true,
    });
  }

  const xhrForm = buildGroqFormData(wavBlob, chunkIndex, language, includeTimestamps);

  try {
    return await uploadViaXhr({
      formData: xhrForm,
      apiKey: cleanedKey,
      signal,
      onUploadProgress,
      onUploadFinished,
    });
  } catch (err) {
    if (
      err instanceof GroqApiError &&
      !err.isAborted &&
      err.isZeroStatusNetworkOrCors &&
      (typeof navigator === 'undefined' || navigator.onLine !== false)
    ) {
      // Wait briefly and retry via native fetch() to recover from Chromium XHR/QUIC resets
      await new Promise((resolve) => window.setTimeout(resolve, 1200));
      if (signal?.aborted) {
        throw new GroqApiError({
          message: 'Aborted during retry',
          status: 0,
          isAborted: true,
        });
      }
      const fetchForm = buildGroqFormData(wavBlob, chunkIndex, language, includeTimestamps);
      return uploadViaFetchFallback({
        formData: fetchForm,
        apiKey: cleanedKey,
        signal,
        onUploadFinished,
      });
    }
    throw err;
  }
}
