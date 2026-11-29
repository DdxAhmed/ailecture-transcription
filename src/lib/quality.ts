import type {
  QualityThresholds,
  SegmentQualityLevel,
  TranscriptEvaluationMetrics,
  TranscriptSegment,
} from '../types';

/**
 * Segment reliability heuristics using ONLY actual Groq `verbose_json` metadata
 * (`avg_logprob`, `no_speech_prob`, `compression_ratio`) when returned by the API.
 * Never fabricates confidence percentages or claims guaranteed accuracy.
 */
export const DEFAULT_QUALITY_THRESHOLDS: QualityThresholds = {
  reviewLogprob: -0.48,
  lowLogprob: -0.85,
  silenceProb: 0.65,
  maxCompressionRatio: 2.35,
};

export function classifySegmentQuality(
  segment: Pick<
    TranscriptSegment,
    'avgLogprob' | 'noSpeechProb' | 'compressionRatio'
  >,
  thresholds: QualityThresholds = DEFAULT_QUALITY_THRESHOLDS
): SegmentQualityLevel {
  const { avgLogprob, noSpeechProb, compressionRatio } = segment;

  // If Groq did not return metadata for this segment, do not fabricate a warning
  if (
    typeof avgLogprob !== 'number' &&
    typeof noSpeechProb !== 'number' &&
    typeof compressionRatio !== 'number'
  ) {
    return 'good';
  }

  // 1. High no_speech_prob paired with weak logprob -> probable background noise / silence
  if (
    typeof noSpeechProb === 'number' &&
    noSpeechProb >= thresholds.silenceProb &&
    (typeof avgLogprob !== 'number' || avgLogprob < thresholds.reviewLogprob)
  ) {
    return 'possible-silence';
  }

  // 2. Extreme repetition compression ratio or very low avg_logprob
  if (
    (typeof compressionRatio === 'number' &&
      compressionRatio > thresholds.maxCompressionRatio + 0.35) ||
    (typeof avgLogprob === 'number' && avgLogprob <= thresholds.lowLogprob)
  ) {
    return 'low-confidence';
  }

  // 3. Moderate acoustic uncertainty — flag subtly for human review
  if (
    (typeof compressionRatio === 'number' &&
      compressionRatio > thresholds.maxCompressionRatio) ||
    (typeof avgLogprob === 'number' && avgLogprob <= thresholds.reviewLogprob)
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
 * Standard dynamic-programming Levenshtein alignment returning total distance,
 * deletions (missing words), and insertions.
 */
function alignSequences<T>(
  ref: T[],
  hyp: T[]
): { distance: number; deletions: number; insertions: number; substitutions: number } {
  const m = ref.length;
  const n = hyp.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = ref[i - 1] === hyp[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1, // deletion (missing from hypothesis)
        dp[i][j - 1] + 1, // insertion (extra/duplicated in hypothesis)
        dp[i - 1][j - 1] + cost // match or substitution
      );
    }
  }

  let i = m;
  let j = n;
  let deletions = 0;
  let insertions = 0;
  let substitutions = 0;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && ref[i - 1] === hyp[j - 1] && dp[i][j] === dp[i - 1][j - 1]) {
      i--;
      j--;
    } else if (
      i > 0 &&
      j > 0 &&
      dp[i][j] === dp[i - 1][j - 1] + 1
    ) {
      substitutions++;
      i--;
      j--;
    } else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
      deletions++;
      i--;
    } else {
      insertions++;
      j--;
    }
  }

  return { distance: dp[m][n], deletions, insertions, substitutions };
}

function countConsecutiveDuplicates(words: string[]): number {
  let duplicates = 0;
  let i = 0;
  while (i < words.length) {
    let matchedLen = 0;
    const maxN = Math.min(12, i, words.length - i);
    for (let n = maxN; n >= 1; n--) {
      let same = true;
      for (let k = 0; k < n; k++) {
        if (words[i - n + k] !== words[i + k]) {
          same = false;
          break;
        }
      }
      if (same) {
        matchedLen = n;
        break;
      }
    }
    if (matchedLen > 0) {
      duplicates += matchedLen;
      i += matchedLen;
    } else {
      i += 1;
    }
  }
  return duplicates;
}

/**
 * Reproducible evaluation of a hypothesis transcript against a manually verified reference:
 * - Word Error Rate (WER)
 * - Character Error Rate (CER)
 * - Arabic transcription word accuracy (0..1)
 * - English technical-term spelling accuracy (0..1)
 * - Missing word count (deletions)
 * - Duplicated word count (consecutive/seam word or phrase repetitions)
 */
export function evaluateTranscriptAgainstReference(
  hypothesis: string,
  reference: string
): TranscriptEvaluationMetrics {
  const normText = (s: string) =>
    s
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[.,!؟?،؛:"'()[\]{}«»—–]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();

  const hypNorm = normText(hypothesis);
  const refNorm = normText(reference);

  const hypWords = hypNorm ? hypNorm.split(' ') : [];
  const refWords = refNorm ? refNorm.split(' ') : [];

  const wordAlign = alignSequences(refWords, hypWords);
  const wer = refWords.length > 0 ? wordAlign.distance / refWords.length : 0;

  const hypChars = Array.from(hypNorm.replace(/\s+/g, ''));
  const refChars = Array.from(refNorm.replace(/\s+/g, ''));
  const charAlign = alignSequences(refChars, hypChars);
  const cer = refChars.length > 0 ? charAlign.distance / refChars.length : 0;

  // Separate Arabic-script words vs Latin/English technical words for domain breakdown
  const isArabicWord = (w: string) => /[\u0600-\u06FF]/.test(w);
  const isLatinWord = (w: string) => /[a-z]/i.test(w);

  const refArabic = refWords.filter(isArabicWord);
  const hypArabic = hypWords.filter(isArabicWord);
  const arAlign = alignSequences(refArabic, hypArabic);
  const arabicAcc =
    refArabic.length > 0
      ? Math.max(0, 1 - arAlign.distance / refArabic.length)
      : 1;

  const refLatin = refWords.filter(isLatinWord);
  const hypLatin = hypWords.filter(isLatinWord);
  const enAlign = alignSequences(refLatin, hypLatin);
  const englishAcc =
    refLatin.length > 0
      ? Math.max(0, 1 - enAlign.distance / refLatin.length)
      : 1;

  const duplicatedWordCount = countConsecutiveDuplicates(hypWords);

  return {
    wordErrorRate: Number(wer.toFixed(4)),
    characterErrorRate: Number(cer.toFixed(4)),
    arabicWordAccuracy: Number(arabicAcc.toFixed(4)),
    englishTermAccuracy: Number(englishAcc.toFixed(4)),
    missingWordCount: wordAlign.deletions,
    duplicatedWordCount,
  };
}
