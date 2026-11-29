import { useMemo, useState } from 'react';
import { interpolate, type Translations } from '../i18n/translations';
import {
  exportTranscriptAsDocx,
  exportTranscriptAsPdf,
  exportTranscriptAsTxt,
} from '../lib/export';
import { formatDurationClock, formatSessionDate, formatWordCount } from '../lib/format';
import type { TranscriptSession, UiLanguage } from '../types';

interface HistoryPageProps {
  t: Translations;
  uiLanguage: UiLanguage;
  sessions: TranscriptSession[];
  hasLoadError: boolean;
  onOpenSession: (session: TranscriptSession, startInEditMode?: boolean) => void;
  onDeleteSession: (sessionId: string) => void;
  onStartNew: () => void;
  onShowToast: (message: string, tone?: 'info' | 'success' | 'warning' | 'danger') => void;
}

export function HistoryPage({
  t,
  uiLanguage,
  sessions,
  hasLoadError,
  onOpenSession,
  onDeleteSession,
  onStartNew,
  onShowToast,
}: HistoryPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [exportOpenId, setExportOpenId] = useState<string | null>(null);
  const [confirmDeleteSession, setConfirmDeleteSession] = useState<TranscriptSession | null>(null);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? sessions.filter(
          (s) =>
            s.title.toLowerCase().includes(q) ||
            s.fileName.toLowerCase().includes(q) ||
            s.transcript.toLowerCase().includes(q)
        )
      : [...sessions];

    list.sort((a, b) => {
      const ta = new Date(a.updatedAt || a.createdAt).getTime();
      const tb = new Date(b.updatedAt || b.createdAt).getTime();
      return sortOrder === 'newest' ? tb - ta : ta - tb;
    });
    return list;
  }, [searchQuery, sessions, sortOrder]);

  const handleCopySession = async (session: TranscriptSession) => {
    try {
      await navigator.clipboard.writeText(session.transcript);
      onShowToast(t.editor.copiedToast, 'success');
    } catch {
      onShowToast(t.editor.copyFallbackToast, 'warning');
    }
  };

  const handleExport = (session: TranscriptSession, format: 'txt' | 'docx' | 'pdf') => {
    const payload = {
      title: session.title,
      transcript: session.transcript,
      segments: session.segments,
      includeTimestamps: session.segments && session.segments.length > 0,
      durationSeconds: session.durationSeconds,
      uiLanguage,
    };
    if (format === 'txt') {
      exportTranscriptAsTxt(payload);
      onShowToast(t.editor.exportedTxtToast, 'success');
    } else if (format === 'docx') {
      exportTranscriptAsDocx(payload);
      onShowToast(t.editor.exportedDocxToast, 'success');
    } else {
      exportTranscriptAsPdf(payload);
      onShowToast(t.editor.exportedPdfToast, 'info');
    }
    setExportOpenId(null);
  };

  return (
    <div className="page-stack page-enter">
      <header className="page-header">
        <div>
          <h1 className="page-title">{t.history.pageTitle}</h1>
          <p className="page-subtitle">{t.history.pageSubtitle}</p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={onStartNew}>
          {t.home.uploadCta}
        </button>
      </header>

      {hasLoadError && (
        <div className="error-banner" role="alert">
          <p>{t.history.loadError}</p>
        </div>
      )}

      {/* Search & Sort Controls */}
      <div className="history-toolbar surface-card">
        <input
          type="search"
          className="text-input history-search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t.history.searchPlaceholder}
          aria-label={t.history.searchPlaceholder}
        />

        <select
          className="select-control history-sort-select"
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
          aria-label={t.history.colDate}
        >
          <option value="newest">{t.history.sortNewest}</option>
          <option value="oldest">{t.history.sortOldest}</option>
        </select>
      </div>

      {sessions.length === 0 ? (
        <section className="surface-card empty-state-box">
          <h3>{t.history.emptyTitle}</h3>
          <p>{t.history.emptyDesc}</p>
          <button type="button" className="btn btn-primary" onClick={onStartNew}>
            {t.history.emptyCta}
          </button>
        </section>
      ) : filteredSessions.length === 0 ? (
        <section className="surface-card empty-state-box">
          <p>{t.history.noSearchResults}</p>
        </section>
      ) : (
        <div className="history-list">
          {filteredSessions.map((session) => (
            <article key={session.id} className="surface-card history-session-card">
              <div className="history-card-header">
                <div className="history-title-group">
                  <h2 className="history-card-title" dir="auto">
                    {session.title}
                  </h2>
                  <div className="history-meta-row">
                    <span>{formatSessionDate(session.updatedAt || session.createdAt, uiLanguage)}</span>
                    {session.durationSeconds !== null && (
                      <span dir="ltr">{formatDurationClock(session.durationSeconds)}</span>
                    )}
                    <span className="format-pill format-pill-sm" dir="ltr">
                      {session.fileFormat}
                    </span>
                    <span
                      className={`status-pill ${
                        session.status === 'completed' ? 'tone-success' : 'tone-warning'
                      }`}
                    >
                      {session.status === 'completed'
                        ? t.history.statusCompleted
                        : t.history.statusCancelled}
                    </span>
                    <span>{formatWordCount(session.wordCount, uiLanguage)}</span>
                  </div>
                </div>
              </div>

              <p className="history-preview" dir="auto">
                {session.transcript.slice(0, 180)}
                {session.transcript.length > 180 ? '…' : ''}
              </p>

              <div className="history-card-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onOpenSession(session, false)}
                >
                  {t.history.openAction}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onOpenSession(session, true)}
                >
                  {t.history.editAction}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => void handleCopySession(session)}
                >
                  {t.history.copyAction}
                </button>

                <div className="export-dropdown">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      setExportOpenId((prev) => (prev === session.id ? null : session.id))
                    }
                  >
                    {t.history.exportAction} ▾
                  </button>
                  {exportOpenId === session.id && (
                    <div className="dropdown-menu" role="menu">
                      <button
                        type="button"
                        role="menuitem"
                        className="dropdown-item"
                        onClick={() => handleExport(session, 'txt')}
                      >
                        {t.editor.exportTxt}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="dropdown-item"
                        onClick={() => handleExport(session, 'docx')}
                      >
                        {t.editor.exportDocx}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="dropdown-item"
                        onClick={() => handleExport(session, 'pdf')}
                      >
                        {t.editor.exportPdf}
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  className="btn btn-ghost-danger btn-sm"
                  onClick={() => setConfirmDeleteSession(session)}
                >
                  {t.history.deleteAction}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Confirmation Dialog for Deleting a Session */}
      {confirmDeleteSession && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmDeleteSession(null);
          }}
        >
          <div className="modal-card modal-card-sm">
            <h2 id="confirm-delete-title" className="modal-title">
              {t.history.confirmDeleteTitle}
            </h2>
            <p className="modal-body-text">
              {interpolate(t.history.confirmDeleteBody, {
                title: confirmDeleteSession.title,
              })}
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  onDeleteSession(confirmDeleteSession.id);
                  setConfirmDeleteSession(null);
                  onShowToast(t.history.deletedToast, 'info');
                }}
              >
                {t.history.confirmDeleteBtn}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmDeleteSession(null)}
              >
                {t.history.cancelDeleteBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
