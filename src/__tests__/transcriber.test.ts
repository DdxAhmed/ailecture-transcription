import { describe, expect, it, vi } from 'vitest';
import {
  AudioProcessError,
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
import { detectErrorCode, mapToArabicError } from '../lib/errors';
import { buildDocxBlob, buildTxtContent } from '../lib/export';
import {
  GROQ_TRANSCRIPTIONS_ENDPOINT,
  GROQ_WHISPER_MODEL,
  GroqApiError,
  parseRetryAfterSeconds,
} from '../lib/groq';
import { maskGroqApiKey } from '../lib/groqKeyStorage';
import {
  hasSeenWelcomeModal,
  markWelcomeModalSeen,
  WELCOME_SEEN_STORAGE_KEY,
} from '../lib/welcomeStorage';
import { LANGUAGE_OPTIONS, MODEL_OPTIONS } from '../hooks/useTranscriber';
import { TRANSLATIONS } from '../i18n/translations';
import {
  countWords,
  formatBytesAr,
  formatDurationClock,
  formatMegabytesPairAr,
  formatSpeedAr,
  formatWordCount,
} from '../lib/format';
import { siteConfig } from '../config/site';

describe('Audio decoding, WAV encoding (<25 MB), waveform peaks, and chunking', () => {
  it('downmixes stereo channels accurately to mono', () => {
    const ch0 = new Float32Array([0.8, -0.4, 0.2]);
    const ch1 = new Float32Array([0.2, -0.6, 0.6]);
    const mono = mixBufferToMono({
      numberOfChannels: 2,
      length: 3,
      getChannelData: (c) => (c === 0 ? ch0 : ch1),
    });
    expect(mono[0]).toBeCloseTo(0.5, 5);
    expect(mono[1]).toBeCloseTo(-0.5, 5);
    expect(mono[2]).toBeCloseTo(0.4, 5);
  });

  it('resamples 48 kHz stereo audio to 16 kHz mono Float32 accurately', () => {
    const srcRate = 48000;
    const len = srcRate;
    const ch0 = new Float32Array(len);
    const ch1 = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const wave = Math.sin(2 * Math.PI * 440 * (i / srcRate));
      ch0[i] = wave * 0.7;
      ch1[i] = wave * 0.3;
    }
    const resampled = resampleLinearMono(
      {
        sampleRate: srcRate,
        length: len,
        numberOfChannels: 2,
        getChannelData: (c) => (c === 0 ? ch0 : ch1),
      },
      TARGET_SAMPLE_RATE
    );
    expect(resampled.length).toBe(16000);
    let peak = 0;
    for (let i = 0; i < resampled.length; i++) {
      peak = Math.max(peak, Math.abs(resampled[i]));
    }
    expect(peak).toBeCloseTo(0.5, 1);
  });

  it('encodes valid 16-bit 16 kHz mono RIFF WAVE blobs safely under 25 MB for 10-minute chunks', async () => {
    const samples = new Float32Array([0, 0.5, -0.5, 1.2, -1.2]);
    const blob = encodeWav16BitMono(samples, 16000);
    expect(blob.type).toBe('audio/wav');
    expect(blob.size).toBe(44 + samples.length * 2);

    const buf = await blob.arrayBuffer();
    const view = new DataView(buf);
    const riff = String.fromCharCode(
      view.getUint8(0),
      view.getUint8(1),
      view.getUint8(2),
      view.getUint8(3)
    );
    expect(riff).toBe('RIFF');
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint16(34, true)).toBe(16);

    const tenMinWavBytes = estimateWavByteLength(GROQ_WINDOW_MAX_SECONDS * TARGET_SAMPLE_RATE);
    expect(tenMinWavBytes).toBe(19_200_044);
    expect(tenMinWavBytes).toBeLessThan(25 * 1024 * 1024);
  });

  it('splits a 25-minute lecture into ~10-minute pause-aligned Groq chunks without gaps', () => {
    const totalSamples = 1500 * TARGET_SAMPLE_RATE;
    const samples = new Float32Array(totalSamples).fill(0.1);
    for (let i = 585 * TARGET_SAMPLE_RATE; i < 586 * TARGET_SAMPLE_RATE; i++) {
      samples[i] = 0;
    }
    const windows = splitAudioIntoWindows(
      samples,
      TARGET_SAMPLE_RATE,
      GROQ_WINDOW_MAX_SECONDS,
      GROQ_WINDOW_MIN_SEARCH_SECONDS
    );
    expect(windows.length).toBe(3);
    expect(windows[0].end / TARGET_SAMPLE_RATE).toBeGreaterThanOrEqual(585);
    expect(windows[2].end).toBe(totalSamples);
  });

  it('computes normalized waveform peaks and validates supported audio formats', () => {
    const samples = new Float32Array(16000);
    for (let i = 0; i < samples.length; i++) {
      samples[i] = Math.sin(i * 0.05) * (i / samples.length);
    }
    const peaks = computeWaveformPeaks(samples, 32);
    expect(peaks.length).toBe(32);
    expect(Math.max(...peaks)).toBeCloseTo(1, 2);
    expect(Math.min(...peaks)).toBeGreaterThanOrEqual(0.08);

    expect(isSupportedAudioFile({ name: 'lecture.m4a', type: 'audio/x-m4a' })).toBe(true);
    expect(isSupportedAudioFile({ name: 'lecture.flac', type: 'audio/flac' })).toBe(true);
    expect(isSupportedAudioFile({ name: 'slides.pdf', type: 'application/pdf' })).toBe(false);
    expect(detectFileFormatLabel({ name: 'lec01.wav', type: 'audio/wav' })).toBe('WAV');
    expect(isSilentChunk(new Float32Array(16000).fill(0))).toBe(true);
  });
});

