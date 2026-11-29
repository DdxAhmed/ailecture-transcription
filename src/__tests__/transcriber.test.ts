import { describe, expect, it, vi } from 'vitest';
import { isIosMobileSafariBrowser } from '../components/InstallHint';
import { siteConfig } from '../config/site';
import { LANGUAGE_OPTIONS, MODEL_OPTIONS } from '../hooks/useTranscriber';
import { TRANSLATIONS } from '../i18n/translations';
import {
  AudioProcessError,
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
  preprocessAudioSamples,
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
  formatMegabytesPairAr,
  formatSpeedAr,
  formatWordCount,
} from '../lib/format';
import {
  GROQ_TRANSCRIPTIONS_ENDPOINT,
  GROQ_WHISPER_MODEL,
  GroqApiError,
  parseRetryAfterSeconds,
} from '../lib/groq';
import { maskGroqApiKey } from '../lib/groqKeyStorage';
import {
  buildHistoryBackupJson,
  importHistoryBackupJson,
  renameTranscriptSession,
} from '../lib/historyStorage';
import { redactSecrets } from '../lib/keyStorage';
import { XAI_STT_ENDPOINT } from '../lib/providers';
import {
  classifySegmentQuality,
  countFlaggedSegments,
  evaluateTranscriptAgainstReference,
} from '../lib/quality';
import { buildPathForRoute, resolveRouteFromLocation } from '../lib/router';
import {
  buildWhisperPrompt,
  estimateWhisperTokens,
  mergeChunkTextWithoutDuplicates,
} from '../lib/terminologyStorage';
import {
  hasSeenWelcomeModal,
  markWelcomeModalSeen,
  WELCOME_SEEN_STORAGE_KEY,
} from '../lib/welcomeStorage';

