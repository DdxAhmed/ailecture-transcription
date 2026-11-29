import { describe, expect, it, vi } from 'vitest';
import { isIosMobileSafariBrowser } from '../components/InstallHint';
import { siteConfig } from '../config/site';
import { DEFAULT_PREFERENCES } from '../hooks/usePreferences';
import { GROQ_MODEL_OPTIONS, LANGUAGE_OPTIONS } from '../hooks/useTranscriber';
import { TRANSLATIONS } from '../i18n/translations';
import {
  AudioProcessError,
  calculateGroqBilledSeconds,
  canSendAudioFileDirectlyToGroq,
  CHUNK_OVERLAP_SECONDS,
  computeWaveformPeaks,
  detectFileFormatLabel,
  encodeWav16BitMono,
  getSafeDirectUploadBytes,
  GROQ_DEV_TIER_LIMIT_MB,
  GROQ_FLAC_CHUNK_MAX_SECONDS,
  GROQ_FLAC_CHUNK_MIN_SEARCH_SECONDS,
  GROQ_FREE_TIER_LIMIT_MB,
  GROQ_MIN_BILLED_SECONDS,
  isSilentChunk,
  isSupportedAudioFile,
  resampleLinearMono,
  splitAudioIntoWindows,
  TARGET_SAMPLE_RATE,
} from '../lib/audio';
import {
  applyGentleHumHighPass80Hz,
  compactLongSilencesWithMap,
  convertChannelsToMonoSafely,
  inspectDecodedAudioBuffer,
  mapCompactedTimeToOriginal,
  normalizeQuietSpeechConservatively,
} from '../lib/audioPreprocessor';
import {
  detectTextDirection,
  segmentBidiRuns,
  splitIntoReadableParagraphs,
} from '../lib/bidi';
import {
  buildGroqContinuityPrompt,
  buildTranscriptFromSegments,
  estimateWhisperTokens,
  isSegmentSafeForContinuityPrompt,
  mergeChunkSegmentsWithOverlap,
  mergeChunkTextWithoutDuplicates,
} from '../lib/chunkMerger';
import { detectErrorCode, mapToArabicError } from '../lib/errors';
import {
  buildDocxBlob,
  buildMarkdownContent,
  buildSrtContent,
  buildTxtContent,
  buildVttContent,
} from '../lib/export';
import {
  decodeFlacToPcm16Mono,
  encodeFlacFromPcm16Mono,
  floatToPcm16,
} from '../lib/flac';
import {
  countWords,
  formatBytesAr,
  formatDurationClock,
  formatWordCount,
} from '../lib/format';
import {
  buildGroqFormData,
  GROQ_TRANSCRIPTIONS_ENDPOINT,
  GROQ_WHISPER_MODEL,
  GroqApiError,
  parseGroqResponse,
  parseRetryAfterSeconds,
} from '../lib/groq';
import { maskGroqApiKey } from '../lib/groqKeyStorage';
import {
  buildHistoryBackupJson,
  importHistoryBackupJson,
  renameTranscriptSession,
} from '../lib/historyStorage';
import { redactSecrets } from '../lib/keyStorage';
import {
  classifySegmentQuality,
  countFlaggedSegments,
  evaluateTranscriptAgainstReference,
} from '../lib/quality';
import { buildPathForRoute, resolveRouteFromLocation } from '../lib/router';
import {
  hasSeenWelcomeModal,
  markWelcomeModalSeen,
  WELCOME_SEEN_STORAGE_KEY,
} from '../lib/welcomeStorage';

