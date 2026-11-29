/**
 * Bidirectional (Arabic RTL + English LTR) text rendering and paragraph formatting utilities.
 * Ensures mixed Arabic/English lecture sentences keep English technical terms readable in LTR
 * without flipping parentheses, hyphens, version numbers, or surrounding Arabic flow.
 */

export interface BidiRun {
  text: string;
  dir: 'ltr' | 'rtl' | 'neutral';
}

const ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g;
const LATIN_CHAR_RE = /[A-Za-z]/g;

/**
 * Matches contiguous English / technical phrases (e.g., "Machine Learning", "Supervised Learning",
 * "TCP/IP", "O(n log n)", "C++", "GPT-4o", "React 19") so they can be isolated with <bdi dir="ltr">.
 */
const LATIN_PHRASE_RE =
  /[A-Za-z][A-Za-z0-9_+#.%/:&-]*(\s*\([A-Za-z0-9_+#.%/:&,\s-]+\))?(?:(?:\s+|[-/])[A-Za-z0-9][A-Za-z0-9_+#.%/:&-]*(\s*\([A-Za-z0-9_+#.%/:&,\s-]+\))?)*/g;

/**
 * Determine base reading direction of a paragraph or segment.
 * Mixed Arabic-dominant sentences ("النهارده هنتكلم عن Machine Learning...") resolve to 'rtl'
 * while pure/dominant English sentences resolve to 'ltr'.
 */
export function detectTextDirection(text: string): 'rtl' | 'ltr' {
  const arabicMatches = text.match(ARABIC_CHAR_RE);
  const latinMatches = text.match(LATIN_CHAR_RE);
  const arabicCount = arabicMatches ? arabicMatches.length : 0;
  const latinCount = latinMatches ? latinMatches.length : 0;

  if (arabicCount === 0 && latinCount > 0) return 'ltr';
  if (latinCount === 0 && arabicCount > 0) return 'rtl';
  if (arabicCount === 0 && latinCount === 0) return 'rtl';

  // In mixed lectures, Arabic connectors often frame longer English technical names;
  // if Arabic makes up >= 22% of strong characters (or starts with Arabic), base direction is RTL.
  const trimmed = text.trim();
  const startsWithArabic = /^[\u0600-\u06FF]/.test(trimmed);
  const ratio = arabicCount / (arabicCount + latinCount);
  return startsWithArabic || ratio >= 0.22 ? 'rtl' : 'ltr';
}

/**
 * Split a mixed-language string into directional runs so English/technical runs
 * are wrapped inside <bdi dir="ltr"> without breaking RTL sentence order.
 */
export function segmentBidiRuns(text: string): BidiRun[] {
  if (!text) return [];
  const baseDir = detectTextDirection(text);

  // If the entire paragraph is LTR English with no Arabic, no per-phrase isolation needed
  if (baseDir === 'ltr' && !ARABIC_CHAR_RE.test(text)) {
    return [{ text, dir: 'ltr' }];
  }

  const runs: BidiRun[] = [];
  let lastIndex = 0;
  LATIN_PHRASE_RE.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = LATIN_PHRASE_RE.exec(text)) !== null) {
    const start = match.index;
    // Do not swallow sentence-ending punctuation (. : , ; ! ?) into the LTR run,
    // so Arabic sentence punctuation stays anchored at the visual end of the RTL sentence.
    let matchedText = match[0].replace(/[.:,;!?]+$/, '');
    if (!matchedText) continue;

    if (start > lastIndex) {
      runs.push({ text: text.slice(lastIndex, start), dir: 'neutral' });
    }
    runs.push({ text: matchedText, dir: 'ltr' });
    lastIndex = start + matchedText.length;
  }

  if (lastIndex < text.length) {
    runs.push({ text: text.slice(lastIndex), dir: 'neutral' });
  }

  return runs;
}

/**
 * Split a raw transcript into clean readable paragraphs without dropping any spoken words.
 * Respects manual double-newline paragraphs; if text is a long single block, gently breaks
 * after natural sentence boundaries every ~420 characters for reading comfort.
 */
export function splitIntoReadableParagraphs(transcript: string): string[] {
  const normalized = transcript.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const explicitParagraphs = normalized
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s*\n\s*/g, ' ').replace(/\s{2,}/g, ' ').trim())
    .filter(Boolean);

  const result: string[] = [];

  for (const para of explicitParagraphs) {
    if (para.length <= 520) {
      result.push(para);
      continue;
    }

    // Gently split very long unformatted lecture blocks at sentence punctuation (. ! ؟ ?)
    const sentences = para.match(/[^.!؟?]+[.!؟?]+(?:\s+|$)|[^.!؟?]+$/g);
    if (!sentences || sentences.length <= 1) {
      result.push(para);
      continue;
    }

    let bucket = '';
    for (const sentence of sentences) {
      const candidate = bucket ? `${bucket} ${sentence.trim()}` : sentence.trim();
      if (bucket.length >= 340 && candidate.length > 480) {
        result.push(bucket);
        bucket = sentence.trim();
      } else {
        bucket = candidate;
      }
    }
    if (bucket) result.push(bucket);
  }

  return result;
}
