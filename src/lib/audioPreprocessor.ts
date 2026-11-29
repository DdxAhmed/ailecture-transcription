import { TARGET_SAMPLE_RATE, resampleLinearMono } from './audio';
import type { AudioInspectionReport, TimelineAnchor } from '../types';

/**
 * Client-Side Audio Inspection & Non-Destructive Preprocessing Pipeline.
 *
 * Strictly performs signal inspection and conservative audio conditioning BEFORE Groq upload:
 * - Zero local speech recognition.
 * - Never modifies or overwrites the user's original recording File.
 * - Applies only operations that are measurably needed for the specific recording.
 * - Preserves an exact piecewise-linear TimelineAnchor map when compacting long dead-air silences
 *   so Groq timestamps map back accurately to the original untouched recording.
 */

export const LONG_SILENCE_MIN_SECONDS = 2.5;
export const COMPACTED_PAUSE_TARGET_SECONDS = 0.7;
export const SPEECH_MARGIN_PAD_SECONDS = 0.35;

export interface RawAudioBufferLike {
  sampleRate: number;
  length: number;
  numberOfChannels: number;
  getChannelData: (channel: number) => Float32Array;
}

export function linearToDbFs(linear: number): number {
  if (linear <= 1e-6) return -120;
  return Number((20 * Math.log10(linear)).toFixed(1));
}

/**
 * Measure low-frequency (< 85 Hz) rumble ratio vs speech band (120..3600 Hz)
 * using a lightweight 1st-order low-pass separator on a representative stride.
 */
export function detectSubVoiceRumble(samples: Float32Array, sampleRate: number): boolean {
  if (samples.length < sampleRate) return false;
  const dt = 1 / sampleRate;
  const rcLow = 1 / (2 * Math.PI * 80);
  const alphaLow = dt / (rcLow + dt);

  let lowState = samples[0];
  let lowEnergy = 0;
  let speechEnergy = 0;

  // Analyze up to first 90 seconds for fast inspection
  const limit = Math.min(samples.length, sampleRate * 90);
  for (let i = 0; i < limit; i++) {
    const x = samples[i];
    lowState = lowState + alphaLow * (x - lowState);
    const highComponent = x - lowState;
    lowEnergy += lowState * lowState;
    speechEnergy += highComponent * highComponent;
  }

  const totalRms = Math.sqrt((lowEnergy + speechEnergy) / limit);
  if (totalRms < 0.002) return false;
  // Flag rumble only when sub-80 Hz hum/fan energy exceeds 45% of mid/high speech energy
  return lowEnergy > speechEnergy * 0.45;
}

/**
 * Inspect an AudioBuffer and compute objective acoustic diagnostics before upload.
 */
