import type { LectureLanguage, TranscriptSegment, TranscriptSession } from '../types';

export const HISTORY_STORAGE_KEY = 'tafreegh_sessions_v1';
const MAX_SAVED_SESSIONS = 40;

export interface HistoryLoadResult {
  sessions: TranscriptSession[];
  error: boolean;
}

function normalizeStoredLanguage(raw: unknown): LectureLanguage {
  if (raw === 'ar') return 'ar';
  if (raw === 'en') return 'en';
  return 'auto';
}

function sanitizeStoredSession(raw: Record<string, unknown>): TranscriptSession | null {
  if (typeof raw.id !== 'string' || typeof raw.transcript !== 'string') {
    return null;
  }

  const segments: TranscriptSegment[] = Array.isArray(raw.segments)
    ? raw.segments
        .filter(
          (seg): seg is Record<string, unknown> =>
            Boolean(seg) &&
            typeof seg === 'object' &&
            typeof (seg as Record<string, unknown>).startSec === 'number' &&
            typeof (seg as Record<string, unknown>).endSec === 'number' &&
            typeof (seg as Record<string, unknown>).text === 'string'
        )
        .map((seg, idx) => ({
          id: typeof seg.id === 'string' ? seg.id : `seg_${idx}`,
          startSec: Number(seg.startSec),
          endSec: Number(seg.endSec),
          text: String(seg.text),
          avgLogprob: typeof seg.avgLogprob === 'number' ? seg.avgLogprob : undefined,
          noSpeechProb: typeof seg.noSpeechProb === 'number' ? seg.noSpeechProb : undefined,
          compressionRatio:
            typeof seg.compressionRatio === 'number' ? seg.compressionRatio : undefined,
          quality:
            seg.quality === 'needs-review' ||
            seg.quality === 'low-confidence' ||
            seg.quality === 'possible-silence' ||
            seg.quality === 'good'
              ? seg.quality
              : undefined,
        }))
    : [];

  return {
    id: raw.id,
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title : 'محاضرة بدون عنوان',
    fileName: typeof raw.fileName === 'string' ? raw.fileName : 'audio',
    fileFormat: typeof raw.fileFormat === 'string' ? raw.fileFormat : 'AUDIO',
    fileSizeBytes: typeof raw.fileSizeBytes === 'number' ? raw.fileSizeBytes : 0,
    durationSeconds: typeof raw.durationSeconds === 'number' ? raw.durationSeconds : null,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    status: raw.status === 'cancelled' ? 'cancelled' : 'completed',
    modelUsed: typeof raw.modelUsed === 'string' ? raw.modelUsed : 'whisper-large-v3-turbo',
    audioLanguage: normalizeStoredLanguage(raw.audioLanguage),
    audioModeUsed: raw.audioModeUsed === 'optimized' ? 'optimized' : 'original',
    transcript: raw.transcript,
    segments,
    wordCount: typeof raw.wordCount === 'number' ? raw.wordCount : 0,
  };
}

export function loadTranscriptHistory(): HistoryLoadResult {
  try {
    if (typeof localStorage === 'undefined') {
      return { sessions: [], error: false };
    }
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return { sessions: [], error: false };

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { sessions: [], error: true };

    const valid: TranscriptSession[] = [];
    for (const item of parsed) {
      if (item && typeof item === 'object') {
        const clean = sanitizeStoredSession(item as Record<string, unknown>);
        if (clean) valid.push(clean);
      }
    }
    return { sessions: valid, error: false };
  } catch {
    return { sessions: [], error: true };
  }
}

export function saveTranscriptHistory(sessions: TranscriptSession[]): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    const trimmed = sessions.slice(0, MAX_SAVED_SESSIONS);
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(trimmed));
    return true;
  } catch {
    return false;
  }
}

export function upsertTranscriptSession(
  existing: TranscriptSession[],
  session: TranscriptSession
): TranscriptSession[] {
  const withoutCurrent = existing.filter((s) => s.id !== session.id);
  const next = [session, ...withoutCurrent].slice(0, MAX_SAVED_SESSIONS);
  saveTranscriptHistory(next);
  return next;
}

export function renameTranscriptSession(
  existing: TranscriptSession[],
  sessionId: string,
  newTitle: string
): TranscriptSession[] {
  const cleanTitle = newTitle.trim();
  if (!cleanTitle) return existing;
  const next = existing.map((s) =>
    s.id === sessionId
      ? { ...s, title: cleanTitle, updatedAt: new Date().toISOString() }
      : s
  );
  saveTranscriptHistory(next);
  return next;
}

export function deleteTranscriptSession(
  existing: TranscriptSession[],
  sessionId: string
): TranscriptSession[] {
  const next = existing.filter((s) => s.id !== sessionId);
  saveTranscriptHistory(next);
  return next;
}

export function clearAllTranscriptHistory(): TranscriptSession[] {
  saveTranscriptHistory([]);
  return [];
}

export function buildHistoryBackupJson(sessions: TranscriptSession[]): string {
  return JSON.stringify(
    {
      schema: 'tafreegh-history-backup-v1',
      exportedAt: new Date().toISOString(),
      count: sessions.length,
      sessions,
    },
    null,
    2
  );
}

export function importHistoryBackupJson(
  rawJson: string,
  existing: TranscriptSession[]
): { sessions: TranscriptSession[]; importedCount: number } {
  const parsed = JSON.parse(rawJson) as
    | TranscriptSession[]
    | { schema?: string; sessions?: unknown[] };

  const rawArray = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.sessions)
    ? parsed.sessions
    : null;

  if (!rawArray) {
    throw new Error('Invalid backup format: missing sessions array.');
  }

  const imported: TranscriptSession[] = [];
  for (const item of rawArray) {
    if (item && typeof item === 'object') {
      const clean = sanitizeStoredSession(item as Record<string, unknown>);
      if (clean) imported.push(clean);
    }
  }

  const byId = new Map<string, TranscriptSession>();
  for (const s of existing) byId.set(s.id, s);
  for (const s of imported) byId.set(s.id, s);

  const merged = Array.from(byId.values())
    .sort(
      (a, b) =>
        new Date(b.updatedAt || b.createdAt).getTime() -
        new Date(a.updatedAt || a.createdAt).getTime()
    )
    .slice(0, MAX_SAVED_SESSIONS);

  saveTranscriptHistory(merged);
  return { sessions: merged, importedCount: imported.length };
}

export function createSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
