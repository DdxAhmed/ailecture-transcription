import type { AudioWindow } from '../types';

export const TARGET_SAMPLE_RATE = 16000;

// إعدادات تقطيع الوضع بدون إنترنت (~30 ثانية)
export const OFFLINE_WINDOW_MAX_SECONDS = 30;
export const OFFLINE_WINDOW_MIN_SEARCH_SECONDS = 25;

// إعدادات تقطيع الوضع السريع Groq (~4 دقائق = ~7.32 MiB / 7.68 MB بصيغة WAV 16-bit 16kHz Mono)
// أصغر بكثير من حد 25 MB لتفادي انقطاع رفع Cloudflare/QUIC على الاتصالات المتوسطة وسرعة ظهور النص
export const GROQ_WINDOW_MAX_SECONDS = 240;
export const GROQ_WINDOW_MIN_SEARCH_SECONDS = 220;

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
 * قراءة مدة الملف الصوتي بسرعة عبر البيانات الوصفية (Metadata) دون فك تشفير الملف بالكامل في الذاكرة
 */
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

/**
 * دمج القنوات المتعددة إلى قناة أحادية واحدة (Mono)
 */
export function mixBufferToMono(audioBuffer: {
  numberOfChannels: number;
  length: number;
  getChannelData: (channel: number) => Float32Array;
}): Float32Array {
  const numChannels = audioBuffer.numberOfChannels;
  const length = audioBuffer.length;
  if (numChannels === 1) {
    return new Float32Array(audioBuffer.getChannelData(0));
  }

  const mono = new Float32Array(length);
  const scale = 1 / numChannels;
  for (let ch = 0; ch < numChannels; ch++) {
    const channelData = audioBuffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      mono[i] += channelData[i] * scale;
    }
  }
  return mono;
}

/**
 * إعادة تشكيل التردد خطياً إلى 16 كيلوهرتز أحادي القناة (احتياطي آمن للذاكرة على iOS Safari)
 */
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
  const srcLength = audioBuffer.length;
  const numChannels = audioBuffer.numberOfChannels;
  const ratio = srcRate / targetRate;
  const targetLength = Math.max(1, Math.round(srcLength / ratio));
  const out = new Float32Array(targetLength);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(audioBuffer.getChannelData(ch));
  }
  const invCh = 1 / numChannels;

  for (let i = 0; i < targetLength; i++) {
    const srcPos = i * ratio;
    const idx0 = Math.floor(srcPos);
    const idx1 = Math.min(srcLength - 1, idx0 + 1);
    const frac = srcPos - idx0;

    let s0 = 0;
    let s1 = 0;
    for (let ch = 0; ch < numChannels; ch++) {
      s0 += channels[ch][idx0];
      s1 += channels[ch][idx1];
    }
    out[i] = (s0 * (1 - frac) + s1 * frac) * invCh;
  }

  return out;
}

/**
 * فك تشفير الملف الصوتي وتحويله إلى 16 كيلوهرتز أحادي القناة بصيغة Float32Array
 */
export async function decodeAudioTo16kHzMono(file: File): Promise<Float32Array> {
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

  let audioCtx: AudioContext;
  try {
    audioCtx = new AudioCtx({ sampleRate: TARGET_SAMPLE_RATE });
  } catch {
    audioCtx = new AudioCtx();
  }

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

  try {
    if (decodedBuffer.sampleRate === TARGET_SAMPLE_RATE) {
      return mixBufferToMono(decodedBuffer);
    }

    const targetLength = Math.max(1, Math.round(decodedBuffer.duration * TARGET_SAMPLE_RATE));
    const OfflineCtx = win.OfflineAudioContext || win.webkitOfflineAudioContext;

    if (OfflineCtx) {
      try {
        const offline = new OfflineCtx(1, targetLength, TARGET_SAMPLE_RATE);
        const source = offline.createBufferSource();
        source.buffer = decodedBuffer;
        source.connect(offline.destination);
        source.start(0);
        const rendered = await offline.startRendering();
        return new Float32Array(rendered.getChannelData(0));
      } catch {
        return resampleLinearMono(decodedBuffer, TARGET_SAMPLE_RATE);
      }
    }

    return resampleLinearMono(decodedBuffer, TARGET_SAMPLE_RATE);
  } catch (err) {
    throw new AudioProcessError(
      'OUT_OF_MEMORY',
      `Resampling to 16 kHz mono ran out of memory: ${String((err as Error)?.message || err)}`,
      err
    );
  }
}

/**
 * تقسيم التسجيل الصوتي إلى نوافذ متتابعة (مثلاً ~30 ثانية للوضع المحلي، أو ~10 دقائق لـ Groq)
 * مع القطع عند أهدأ لحظة سكون في نهاية كل نافذة لمنع بتر الكلمات العربية في منتصفها.
 */
export function splitAudioIntoWindows(
  samples: Float32Array,
  sampleRate: number = TARGET_SAMPLE_RATE,
  maxSeconds: number = OFFLINE_WINDOW_MAX_SECONDS,
  minSearchSeconds: number = OFFLINE_WINDOW_MIN_SEARCH_SECONDS
): AudioWindow[] {
  const totalSamples = samples.length;
  if (totalSamples === 0) return [];

  const maxSamples = maxSeconds * sampleRate;
  const minSearchSamples = Math.min(maxSamples, Math.max(0, minSearchSeconds * sampleRate));
  const frameSamples = Math.floor(0.05 * sampleRate); // 50ms energy frame

  const windows: AudioWindow[] = [];
  let cursor = 0;

  while (cursor < totalSamples) {
    const remaining = totalSamples - cursor;
    if (remaining <= maxSamples) {
      windows.push({ start: cursor, end: totalSamples });
      break;
    }

    const searchStart = cursor + minSearchSamples;
    const searchEnd = cursor + maxSamples;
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

    if (totalSamples - bestCut < sampleRate) {
      bestCut = searchEnd;
    }

    windows.push({ start: cursor, end: bestCut });
    cursor = bestCut;
  }

  return windows;
}

/**
 * حساب حجم ملف WAV (16-bit PCM Mono) بالبايت لعدد معين من العينات
 */
export function estimateWavByteLength(sampleCount: number): number {
  return 44 + sampleCount * 2;
}

/**
 * ترميز شريحة Float32Array (أحادية القناة 16 كيلوهرتز) إلى ملف WAV قياسي (16-bit PCM).
 * 10 دقائق = 600 × 16000 × 2 + 44 = 19.20 ميجابايت (~18.31 MiB)، أقل بأمان من سقف 25 ميجابايت في Groq.
 */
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
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
  view.setUint16(22, 1, true); // NumChannels = 1 (Mono)
  view.setUint32(24, sampleRate, true); // SampleRate = 16000
  view.setUint32(28, sampleRate * 2, true); // ByteRate = SampleRate * 1 * 2
  view.setUint16(32, 2, true); // BlockAlign = 2
  view.setUint16(34, 16, true); // BitsPerSample = 16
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

/**
 * كشف مقاطع الصمت التام لتجنّب هلوسات Whisper الشائعة عند السكون الطويل
 */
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

export const SUPPORTED_AUDIO_EXTENSIONS = ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac', 'mp4', 'webm'] as const;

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

/**
 * Downsample decoded mono PCM samples into normalized [0.08..1.0] amplitude bars for real waveform display.
 */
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