export function inspectDecodedAudioBuffer(
  buffer: RawAudioBufferLike,
  fileSizeBytes: number,
  maxDirectBytesLimit: number
): AudioInspectionReport {
  const numChannels = buffer.numberOfChannels;
  const length = buffer.length;
  const sampleRateHz = buffer.sampleRate;
  const durationSeconds = length > 0 && sampleRateHz > 0 ? length / sampleRateHz : 0;

  const ch0 = buffer.getChannelData(0);
  const ch1 = numChannels > 1 ? buffer.getChannelData(1) : null;

  let peakLinear = 0;
  let clippedSamples = 0;

  // Measure stereo correlation & per-channel peaks
  let dot = 0;
  let sumSq0 = 0;
  let sumSq1 = 0;
  const corrStep = Math.max(1, Math.floor(length / 240_000));

  for (let i = 0; i < length; i++) {
    const v0 = ch0[i];
    const a0 = Math.abs(v0);
    if (a0 > peakLinear) peakLinear = a0;
    if (a0 >= 0.998) clippedSamples++;

    if (ch1) {
      const v1 = ch1[i];
      const a1 = Math.abs(v1);
      if (a1 > peakLinear) peakLinear = a1;
      if (a1 >= 0.998) clippedSamples++;
    }
  }

  if (ch1) {
    for (let i = 0; i < length; i += corrStep) {
      const x = ch0[i];
      const y = ch1[i];
      dot += x * y;
      sumSq0 += x * x;
      sumSq1 += y * y;
    }
  }

  let stereoCorrelation: number | null = null;
  if (ch1 && sumSq0 > 1e-9 && sumSq1 > 1e-9) {
    stereoCorrelation = Number((dot / Math.sqrt(sumSq0 * sumSq1)).toFixed(3));
  }
  const hasPhaseCancellationRisk =
    stereoCorrelation !== null && stereoCorrelation < -0.25;

  // Measure active-speech RMS & long silent stretches (>= 2.5s) using 50ms frames
  const frameLen = Math.max(1, Math.floor(sampleRateHz * 0.05));
  const frameRmsList: number[] = [];
  for (let pos = 0; pos < length; pos += frameLen) {
    const end = Math.min(length, pos + frameLen);
    let sq = 0;
    for (let j = pos; j < end; j++) {
      const m = ch1 ? 0.5 * (ch0[j] + (hasPhaseCancellationRisk ? -ch1[j] : ch1[j])) : ch0[j];
      sq += m * m;
    }
    frameRmsList.push(Math.sqrt(sq / (end - pos)));
  }

  // Adaptive silence floor: max(0.0025, 2.2x 15th-percentile noise floor, capped at 0.012)
  const sortedRms = [...frameRmsList].sort((a, b) => a - b);
  const noiseFloor =
    sortedRms.length > 0 ? sortedRms[Math.floor(sortedRms.length * 0.15)] : 0.001;
  const silenceThreshold = Math.min(0.012, Math.max(0.0025, noiseFloor * 2.2));
  const speechThreshold = Math.max(0.005, silenceThreshold * 1.6);

  let activeSqSum = 0;
  let activeFrames = 0;
  let longSilenceCount = 0;
  let longSilenceFrames = 0;
  let currentSilentRun = 0;
  const minLongSilenceFrames = Math.ceil(LONG_SILENCE_MIN_SECONDS / 0.05);

  for (let f = 0; f < frameRmsList.length; f++) {
    const r = frameRmsList[f];
    if (r >= speechThreshold) {
      activeSqSum += r * r;
      activeFrames++;
    }
    if (r < silenceThreshold) {
      currentSilentRun++;
    } else {
      if (currentSilentRun >= minLongSilenceFrames) {
        longSilenceCount++;
        longSilenceFrames += currentSilentRun;
      }
      currentSilentRun = 0;
    }
  }
  if (currentSilentRun >= minLongSilenceFrames) {
    longSilenceCount++;
    longSilenceFrames += currentSilentRun;
  }

  const rmsLinear =
    activeFrames > 0
      ? Math.sqrt(activeSqSum / activeFrames)
      : sortedRms.length > 0
      ? sortedRms[Math.floor(sortedRms.length * 0.5)]
      : 0;

  const peakDbFs = linearToDbFs(peakLinear);
  const rmsDbFs = linearToDbFs(rmsLinear);
  const hasClippingWarning = clippedSamples > Math.max(10, sampleRateHz * 0.002);
  const isQuietRecording = rmsLinear > 0.0005 && rmsDbFs < -24.5;
  const hasLowFrequencyRumble = detectSubVoiceRumble(ch0, sampleRateHz);
  const longSilenceSeconds = Number((longSilenceFrames * 0.05).toFixed(1));

  const operationsNeeded: AudioInspectionReport['operationsNeeded'] = [];
  if (hasPhaseCancellationRisk) {
    operationsNeeded.push('phase-align');
  } else if (numChannels > 1) {
    operationsNeeded.push('stereo-to-mono');
  }
  if (sampleRateHz > TARGET_SAMPLE_RATE) {
    operationsNeeded.push('resample-16k');
  }
  if (isQuietRecording) {
    operationsNeeded.push('normalize-volume');
  }
  if (hasLowFrequencyRumble) {
    operationsNeeded.push('hum-filter');
  }
  if (longSilenceSeconds >= 5) {
    operationsNeeded.push('trim-long-silence');
  }
  if (fileSizeBytes > maxDirectBytesLimit) {
    operationsNeeded.push('flac-compress');
  }

  // Recommend Optimized Audio only when there is an objective acoustic or file-size reason
  const recommendedMode =
    hasPhaseCancellationRisk ||
    isQuietRecording ||
    hasLowFrequencyRumble ||
    longSilenceSeconds >= 10 ||
    fileSizeBytes > maxDirectBytesLimit
      ? 'optimized'
      : 'original';

  return {
    durationSeconds,
    sizeBytes: fileSizeBytes,
    sampleRateHz,
    channels: numChannels,
    stereoCorrelation,
    hasPhaseCancellationRisk,
    peakLinear,
    peakDbFs,
    rmsLinear,
    rmsDbFs,
    clippedSamples,
    hasClippingWarning,
    isQuietRecording,
    hasLowFrequencyRumble,
    longSilenceCount,
    longSilenceSeconds,
    recommendedMode,
    operationsNeeded,
  };
}

