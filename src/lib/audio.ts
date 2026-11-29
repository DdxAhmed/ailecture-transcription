import { convertChannelsToMonoSafely } from './audioPreprocessor';
import type { AudioWindow, GroqAccountTier } from '../types';

export const TARGET_SAMPLE_RATE = 16000;

/**
 * Documented Groq Speech-to-Text Tier Limits & Billing Constants:
 * - Free Tier: 25 MB max request size (24 MiB safe payload budget after multipart headers).
 * - Developer Tier: 100 MB max request size (95 MiB safe payload budget).
 * - Minimum billed duration: 10 seconds per transcription request.
 */
export const GROQ_FREE_TIER_LIMIT_MB = 25;
export const GROQ_DEV_TIER_LIMIT_MB = 100;
export const GROQ_MIN_BILLED_SECONDS = 10;

export function getGroqTierLimitBytes(tier: GroqAccountTier): number {
  return (tier === 'developer' ? GROQ_DEV_TIER_LIMIT_MB : GROQ_FREE_TIER_LIMIT_MB) * 1024 * 1024;
}

export function getSafeDirectUploadBytes(tier: GroqAccountTier): number {
  return (tier === 'developer' ? 95 : 24) * 1024 * 1024;
}

/**
 * Calculate actual Groq billed seconds given an array of request audio durations,
 * accounting for Groq's 10-second minimum charge per API request.
 */
export function calculateGroqBilledSeconds(requestDurationsSec: number[]): number {
  let total = 0;
  for (const dur of requestDurationsSec) {
    if (dur > 0) {
      total += Math.max(GROQ_MIN_BILLED_SECONDS, Math.ceil(dur));
    }
  }
  return total;
}

/**
 * When chunking IS required (file exceeds tier limit), use 10-minute lossless FLAC chunks
 * (~9–11 MB per 10-minute 16 kHz mono FLAC chunk) to minimize request count and boundary seams.
 */
export const GROQ_FLAC_CHUNK_MAX_SECONDS = 600;
export const GROQ_FLAC_CHUNK_MIN_SEARCH_SECONDS = 545;
export const CHUNK_OVERLAP_SECONDS = 1.5;

export const GROQ_NATIVE_EXTENSIONS = [
  'flac',
  'mp3',
  'mp4',
  'mpeg',
  'mpga',
  'm4a',
  'ogg',
  'wav',
  'webm',
] as const;

export const SUPPORTED_AUDIO_EXTENSIONS = [
  ...GROQ_NATIVE_EXTENSIONS,
  'aac',
] as const;

export class AudioProcessError extends Error {
  public readonly kind: 'DECODE_FAILED' | 'OUT_OF_MEMORY' | 'BROWSER_NOT_SUPPORTED';

  constructor(
    kind: 'DECODE_FAILED' | 'OUT_OF_MEMORY' | 'BROWSER_NOT_SUPPORTED',
    message: string,
    cause?: unknown
  ) {
    super(message);
    this.name = 'AudioProcessError';
    this.kind = kind;
    if (cause !== undefined) {
      (this as Error & { cause?: unknown }).cause = cause;
    }
  }
}

type WebkitWindow = Window &
  typeof globalThis & {
    webkitAudioContext?: typeof AudioContext;
    webkitOfflineAudioContext?: typeof OfflineAudioContext;
  };

/**
 * Check whether the original uploaded file can be sent directly to Groq in a SINGLE request
 * without any client-side re-encoding or chunking.
 */
export function canSendAudioFileDirectlyToGroq(
  file: Pick<File, 'name' | 'size' | 'type'>,
  tier: GroqAccountTier = 'free'
): boolean {
  if (!file || file.size <= 0 || file.size > getSafeDirectUploadBytes(tier)) {
    return false;
  }
  const extMatch = file.name.toLowerCase().match(/\.([a-z0-9]+)$/);
  if (!extMatch) return false;
  return (GROQ_NATIVE_EXTENSIONS as readonly string[]).includes(extMatch[1]);
}

