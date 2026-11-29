import type { LectureLanguage, TranscriptSegment } from '../types';

/**
 * Groq / OpenAI Whisper documents a strict 224-token limit on the `prompt` parameter.
 * No custom terminology glossary or user vocabulary list is used.
 * Instead, `prompt` is used strictly for:
 * 1. A short neutral bilingual orthographic style cue in `mixed` mode so Whisper writes Arabic
 *    speech in Arabic script and English words in Latin script without transliterating or translating.
 * 2. Rolling tail context (~last 24 words) from the immediately preceding chunk to maintain
 *    sentence continuity across chunk boundaries.
 */
export const WHISPER_PROMPT_MAX_TOKENS = 224;
const SAFE_PROMPT_CHAR_BUDGET = 420;

export const MIXED_STYLE_CUE =
  'محاضرة باللغة العربية مع مصطلحات English technical terms.';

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
 * Build a concise Whisper `prompt` (<= 224 tokens) for script disambiguation & rolling continuity.
 */
export function buildGroqContinuityPrompt(
  language: LectureLanguage,
  previousChunkTranscript: string = ''
): string {
  const stylePrefix = language === 'mixed' ? MIXED_STYLE_CUE : '';

  const prevWords = previousChunkTranscript
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  const tailWords = prevWords.slice(-24);

  let tailPart = '';
  for (let i = tailWords.length - 1; i >= 0; i--) {
    const candidate = tailPart ? `${tailWords[i]} ${tailPart}` : tailWords[i];
    const combined = stylePrefix ? `${stylePrefix} ${candidate}` : candidate;
    if (
      combined.length > SAFE_PROMPT_CHAR_BUDGET ||
      estimateWhisperTokens(combined) > WHISPER_PROMPT_MAX_TOKENS - 20
    ) {
      break;
    }
    tailPart = candidate;
  }

  if (stylePrefix && tailPart) {
    return `${stylePrefix} ${tailPart}`;
  }
  return stylePrefix || tailPart;
}

/**
 * Normalize a word solely for overlap comparison (preserves original casing/diacritics in output).
 */
export function normalizeWordForOverlap(word: string): string {
  return word
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // strip Arabic tashkeel & tatweel
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/[.,!؟?،؛:"'()[\]{}«»—–-]+/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Find how many leading words of `nextWords` duplicate the trailing words of `prevWords`
 * (searches n-gram suffix/prefix matches from `maxWindow` down to `minMatchWords`).
 */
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

/**
 * Deduplicate overlapping boundary words between consecutive raw chunk texts while maintaining
 * natural sentence continuity (avoids splitting a sentence across two paragraphs mid-thought).
 */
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

  // Check 2..18 word overlap first; also check exact 1-word overlap if the token is >= 4 chars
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
 * - Idempotent on retry: replaces any prior `seg_${chunkIndex}_*` entries so retries never duplicate segments.
 * - Preserves original recording timestamps via `chunkStartSec + seg.start`.
 * - Drops overlap segments already completed before `logicalStartSec`.
 * - Strips duplicated overlap prefix words on the boundary-straddling segment.
 */
export function mergeChunkSegmentsWithOverlap(params: {
  existingSegments: TranscriptSegment[];
  incomingSegments: IncomingRawSegment[];
  chunkIndex: number;
  chunkStartSec: number;
  logicalStartSec: number;
}): TranscriptSegment[] {
  const {
    existingSegments,
    incomingSegments,
    chunkIndex,
    chunkStartSec,
    logicalStartSec,
  } = params;

  // 1. Strip any segments previously recorded for >= chunkIndex (idempotent retry guarantee)
  const cleanPrior = existingSegments.filter((seg) => {
    const match = seg.id.match(/^seg_(\d+)_/);
    if (!match) return true;
    return Number(match[1]) < chunkIndex;
  });

  if (incomingSegments.length === 0) {
    return cleanPrior;
  }

  // 2. Map incoming local chunk timestamps to original recording timeline
  const mapped: TranscriptSegment[] = [];
  for (let i = 0; i < incomingSegments.length; i++) {
    const raw = incomingSegments[i];
    const absStart = chunkStartSec + raw.start;
    const absEnd = chunkStartSec + raw.end;

    // Drop segments that end inside the already-transcribed region before logicalStartSec
    if (chunkIndex > 0 && absEnd <= logicalStartSec + 0.25) {
      continue;
    }

    // Filter obvious Whisper prompt-echo hallucination on dead air
    if (
      typeof raw.noSpeechProb === 'number' &&
      raw.noSpeechProb >= 0.6 &&
      normalizeWordForOverlap(raw.text) === normalizeWordForOverlap(MIXED_STYLE_CUE)
    ) {
      continue;
    }

    mapped.push({
      id: `seg_${chunkIndex}_${i}`,
      startSec: Number(Math.max(0, absStart).toFixed(2)),
      endSec: Number(Math.max(absStart + 0.2, absEnd).toFixed(2)),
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

  // 3. Deduplicate boundary words on the first segment of chunkIndex > 0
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
      firstNew.startSec < logicalStartSec + 0.8 &&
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
      // Entire first segment was an overlap duplicate of the end of the previous chunk
      mapped.shift();
    } else if (overlapWords > 0) {
      const trimmedText = nextWords.slice(overlapWords).join(' ').trim();
      const clampedStart = Math.max(logicalStartSec, prevEndSec, firstNew.startSec);
      mapped[0] = {
        ...firstNew,
        text: trimmedText,
        startSec: Number(Math.min(clampedStart, firstNew.endSec).toFixed(2)),
      };
    } else if (firstNew.startSec < logicalStartSec) {
      mapped[0] = {
        ...firstNew,
        startSec: Number(Math.min(Math.max(logicalStartSec, prevEndSec), firstNew.endSec).toFixed(2)),
      };
    }
  }

  return [...cleanPrior, ...mapped];
}

/**
 * Reconstruct readable full transcript from timestamped segments without breaking sentences
 * across consecutive segments or chunk boundaries.
 */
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
