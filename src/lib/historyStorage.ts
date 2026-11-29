import type { LectureLanguage, TranscriptSession } from '../types';

export const HISTORY_STORAGE_KEY = 'tafreegh_sessions_history_v1';
const MAX_SAVED_SESSIONS = 80;

function normalizeSessionLanguage(raw: unknown): LectureLanguage {
  if (raw === 'en') return 'en';
  if (raw === 'mixed' || raw === 'auto') return 'mixed';
  return 'ar';
}

function sanitizeStoredSession(item: Record<string, unknown>): TranscriptSession | null {
  if (typeof item.id !== 'string' || typeof item.transcript !== 'string') return null;
  const createdAt = typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString();
  const updatedAt = typeof item.updatedAt === 'string' ? item.updatedAt : createdAt;

  return {
    id: item.id,
    title: typeof item.title === 'string' && item.title.trim() ? item.title : 'Lecture',
    fileName: typeof item.fileName === 'string' ? item.fileName : 'audio',
    fileFormat: typeof item.fileFormat === 'string' ? item.fileFormat : 'AUDIO',
    fileSizeBytes: typeof item.fileSizeBytes === 'number' ? item.fileSizeBytes : 0,
    durationSeconds: typeof item.durationSeconds === 'number' ? item.durationSeconds : null,
    createdAt,
    updatedAt,
    status: item.status === 'cancelled' ? 'cancelled' : 'completed',
    engine:
      item.engine === 'offline' || item.engine === 'xai' ? item.engine : 'groq',
    modelUsed: typeof item.modelUsed === 'string' ? item.modelUsed : 'whisper-large-v3-turbo',
    audioLanguage: normalizeSessionLanguage(item.audioLanguage),
    terminologyUsed:
      typeof item.terminologyUsed === 'string' ? item.terminologyUsed : undefined,
    transcript: item.transcript,
    segments: Array.isArray(item.segments) ? (item.segments as TranscriptSession['segments']) : [],
    wordCount:
      typeof item.wordCount === 'number'
        ? item.wordCount
        : item.transcript.trim()
        ? item.transcript.trim().split(/\s+/).length
        : 0,
  };
}

export function loadTranscriptHistory(): { sessions: TranscriptSession[]; error: boolean } {
  try {
    if (typeof localStorage === 'undefined') {
      return { sessions: [], error: false };
    }
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return { sessions: [], error: false };
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { sessions: [], error: false };

    const valid: TranscriptSession[] = [];
    for (const item of parsed) {
      if (item && typeof item === 'object') {
        const clean = sanitizeStoredSession(item as Record<string, unknown>);
        if (clean) valid.push(clean);
      }
    }

    return {
      sessions: valid.sort(
        (a, b) =>
          new Date(b.updatedAt || b.createdAt).getTime() -
          new Date(a.updatedAt || a.createdAt).getTime()
      ),
      error: false,
    };
  } catch (err) {
    console.error('[Tafreegh History] Failed to load history:', err);
    return { sessions: [], error: true };
  }
}

export function saveTranscriptHistory(sessions: TranscriptSession[]): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    const trimmed = sessions.slice(0, MAX_SAVED_SESSIONS);
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(trimmed));
    return true;
  } catch (err) {
    console.error('[Tafreegh History] Failed to persist history:', err);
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
  const trimmed = newTitle.trim();
  if (!trimmed) return existing;
  const next = existing.map((s) =>
    s.id === sessionId
      ? { ...s, title: trimmed, updatedAt: new Date().toISOString() }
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
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(HISTORY_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
  return [];
}

/**
 * Build a portable JSON backup string (contains ONLY local transcript history — NEVER API keys).
 */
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

/**
 * Validate and merge an imported JSON backup into existing sessions without losing data.
 */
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
