import { mapCompactedTimeToOriginal } from './audioPreprocessor';
import type { TimelineAnchor, TranscriptSegment } from '../types';

/**
 * Groq Whisper Prompt & Chunk Merging Engine (Large V3 Hallucination-Hardened).
 *
 * Key Large V3 Findings Applied Here:
 * 1. NEVER send a synthetic instruction/style prompt on chunk 0! Synthetic prompts contaminate
 *    `whisper-large-v3`'s 32-layer decoder during leading silence or quiet speech, causing
 *    prompt-echo and hallucinated continuations.
 * 2. On subsequent chunks (idx > 0), ONLY carry over the rolling tail (~last 20 words) of chunk
 *    `idx - 1` when the ending segment of chunk `idx - 1` is acoustically reliable (`quality === 'good'`,
 *    low `no_speech_prob`, normal `compression_ratio`, no repetition loop). If uncertain, omit `prompt`
 *    so a noisy segment can NEVER cascade hallucinations into the rest of the lecture!
 */
export const WHISPER_PROMPT_MAX_TOKENS = 224;
const SAFE_PROMPT_CHAR_BUDGET = 360;

export function estimateWhisperTokens(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;

  let tokens = 0;
  const words = trimmed.split(/\s+/);
  for (const word of words) {
    const hasArabic = /[\u0600-\u06FF]/.test(word);
    if (hasArabic) {
      tokens += Math.max(2, Math.ceil(word.length * 0.55));
    } else {
      tokens += Math.max(1, Math.ceil(word.length / 4));
    }
  }
  return tokens;
}

/**
 * Determine whether the trailing segment of the preceding chunk is reliable enough
 * to pass as context into the next chunk's `prompt` without propagating hallucinations.
 */
export function isSegmentSafeForContinuityPrompt(
  lastSegment: TranscriptSegment | undefined
): boolean {
  if (!lastSegment || !lastSegment.text.trim()) return false;
  if (lastSegment.quality && lastSegment.quality !== 'good') return false;
  if (typeof lastSegment.noSpeechProb === 'number' && lastSegment.noSpeechProb >= 0.45) {
    return false;
  }
  if (typeof lastSegment.avgLogprob === 'number' && lastSegment.avgLogprob <= -0.65) {
    return false;
  }
  if (
    typeof lastSegment.compressionRatio === 'number' &&
    lastSegment.compressionRatio >= 2.15
  ) {
    return false;
  }
  return true;
}

/**
 * Build a clean, rolling continuity `prompt` (<= 224 tokens) strictly from verified preceding speech.
 * Returns `""` on chunk 0 or whenever the previous tail is uncertain.
 */
export function buildGroqContinuityPrompt(
  previousChunkTail: string,
  isReliable: boolean = true
): string {
  if (!isReliable || !previousChunkTail.trim()) return '';

  const prevWords = previousChunkTail
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  const tailWords = prevWords.slice(-20);

  let tailPart = '';
  for (let i = tailWords.length - 1; i >= 0; i--) {
    const candidate = tailPart ? `${tailWords[i]} ${tailPart}` : tailWords[i];
    if (
      candidate.length > SAFE_PROMPT_CHAR_BUDGET ||
      estimateWhisperTokens(candidate) > WHISPER_PROMPT_MAX_TOKENS - 24
    ) {
      break;
    }
    tailPart = candidate;
  }

  return tailPart;
}