/**
 * Phase-safe, dual-speaker-safe stereo-to-mono downmixer:
 * - Never blindly discards Left or Right speech.
 * - Detects dead/hum-only secondary channels so speech isn't attenuated by -6 dB.
 * - Corrects inverted-polarity stereo (r < -0.25) that would otherwise cancel the speaker's voice!
 */
export function convertChannelsToMonoSafely(buffer: RawAudioBufferLike): Float32Array {
  const numChannels = buffer.numberOfChannels;
  const length = buffer.length;
  if (numChannels <= 1) {
    return new Float32Array(buffer.getChannelData(0));
  }

  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.getChannelData(1);

  let sumSq0 = 0;
  let sumSq1 = 0;
  let dot = 0;
  const step = Math.max(1, Math.floor(length / 200_000));
  for (let i = 0; i < length; i += step) {
    const x = ch0[i];
    const y = ch1[i];
    sumSq0 += x * x;
    sumSq1 += y * y;
    dot += x * y;
  }

  const rms0 = Math.sqrt(sumSq0 / Math.ceil(length / step));
  const rms1 = Math.sqrt(sumSq1 / Math.ceil(length / step));

  // Case 1: One channel is essentially dead silence/hum (< 8% of active channel & < -50 dBFS)
  if (rms1 < 0.003 && rms0 > rms1 * 12) {
    return new Float32Array(ch0);
  }
  if (rms0 < 0.003 && rms1 > rms0 * 12) {
    return new Float32Array(ch1);
  }

  // Case 2: Check for out-of-phase stereo adapter polarity inversion
  const corr =
    sumSq0 > 1e-9 && sumSq1 > 1e-9 ? dot / Math.sqrt(sumSq0 * sumSq1) : 0;
  const sign1 = corr < -0.25 ? -1 : 1;

  // Case 3: Preserve speech from all channels without clipping
  const mono = new Float32Array(length);
  if (numChannels === 2) {
    // If channels are uncorrelated (e.g., two different speakers on L and R), use 0.707 (-3 dB)
    // energy-preserving sum with soft ceiling; if correlated mono-in-stereo, use 0.5 sum.
    const weight = Math.abs(corr) < 0.35 ? 0.7071 : 0.5;
    for (let i = 0; i < length; i++) {
      const v = (ch0[i] + sign1 * ch1[i]) * weight;
      mono[i] = v > 0.98 ? 0.98 : v < -0.98 ? -0.98 : v;
    }
    return mono;
  }

  const scale = 1 / numChannels;
  for (let ch = 0; ch < numChannels; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      mono[i] += data[i] * scale;
    }
  }
  return mono;
}

/**
 * Gentle 2nd-order Butterworth High-Pass Filter at 80 Hz (Q = 0.7071).
 * Attenuates 50/60 Hz mains hum, AC/fan rumble, and mic stand thumps while remaining
 * maximally flat across the entire human speech band (110 Hz – 8000 Hz), preserving
 * Arabic emphatics/pharyngeals and English fricatives untouched.
 */