describe('Audio decoding, conditioning, 1.5s overlap chunking, and WAV encoding (<25 MB)', () => {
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

  it('normalizes quiet speech loudness safely without clipping and supports rumble filtering', () => {
    const quietSpeech = new Float32Array(16000);
    for (let i = 0; i < quietSpeech.length; i++) {
      // Quiet 300 Hz speech-band tone + 30 Hz rumble
      quietSpeech[i] =
        0.02 * Math.sin((2 * Math.PI * 300 * i) / 16000) +
        0.015 * Math.sin((2 * Math.PI * 30 * i) / 16000);
    }

    const conditioned = preprocessAudioSamples(quietSpeech, 16000, {
      normalizeLoudness: true,
      noiseReduction: true,
    });

    expect(conditioned.length).toBe(quietSpeech.length);
    let maxOrig = 0;
    let maxCond = 0;
    for (let i = 0; i < conditioned.length; i++) {
      maxOrig = Math.max(maxOrig, Math.abs(quietSpeech[i]));
      maxCond = Math.max(maxCond, Math.abs(conditioned[i]));
    }
    expect(maxCond).toBeGreaterThan(maxOrig * 2);
    expect(maxCond).toBeLessThanOrEqual(0.99);
    // Original buffer is untouched
    expect(maxOrig).toBeLessThan(0.05);
  });

  it('encodes valid 16-bit 16 kHz mono RIFF WAVE blobs safely under 25 MB', async () => {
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

    const chunkWavBytes = estimateWavByteLength(
      (GROQ_WINDOW_MAX_SECONDS + CHUNK_OVERLAP_SECONDS) * TARGET_SAMPLE_RATE
    );
    expect(chunkWavBytes).toBeLessThan(25 * 1024 * 1024);
  });

  it('splits a 10-minute lecture at natural pauses with a 1.5-second lead-in overlap', () => {
    const totalSamples = 600 * TARGET_SAMPLE_RATE;
    const samples = new Float32Array(totalSamples).fill(0.1);
    for (let i = 230 * TARGET_SAMPLE_RATE; i < 231 * TARGET_SAMPLE_RATE; i++) {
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
    expect(windows[0].start).toBe(0);
    expect(windows[0].logicalStart).toBe(0);
    // Second chunk starts 1.5s before its logicalStart to prevent mid-word clipping
    expect(windows[1].logicalStart).toBe(windows[0].end);
    expect(windows[1].logicalStart - windows[1].start).toBe(
      Math.floor(CHUNK_OVERLAP_SECONDS * TARGET_SAMPLE_RATE)
    );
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

describe('Bilingual terminology prompt (<224 tokens), boundary deduplication, and quality metrics', () => {
  it('builds a Whisper prompt strictly within the 224-token budget while carrying terminology and tail context', () => {
    const longGlossary = Array.from(
      { length: 90 },
      (_, idx) => `PharmacokineticsTerm${idx + 1}`
    ).join(', ');
    const previousTail =
      'في الجزء السابق شرحنا العلاقة بين Bioavailability ومعدل الامتصاص في الدم بالتفصيل.';

    const prompt = buildWhisperPrompt(longGlossary, previousTail);

    expect(estimateWhisperTokens(prompt)).toBeLessThanOrEqual(224);
    expect(prompt).toContain('PharmacokineticsTerm1');
  });

  it('deduplicates overlapping words at 1.5s chunk boundaries cleanly', () => {
    const prev = 'النهارده هنتكلم عن Machine Learning والفرق بين الانواع';
    const next = 'Machine Learning والفرق بين الانواع المختلفة مثل Supervised Learning';
    const merged = mergeChunkTextWithoutDuplicates(prev, next, ' ');
    expect(merged).toBe(
      'النهارده هنتكلم عن Machine Learning والفرق بين الانواع المختلفة مثل Supervised Learning'
    );
  });

  it('classifies Groq logprob/silence segments and xAI word confidence accurately', () => {
    expect(classifySegmentQuality({ avgLogprob: -0.22, noSpeechProb: 0.05 })).toBe('good');

    expect(classifySegmentQuality({ avgLogprob: -0.72, noSpeechProb: 0.1 })).toBe('needs-review');

    expect(classifySegmentQuality({ avgLogprob: -1.35, noSpeechProb: 0.2 })).toBe(
      'low-confidence'
    );

    expect(classifySegmentQuality({ avgLogprob: -0.62, noSpeechProb: 0.88 })).toBe(
      'possible-silence'
    );

    expect(classifySegmentQuality({ confidence: 0.48 })).toBe('low-confidence');

    const flagged = countFlaggedSegments([
      { id: '1', startSec: 0, endSec: 4, text: 'ok', quality: 'good' },
      { id: '2', startSec: 4, endSec: 8, text: 'check', quality: 'needs-review' },
      { id: '3', startSec: 8, endSec: 12, text: 'bad', quality: 'low-confidence' },
    ]);
    expect(flagged.totalFlagged).toBe(2);
  });

  it('evaluates WER, CER, and English technical term preservation deterministically', () => {
    const reference =
      'النهارده هنتكلم عن Machine Learning والفرق بين Supervised Learning و Unsupervised Learning';
    const hypothesis =
      'النهارده هنتكلم عن Machine Learning والفرق بين Supervised Learning و Unsupervised';

    const report = evaluateTranscriptAgainstReference(hypothesis, reference, [
      'Machine Learning',
      'Supervised Learning',
      'Bioavailability',
    ]);
    expect(report.wordErrorRate).toBeGreaterThan(0);
    expect(report.wordErrorRate).toBeLessThan(0.15);
    expect(report.characterErrorRate).toBeLessThan(0.2);
    expect(report.preservedEnglishTermsRatio).toBeCloseTo(2 / 3, 2);
  });
});

describe('Mixed Arabic + English bidirectional engine & all 6 export formats', () => {
  it('detects base direction and isolates English technical phrases without trailing sentence punctuation', () => {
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

  it('builds valid TXT, Markdown, SRT, WebVTT, and OOXML .docx exports', async () => {
    const sample =
      'النهارده هنتكلم عن Machine Learning والفرق بين Supervised Learning وUnsupervised Learning.';
    const sampleSegments = [{ id: 's1', startSec: 12.5, endSec: 25, text: sample }];

    const txt = buildTxtContent({
      title: 'محاضرة الذكاء الاصطناعي',
      transcript: sample,
      uiLanguage: 'ar',
    });
    expect(txt).toContain('Machine Learning');
    expect(txt).toContain('النهارده هنتكلم');

    const md = buildMarkdownContent({
      title: 'محاضرة الذكاء الاصطناعي',
      transcript: sample,
      segments: sampleSegments,
      includeTimestamps: true,
      durationSeconds: 600,
      uiLanguage: 'ar',
    });
    expect(md).toContain('# محاضرة الذكاء الاصطناعي');
    expect(md).toContain('`00:13`');

    const srt = buildSrtContent(sampleSegments);
    expect(srt).toContain('00:00:12,500 --> 00:00:25,000');
    expect(srt).toContain('Machine Learning');

    const vtt = buildVttContent(sampleSegments);
    expect(vtt.startsWith('WEBVTT')).toBe(true);
    expect(vtt).toContain('00:00:12.500 --> 00:00:25.000');

    const docx = buildDocxBlob({
      title: 'محاضرة الذكاء الاصطناعي',
      transcript: sample,
      segments: sampleSegments,
      includeTimestamps: true,
      uiLanguage: 'ar',
    });
    expect(docx.type).toBe(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    const bytes = new Uint8Array(await docx.arrayBuffer());
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    const decoded = new TextDecoder().decode(bytes);
    expect(decoded).toContain('word/document.xml');
    expect(decoded).toContain('<w:bidi/>');
    expect(decoded).toContain('Machine Learning');
  });
});

describe('Security redaction, Providers, History backup/rename, Router, Safari check, and Branding', () => {
  it('keeps verified Groq & xAI endpoints, 3 explicit language modes, and full i18n parity', () => {
    expect(GROQ_TRANSCRIPTIONS_ENDPOINT).toBe(
      'https://api.groq.com/openai/v1/audio/transcriptions'
    );
    expect(XAI_STT_ENDPOINT).toBe('https://api.x.ai/v1/stt');
    expect(GROQ_WHISPER_MODEL).toBe('whisper-large-v3-turbo');
    expect(LANGUAGE_OPTIONS.map((l) => l.id)).toEqual(['ar', 'mixed', 'en']);
    expect(MODEL_OPTIONS[0].id).toBe('onnx-community/whisper-small');
    expect(Object.keys(TRANSLATIONS.ar)).toEqual(Object.keys(TRANSLATIONS.en));
  });

  it('scrubs API keys from error messages and technical logs via redactSecrets', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const dynamicGroqToken = ['gsk', '_secretExampleToken987654321'].join('');
    const dynamicXaiToken = ['xai', '-secretExampleToken987654321'].join('');

    const scrubbed = redactSecrets(
      `Authorization: Bearer ${dynamicGroqToken} and key=${dynamicXaiToken}`
    );
    expect(scrubbed).not.toContain(dynamicGroqToken);
    expect(scrubbed).not.toContain(dynamicXaiToken);
    expect(scrubbed).toContain('gsk_[REDACTED]');

    const mapped = mapToArabicError(
      new GroqApiError({
        provider: 'groq',
        message: `Rejected key ${dynamicGroqToken}`,
        status: 401,
      }),
      { engine: 'groq', stage: 'groq', uiLanguage: 'en' }
    );
    expect(mapped.code).toBe('GROQ_MISSING_OR_INVALID_KEY');
    expect(mapped.technicalDetails).not.toContain(dynamicGroqToken);

    const xaiMapped = mapToArabicError(
      new GroqApiError({
        provider: 'xai',
        message: 'Unauthorized xAI key',
        status: 401,
      }),
      { engine: 'xai', stage: 'xai', uiLanguage: 'ar' }
    );
    expect(xaiMapped.code).toBe('XAI_MISSING_OR_INVALID_KEY');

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

  it('supports local session rename and JSON backup export/import without API keys', () => {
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
        engine: 'groq' as const,
        modelUsed: 'whisper-large-v3-turbo',
        audioLanguage: 'mixed' as const,
        transcript: 'شرح Machine Learning بالعربي',
        segments: [],
        wordCount: 4,
      },
    ];

    const renamed = renameTranscriptSession(initial, 'sess_1', 'Updated Pharmacology Lecture');
    expect(renamed[0].title).toBe('Updated Pharmacology Lecture');

    const jsonBackup = buildHistoryBackupJson(renamed);
    expect(jsonBackup).toContain('Updated Pharmacology Lecture');
    expect(jsonBackup).not.toContain('apiKey');

    const imported = importHistoryBackupJson(jsonBackup, []);
    expect(imported.importedCount).toBe(1);
    expect(imported.sessions[0].title).toBe('Updated Pharmacology Lecture');
  });

  it('resolves and builds clean SPA URLs for both root (Vercel) and subpath (GitHub Pages)', () => {
    expect(resolveRouteFromLocation('/', '/')).toBe('home');
    expect(resolveRouteFromLocation('/transcribe', '/')).toBe('transcribe');
    expect(resolveRouteFromLocation('/about', '/')).toBe('about');
    expect(
      resolveRouteFromLocation('/ailecture-transcription/settings', '/ailecture-transcription/')
    ).toBe('settings');

    expect(buildPathForRoute('history', '/')).toBe('/history');
    expect(buildPathForRoute('about', '/ailecture-transcription/')).toBe(
      '/ailecture-transcription/about'
    );
  });

  it('shows iOS install hint strictly on iOS Mobile Safari and never on Chrome/Firefox/Desktop', () => {
    const iphoneSafari =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
    const iphoneChrome =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/123.0.6312.52 Mobile/15E148 Safari/604.1';
    const windowsChrome =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

    expect(isIosMobileSafariBrowser(iphoneSafari, 'iPhone', 5)).toBe(true);
    expect(isIosMobileSafariBrowser(iphoneChrome, 'iPhone', 5)).toBe(false);
    expect(isIosMobileSafariBrowser(windowsChrome, 'Win32', 0)).toBe(false);
  });

  it('persists first-visit welcome modal state and enforces unified DdxAhmed branding', () => {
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
    expect(hasSeenWelcomeModal(mockStorage)).toBe(true);

    expect(maskGroqApiKey('demo_token_placeholder_fXYZ')).toBe('demo••••••••••••fXYZ');
    expect(formatBytesAr(512 * 1024)).toBe('512 ك.ب');
    expect(formatMegabytesPairAr(40 * 1024 * 1024, 80 * 1024 * 1024)).toBe('40.0 من 80.0 م.ب');
    expect(formatSpeedAr(2.5 * 1024 * 1024)).toBe('2.5 م.ب/ث');
    expect(formatDurationClock(3661)).toBe('01:01:01');
    expect(formatWordCount(4, 'en')).toBe('4 words');

    expect(siteConfig.authorName).toBe('DdxAhmed');
    expect(TRANSLATIONS.ar.welcomeModal.heading).toContain('DdxAhmed');
    expect(TRANSLATIONS.en.welcomeModal.heading).toContain('DdxAhmed');
    expect(TRANSLATIONS.ar.footer.developedWithLove).toContain('DdxAhmed');
    expect(TRANSLATIONS.en.footer.developedWithLove).toContain('DdxAhmed');

    const activeSocials = siteConfig.socials.filter((s) => s.url.trim().length > 0);
    expect(activeSocials.map((s) => s.icon)).toEqual([
      'facebook',
      'instagram',
      'linkedin',
      'tiktok',
      'youtube',
      'github',
    ]);
  });
});