export function normalizeWordForOverlap(word: string): string {
  return word
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/[.,!؟?،؛:"'()[\]{}«»—–-]+/g, '')
    .toLowerCase()
    .trim();
}

export function findBoundaryWordOverlapCount(
  prevWords: string[],
  nextWords: string[],
  minMatchWords: number = 2,
  maxWindow: number = 18
): number {
  const limit = Math.min(maxWindow, prevWords.length, nextWords.length);
  for (let len = limit; len >= minMatchWords; len--) {
    let allMatch = true;
    for (let j = 0; j < len; j++) {
      const pw = normalizeWordForOverlap(prevWords[prevWords.length - len + j]);
      const nw = normalizeWordForOverlap(nextWords[j]);
      if (!pw || pw !== nw) {
        allMatch = false;
        break;
      }
    }
    if (allMatch) {
      return len;
    }
  }
  return 0;
}

export function mergeChunkTextWithoutDuplicates(
  accumulatedText: string,
  newChunkText: string
): string {
  const prevTrimmed = accumulatedText.trimEnd();
  const nextTrimmed = newChunkText.trim();
  if (!prevTrimmed) return nextTrimmed;
  if (!nextTrimmed) return prevTrimmed;

  const prevWords = prevTrimmed.split(/\s+/);
  const nextWords = nextTrimmed.split(/\s+/);

  let overlapCount = findBoundaryWordOverlapCount(prevWords, nextWords, 2, 18);
  if (overlapCount === 0 && prevWords.length > 0 && nextWords.length > 0) {
    const lastNorm = normalizeWordForOverlap(prevWords[prevWords.length - 1]);
    const firstNorm = normalizeWordForOverlap(nextWords[0]);
    if (lastNorm.length >= 4 && lastNorm === firstNorm) {
      overlapCount = 1;
    }
  }

  const remainingNext =
    overlapCount > 0 ? nextWords.slice(overlapCount).join(' ').trim() : nextTrimmed;
  if (!remainingNext) return prevTrimmed;

  const endsSentence = /[.!؟?:]$/.test(prevTrimmed);
  const joiner = endsSentence ? '\n\n' : ' ';
  return `${prevTrimmed}${joiner}${remainingNext}`;
}

export interface IncomingRawSegment {
  start: number;
  end: number;
  text: string;
  avgLogprob?: number;
  noSpeechProb?: number;
  compressionRatio?: number;
  quality?: TranscriptSegment['quality'];
}

/**
 * Merge segments from chunk `chunkIndex` into `existingSegments`:
 * - Idempotent on retry: replaces any prior `seg_${chunkIndex}_*` entries.
 * - Maps timestamps through `timelineAnchors` (if long silences were compacted in Optimized mode)
 *   so timestamps always match the user's ORIGINAL untouched recording!
 * - Strips duplicated overlap words at chunk boundaries.
 */
export function mergeChunkSegmentsWithOverlap(params: {
  existingSegments: TranscriptSegment[];
  incomingSegments: IncomingRawSegment[];
  chunkIndex: number;
  chunkStartSec: number;
  logicalStartSec: number;
  timelineAnchors?: TimelineAnchor[] | null;
}): TranscriptSegment[] {
  const {
    existingSegments,
    incomingSegments,
    chunkIndex,
    chunkStartSec,
    logicalStartSec,
    timelineAnchors,
  } = params;

  const cleanPrior = existingSegments.filter((seg) => {
    const match = seg.id.match(/^seg_(\d+)_/);
    if (!match) return true;
    return Number(match[1]) < chunkIndex;
  });

  if (incomingSegments.length === 0) {
    return cleanPrior;
  }

  const mappedLogicalStartOriginal = mapCompactedTimeToOriginal(
    logicalStartSec,
    timelineAnchors
  );

  const mapped: TranscriptSegment[] = [];
  for (let i = 0; i < incomingSegments.length; i++) {
    const raw = incomingSegments[i];
    const compactedStart = chunkStartSec + raw.start;
    const compactedEnd = chunkStartSec + raw.end;

    if (chunkIndex > 0 && compactedEnd <= logicalStartSec + 0.25) {
      continue;
    }

    const origStart = mapCompactedTimeToOriginal(compactedStart, timelineAnchors);
    const origEnd = mapCompactedTimeToOriginal(compactedEnd, timelineAnchors);

    mapped.push({
      id: `seg_${chunkIndex}_${i}`,
      startSec: Number(Math.max(0, origStart).toFixed(2)),
      endSec: Number(Math.max(origStart + 0.2, origEnd).toFixed(2)),
      text: raw.text.trim(),
      avgLogprob: raw.avgLogprob,
      noSpeechProb: raw.noSpeechProb,
      compressionRatio: raw.compressionRatio,
      quality: raw.quality,
    });
  }

  if (mapped.length === 0) {
    return cleanPrior;
  }

  if (chunkIndex > 0 && cleanPrior.length > 0) {
    const prevTailText = cleanPrior
      .slice(-2)
      .map((s) => s.text)
      .join(' ');
    const prevWords = prevTailText.trim().split(/\s+/).filter(Boolean);
    const firstNew = mapped[0];
    const nextWords = firstNew.text.split(/\s+/).filter(Boolean);

    let overlapWords = findBoundaryWordOverlapCount(prevWords, nextWords, 2, 18);
    if (
      overlapWords === 0 &&
      firstNew.startSec < mappedLogicalStartOriginal + 0.8 &&
      prevWords.length > 0 &&
      nextWords.length > 0
    ) {
      const lastNorm = normalizeWordForOverlap(prevWords[prevWords.length - 1]);
      const firstNorm = normalizeWordForOverlap(nextWords[0]);
      if (lastNorm.length >= 3 && lastNorm === firstNorm) {
        overlapWords = 1;
      }
    }

    const prevEndSec = cleanPrior[cleanPrior.length - 1].endSec;

    if (overlapWords >= nextWords.length) {
      mapped.shift();
    } else if (overlapWords > 0) {
      const trimmedText = nextWords.slice(overlapWords).join(' ').trim();
      const clampedStart = Math.max(mappedLogicalStartOriginal, prevEndSec, firstNew.startSec);
      mapped[0] = {
        ...firstNew,
        text: trimmedText,
        startSec: Number(Math.min(clampedStart, firstNew.endSec).toFixed(2)),
      };
    } else if (firstNew.startSec < mappedLogicalStartOriginal) {
      mapped[0] = {
        ...firstNew,
        startSec: Number(
          Math.min(Math.max(mappedLogicalStartOriginal, prevEndSec), firstNew.endSec).toFixed(2)
        ),
      };
    }
  }

  return [...cleanPrior, ...mapped];
}

export function buildTranscriptFromSegments(segments: TranscriptSegment[]): string {
  if (segments.length === 0) return '';

  let result = '';
  let currentParaLength = 0;

  for (let i = 0; i < segments.length; i++) {
    const text = segments[i].text.trim();
    if (!text) continue;

    if (!result) {
      result = text;
      currentParaLength = text.length;
      continue;
    }

    const prevSeg = segments[i - 1];
    const prevEndsSentence = /[.!؟?]$/.test(result);
    const pauseGapSec = Math.max(0, segments[i].startSec - prevSeg.endSec);

    if (prevEndsSentence && (pauseGapSec >= 1.8 || currentParaLength >= 420)) {
      result += `\n\n${text}`;
      currentParaLength = text.length;
    } else {
      result += ` ${text}`;
      currentParaLength += 1 + text.length;
    }
  }

  return result;
}
