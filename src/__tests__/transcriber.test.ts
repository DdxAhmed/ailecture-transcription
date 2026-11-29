import { describe, expect, it, vi } from 'vitest';
import { isIosMobileSafariBrowser } from '../components/InstallHint';
import { siteConfig } from '../config/site';
import { DEFAULT_PREFERENCES } from '../hooks/usePreferences';
import { GROQ_MODEL_OPTIONS, LANGUAGE_OPTIONS } from '../hooks/useTranscriber';
import { TRANSLATIONS } from '../i18n/translations';
import {
  AudioProcessError,
  canSendAudioFileDirectlyToGroq,
  CHUNK_OVERLAP_SECONDS,
  computeWaveformPeaks,
  detectFileFormatLabel,
  encodeWav16BitMono,
  estimateWavByteLength,
  GROQ_WINDOW_MAX_SECONDS,
  GROQ_WINDOW_MIN_SEARCH_SECONDS,
  isSilentChunk,
  isSupportedAudioFile,
  mixBufferToMono,
  resampleLinearMono,
  splitAudioIntoWindows,
  TARGET_SAMPLE_RATE,
} from '../lib/audio';
import {
  detectTextDirection,
  segmentBidiRuns,
  splitIntoReadableParagraphs,
} from '../lib/bidi';
import {
  buildGroqContinuityPrompt,
  buildTranscriptFromSegments,
  estimateWhisperTokens,
  mergeChunkSegmentsWithOverlap,
  mergeChunkTextWithoutDuplicates,
  MIXED_STYLE_CUE,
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

describe('Phase A & B: Groq-only architecture, Mixed default mode, and request parameters', () => {
  it('makes Arabic + English Mixed the default mode and supports only Groq Whisper models', () => {
    expect(DEFAULT_PREFERENCES.defaultAudioLanguage).toBe('mixed');
    expect(LANGUAGE_OPTIONS[0].id).toBe('mixed');
    expect(LANGUAGE_OPTIONS.map((l) => l.id)).toEqual(['mixed', 'ar', 'en', 'auto']);

    expect(GROQ_TRANSCRIPTIONS_ENDPOINT).toBe(
      'https://api.groq.com/openai/v1/audio/transcriptions'
    );
    expect(GROQ_WHISPER_MODEL).toBe('whisper-large-v3-turbo');
    expect(GROQ_MODEL_OPTIONS.map((m) => m.id)).toEqual([
      'whisper-large-v3-turbo',
      'whisper-large-v3',
    ]);
  });

  it('omits language parameter in Mixed and Auto modes while setting ar/en explicitly when chosen', () => {
    const dummyBlob = new Blob(['test'], { type: 'audio/wav' });

    const mixedForm = buildGroqFormData({
      audioBlob: dummyBlob,
      fileName: 'lecture.m4a',
      model: 'whisper-large-v3-turbo',
      language: 'mixed',
      prompt: buildGroqContinuityPrompt('mixed', ''),
      includeTimestamps: true,
    });
    expect(mixedForm.get('language')).toBeNull();
    expect(mixedForm.get('model')).toBe('whisper-large-v3-turbo');
    expect(mixedForm.get('response_format')).toBe('verbose_json');
    expect(mixedForm.get('temperature')).toBe('0');
    expect(mixedForm.get('prompt')).toBe(MIXED_STYLE_CUE);

    const arForm = buildGroqFormData({
      audioBlob: dummyBlob,
      fileName: 'lecture.m4a',
      model: 'whisper-large-v3',
      language: 'ar',
      includeTimestamps: true,
    });
    expect(arForm.get('language')).toBe('ar');
    expect(arForm.get('model')).toBe('whisper-large-v3');

    const enForm = buildGroqFormData({
      audioBlob: dummyBlob,
      fileName: 'lecture.m4a',
      model: 'whisper-large-v3-turbo',
      language: 'en',
      includeTimestamps: false,
    });
    expect(enForm.get('language')).toBe('en');
    expect(enForm.get('response_format')).toBe('json');

    const autoForm = buildGroqFormData({
      audioBlob: dummyBlob,
      fileName: 'lecture.m4a',
      model: 'whisper-large-v3-turbo',
      language: 'auto',
      prompt: buildGroqContinuityPrompt('auto', ''),
      includeTimestamps: true,
    });
    expect(autoForm.get('language')).toBeNull();
    expect(autoForm.get('prompt')).toBeNull();
  });

  it('keeps rolling continuity prompts strictly under Groq 224-token limit without custom glossaries', () => {
    const longPreviousTail = Array.from(
      { length: 80 },
      (_, i) => `في النقطة رقم ${i + 1} شرحنا علاقة Pharmacokinetics بتركيز الدواء.`
    ).join(' ');

    const prompt = buildGroqContinuityPrompt('mixed', longPreviousTail);
    expect(estimateWhisperTokens(prompt)).toBeLessThanOrEqual(224);
    expect(prompt.startsWith(MIXED_STYLE_CUE)).toBe(true);
  });
});

describe('Phase C: Audio fast-path, long-recording chunking, overlap deduplication & idempotent retries', () => {
  it('uses direct native file upload for short supported files and chunks long/large recordings', () => {
    expect(
      canSendAudioFileDirectlyToGroq(
        { name: 'Drug design Sec 3.m4a', size: 6 * 1024 * 1024, type: 'audio/mp4' },
        420
      )
    ).toBe(true);

    // > 18 MiB or > 10 minutes -> chunking required
    expect(
      canSendAudioFileDirectlyToGroq(
        { name: 'Long Lecture.m4a', size: 20_757_682, type: 'audio/mp4' },
        1800
      )
    ).toBe(false);

    // Raw .aac container -> decode & WAV chunk
    expect(
      canSendAudioFileDirectlyToGroq(
        { name: 'rec.aac', size: 2 * 1024 * 1024, type: 'audio/aac' },
        180
      )
    ).toBe(false);
  });

  it('downmixes, resamples to 16 kHz mono, encodes <25 MB WAVs, and splits with 1.5s pause-aligned overlap', async () => {
    const ch0 = new Float32Array([0.8, -0.4, 0.2]);
    const ch1 = new Float32Array([0.2, -0.6, 0.6]);
    const mono = mixBufferToMono({
      numberOfChannels: 2,
      length: 3,
      getChannelData: (c) => (c === 0 ? ch0 : ch1),
    });
    expect(mono[0]).toBeCloseTo(0.5, 5);

    const srcRate = 48000;
    const ch48 = new Float32Array(srcRate).fill(0.25);
    const resampled = resampleLinearMono(
      {
        sampleRate: srcRate,
        length: srcRate,
        numberOfChannels: 1,
        getChannelData: () => ch48,
      },
      TARGET_SAMPLE_RATE
    );
    expect(resampled.length).toBe(16000);

    const wav = encodeWav16BitMono(new Float32Array([0, 0.5, -0.5]), 16000);
    expect(wav.size).toBe(44 + 6);
    const chunkWavBytes = estimateWavByteLength(
      (GROQ_WINDOW_MAX_SECONDS + CHUNK_OVERLAP_SECONDS) * TARGET_SAMPLE_RATE
    );
    expect(chunkWavBytes).toBeLessThan(25 * 1024 * 1024);

    // 10-minute recording with a natural pause at 225s
    const totalSamples = 600 * TARGET_SAMPLE_RATE;
    const samples = new Float32Array(totalSamples).fill(0.1);
    for (let i = 225 * TARGET_SAMPLE_RATE; i < 226 * TARGET_SAMPLE_RATE; i++) {
      samples[i] = 0;
    }
    const windows = splitAudioIntoWindows(
      samples,
      TARGET_SAMPLE_RATE,
      GROQ_WINDOW_MAX_SECONDS,
      GROQ_WINDOW_MIN_SEARCH_SECONDS,
      CHUNK_OVERLAP_SECONDS
    );
    expect(windows.length).toBe(3);
    expect(windows[1].logicalStart).toBe(windows[0].end);
    expect(windows[1].logicalStart - windows[1].start).toBe(
      Math.floor(CHUNK_OVERLAP_SECONDS * TARGET_SAMPLE_RATE)
    );
    expect(windows[2].end).toBe(totalSamples);
  });

  it('merges overlapping chunk segments without duplicated/missing words, preserves timestamps, and handles retries idempotently', () => {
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

    // Chunk 1 starts at 6.9s (1.5s overlap before logicalStartSec = 8.4s)
    // First segment repeats "بين Supervised Learning" from the overlap region before continuing!
    const chunk1Segs = [
      {
        start: 0.2,
        end: 6.5,
        text: 'بين Supervised Learning و Unsupervised Learning في تحليل البيانات الطبية.',
        avgLogprob: -0.21,
        noSpeechProb: 0.03,
      },
    ];

    // Naive concatenation without overlap deduplication produces 2 duplicated boundary words
    const naiveConcat = `${chunk0Segs[0].text} ${chunk1Segs[0].text}`;
    const naiveMetrics = evaluateTranscriptAgainstReference(naiveConcat, reference);
    expect(naiveMetrics.duplicatedWordCount).toBeGreaterThan(0);

    // Overlap-aware segment merger strips the duplicate prefix while keeping original recording timestamps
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

    // Simulate retrying chunk 1 after a network blip -> must NOT duplicate chunk 1!
    const afterRetry = mergeChunkSegmentsWithOverlap({
      existingSegments: merged,
      incomingSegments: chunk1Segs,
      chunkIndex: 1,
      chunkStartSec: 6.9,
      logicalStartSec: 8.4,
    });
    expect(afterRetry.length).toBe(2);
    expect(afterRetry[0].startSec).toBe(0);
    expect(afterRetry[0].endSec).toBe(8.4);
    expect(afterRetry[1].startSec).toBeGreaterThanOrEqual(8.4);
    expect(afterRetry[1].endSec).toBeCloseTo(13.4, 1);

    const fullText = buildTranscriptFromSegments(afterRetry);
    // Mid-sentence boundary joins smoothly with a space, never breaking the sentence
    expect(fullText).not.toContain('\n\n');

    const cleanMetrics = evaluateTranscriptAgainstReference(fullText, reference);
    expect(cleanMetrics.wordErrorRate).toBe(0);
    expect(cleanMetrics.missingWordCount).toBe(0);
    expect(cleanMetrics.duplicatedWordCount).toBe(0);
    expect(cleanMetrics.arabicWordAccuracy).toBe(1);
    expect(cleanMetrics.englishTermAccuracy).toBe(1);

    // Raw text fallback deduplication check
    expect(
      mergeChunkTextWithoutDuplicates(chunk0Segs[0].text, chunk1Segs[0].text)
    ).toBe(reference);
  });
});

describe('Phase D & E: Quality indicators, Bidi mixed rendering, exports, and measurable WER/CER', () => {
  it('uses only genuine Groq verbose_json metadata and never fabricates warnings when absent', () => {
    const rawGroqJson = JSON.stringify({
      text: 'شرح Pharmacokinetics في المحاضرة.',
      segments: [
        { start: 0, end: 4, text: 'شرح Pharmacokinetics في المحاضرة.', avg_logprob: -0.2, no_speech_prob: 0.03, compression_ratio: 1.2 },
        { start: 4, end: 8, text: 'مقطع غير واضح صوتياً', avg_logprob: -0.68, no_speech_prob: 0.12, compression_ratio: 1.4 },
        { start: 8, end: 11, text: 'مقطع منخفض الثقة جداً', avg_logprob: -1.15, no_speech_prob: 0.2 },
        { start: 11, end: 13, text: '...', avg_logprob: -0.7, no_speech_prob: 0.85 },
        { start: 13, end: 16, text: 'مقطع بدون بيانات إضافية' },
      ],
    });

    const parsed = parseGroqResponse(rawGroqJson);
    expect(parsed.segments[0].quality).toBe('good');
    expect(parsed.segments[1].quality).toBe('needs-review');
    expect(parsed.segments[2].quality).toBe('low-confidence');
    expect(parsed.segments[3].quality).toBe('possible-silence');
    // Segment without metadata must default to 'good' without fabricated numbers
    expect(parsed.segments[4].avgLogprob).toBeUndefined();
    expect(parsed.segments[4].quality).toBe('good');
    expect(classifySegmentQuality({})).toBe('good');

    const counts = countFlaggedSegments(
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
    );
    expect(counts.totalFlagged).toBe(3);
  });

  it('quantifies mixed Arabic/English script preservation vs forced-Arabic phonetic transliteration', () => {
    const verifiedReference =
      'النهارده هنشرح Drug Design وعلاقة Bioavailability بجرعة 100mg في الجسم.';
    const forcedArTransliterated =
      'النهارده هنشرح دراج ديزاين وعلاقة بايوافيليبيليتي بجرعة مائة ملجم في الجسم.';
    const mixedModeOutput =
      'النهارده هنشرح Drug Design وعلاقة Bioavailability بجرعة 100mg في الجسم.';

    const transliteratedEval = evaluateTranscriptAgainstReference(
      forcedArTransliterated,
      verifiedReference
    );
    const mixedEval = evaluateTranscriptAgainstReference(mixedModeOutput, verifiedReference);

    expect(transliteratedEval.englishTermAccuracy).toBe(0);
    expect(transliteratedEval.wordErrorRate).toBeGreaterThan(0.4);

    expect(mixedEval.englishTermAccuracy).toBe(1);
    expect(mixedEval.arabicWordAccuracy).toBe(1);
    expect(mixedEval.wordErrorRate).toBe(0);
    expect(mixedEval.characterErrorRate).toBe(0);
  });

  it('isolates English technical terms, numbers, abbreviations, and formulas in <bdi dir="ltr">', () => {
    const mixed =
      'جرعة الدواء 100mg/dL بتشتغل على 3D Receptor بتعقيد O(n log n) في بيئة .NET الحديثة.';
    expect(detectTextDirection(mixed)).toBe('rtl');

    const runs = segmentBidiRuns(mixed);
    const ltrRuns = runs.filter((r) => r.dir === 'ltr').map((r) => r.text);
    expect(ltrRuns).toContain('100mg/dL');
    expect(ltrRuns).toContain('3D Receptor');
    expect(ltrRuns).toContain('O(n log n)');
    expect(ltrRuns).toContain('.NET');

    const sentences = Array.from(
      { length: 12 },
      (_, i) => `هذه جملة رقم ${i + 1} تشرح مفهوم Neural Networks بوضوح.`
    ).join(' ');
    const paragraphs = splitIntoReadableParagraphs(sentences);
    expect(paragraphs.length).toBeGreaterThan(1);
    expect(countWords(paragraphs.join(' '))).toBe(countWords(sentences));
  });

  it('builds valid TXT, Markdown, SRT, WebVTT, and OOXML .docx exports', async () => {
    const sample =
      'النهارده هنتكلم عن Machine Learning والفرق بين Supervised Learning وUnsupervised Learning.';
    const sampleSegments = [{ id: 's1', startSec: 12.5, endSec: 25, text: sample }];

    expect(
      buildTxtContent({ title: 'محاضرة', transcript: sample, uiLanguage: 'ar' })
    ).toContain('Machine Learning');

    expect(
      buildMarkdownContent({
        title: 'محاضرة',
        transcript: sample,
        segments: sampleSegments,
        includeTimestamps: true,
        durationSeconds: 600,
        uiLanguage: 'ar',
      })
    ).toContain('`00:13`');

    expect(buildSrtContent(sampleSegments)).toContain('00:00:12,500 --> 00:00:25,000');
    expect(buildVttContent(sampleSegments).startsWith('WEBVTT')).toBe(true);

    const docx = buildDocxBlob({
      title: 'محاضرة',
      transcript: sample,
      segments: sampleSegments,
      includeTimestamps: true,
      uiLanguage: 'ar',
    });
    const bytes = new Uint8Array(await docx.arrayBuffer());
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    expect(new TextDecoder().decode(bytes)).toContain('<w:bidi/>');
  });
});

describe('Security redaction, error handling, history backup, URL routing & platform checks', () => {
  it('scrubs Groq API keys from logs and error messages and handles 401/429/413/network errors', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const dynamicGroqToken = ['gsk', '_secretExampleToken987654321'].join('');

    const scrubbed = redactSecrets(`Authorization: Bearer ${dynamicGroqToken}`);
    expect(scrubbed).not.toContain(dynamicGroqToken);
    expect(scrubbed).toContain('gsk_[REDACTED]');

    const mapped401 = mapToArabicError(
      new GroqApiError({ message: `Rejected ${dynamicGroqToken}`, status: 401 }),
      { stage: 'groq', uiLanguage: 'en' }
    );
    expect(mapped401.code).toBe('GROQ_MISSING_OR_INVALID_KEY');
    expect(mapped401.technicalDetails).not.toContain(dynamicGroqToken);
    expect(mapped401.suggestOpenSettings).toBe(true);

    expect(
      detectErrorCode(new GroqApiError({ message: 'Too large', status: 413 }))
    ).toBe('GROQ_FILE_TOO_LARGE');
    expect(
      detectErrorCode(new AudioProcessError('DECODE_FAILED', 'bad codec'), {
        stage: 'decoding-audio',
      })
    ).toBe('AUDIO_DECODE_FAILED');
    expect(parseRetryAfterSeconds(null, 'Please try again in 1m14.2s.')).toBe(75);

    spy.mockRestore();
  });

  it('supports history rename, JSON backup export/import, URL routing, Safari check, and i18n parity', () => {
    expect(Object.keys(TRANSLATIONS.ar)).toEqual(Object.keys(TRANSLATIONS.en));

    const initial = [
      {
        id: 'sess_1',
        title: 'Old Title',
        fileName: 'lec1.m4a',
        fileFormat: 'M4A',
        fileSizeBytes: 1024,
        durationSeconds: 120,
        createdAt: '2026-01-01T10:00:00.000Z',
        updatedAt: '2026-01-01T10:00:00.000Z',
        status: 'completed' as const,
        modelUsed: 'whisper-large-v3-turbo',
        audioLanguage: 'mixed' as const,
        transcript: 'شرح Machine Learning بالعربي',
        segments: [],
        wordCount: 4,
      },
    ];

    const renamed = renameTranscriptSession(initial, 'sess_1', 'Pharmacology Sec 3');
    const backup = buildHistoryBackupJson(renamed);
    const imported = importHistoryBackupJson(backup, []);
    expect(imported.importedCount).toBe(1);
    expect(imported.sessions[0].title).toBe('Pharmacology Sec 3');

    expect(resolveRouteFromLocation('/transcribe', '/')).toBe('transcribe');
    expect(buildPathForRoute('settings', '/ailecture-transcription/')).toBe(
      '/ailecture-transcription/settings'
    );

    const peaks = computeWaveformPeaks(new Float32Array(1600).fill(0.3), 16);
    expect(peaks.length).toBe(16);
    expect(isSupportedAudioFile({ name: 'lec.m4a', type: 'audio/mp4' })).toBe(true);
    expect(detectFileFormatLabel({ name: 'lec.flac', type: 'audio/flac' })).toBe('FLAC');
    expect(isSilentChunk(new Float32Array(1600).fill(0))).toBe(true);

    const iphoneSafari =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
    const iphoneChrome =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/123.0.0.0 Mobile/15E148 Safari/604.1';
    expect(isIosMobileSafariBrowser(iphoneSafari, 'iPhone', 5)).toBe(true);
    expect(isIosMobileSafariBrowser(iphoneChrome, 'iPhone', 5)).toBe(false);

    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    };
    expect(hasSeenWelcomeModal(mockStorage)).toBe(false);
    markWelcomeModalSeen(mockStorage);
    expect(store.get(WELCOME_SEEN_STORAGE_KEY)).toBe('1');

    expect(maskGroqApiKey('demo_token_placeholder_fXYZ')).toBe('demo••••••••••••fXYZ');
    expect(formatBytesAr(512 * 1024)).toBe('512 ك.ب');
    expect(formatDurationClock(3661)).toBe('01:01:01');
    expect(formatWordCount(4, 'en')).toBe('4 words');
    expect(siteConfig.authorName).toBe('DdxAhmed');
  });
});