describe('Mixed Arabic + English bidirectional text engine & exports (TXT / DOCX)', () => {
  it('detects base direction and isolates English technical phrases inside Arabic sentences', () => {
    const mixed =
      'النهارده هنتكلم عن Machine Learning والفرق بين Supervised Learning وUnsupervised Learning.';
    expect(detectTextDirection(mixed)).toBe('rtl');

    const runs = segmentBidiRuns(mixed);
    const ltrRuns = runs.filter((r) => r.dir === 'ltr').map((r) => r.text);
    expect(ltrRuns).toContain('Machine Learning');
    expect(ltrRuns).toContain('Supervised Learning');
    expect(ltrRuns).toContain('Unsupervised Learning');

    const pureEnglish =
      'Today we will discuss Machine Learning and the difference between Supervised Learning and Unsupervised Learning.';
    expect(detectTextDirection(pureEnglish)).toBe('ltr');
  });

  it('formats long single-block transcripts into readable paragraphs without losing words', () => {
    const sentences = Array.from(
      { length: 12 },
      (_, i) => `هذه جملة رقم ${i + 1} تشرح مفهوم Neural Networks بوضوح.`
    ).join(' ');
    const paragraphs = splitIntoReadableParagraphs(sentences);
    expect(paragraphs.length).toBeGreaterThan(1);
    expect(countWords(paragraphs.join(' '))).toBe(countWords(sentences));
  });

  it('builds valid TXT and OOXML .docx archives preserving Arabic + English content', async () => {
    const sample =
      'النهارده هنتكلم عن Machine Learning والفرق بين Supervised Learning وUnsupervised Learning.';
    const txt = buildTxtContent({
      title: 'محاضرة الذكاء الاصطناعي',
      transcript: sample,
      uiLanguage: 'ar',
    });
    expect(txt).toContain('Machine Learning');
    expect(txt).toContain('النهارده هنتكلم');

    const docx = buildDocxBlob({
      title: 'محاضرة الذكاء الاصطناعي',
      transcript: sample,
      segments: [{ id: 's1', startSec: 12, endSec: 25, text: sample }],
      includeTimestamps: true,
      uiLanguage: 'ar',
    });
    expect(docx.type).toBe(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    const bytes = new Uint8Array(await docx.arrayBuffer());
    // ZIP magic bytes: PK\x03\x04
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    expect(bytes[2]).toBe(0x03);
    expect(bytes[3]).toBe(0x04);
    const decoded = new TextDecoder().decode(bytes);
    expect(decoded).toContain('word/document.xml');
    expect(decoded).toContain('<w:bidi/>');
    expect(decoded).toContain('Machine Learning');
  });
});

describe('Groq API, Retry-After, bilingual errors, i18n parity, and defaults', () => {
  it('keeps Arabic default audio language, Groq default model, and whisper-small offline default', () => {
    expect(GROQ_TRANSCRIPTIONS_ENDPOINT).toBe(
      'https://api.groq.com/openai/v1/audio/transcriptions'
    );
    expect(GROQ_WHISPER_MODEL).toBe('whisper-large-v3-turbo');
    expect(LANGUAGE_OPTIONS[0].id).toBe('ar');
    expect(MODEL_OPTIONS[0].id).toBe('onnx-community/whisper-small');
    expect(MODEL_OPTIONS.find((m) => m.id.endsWith('whisper-tiny'))?.poorForArabic).toBe(true);
    expect(Object.keys(TRANSLATIONS.ar)).toEqual(Object.keys(TRANSLATIONS.en));
  });

  it('parses Retry-After header and Groq 429 JSON error wait times accurately', () => {
    expect(parseRetryAfterSeconds('18', '')).toBe(18);
    expect(parseRetryAfterSeconds('7.2', '')).toBe(8);
    expect(
      parseRetryAfterSeconds(
        null,
        '{"error":{"message":"Rate limit reached. Please try again in 1m14.2s."}}'
      )
    ).toBe(75);
    expect(parseRetryAfterSeconds(null, '')).toBe(15);
  });

  it('maps Groq and offline errors in both Arabic and English', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const err401Ar = mapToArabicError(
      new GroqApiError({ message: 'Invalid API Key', status: 401 }),
      { engine: 'groq', stage: 'groq', uiLanguage: 'ar' }
    );
    expect(err401Ar.code).toBe('GROQ_MISSING_OR_INVALID_KEY');
    expect(err401Ar.suggestOpenSettings).toBe(true);

    const err401En = mapToArabicError(
      new GroqApiError({ message: 'Invalid API Key', status: 401 }),
      { engine: 'groq', stage: 'groq', uiLanguage: 'en' }
    );
    expect(err401En.title).toContain('Groq API key');

    const errCors = mapToArabicError(
      new GroqApiError({ message: 'XHR status 0', status: 0, isZeroStatusNetworkOrCors: true }),
      { engine: 'groq', stage: 'groq', uiLanguage: 'en' }
    );
    expect(errCors.suggestOfflineFallback).toBe(true);

    expect(
      detectErrorCode(new AudioProcessError('DECODE_FAILED', 'bad codec'), {
        stage: 'decoding-audio',
      })
    ).toBe('AUDIO_DECODE_FAILED');

    expect(
      detectErrorCode(new RangeError('Out of memory'), {
        stage: 'transcribing',
      })
    ).toBe('OUT_OF_MEMORY');

    spy.mockRestore();
  });

  it('masks keys and preserves formatters and DdxAhmed social config', () => {
    expect(maskGroqApiKey('demo_token_placeholder_fXYZ')).toBe('demo••••••••••••fXYZ');
    expect(formatBytesAr(512 * 1024)).toBe('512 ك.ب');
    expect(formatMegabytesPairAr(40 * 1024 * 1024, 80 * 1024 * 1024)).toBe('40.0 من 80.0 م.ب');
    expect(formatSpeedAr(2.5 * 1024 * 1024)).toBe('2.5 م.ب/ث');
    expect(formatDurationClock(3661)).toBe('01:01:01');
    expect(formatWordCount(4, 'en')).toBe('4 words');
    expect(siteConfig.authorName).toBe('DdxAhmed');
    const activeSocials = siteConfig.socials.filter((s) => s.url.trim().length > 0);
    expect(activeSocials.map((s) => s.icon)).toEqual([
      'facebook',
      'instagram',
      'linkedin',
      'tiktok',
      'youtube',
    ]);
  });

  it('persists first-visit welcome modal seen state and exposes required bilingual branding strings', () => {
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    };

    // First visit -> modal should display
    expect(hasSeenWelcomeModal(mockStorage)).toBe(false);
    // Dismissing persists flag -> subsequent visits do NOT show modal
    markWelcomeModalSeen(mockStorage);
    expect(store.get(WELCOME_SEEN_STORAGE_KEY)).toBe('1');
    expect(hasSeenWelcomeModal(mockStorage)).toBe(true);
    // Clearing browser storage resets first-visit state
    store.clear();
    expect(hasSeenWelcomeModal(mockStorage)).toBe(false);

    // Bilingual branding copy check
    expect(TRANSLATIONS.ar.welcomeModal.heading).toBe('تم تطوير هذا التطبيق بواسطة أحمد');
    expect(TRANSLATIONS.ar.welcomeModal.followHeading).toBe('تابعني على منصات التواصل');
    expect(TRANSLATIONS.ar.welcomeModal.getStartedBtn).toBe('ابدأ الاستخدام');
    expect(TRANSLATIONS.en.welcomeModal.heading).toBe('Developed by Ahmed');
    expect(TRANSLATIONS.en.welcomeModal.followHeading).toBe('Follow me on social media');
    expect(TRANSLATIONS.en.welcomeModal.getStartedBtn).toBe('Get Started');
    expect(TRANSLATIONS.en.footer.developedWithLove).toBe('Developed with ❤️ by Ahmed');
  });
});