export function applyGentleHumHighPass80Hz(
  samples: Float32Array,
  sampleRate: number = TARGET_SAMPLE_RATE
): Float32Array {
  if (samples.length < 4) return new Float32Array(samples);
  const fc = 80;
  const w0 = (2 * Math.PI * fc) / sampleRate;
  const cosW0 = Math.cos(w0);
  const sinW0 = Math.sin(w0);
  const alpha = sinW0 / (2 * Math.SQRT1_2);

  const a0 = 1 + alpha;
  const b0 = ((1 + cosW0) / 2) / a0;
  const b1 = -(1 + cosW0) / a0;
  const b2 = ((1 + cosW0) / 2) / a0;
  const a1 = (-2 * cosW0) / a0;
  const a2 = (1 - alpha) / a0;

  const out = new Float32Array(samples.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;

  for (let i = 0; i < samples.length; i++) {
    const x0 = samples[i];
    const y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
    out[i] = y0;
  }
  return out;
}

/**
 * Conservative loudness normalization:
 * - Only boosts recordings whose active-speech RMS is below -24 dBFS.
 * - Leaves healthy recordings (-24 dBFS .. -10 dBFS) completely untouched!
 * - Caps maximum boost at +12 dB (4.0x) so background noise is never excessively amplified,
 *   and applies a smooth soft-knee limiter above 0.89 (-1 dBFS) to guarantee zero clipping.
 */
export function normalizeQuietSpeechConservatively(
  samples: Float32Array,
  sampleRate: number = TARGET_SAMPLE_RATE
): { output: Float32Array; appliedGainDb: number } {
  if (samples.length === 0) return { output: samples, appliedGainDb: 0 };

  const frameLen = Math.max(1, Math.floor(sampleRate * 0.05));
  const frameRms: number[] = [];
  for (let i = 0; i < samples.length; i += frameLen) {
    const end = Math.min(samples.length, i + frameLen);
    let sq = 0;
    for (let j = i; j < end; j++) {
      sq += samples[j] * samples[j];
    }
    frameRms.push(Math.sqrt(sq / (end - i)));
  }

  const sorted = [...frameRms].sort((a, b) => a - b);
  const p10 = sorted[Math.floor(sorted.length * 0.1)] ?? 0.001;
  const p75 = sorted[Math.floor(sorted.length * 0.75)] ?? p10;
  const gate =
    p75 > p10 * 2.0
      ? Math.max(0.0025, Math.min(p75 * 0.45, p10 * 2.2))
      : Math.max(0.002, p75 * 0.5);

  let activeSq = 0;
  let activeCount = 0;
  for (const r of frameRms) {
    if (r >= gate) {
      activeSq += r * r;
      activeCount++;
    }
  }

  if (activeCount === 0) {
    return { output: samples, appliedGainDb: 0 };
  }

  const speechRms = Math.sqrt(activeSq / activeCount);
  const speechDb = linearToDbFs(speechRms);

  // Do NOT normalize if speech loudness is already healthy (>= -24 dBFS)
  if (speechDb >= -24) {
    return { output: samples, appliedGainDb: 0 };
  }

  const targetRms = 0.125; // ~ -18 dBFS conservative lecture speech target
  const gain = Math.min(4.0, Math.max(1.0, targetRms / Math.max(0.001, speechRms)));
  if (gain <= 1.08) {
    return { output: samples, appliedGainDb: 0 };
  }

  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i] * gain;
    if (v > 0.89) {
      out[i] = 0.89 + 0.1 * Math.tanh((v - 0.89) / 0.1);
    } else if (v < -0.89) {
      out[i] = -0.89 + 0.1 * Math.tanh((v + 0.89) / 0.1);
    } else {
      out[i] = v;
    }
  }

  return {
    output: out,
    appliedGainDb: Number((20 * Math.log10(gain)).toFixed(1)),
  };
}

/**
 * Conservative Long-Silence Compaction with Exact Timeline Mapping:
 * - Detects only sustained silent stretches >= 2.5 seconds.
 * - Preserves 0.35s speech onset/offset margins and leaves a natural 0.7s pause in place of the dead air,
 *   never cutting continuous speech into disconnected micro-clips.
 * - Produces `anchors` so `mapCompactedTimeToOriginal` restores 100% accurate original timestamps!
 */