export function probeAudioDurationSeconds(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined' || typeof URL === 'undefined') {
      resolve(null);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const audio = document.createElement('audio');
    audio.preload = 'metadata';

    let settled = false;
    const finish = (val: number | null) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(objectUrl);
      audio.removeAttribute('src');
      resolve(val);
    };

    const timer = window.setTimeout(() => finish(null), 4000);

    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const dur = audio.duration;
      finish(Number.isFinite(dur) && dur > 0 ? dur : null);
    };

    audio.onerror = () => {
      window.clearTimeout(timer);
      finish(null);
    };

    audio.src = objectUrl;
  });
}

export function mixBufferToMono(audioBuffer: {
  numberOfChannels: number;
  length: number;
  getChannelData: (channel: number) => Float32Array;
}): Float32Array {
  return convertChannelsToMonoSafely({
    sampleRate: TARGET_SAMPLE_RATE,
    ...audioBuffer,
  });
}

export function resampleLinearMono(
  audioBuffer: {
    sampleRate: number;
    length: number;
    numberOfChannels: number;
    getChannelData: (channel: number) => Float32Array;
  },
  targetRate: number = TARGET_SAMPLE_RATE
): Float32Array {
  const srcRate = audioBuffer.sampleRate;
  const monoSrc =
    audioBuffer.numberOfChannels > 1
      ? convertChannelsToMonoSafely(audioBuffer)
      : audioBuffer.getChannelData(0);
  const srcLength = monoSrc.length;
  if (srcRate === targetRate) {
    return new Float32Array(monoSrc);
  }

  const ratio = srcRate / targetRate;
  const targetLength = Math.max(1, Math.round(srcLength / ratio));
  const out = new Float32Array(targetLength);

  // When downsampling (ratio > 1), apply a boxcar/triangular anti-aliasing kernel over [srcPos - ratio/2, srcPos + ratio/2]
  // to avoid high-frequency aliasing into speech formants when OfflineAudioContext isn't used.
  if (ratio > 1.05) {
    const halfWin = ratio * 0.5;
    for (let i = 0; i < targetLength; i++) {
      const center = i * ratio;
      const sStart = Math.max(0, Math.floor(center - halfWin));
      const sEnd = Math.min(srcLength - 1, Math.ceil(center + halfWin));
      let acc = 0;
      let weightSum = 0;
      for (let j = sStart; j <= sEnd; j++) {
        const w = Math.max(0, 1 - Math.abs(j - center) / (halfWin + 0.5));
        acc += monoSrc[j] * w;
        weightSum += w;
      }
      out[i] = weightSum > 0 ? acc / weightSum : monoSrc[Math.min(srcLength - 1, Math.round(center))];
    }
    return out;
  }

  for (let i = 0; i < targetLength; i++) {
    const srcPos = i * ratio;
    const idx0 = Math.floor(srcPos);
    const idx1 = Math.min(srcLength - 1, idx0 + 1);
    const frac = srcPos - idx0;
    out[i] = monoSrc[idx0] * (1 - frac) + monoSrc[idx1] * frac;
  }

  return out;
}

/**
 * Decode an uploaded audio File at its native sample rate & channel layout so Audio Inspection
 * sees the genuine original sample rate, channels, stereo phase, peak, and silence profile.
 */
export async function decodeNativeAudioBuffer(file: File): Promise<AudioBuffer> {
  if (!file || file.size === 0) {
    throw new AudioProcessError('DECODE_FAILED', 'Selected file is empty (0 bytes).');
  }

  const win = window as WebkitWindow;
  const AudioCtx = win.AudioContext || win.webkitAudioContext;
  if (!AudioCtx) {
    throw new AudioProcessError('BROWSER_NOT_SUPPORTED', 'Web Audio API (AudioContext) is missing.');
  }

  let arrayBuffer: ArrayBuffer | null = null;
  try {
    arrayBuffer = await file.arrayBuffer();
  } catch (err) {
    const msg = String((err as Error)?.message || err);
    if (err instanceof RangeError || msg.toLowerCase().includes('memory')) {
      throw new AudioProcessError('OUT_OF_MEMORY', `Failed to allocate file buffer: ${msg}`, err);
    }
    throw new AudioProcessError('DECODE_FAILED', `Failed to read file bytes: ${msg}`, err);
  }

  const audioCtx = new AudioCtx();
  let decodedBuffer: AudioBuffer;
  try {
    decodedBuffer = await new Promise<AudioBuffer>((resolve, reject) => {
      const maybePromise = audioCtx.decodeAudioData(
        arrayBuffer as ArrayBuffer,
        (buf) => resolve(buf),
        (decodeErr) => reject(decodeErr || new Error('decodeAudioData callback error'))
      );
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(reject);
      }
    });
  } catch (err) {
    const raw = String((err as Error)?.message || err).toLowerCase();
    if (err instanceof RangeError || raw.includes('out of memory') || raw.includes('allocation')) {
      throw new AudioProcessError('OUT_OF_MEMORY', `decodeAudioData OOM: ${raw}`, err);
    }
    throw new AudioProcessError('DECODE_FAILED', `decodeAudioData failed: ${raw}`, err);
  } finally {
    arrayBuffer = null;
    try {
      await audioCtx.close();
    } catch {
      // ignore close errors
    }
  }

  if (!decodedBuffer || decodedBuffer.length === 0) {
    throw new AudioProcessError('DECODE_FAILED', 'Audio decoded to 0 samples.');
  }
  return decodedBuffer;
}