describe('Phase A & B: Auto Detect permanent default, 3 language options, and Large V3 guards', () => {
  it('exposes strictly Auto Detect, Arabic, and English with Auto Detect as permanent default', () => {
    expect(DEFAULT_PREFERENCES.defaultAudioLanguage).toBe('auto');
    expect(LANGUAGE_OPTIONS.map((l) => l.id)).toEqual(['auto', 'ar', 'en']);
    expect(LANGUAGE_OPTIONS[0].labelAr).toBe('اكتشاف تلقائي');
    expect(LANGUAGE_OPTIONS[0].labelEn).toBe('Auto Detect');
    expect(LANGUAGE_OPTIONS[1].labelAr).toBe('العربية فقط');
    expect(LANGUAGE_OPTIONS[2].labelAr).toBe('الإنجليزية فقط');

    expect(GROQ_TRANSCRIPTIONS_ENDPOINT).toBe(
      'https://api.groq.com/openai/v1/audio/transcriptions'
    );
    expect(GROQ_WHISPER_MODEL).toBe('whisper-large-v3-turbo');
    expect(GROQ_MODEL_OPTIONS.map((m) => m.id)).toEqual([
      'whisper-large-v3-turbo',
      'whisper-large-v3',
    ]);
  });

  it('omits language and synthetic prompt in Auto Detect while setting ar/en explicitly when chosen', () => {
    const dummyBlob = new Blob(['test'], { type: 'audio/flac' });

    const autoForm = buildGroqFormData({
      audioBlob: dummyBlob,
      fileName: 'lecture.m4a',
      model: 'whisper-large-v3',
      language: 'auto',
      prompt: '',
      includeTimestamps: true,
    });
    expect(autoForm.get('language')).toBeNull();
    expect(autoForm.get('prompt')).toBeNull();
    expect(autoForm.get('model')).toBe('whisper-large-v3');
    expect(autoForm.get('response_format')).toBe('verbose_json');
    expect(autoForm.get('temperature')).toBe('0');

    const arForm = buildGroqFormData({
      audioBlob: dummyBlob,
      fileName: 'lecture.m4a',
      model: 'whisper-large-v3-turbo',
      language: 'ar',
      includeTimestamps: true,
    });
    expect(arForm.get('language')).toBe('ar');

    const enForm = buildGroqFormData({
      audioBlob: dummyBlob,
      fileName: 'lecture.m4a',
      model: 'whisper-large-v3-turbo',
      language: 'en',
      includeTimestamps: false,
    });
    expect(enForm.get('language')).toBe('en');
    expect(enForm.get('response_format')).toBe('json');
  });

  it('prevents unreliable or silent segments from poisoning Large V3 rolling continuity prompts', () => {
    expect(
      isSegmentSafeForContinuityPrompt({
        id: '1',
        startSec: 0,
        endSec: 5,
        text: 'شرح واضح في المحاضرة.',
        avgLogprob: -0.22,
        noSpeechProb: 0.04,
        compressionRatio: 1.3,
        quality: 'good',
      })
    ).toBe(true);

    // High no_speech_prob or low logprob must NOT be passed into next chunk's prompt!
    expect(
      isSegmentSafeForContinuityPrompt({
        id: '2',
        startSec: 5,
        endSec: 9,
        text: 'اشتركوا في القناة',
        avgLogprob: -0.95,
        noSpeechProb: 0.72,
        compressionRatio: 2.5,
        quality: 'low-confidence',
      })
    ).toBe(false);

    expect(buildGroqContinuityPrompt('هلوسة غير موثوقة', false)).toBe('');

    const longValidTail = Array.from(
      { length: 60 },
      (_, i) => `النقطة ${i + 1} توضّح آلية عمل Pharmacokinetics.`
    ).join(' ');
    const safePrompt = buildGroqContinuityPrompt(longValidTail, true);
    expect(safePrompt.length).toBeGreaterThan(0);
    expect(estimateWhisperTokens(safePrompt)).toBeLessThanOrEqual(224);
  });

  it('filters extreme Large V3 dead-air silence hallucinations while preserving real speech & metadata', () => {
    const rawGroqJson = JSON.stringify({
      text: 'محاضرة الفارماكولوجي. شكراً للمشاهدة.',
      segments: [
        {
          start: 0,
          end: 4.5,
          text: 'محاضرة الفارماكولوجي عن Drug Design.',
          avg_logprob: -0.18,
          no_speech_prob: 0.02,
          compression_ratio: 1.25,
        },
        {
          // Classic Whisper V3 dead-air hallucination: no_speech_prob >= 0.88 & avg_logprob <= -1.0
          start: 4.5,
          end: 9.0,
          text: 'شكراً للمشاهدة.',
          avg_logprob: -1.32,
          no_speech_prob: 0.94,
          compression_ratio: 1.1,
        },
        {
          start: 9.0,
          end: 13.0,
          text: 'مقطع يحتاج مراجعة سريعة',
          avg_logprob: -0.62,
          no_speech_prob: 0.15,
          compression_ratio: 1.4,
        },
        {
          start: 13.0,
          end: 16.0,
          text: 'مقطع بدون بيانات إضافية',
        },
      ],
    });

    const parsed = parseGroqResponse(rawGroqJson);
    expect(parsed.segments.length).toBe(3);
    expect(parsed.text).not.toContain('شكراً للمشاهدة');
    expect(parsed.segments[0].quality).toBe('good');
    expect(parsed.segments[1].quality).toBe('needs-review');
    expect(parsed.segments[2].avgLogprob).toBeUndefined();
    expect(parsed.segments[2].quality).toBe('good');
    expect(classifySegmentQuality({})).toBe('good');
    expect(
      countFlaggedSegments(
        parsed.segments.map((s, i) => ({
          id: `s_${i}`,
          startSec: s.start,
          endSec: s.end,
          text: s.text,
          avgLogprob: s.avgLogprob,
          noSpeechProb: s.noSpeechProb,
          compressionRatio: s.compressionRatio,
          quality: s.quality,
        }))
      ).totalFlagged
    ).toBe(1);
  });
});