export function compactLongSilencesWithMap(
  samples: Float32Array,
  sampleRate: number = TARGET_SAMPLE_RATE
): {
  samples: Float32Array;
  anchors: TimelineAnchor[];
  removedSeconds: number;
} {
  const totalSamples = samples.length;
  if (totalSamples < sampleRate * 4) {
    return {
      samples,
      anchors: [
        { compactedSec: 0, originalSec: 0 },
        { compactedSec: totalSamples / sampleRate, originalSec: totalSamples / sampleRate },
      ],
      removedSeconds: 0,
    };
  }

  const frameLen = Math.floor(sampleRate * 0.05); // 50ms
  const numFrames = Math.ceil(totalSamples / frameLen);
  const rmsArr = new Float32Array(numFrames);

  for (let f = 0; f < numFrames; f++) {
    const start = f * frameLen;
    const end = Math.min(totalSamples, start + frameLen);
    let sq = 0;
    for (let j = start; j < end; j++) {
      sq += samples[j] * samples[j];
    }
    rmsArr[f] = Math.sqrt(sq / (end - start));
  }

  const sorted = Array.from(rmsArr).sort((a, b) => a - b);
  const noiseFloor = sorted[Math.floor(sorted.length * 0.15)] ?? 0.001;
  const silenceThresh = Math.min(0.01, Math.max(0.0022, noiseFloor * 2.1));

  const minSilentFrames = Math.ceil(LONG_SILENCE_MIN_SECONDS / 0.05); // 50 frames = 2.5s
  const padFrames = Math.ceil(SPEECH_MARGIN_PAD_SECONDS / 0.05); // 7 frames = 0.35s
  const targetKeepSilentSamples = Math.floor(COMPACTED_PAUSE_TARGET_SECONDS * sampleRate);

  // Identify safe interior silent regions [trimStartSample, trimEndSample] to compact
  const silentSpans: Array<{ startSample: number; endSample: number }> = [];
  let runStart = -1;

  for (let f = 0; f <= numFrames; f++) {
    const isSilent = f < numFrames && rmsArr[f] < silenceThresh;
    if (isSilent && runStart === -1) {
      runStart = f;
    } else if (!isSilent && runStart !== -1) {
      const runLen = f - runStart;
      if (runLen >= minSilentFrames) {
        const safeStartFrame = runStart === 0 ? 0 : runStart + padFrames;
        const safeEndFrame = f === numFrames ? numFrames : f - padFrames;
        const sSample = safeStartFrame * frameLen;
        const eSample = Math.min(totalSamples, safeEndFrame * frameLen);
        if (eSample - sSample > targetKeepSilentSamples + sampleRate * 0.5) {
          silentSpans.push({ startSample: sSample, endSample: eSample });
        }
      }
      runStart = -1;
    }
  }

  if (silentSpans.length === 0) {
    const dur = totalSamples / sampleRate;
    return {
      samples,
      anchors: [
        { compactedSec: 0, originalSec: 0 },
        { compactedSec: dur, originalSec: dur },
      ],
      removedSeconds: 0,
    };
  }

  // Calculate compacted sample count
  let removedSamplesTotal = 0;
  for (const span of silentSpans) {
    removedSamplesTotal += span.endSample - span.startSample - targetKeepSilentSamples;
  }

  const out = new Float32Array(totalSamples - removedSamplesTotal);
  const anchors: TimelineAnchor[] = [{ compactedSec: 0, originalSec: 0 }];

  let srcCursor = 0;
  let dstCursor = 0;

  for (const span of silentSpans) {
    // 1. Copy untouched speech segment before this long silence (1:1 slope)
    const speechLen = span.startSample - srcCursor;
    if (speechLen > 0) {
      out.set(samples.subarray(srcCursor, span.startSample), dstCursor);
      srcCursor += speechLen;
      dstCursor += speechLen;
      anchors.push({
        compactedSec: dstCursor / sampleRate,
        originalSec: srcCursor / sampleRate,
      });
    }

    // 2. Keep a natural 0.7s ambient room-tone pause with smooth 20ms crossfade
    const halfKeep = Math.floor(targetKeepSilentSamples / 2);
    const secondHalfLen = targetKeepSilentSamples - halfKeep;
    out.set(samples.subarray(span.startSample, span.startSample + halfKeep), dstCursor);
    out.set(
      samples.subarray(span.endSample - secondHalfLen, span.endSample),
      dstCursor + halfKeep
    );

    const fadeLen = Math.min(Math.floor(sampleRate * 0.02), halfKeep, secondHalfLen);
    for (let k = 0; k < fadeLen; k++) {
      const alpha = k / fadeLen;
      const idx = dstCursor + halfKeep - Math.floor(fadeLen / 2) + k;
      const a = samples[span.startSample + halfKeep - Math.floor(fadeLen / 2) + k];
      const b = samples[span.endSample - secondHalfLen - Math.floor(fadeLen / 2) + k];
      if (idx >= 0 && idx < out.length && a !== undefined && b !== undefined) {
        out[idx] = a * (1 - alpha) + b * alpha;
      }
    }

    dstCursor += targetKeepSilentSamples;
    srcCursor = span.endSample;
    anchors.push({
      compactedSec: dstCursor / sampleRate,
      originalSec: srcCursor / sampleRate,
    });
  }

  // Copy trailing speech after last long silence
  if (srcCursor < totalSamples) {
    const tailLen = totalSamples - srcCursor;
    out.set(samples.subarray(srcCursor, totalSamples), dstCursor);
    dstCursor += tailLen;
    srcCursor = totalSamples;
    anchors.push({
      compactedSec: dstCursor / sampleRate,
      originalSec: srcCursor / sampleRate,
    });
  }

  return {
    samples: out,
    anchors,
    removedSeconds: Number((removedSamplesTotal / sampleRate).toFixed(2)),
  };
}