/**
 * Resample a native AudioBuffer cleanly to 16 kHz mono using browser band-limited OfflineAudioContext
 * after safe phase-aware mono conversion.
 */
export async function resampleAudioBufferTo16kMono(decodedBuffer: AudioBuffer): Promise<Float32Array> {
  const monoNative = convertChannelsToMonoSafely(decodedBuffer);
  if (decodedBuffer.sampleRate === TARGET_SAMPLE_RATE) {
    return monoNative;
  }

  const win = window as WebkitWindow;
  const OfflineCtx = win.OfflineAudioContext || win.webkitOfflineAudioContext;
  const targetLength = Math.max(1, Math.round(decodedBuffer.duration * TARGET_SAMPLE_RATE));

  if (OfflineCtx) {
    try {
      const offline = new OfflineCtx(1, targetLength, TARGET_SAMPLE_RATE);
      const monoBuf = offline.createBuffer(1, monoNative.length, decodedBuffer.sampleRate);
      monoBuf.getChannelData(0).set(monoNative);
      const source = offline.createBufferSource();
      source.buffer = monoBuf;
      source.connect(offline.destination);
      source.start(0);
      const rendered = await offline.startRendering();
      return new Float32Array(rendered.getChannelData(0));
    } catch {
      // fall through to anti-aliased JS resampler
    }
  }

  return resampleLinearMono(
    {
      sampleRate: decodedBuffer.sampleRate,
      length: monoNative.length,
      numberOfChannels: 1,
      getChannelData: () => monoNative,
    },
    TARGET_SAMPLE_RATE
  );
}

export async function decodeAudioTo16kHzMono(file: File): Promise<Float32Array> {
  const decoded = await decodeNativeAudioBuffer(file);
  return resampleAudioBufferTo16kMono(decoded);
}

/**
 * Speech-pause-aligned chunker used ONLY when a recording exceeds the applicable file-size limit:
 * - Searches for the quietest 50ms pause near the end of each ~10-minute window.
 * - Includes a 1.5s lead-in overlap on chunks > 0 so boundary words are never cut off.
 * - Absorbs any short trailing tail (< 20s) into the final chunk to avoid Groq's 10s minimum-billed penalty!
 */
