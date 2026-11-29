import type { TerminologyPreset } from '../types';

export const TERMINOLOGY_PRESETS_KEY = 'tafreegh_terminology_presets_v1';
export const ACTIVE_TERMINOLOGY_DRAFT_KEY = 'tafreegh_active_terminology_v1';

/**
 * Groq / OpenAI Whisper documents a strict 224-token limit on the `prompt` parameter.
 * Because Arabic characters and technical subwords average ~2.5–3.2 characters per Whisper token,
 * capping the prompt at ~520 characters (~140–185 tokens) safely respects the 224-token ceiling.
 */
export const WHISPER_PROMPT_MAX_TOKENS = 224;
export const SAFE_PROMPT_CHAR_BUDGET = 520;

/**
 * Conservative Whisper token estimator (counts Latin subwords + Arabic words * 2.2)
 */
export function estimateWhisperTokens(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;

  let tokens = 0;
  const words = trimmed.split(/\s+/);
  for (const word of words) {
    const hasArabic = /[\u0600-\u06FF]/.test(word);
    if (hasArabic) {
      // Whisper BPE splits Arabic words into ~2–3.5 tokens on average
      tokens += Math.max(2, Math.ceil(word.length * 0.55));
    } else {
      tokens += Math.max(1, Math.ceil(word.length / 4));
    }
  }
  return tokens;
}

/**
 * Build a Whisper `prompt` string combining user-supplied Lecture Terminology and
 * concise tail context from the immediately preceding chunk, strictly <= 224 tokens.
 */
export function buildWhisperPrompt(
  lectureTerminology: string,
  previousChunkTranscript: string = ''
): string {
  const cleanTerms = lectureTerminology
    .split(/[,،;\n]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  // Deduplicate terms case-insensitively
  const seen = new Set<string>();
  const uniqueTerms: string[] = [];
  for (const term of cleanTerms) {
    const lower = term.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      uniqueTerms.push(term);
    }
  }

  let termsPart = '';
  for (const term of uniqueTerms) {
    const candidate = termsPart ? `${termsPart}, ${term}` : term;
    if (
      candidate.length > SAFE_PROMPT_CHAR_BUDGET * 0.68 ||
      estimateWhisperTokens(candidate) > 145
    ) {
      break;
    }
    termsPart = candidate;
  }

  // Extract only the last ~24 words from the previous chunk to preserve sentence continuity
  // without causing Whisper prompt-echo hallucinations.
  const prevWords = previousChunkTranscript
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  const tailWords = prevWords.slice(-24);

  let tailPart = '';
  for (let i = tailWords.length - 1; i >= 0; i--) {
    const candidate = tailPart ? `${tailWords[i]} ${tailPart}` : tailWords[i];
    const combined = termsPart ? `${termsPart}. ${candidate}` : candidate;
    if (
      combined.length > SAFE_PROMPT_CHAR_BUDGET ||
      estimateWhisperTokens(combined) > WHISPER_PROMPT_MAX_TOKENS - 16
    ) {
      break;
    }
    tailPart = candidate;
  }

  if (termsPart && tailPart) {
    return `${termsPart}. ${tailPart}`;
  }
  return termsPart || tailPart;
}

/**
 * Deduplicate overlapping boundary words when adjacent audio chunks share a small (~1.5s) overlap.
 */
export function mergeChunkTextWithoutDuplicates(
  accumulatedText: string,
  newChunkText: string,
  separator = '\n\n'
): string {
  const prevTrimmed = accumulatedText.trimEnd();
  const nextTrimmed = newChunkText.trim();
  if (!prevTrimmed) return nextTrimmed;
  if (!nextTrimmed) return prevTrimmed;

  const normalizeWord = (w: string) =>
    w.replace(/[.,!؟?،؛:"'()[\]{}]/g, '').toLowerCase();

  const prevWords = prevTrimmed.split(/\s+/);
  const nextWords = nextTrimmed.split(/\s+/);
  const maxOverlapCheck = Math.min(14, prevWords.length, nextWords.length);

  let overlapCount = 0;
  for (let len = maxOverlapCheck; len >= 2; len--) {
    let matches = true;
    for (let j = 0; j < len; j++) {
      const pw = normalizeWord(prevWords[prevWords.length - len + j]);
      const nw = normalizeWord(nextWords[j]);
      if (!pw || pw !== nw) {
        matches = false;
        break;
      }
    }
    if (matches) {
      overlapCount = len;
      break;
    }
  }

  const remainingNext =
    overlapCount > 0 ? nextWords.slice(overlapCount).join(' ').trim() : nextTrimmed;
  if (!remainingNext) return prevTrimmed;
  return `${prevTrimmed}${separator}${remainingNext}`;
}

export function loadTerminologyPresets(): TerminologyPreset[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(TERMINOLOGY_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is TerminologyPreset =>
        p && typeof p.id === 'string' && typeof p.name === 'string' && typeof p.terms === 'string'
    );
  } catch {
    return [];
  }
}

export function saveTerminologyPreset(
  existing: TerminologyPreset[],
  name: string,
  terms: string
): TerminologyPreset[] {
  const cleanName = name.trim();
  const cleanTerms = terms.trim();
  if (!cleanName || !cleanTerms) return existing;

  const preset: TerminologyPreset = {
    id: `term_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: cleanName,
    terms: cleanTerms,
    createdAt: new Date().toISOString(),
  };
  const next = [preset, ...existing.filter((p) => p.name !== cleanName)].slice(0, 25);
  try {
    localStorage.setItem(TERMINOLOGY_PRESETS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function deleteTerminologyPreset(
  existing: TerminologyPreset[],
  id: string
): TerminologyPreset[] {
  const next = existing.filter((p) => p.id !== id);
  try {
    localStorage.setItem(TERMINOLOGY_PRESETS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function getStoredDraftTerminology(): string {
  try {
    if (typeof localStorage === 'undefined') return '';
    return localStorage.getItem(ACTIVE_TERMINOLOGY_DRAFT_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredDraftTerminology(terms: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (terms.trim()) {
      localStorage.setItem(ACTIVE_TERMINOLOGY_DRAFT_KEY, terms);
    } else {
      localStorage.removeItem(ACTIVE_TERMINOLOGY_DRAFT_KEY);
    }
  } catch {
    // ignore
  }
}
