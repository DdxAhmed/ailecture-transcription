import type {
  QualityThresholds,
  SegmentQualityLevel,
  TranscriptSegment,
} from '../types';

/**
 * Calibrated starting thresholds based on OpenAI/Groq Whisper verbose_json diagnostics
 * (avg_logprob, no_speech_prob, compression_ratio) and xAI word-level confidence scores.
 * Note: These represent model uncertainty heuristics rather than guaranteed word accuracy.
 */
export const DEFAULT_QUALITY_THRESHOLDS: QualityThresholds = {
  reviewLogprob: -0.48,
  lowLogprob: -0.85,
  silenceProb: 0.65,
  maxCompressionRatio: 2.35,
  reviewConfidence: 0.8,
  lowConfidence: 0.58,
};

export function classifySegmentQuality(
  segment: Pick<
    TranscriptSegment,
    'avgLogprob' | 'noSpeechProb' | 'compressionRatio' | 'confidence'
  >,
  thresholds: QualityThresholds = DEFAULT_QUALITY_THRESHOLDS
): SegmentQualityLevel {
  const { avgLogprob, noSpeechProb, compressionRatio, confidence } = segment;

  // 1. Probable silence / background noise hallucination warning
  if (
    typeof noSpeechProb === 'number' &&
    noSpeechProb >= thresholds.silenceProb &&
    (typeof avgLogprob !== 'number' || avgLogprob < thresholds.reviewLogprob)
  ) {
    return 'possible-silence';
  }

  // 2. Repetition / hallucination compression ratio anomaly or very low logprob / confidence
  if (
    (typeof compressionRatio === 'number' && compressionRatio > thresholds.maxCompressionRatio + 0.35) ||
    (typeof avgLogprob === 'number' && avgLogprob <= thresholds.lowLogprob) ||
    (typeof confidence === 'number' && confidence <= thresholds.lowConfidence)
  ) {
    return 'low-confidence';
  }

  // 3. Moderate uncertainty — flag for human review
  if (
    (typeof compressionRatio === 'number' && compressionRatio > thresholds.maxCompressionRatio) ||
    (typeof avgLogprob === 'number' && avgLogprob <= thresholds.reviewLogprob) ||
    (typeof confidence === 'number' && confidence <= thresholds.reviewConfidence)
  ) {
    return 'needs-review';
  }

  return 'good';
}

export function countFlaggedSegments(segments: TranscriptSegment[]): {
  needsReview: number;
  lowConfidence: number;
  possibleSilence: number;
  totalFlagged: number;
} {
  let needsReview = 0;
  let lowConfidence = 0;
  let possibleSilence = 0;

  for (const seg of segments) {
    const q = seg.quality ?? classifySegmentQuality(seg);
    if (q === 'needs-review') needsReview++;
    else if (q === 'low-confidence') lowConfidence++;
    else if (q === 'possible-silence') possibleSilence++;
  }

  return {
    needsReview,
    lowConfidence,
    possibleSilence,
    totalFlagged: needsReview + lowConfidence + possibleSilence,
  };
}

/**
 * Levenshtein distance helper for repeatable WER / CER evaluation on real reference transcripts.
 */
function editDistance<T>(a: T[], b: T[]): number {
  const m = a.length;
  const n = b.length;
  const dp = new Uint32Array(n + 1);
  for (let j = 0; j <= n; j++) dp[j] = j;

  for (let i = 1; i <= m; i++) {
    let prevDiag = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prevDiag + cost);
      prevDiag = temp;
    }
  }
  return dp[n];
}

export interface TranscriptEvaluationMetrics {
  wordErrorRate: number;
  characterErrorRate: number;
  preservedEnglishTermsRatio: number;
}

/**
 * Reproducible WER, CER, and English-term preservation calculator for A/B testing against verified text.
 */
export function evaluateTranscriptAgainstReference(
  hypothesis: string,
  reference: string,
  expectedEnglishTerms: string[] = []
): TranscriptEvaluationMetrics {
  const norm = (s: string) =>
    s
      .replace(/[.,!؟?،؛:"'()[\]{}]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();

  const hypNorm = norm(hypothesis);
  const refNorm = norm(reference);

  const hypWords = hypNorm ? hypNorm.split(' ') : [];
  const refWords = refNorm ? refNorm.split(' ') : [];
  const wer = refWords.length > 0 ? editDistance(refWords, hypWords) / refWords.length : 0;

  const hypChars = Array.from(hypNorm.replace(/\s+/g, ''));
  const refChars = Array.from(refNorm.replace(/\s+/g, ''));
  const cer = refChars.length > 0 ? editDistance(refChars, hypChars) / refChars.length : 0;

  let preserved = 0;
  for (const term of expectedEnglishTerms) {
    if (hypNorm.includes(term.trim().toLowerCase())) {
      preserved++;
    }
  }
  const preservedRatio =
    expectedEnglishTerms.length > 0 ? preserved / expectedEnglishTerms.length : 1;

  return {
    wordErrorRate: Number(wer.toFixed(4)),
    characterErrorRate: Number(cer.toFixed(4)),
    preservedEnglishTermsRatio: Number(preservedRatio.toFixed(4)),
  };
}