describe('Phase C: Audio inspection, safe stereo rescue, conservative DSP, silence map & lossless FLAC', () => {
  it('encodes and decodes 16-bit mono FLAC with 100% bit-exact lossless fidelity and smaller size than WAV', async () => {
    const sampleRate = 16000;
    // 6 seconds: 2s speech-like harmonic signal + 2s silence + 2s speech-like signal + odd tail (123 samples)
    const totalSamples = sampleRate * 6 + 123;
    const floatSignal = new Float32Array(totalSamples);
    for (let i = 0; i < sampleRate * 2; i++) {
      floatSignal[i] =
        0.45 * Math.sin((2 * Math.PI * 220 * i) / sampleRate) +
        0.2 * Math.sin((2 * Math.PI * 660 * i) / sampleRate);
    }
    // [2s..4s] is pure digital silence (0.0)
    for (let i = sampleRate * 4; i < totalSamples; i++) {
      floatSignal[i] =
        0.35 * Math.sin((2 * Math.PI * 310 * i) / sampleRate) +
        0.15 * Math.cos((2 * Math.PI * 930 * i) / sampleRate);
    }

    const expectedPcm16 = floatToPcm16(floatSignal);
    const flacBlob = encodeFlacFromPcm16Mono(expectedPcm16, sampleRate);
    const wavBlob = encodeWav16BitMono(floatSignal, sampleRate);

    expect(flacBlob.type).toBe('audio/flac');
    // Lossless FLAC must be substantially smaller than uncompressed WAV
    expect(flacBlob.size).toBeLessThan(wavBlob.size * 0.55);

    const flacBytes = new Uint8Array(await flacBlob.arrayBuffer());
    const decoded = decodeFlacToPcm16Mono(flacBytes);
    expect(decoded.sampleRate).toBe(sampleRate);
    expect(decoded.samples.length).toBe(expectedPcm16.length);

    let maxDiff = 0;
    for (let i = 0; i < expectedPcm16.length; i++) {
      const diff = Math.abs(decoded.samples[i] - expectedPcm16[i]);
      if (diff > maxDiff) maxDiff = diff;
    }
    // Strictly bit-exact (0 quantization/compression error)!
    expect(maxDiff).toBe(0);
  });

  it('rescues out-of-phase stereo speech from cancellation and preserves dual-speaker channels', () => {
    const len = 16000;
    const chLeft = new Float32Array(len);
    const chRightInverted = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const s = 0.5 * Math.sin((2 * Math.PI * 300 * i) / 16000);
      chLeft[i] = s;
      chRightInverted[i] = -s; // 180-degree phase inversion!
    }

    const mockInvertedBuffer = {
      sampleRate: 48000,
      length: len,
      numberOfChannels: 2,
      getChannelData: (c: number) => (c === 0 ? chLeft : chRightInverted),
    };

    const inspection = inspectDecodedAudioBuffer(
      mockInvertedBuffer,
      4 * 1024 * 1024,
      24 * 1024 * 1024
    );
    expect(inspection.hasPhaseCancellationRisk).toBe(true);
    expect(inspection.recommendedMode).toBe('optimized');

    // Naive (L + R)/2 would produce 0.0 everywhere; safe converter rescues full 0.5 amplitude!
    const rescuedMono = convertChannelsToMonoSafely(mockInvertedBuffer);
    let maxRescued = 0;
    for (let i = 0; i < len; i++) {
      maxRescued = Math.max(maxRescued, Math.abs(rescuedMono[i]));
    }
    expect(maxRescued).toBeCloseTo(0.5, 2);

    // Dual-speaker test: Speaker A in first half on Left, Speaker B in second half on Right
    const spkLeft = new Float32Array(len);
    const spkRight = new Float32Array(len);
    for (let i = 0; i < len / 2; i++) spkLeft[i] = 0.4;
    for (let i = len / 2; i < len; i++) spkRight[i] = 0.4;

    const dualMono = convertChannelsToMonoSafely({
      sampleRate: 16000,
      length: len,
      numberOfChannels: 2,
      getChannelData: (c) => (c === 0 ? spkLeft : spkRight),
    });
    expect(Math.abs(dualMono[100])).toBeGreaterThan(0.25);
    expect(Math.abs(dualMono[len - 100])).toBeGreaterThan(0.25);
  });

  it('normalizes genuinely quiet recordings safely while leaving healthy speech untouched, and removes 50Hz hum without harming speech', () => {
    const rate = 16000;
    const quiet = new Float32Array(rate * 2);
    const healthy = new Float32Array(rate * 2);
    for (let i = 0; i < quiet.length; i++) {
      const tone = Math.sin((2 * Math.PI * 350 * i) / rate);
      quiet[i] = 0.015 * tone; // ~ -36.5 dBFS (too quiet)
      healthy[i] = 0.2 * tone; // ~ -14 dBFS (already healthy)
    }

    const quietRes = normalizeQuietSpeechConservatively(quiet, rate);
    expect(quietRes.appliedGainDb).toBeGreaterThan(6);
    expect(quietRes.appliedGainDb).toBeLessThanOrEqual(12.1);

    const healthyRes = normalizeQuietSpeechConservatively(healthy, rate);
    expect(healthyRes.appliedGainDb).toBe(0);
    expect(healthyRes.output).toBe(healthy); // Exact same buffer reference — zero unnecessary mutation!

    // 50 Hz mains hum + 1200 Hz speech formant
    const humPlusSpeech = new Float32Array(rate);
    for (let i = 0; i < rate; i++) {
      humPlusSpeech[i] =
        0.3 * Math.sin((2 * Math.PI * 45 * i) / rate) +
        0.3 * Math.sin((2 * Math.PI * 1200 * i) / rate);
    }
    const filtered = applyGentleHumHighPass80Hz(humPlusSpeech, rate);
    // Measure steady-state second half: 45 Hz hum attenuated while 1200 Hz speech preserved
    let origSq = 0;
    let filtSq = 0;
    for (let i = rate / 2; i < rate; i++) {
      origSq += humPlusSpeech[i] * humPlusSpeech[i];
      filtSq += filtered[i] * filtered[i];
    }
    expect(filtSq).toBeLessThan(origSq * 0.78);
    expect(filtSq).toBeGreaterThan(origSq * 0.45);
  });

  it('compacts only long dead-air silences (>=2.5s) and maps compacted timestamps back to exact original positions', () => {
    const rate = 16000;
    // 20s recording: [0..4s speech], [4s..14s = 10s dead air], [14s..20s speech]
    const total = 20 * rate;
    const rec = new Float32Array(total);
    for (let i = 0; i < 4 * rate; i++) {
      rec[i] = 0.25 * Math.sin((2 * Math.PI * 260 * i) / rate);
    }
    for (let i = 14 * rate; i < 20 * rate; i++) {
      rec[i] = 0.25 * Math.sin((2 * Math.PI * 320 * i) / rate);
    }

    const compacted = compactLongSilencesWithMap(rec, rate);
    expect(compacted.removedSeconds).toBeGreaterThan(7.5);
    expect(compacted.samples.length).toBeLessThan(rec.length);

    // Speech at t=2.0s in original is still at t=2.0s
    expect(mapCompactedTimeToOriginal(2.0, compacted.anchors)).toBeCloseTo(2.0, 2);

    // Speech that originally occurred at t=16.0s (2s after the 14s silence end)
    // is at (16.0 - removedSeconds) in compacted audio -> must map back to 16.0s!
    const compactedPosFor16s = 16.0 - compacted.removedSeconds;
    expect(mapCompactedTimeToOriginal(compactedPosFor16s, compacted.anchors)).toBeCloseTo(
      16.0,
      1
    );
  });
});

