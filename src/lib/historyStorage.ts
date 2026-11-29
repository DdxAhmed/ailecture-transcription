import type { TranscriptSession } from '../types';

export const HISTORY_STORAGE_KEY = 'tafreegh_sessions_history_v1';
const MAX_SAVED_SESSIONS = 60;

export function loadTranscriptHistory(): { sessions: TranscriptSession[]; error: boolean } {
  try {
    if (typeof localStorage === 'undefined') {
      return { sessions: [], error: false };
    }
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return { sessions: [], error: false };
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return { sessions: [], error: false };

    const valid = parsed.filter(
      (item): item is TranscriptSession =>
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.transcript === 'string'
    );

    return {
      sessions: valid.sort(
        (a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()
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

export function deleteTranscriptSession(
  existing: TranscriptSession[],
  sessionId: string
): TranscriptSession[] {
  const next = existing.filter((s) => s.id !== sessionId);
  saveTranscriptHistory(next);
  return next;
}

export function createSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
