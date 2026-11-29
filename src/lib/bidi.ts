/**
 * Bidirectional (Arabic RTL + English LTR) text rendering and paragraph formatting utilities.
 * Ensures mixed Arabic/English lecture sentences keep English technical terms, abbreviations,
 * numbers with Latin units, and formulas readable in LTR without reversing inside Arabic flow.
 */

export interface BidiRun {
  text: string;
  dir: 'ltr' | 'rtl' | 'neutral';
}

const ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g;
const LATIN_CHAR_RE = /[A-Za-z]/g;

/**
 * Matches contiguous English phrases, technical abbreviations, numbers with Latin units,
 * and formulas (e.g., "Machine Learning", "3D", "5G", "100mg/dL", "pH 7.4", "O(n log n)",
 * "C++", ".NET", "COVID-19", "H2O") so they are isolated cleanly inside <bdi dir="ltr">.
 */
const LATIN_TOKEN =
  '(?:\\.[A-Za-z][A-Za-z0-9_+#.%/:&=-]*|[0-9]+[A-Za-z][A-Za-z0-9_+#.%/:&=-]*|[A-Za-z][A-Za-z0-9_+#.%/:&^=-]*)';
const PAREN_EXPR = '(?:\\s*\\([A-Za-z0-9_+#.%/:&,^=\\s+-]+\\))?';
const CONTINUATION_TOKEN =
  '(?:[A-Za-z0-9][A-Za-z0-9_+#.%/:&^=-]*|\\.[A-Za-z0-9]+)';

const LATIN_PHRASE_RE = new RegExp(
  `${LATIN_TOKEN}${PAREN_EXPR}(?:(?:\\s+(?:=\\s*)?|[-/+^])${CONTINUATION_TOKEN}${PAREN_EXPR})*`,
  'g'
);

export function detectTextDirection(text: string): 'rtl' | 'ltr' {
  const arabicMatches = text.match(ARABIC_CHAR_RE);
  const latinMatches = text.match(LATIN_CHAR_RE);
  const arabicCount = arabicMatches ? arabicMatches.length : 0;
  const latinCount = latinMatches ? latinMatches.length : 0;

  if (arabicCount === 0 && latinCount > 0) return 'ltr';
  if (latinCount === 0 && arabicCount > 0) return 'rtl';
  if (arabicCount === 0 && latinCount === 0) return 'rtl';

  const trimmed = text.trim();
  const startsWithArabic = /^[\u0600-\u06FF]/.test(trimmed);
  const ratio = arabicCount / (arabicCount + latinCount);
  return startsWithArabic || ratio >= 0.22 ? 'rtl' : 'ltr';
}

/**
 * Split a mixed-language string into directional runs so English/technical runs
 * are wrapped inside <bdi dir="ltr"> without breaking RTL sentence order or trailing punctuation.
 */
export function segmentBidiRuns(text: string): BidiRun[] {
  if (!text) return [];
  const baseDir = detectTextDirection(text);

  if (baseDir === 'ltr' && !ARABIC_CHAR_RE.test(text)) {
    return [{ text, dir: 'ltr' }];
  }

  const runs: BidiRun[] = [];
  let lastIndex = 0;
  LATIN_PHRASE_RE.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = LATIN_PHRASE_RE.exec(text)) !== null) {
    const start = match.index;
    // Keep sentence-ending punctuation (. : , ; ! ? ، ؛ ؟) outside <bdi dir="ltr">
    const matchedText = match[0].replace(/[.:,;!?،؛؟]+$/, '').trimEnd();
    if (!matchedText || !/[A-Za-z]/.test(matchedText)) continue;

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