describe('Phase D & E: Tier size limits, 10s minimum billing, chunking, Bidi, exports & security', () => {
  it('respects 25 MB Free vs 100 MB Developer limits and Groq 10s minimum billing per request', () => {
    expect(GROQ_FREE_TIER_LIMIT_MB).toBe(25);
    expect(GROQ_DEV_TIER_LIMIT_MB).toBe(100);
    expect(GROQ_MIN_BILLED_SECONDS).toBe(10);

    // A 20 MiB M4A lecture (even if 45 minutes long!) uploads directly in 1 single request on Free tier
    expect(
      canSendAudioFileDirectlyToGroq(
        { name: 'Drug design Sec 3.m4a', size: 20_757_682, type: 'audio/mp4' },
        'free'
      )
    ).toBe(true);

    // A 40 MiB WAV exceeds 25 MB Free tier, but fits directly in 1 request on 100 MB Developer tier
    expect(
      canSendAudioFileDirectlyToGroq(
        { name: 'Lecture40MB.wav', size: 40 * 1024 * 1024, type: 'audio/wav' },
        'free'
      )
    ).toBe(false);
    expect(
      canSendAudioFileDirectlyToGroq(
        { name: 'Lecture40MB.wav', size: 40 * 1024 * 1024, type: 'audio/wav' },
        'developer'
      )
    ).toBe(true);
    expect(getSafeDirectUploadBytes('developer')).toBeGreaterThan(getSafeDirectUploadBytes('free'));

    // Billing check: splitting 12s into four 3s micro-requests bills 40s instead of 12s!
    expect(calculateGroqBilledSeconds([3, 3, 3, 3])).toBe(40);
    expect(calculateGroqBilledSeconds([12])).toBe(12);

    // Chunker absorbs a 12-second tail into a 600s window rather than emitting a tiny extra request
    const samples612s = new Float32Array(612 * 1000).fill(0.1); // at mock 1kHz for fast test
    const windows = splitAudioIntoWindows(
      samples612s,
      1000,
      GROQ_FLAC_CHUNK_MAX_SECONDS,
      GROQ_FLAC_CHUNK_MIN_SEARCH_SECONDS,
      CHUNK_OVERLAP_SECONDS
    );
    expect(windows.length).toBe(1);
    expect(windows[0].end).toBe(612 * 1000);
  });

  it('merges overlapping chunks cleanly with timeline anchors, zero duplicate words, and idempotent retries', () => {
    const reference =
      'في المحاضرة دي هنتكلم عن Machine Learning والفرق الأساسي بين Supervised Learning و Unsupervised Learning في تحليل البيانات الطبية.';

    const chunk0Segs = [
      {
        start: 0,
        end: 8.4,
        text: 'في المحاضرة دي هنتكلم عن Machine Learning والفرق الأساسي بين Supervised Learning',
        avgLogprob: -0.19,
        noSpeechProb: 0.02,
      },
    ];
    const chunk1Segs = [
      {
        start: 0.2,
        end: 6.5,
        text: 'بين Supervised Learning و Unsupervised Learning في تحليل البيانات الطبية.',
        avgLogprob: -0.21,
        noSpeechProb: 0.03,
      },
    ];

    let merged = mergeChunkSegmentsWithOverlap({
      existingSegments: [],
      incomingSegments: chunk0Segs,
      chunkIndex: 0,
      chunkStartSec: 0,
      logicalStartSec: 0,
    });
    merged = mergeChunkSegmentsWithOverlap({
      existingSegments: merged,
      incomingSegments: chunk1Segs,
      chunkIndex: 1,
      chunkStartSec: 6.9,
      logicalStartSec: 8.4,
    });

    // Idempotent retry on chunk 1
    const afterRetry = mergeChunkSegmentsWithOverlap({
      existingSegments: merged,
      incomingSegments: chunk1Segs,
      chunkIndex: 1,
      chunkStartSec: 6.9,
      logicalStartSec: 8.4,
    });
    expect(afterRetry.length).toBe(2);

    const fullText = buildTranscriptFromSegments(afterRetry);
    const metrics = evaluateTranscriptAgainstReference(fullText, reference);
    expect(metrics.wordErrorRate).toBe(0);
    expect(metrics.characterErrorRate).toBe(0);
    expect(metrics.arabicWordAccuracy).toBe(1);
    expect(metrics.englishTermAccuracy).toBe(1);
    expect(metrics.missingWordCount).toBe(0);
    expect(metrics.duplicatedWordCount).toBe(0);

    expect(
      mergeChunkTextWithoutDuplicates(chunk0Segs[0].text, chunk1Segs[0].text)
    ).toBe(reference);
  });

  it('preserves Bidi rendering, 6 export formats, secret redaction, resampling, history & routing', async () => {
    expect(Object.keys(TRANSLATIONS.ar)).toEqual(Object.keys(TRANSLATIONS.en));

    const resampled = resampleLinearMono(
      {
        sampleRate: 48000,
        length: 4800,
        numberOfChannels: 1,
        getChannelData: () => new Float32Array(4800).fill(0.25),
      },
      TARGET_SAMPLE_RATE
    );
    expect(resampled.length).toBe(1600);

    const mixed =
      'جرعة الدواء 100mg/dL بتشتغل على 3D Receptor بتعقيد O(n log n) في بيئة .NET الحديثة.';
    expect(detectTextDirection(mixed)).toBe('rtl');
    const ltrRuns = segmentBidiRuns(mixed)
      .filter((r) => r.dir === 'ltr')
      .map((r) => r.text);
    expect(ltrRuns).toContain('100mg/dL');
    expect(ltrRuns).toContain('O(n log n)');
    expect(ltrRuns).toContain('.NET');

    const paras = splitIntoReadableParagraphs(
      Array.from(
        { length: 16 },
        (_, i) => `هذه جملة رقم ${i + 1} تشرح مفهوم Neural Networks بالتفصيل الممل.`
      ).join(' ')
    );
    expect(paras.length).toBeGreaterThan(1);
    expect(countWords(paras.join(' '))).toBeGreaterThan(50);

    const sampleSegs = [{ id: 's1', startSec: 12.5, endSec: 25, text: mixed }];
    expect(buildTxtContent({ title: 'محاضرة', transcript: mixed, uiLanguage: 'ar' })).toContain(
      '100mg/dL'
    );
    expect(
      buildMarkdownContent({
        title: 'محاضرة',
        transcript: mixed,
        segments: sampleSegs,
        includeTimestamps: true,
        uiLanguage: 'ar',
      })
    ).toContain('`00:13`');
    expect(buildSrtContent(sampleSegs)).toContain('00:00:12,500 --> 00:00:25,000');
    expect(buildVttContent(sampleSegs).startsWith('WEBVTT')).toBe(true);
    const docx = buildDocxBlob({
      title: 'محاضرة',
      transcript: mixed,
      segments: sampleSegs,
      includeTimestamps: true,
      uiLanguage: 'ar',
    });
    expect(new Uint8Array(await docx.arrayBuffer())[0]).toBe(0x50);

    // Secret scrubbing
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const dynamicKey = ['gsk', '_secretExampleToken987654321'].join('');
    expect(redactSecrets(`Bearer ${dynamicKey}`)).not.toContain(dynamicKey);
    const mapped401 = mapToArabicError(
      new GroqApiError({ message: `Invalid ${dynamicKey}`, status: 401 }),
      { stage: 'groq', uiLanguage: 'en' }
    );
    expect(mapped401.code).toBe('GROQ_MISSING_OR_INVALID_KEY');
    expect(mapped401.technicalDetails).not.toContain(dynamicKey);
    expect(detectErrorCode(new AudioProcessError('DECODE_FAILED', 'bad'))).toBe(
      'AUDIO_DECODE_FAILED'
    );
    expect(parseRetryAfterSeconds(null, 'try again in 22s')).toBe(22);
    spy.mockRestore();

    // History, routing, Safari check & formatting
    const renamed = renameTranscriptSession(
      [
        {
          id: 's1',
          title: 'Old',
          fileName: 'a.m4a',
          fileFormat: 'M4A',
          fileSizeBytes: 100,
          durationSeconds: 60,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
          status: 'completed',
          modelUsed: 'whisper-large-v3-turbo',
          audioLanguage: 'auto',
          transcript: 'نص',
          segments: [],
          wordCount: 1,
        },
      ],
      's1',
      'New Lecture'
    );
    const imported = importHistoryBackupJson(buildHistoryBackupJson(renamed), []);
    expect(imported.sessions[0].title).toBe('New Lecture');
    expect(resolveRouteFromLocation('/about', '/')).toBe('about');
    expect(buildPathForRoute('history', '/')).toBe('/history');
    expect(computeWaveformPeaks(new Float32Array(800).fill(0.2), 8).length).toBe(8);
    expect(isSupportedAudioFile({ name: 'a.flac', type: 'audio/flac' })).toBe(true);
    expect(detectFileFormatLabel({ name: 'a.mp3', type: 'audio/mpeg' })).toBe('MP3');
    expect(isSilentChunk(new Float32Array(800).fill(0))).toBe(true);
    expect(
      isIosMobileSafariBrowser(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) Version/17.4 Mobile/15E148 Safari/604.1',
        'iPhone',
        5
      )
    ).toBe(true);
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    };
    markWelcomeModalSeen(mockStorage);
    expect(hasSeenWelcomeModal(mockStorage)).toBe(true);
    expect(store.get(WELCOME_SEEN_STORAGE_KEY)).toBe('1');
    expect(maskGroqApiKey('demo_token_placeholder_fXYZ')).toBe('demo••••••••••••fXYZ');
    expect(formatBytesAr(1024)).toBe('1 ك.ب');
    expect(formatDurationClock(65)).toBe('01:05');
    expect(formatWordCount(3, 'en')).toBe('3 words');
    expect(siteConfig.authorName).toBe('DdxAhmed');
  });
});