/**
 * Map any timestamp from compacted/optimized audio back to the exact timestamp in the original file.
 */
export function mapCompactedTimeToOriginal(
  compactedSec: number,
  anchors: TimelineAnchor[] | null | undefined
): number {
  if (!anchors || anchors.length < 2) return Math.max(0, compactedSec);
  if (compactedSec <= anchors[0].compactedSec) return anchors[0].originalSec;

  const last = anchors[anchors.length - 1];
  if (compactedSec >= last.compactedSec) {
    return last.originalSec + (compactedSec - last.compactedSec);
  }

  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i];
    const b = anchors[i + 1];
    if (compactedSec >= a.compactedSec && compactedSec <= b.compactedSec) {
      const spanComp = b.compactedSec - a.compactedSec;
      if (spanComp <= 1e-6) return b.originalSec;
      const ratio = (compactedSec - a.compactedSec) / spanComp;
      return a.originalSec + ratio * (b.originalSec - a.originalSec);
    }
  }
  return Math.max(0, compactedSec);
}

/**
 * Run the adaptive, conservative preprocessing pipeline on a decoded AudioBuffer,
 * applying ONLY the operations beneficial for that recording.
 */
export function runAdaptiveAudioPreprocessing(
  buffer: RawAudioBufferLike,
  inspection: AudioInspectionReport
): {
  samples16kMono: Float32Array;
  anchors: TimelineAnchor[];
  appliedOperations: string[];
} {
  const appliedOperations: string[] = [];

  // 1. Safe Stereo-to-Mono conversion (with polarity rescue when needed)
  let mono: Float32Array;
  if (buffer.numberOfChannels > 1) {
    mono = convertChannelsToMonoSafely(buffer);
    appliedOperations.push(
      inspection.hasPhaseCancellationRisk ? 'phase-align-mono' : 'stereo-to-mono'
    );
  } else {
    mono = new Float32Array(buffer.getChannelData(0));
  }

  // 2. Resample to 16 kHz if source rate !== 16 kHz
  let mono16k: Float32Array;
  if (buffer.sampleRate !== TARGET_SAMPLE_RATE) {
    mono16k = resampleLinearMono(
      {
        sampleRate: buffer.sampleRate,
        length: mono.length,
        numberOfChannels: 1,
        getChannelData: () => mono,
      },
      TARGET_SAMPLE_RATE
    );
    appliedOperations.push('resample-16k');
  } else {
    mono16k = mono;
  }

  // 3. Gentle 80 Hz hum/rumble high-pass ONLY when sub-voice rumble was detected
  if (inspection.hasLowFrequencyRumble) {
    mono16k = applyGentleHumHighPass80Hz(mono16k, TARGET_SAMPLE_RATE);
    appliedOperations.push('hum-filter-80hz');
  }

  // 4. Conservative loudness normalization ONLY when speech is genuinely too quiet (< -24 dBFS)
  if (inspection.isQuietRecording) {
    const normRes = normalizeQuietSpeechConservatively(mono16k, TARGET_SAMPLE_RATE);
    mono16k = normRes.output;
    if (normRes.appliedGainDb > 0) {
      appliedOperations.push(`normalize-+${normRes.appliedGainDb}dB`);
    }
  }

  // 5. Safe long-silence compaction (>= 2.5s dead air -> 0.7s natural pause) with timeline mapping
  let anchors: TimelineAnchor[] = [
    { compactedSec: 0, originalSec: 0 },
    {
      compactedSec: mono16k.length / TARGET_SAMPLE_RATE,
      originalSec: mono16k.length / TARGET_SAMPLE_RATE,
    },
  ];
  if (inspection.longSilenceSeconds >= 5) {
    const compacted = compactLongSilencesWithMap(mono16k, TARGET_SAMPLE_RATE);
    if (compacted.removedSeconds >= 2) {
      mono16k = compacted.samples;
      anchors = compacted.anchors;
      appliedOperations.push(`compact-silence-${compacted.removedSeconds}s`);
    }
  }

  return {
    samples16kMono: mono16k,
    anchors,
    appliedOperations,
  };
}
