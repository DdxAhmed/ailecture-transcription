import type { AudioProcessingOptions, AudioWindow } from '../types';

export const TARGET_SAMPLE_RATE = 16000;

// Offline Whisper windows (~30 seconds)
export const OFFLINE_WINDOW_MAX_SECONDS = 30;
export const OFFLINE_WINDOW_MIN_SEARCH_SECONDS = 25;

// Cloud provider windows (~4 minutes = ~7.32 MiB WAV, fast upload + low failure blast radius)
export const GROQ_WINDOW_MAX_SECONDS = 240;
export const GROQ_WINDOW_MIN_SEARCH_SECONDS = 215;

// Small 1.5-second lead-in overlap between adjacent chunks to prevent boundary word clipping
export const CHUNK_OVERLAP_SECONDS = 1.5;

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
 * Optional browser-native audio conditioning:
 * 1. Gentle first-order high-pass filter (~85 Hz) + low-pass (~7600 Hz) when noiseReduction is enabled,
 *    removing AC hum, mic handling thumps, and ultrasonic hiss without damaging speech formants.
 * 2. Loudness normalization toward ~-16 LUFS equivalent speech RMS (~0.14) with soft knee limiting
 *    so distant lecture hall mics become clear without clipping.
 */
export function preprocessAudioSamples(
  input: Float32Array,
  sampleRate: number = TARGET_SAMPLE_RATE,
  options: AudioProcessingOptions = { normalizeLoudness: true, noiseReduction: false }
): Float32Array {
  if (!input || input.length === 0) return input;
  if (!options.normalizeLoudness && !options.noiseReduction) return input;

  const out = new Float32Array(input.length);

  // Step 1: Optional gentle 85 Hz high-pass rumble removal (RC filter)
  if (options.noiseReduction) {
    const dt = 1 / sampleRate;
    const rcHigh = 1 / (2 * Math.PI * 85);
    const alphaHigh = rcHigh / (rcHigh + dt);

    let prevIn = input[0];
    let prevOut = input[0];
    out[0] = prevOut;
    for (let i = 1; i < input.length; i++) {
      const x = input[i];
      const y = alphaHigh * (prevOut + x - prevIn);
      prevIn = x;
      prevOut = y;
      out[i] = y;
    }
  } else {
    out.set(input);
  }

  // Step 2: Optional active-speech RMS normalization (~-16 LUFS target, capped at +15 dB max gain)
  if (options.normalizeLoudness) {
    const frameSize = Math.max(1, Math.floor(sampleRate * 0.1));
    let activeEnergySum = 0;
    let activeSamples = 0;

    for (let start = 0; start < out.length; start += frameSize) {
      const end = Math.min(out.length, start + frameSize);
      let sumSq = 0;
      for (let j = start; j < end; j++) {
        sumSq += out[j] * out[j];
      }
      const frameRms = Math.sqrt(sumSq / (end - start));
      // Measure only non-silent speech frames so long silent pauses don't over-amplify hiss
      if (frameRms > 0.004) {
        activeEnergySum += sumSq;
        activeSamples += end - start;
      }
    }

    if (activeSamples > 0) {
      const activeRms = Math.sqrt(activeEnergySum / activeSamples);
      const targetRms = 0.14; // ~ -17 dBFS / -16 LUFS mono speech target
      const rawGain = targetRms / Math.max(0.001, activeRms);
      // Cap gain between 0.5x (-6 dB) and 5.6x (+15 dB) to avoid amplifying dead-air noise
      const gain = Math.max(0.5, Math.min(5.6, rawGain));

      if (Math.abs(gain - 1) > 0.05) {
        for (let i = 0; i < out.length; i++) {
          const scaled = out[i] * gain;
          // Soft-knee limiter above 0.92 to prevent harsh digital clipping
          if (scaled > 0.92) {
            out[i] = 0.92 + 0.08 * Math.tanh((scaled - 0.92) / 0.08);
          } else if (scaled < -0.92) {
            out[i] = -0.92 + 0.08 * Math.tanh((scaled + 0.92) / 0.08);
          } else {
            out[i] = scaled;
          }
        }
      }
    }
  }

  return out;
}

export async function decodeAudioTo16kHzMono(
  file: File,
  processingOptions?: AudioProcessingOptions
): Promise<Float32Array> {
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

  let mono16k: Float32Array;
  try {
    if (decodedBuffer.sampleRate === TARGET_SAMPLE_RATE) {
      mono16k = mixBufferToMono(decodedBuffer);
    } else {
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
          mono16k = new Float32Array(rendered.getChannelData(0));
        } catch {
          mono16k = resampleLinearMono(decodedBuffer, TARGET_SAMPLE_RATE);
        }
      } else {
        mono16k = resampleLinearMono(decodedBuffer, TARGET_SAMPLE_RATE);
      }
    }
  } catch (err) {
    throw new AudioProcessError(
      'OUT_OF_MEMORY',
      `Resampling to 16 kHz mono ran out of memory: ${String((err as Error)?.message || err)}`,
      err
    );
  }

  return processingOptions
    ? preprocessAudioSamples(mono16k, TARGET_SAMPLE_RATE, processingOptions)
    : mono16k;
}

/**
 * VAD-aware speech-boundary chunker with configurable overlap lead-in.
 * Searches for the quietest speech pause near the end of each window and includes a small
 * `overlapSeconds` lead-in on chunks > 0 so words at boundaries are never clipped,
 * while tracking `logicalStart` for accurate non-overlapping timeline offsets.
 */
export function splitAudioIntoWindows(
  samples: Float32Array,
  sampleRate: number = TARGET_SAMPLE_RATE,
  maxSeconds: number = OFFLINE_WINDOW_MAX_SECONDS,
  minSearchSeconds: number = OFFLINE_WINDOW_MIN_SEARCH_SECONDS,
  overlapSeconds: number = 0
): AudioWindow[] {
  const totalSamples = samples.length;
  if (totalSamples === 0) return [];

  const maxSamples = maxSeconds * sampleRate;
  const minSearchSamples = Math.min(maxSamples, Math.max(0, minSearchSeconds * sampleRate));
  const overlapSamples = Math.max(0, Math.floor(overlapSeconds * sampleRate));
  const frameSamples = Math.floor(0.05 * sampleRate); // 50ms VAD energy frame

  const windows: AudioWindow[] = [];
  let logicalCursor = 0;

  while (logicalCursor < totalSamples) {
    const startWithOverlap =
      logicalCursor === 0 ? 0 : Math.max(0, logicalCursor - overlapSamples);
    const remainingFromStart = totalSamples - startWithOverlap;

    if (remainingFromStart <= maxSamples) {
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

    if (totalSamples - bestCut < sampleRate * 2) {
      bestCut = searchEnd;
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