export function splitAudioIntoWindows(
  samples: Float32Array,
  sampleRate: number = TARGET_SAMPLE_RATE,
  maxSeconds: number = GROQ_FLAC_CHUNK_MAX_SECONDS,
  minSearchSeconds: number = GROQ_FLAC_CHUNK_MIN_SEARCH_SECONDS,
  overlapSeconds: number = CHUNK_OVERLAP_SECONDS
): AudioWindow[] {
  const totalSamples = samples.length;
  if (totalSamples === 0) return [];

  const maxSamples = maxSeconds * sampleRate;
  const minSearchSamples = Math.min(maxSamples, Math.max(0, minSearchSeconds * sampleRate));
  const overlapSamples = Math.max(0, Math.floor(overlapSeconds * sampleRate));
  const minTailSamples = 20 * sampleRate; // Avoid tiny < 20s tail requests (10s min billing!)
  const frameSamples = Math.floor(0.05 * sampleRate);

  const windows: AudioWindow[] = [];
  let logicalCursor = 0;

  while (logicalCursor < totalSamples) {
    const startWithOverlap =
      logicalCursor === 0 ? 0 : Math.max(0, logicalCursor - overlapSamples);
    const remainingFromStart = totalSamples - startWithOverlap;

    // Absorb remaining audio if it fits within maxSamples + minTailSamples
    if (remainingFromStart <= maxSamples + minTailSamples) {
      windows.push({
        start: startWithOverlap,
        end: totalSamples,
        logicalStart: logicalCursor,
      });
      break;
    }

    const searchStart = startWithOverlap + minSearchSamples;
    const searchEnd = startWithOverlap + maxSamples;
    let bestCut = searchEnd;
    let lowestEnergy = Infinity;

    for (let pos = searchStart; pos + frameSamples <= searchEnd; pos += frameSamples) {
      let sumSq = 0;
      for (let j = pos; j < pos + frameSamples; j++) {
        const v = samples[j];
        sumSq += v * v;
      }
      if (sumSq < lowestEnergy) {
        lowestEnergy = sumSq;
        bestCut = pos + Math.floor(frameSamples / 2);
      }
    }

    if (totalSamples - bestCut < minTailSamples) {
      bestCut = totalSamples;
    }

    windows.push({
      start: startWithOverlap,
      end: bestCut,
      logicalStart: logicalCursor,
    });
    logicalCursor = bestCut;
  }

  return windows;
}

export function estimateWavByteLength(sampleCount: number): number {
  return 44 + sampleCount * 2;
}

export function encodeWav16BitMono(
  samples: Float32Array,
  sampleRate: number = TARGET_SAMPLE_RATE
): Blob {
  const numSamples = samples.length;
  const dataByteLength = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataByteLength, true);

  let byteOffset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    const pcm16 = clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767);
    view.setInt16(byteOffset, pcm16, true);
    byteOffset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export function isSilentChunk(chunk: Float32Array): boolean {
  if (!chunk || chunk.length === 0) return true;
  let sumSq = 0;
  let peak = 0;
  for (let i = 0; i < chunk.length; i++) {
    const abs = Math.abs(chunk[i]);
    if (abs > peak) peak = abs;
    sumSq += abs * abs;
  }
  const rms = Math.sqrt(sumSq / chunk.length);
  return peak < 0.0035 && rms < 0.0006;
}

export function detectFileFormatLabel(file: Pick<File, 'name' | 'type'>): string {
  const extMatch = file.name.toLowerCase().match(/\.([a-z0-9]+)$/);
  if (extMatch) {
    return extMatch[1].toUpperCase();
  }
  if (file.type) {
    const sub = file.type.split('/')[1]?.replace(/^x-/, '').toUpperCase();
    if (sub) return sub === 'MPEG' ? 'MP3' : sub;
  }
  return 'AUDIO';
}

export function isSupportedAudioFile(file: Pick<File, 'name' | 'type'>): boolean {
  const extMatch = file.name.toLowerCase().match(/\.([a-z0-9]+)$/);
  if (extMatch && (SUPPORTED_AUDIO_EXTENSIONS as readonly string[]).includes(extMatch[1])) {
    return true;
  }
  const mime = (file.type || '').toLowerCase();
  return mime.startsWith('audio/') || mime === 'video/mp4' || mime === 'video/webm';
}

export function computeWaveformPeaks(samples: Float32Array, barCount = 96): number[] {
  if (!samples || samples.length === 0 || barCount <= 0) return [];
  const blockSize = Math.max(1, Math.floor(samples.length / barCount));
  const rawPeaks: number[] = [];
  let maxPeak = 0;

  for (let i = 0; i < barCount; i++) {
    const start = i * blockSize;
    const end = Math.min(samples.length, start + blockSize);
    if (start >= samples.length) break;

    let peak = 0;
    const step = Math.max(1, Math.floor((end - start) / 256));
    for (let j = start; j < end; j += step) {
      const abs = Math.abs(samples[j]);
      if (abs > peak) peak = abs;
    }
    rawPeaks.push(peak);
    if (peak > maxPeak) maxPeak = peak;
  }

  const normalizer = maxPeak > 0.01 ? maxPeak : 1;
  return rawPeaks.map((p) => Math.max(0.08, Math.min(1, p / normalizer)));
}
