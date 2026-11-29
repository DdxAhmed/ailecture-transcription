import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { interpolate, type Translations } from '../i18n/translations';
import {
  exportTranscriptAsDocx,
  exportTranscriptAsMarkdown,
  exportTranscriptAsPdf,
  exportTranscriptAsSrt,
  exportTranscriptAsTxt,
  exportTranscriptAsVtt,
  type ExportFormat,
} from '../lib/export';
import { formatDurationClock, formatSessionDate, formatWordCount } from '../lib/format';
import type { TranscriptSession, UiLanguage } from '../types';

interface HistoryPageProps {
  t: Translations;
  uiLanguage: UiLanguage;
  sessions: TranscriptSession[];
  hasLoadError: boolean;
  onOpenSession: (session: TranscriptSession, startInEditMode?: boolean) => void;
  onRenameSession: (sessionId: string, newTitle: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onExportBackup: () => void;
  onImportBackup: (rawJson: string) => { ok: boolean; importedCount: number };
  onStartNew: () => void;
  onShowToast: (message: string, tone?: 'info' | 'success' | 'warning' | 'danger') => void;
}

export function HistoryPage({
  t,
  uiLanguage,
  sessions,
  hasLoadError,
  onOpenSession,
  onRenameSession,
  onDeleteSession,
  onExportBackup,
  onImportBackup,
  onStartNew,
  onShowToast,
}: HistoryPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [exportOpenId, setExportOpenId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState<string>('');
  const [confirmDeleteSession, setConfirmDeleteSession] = useState<TranscriptSession | null>(null);

  const importInputRef = useRef<HTMLInputElement | null>(null);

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

  const handleExport = (session: TranscriptSession, format: ExportFormat) => {
    const hasSegs = Boolean(session.segments && session.segments.length > 0);
    const payload = {
      title: session.title,
      transcript: session.transcript,
      segments: session.segments,
      includeTimestamps: hasSegs,
      durationSeconds: session.durationSeconds,
      uiLanguage,
    };

    switch (format) {
      case 'txt':
        exportTranscriptAsTxt(payload);
        onShowToast(t.editor.exportedTxtToast, 'success');
        break;
      case 'md':
        exportTranscriptAsMarkdown(payload);
        onShowToast(t.editor.exportedMdToast, 'success');
        break;
      case 'docx':
        exportTranscriptAsDocx(payload);
        onShowToast(t.editor.exportedDocxToast, 'success');
        break;
      case 'pdf':
        exportTranscriptAsPdf(payload);
        onShowToast(t.editor.exportedPdfToast, 'info');
        break;
      case 'srt':
        exportTranscriptAsSrt(payload);
        onShowToast(t.editor.exportedSrtToast, 'success');
        break;
      case 'vtt':
        exportTranscriptAsVtt(payload);
        onShowToast(t.editor.exportedVttToast, 'success');
        break;
    }
    setExportOpenId(null);
  };

  const handleImportChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = onImportBackup(text);
      if (res.ok) {
        onShowToast(
          interpolate(t.history.backupImportedToast, { count: res.importedCount }),
          'success'
        );
      } else {
        onShowToast(t.history.backupImportError, 'danger');
      }
    } catch {
      onShowToast(t.history.backupImportError, 'danger');
    }
  };

  return (
    <div className="page-stack page-enter">
      <header className="page-header">
        <div>
          <h1 className="page-title">{t.history.pageTitle}</h1>
          <p className="page-subtitle">{t.history.pageSubtitle}</p>
        </div>

        <div className="inline-actions">
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            className="visually-hidden-input"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => void handleImportChange(e)}
          />
          {sessions.length > 0 && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                onExportBackup();
                onShowToast(t.history.backupExportedToast, 'success');
              }}
            >
              {t.history.exportBackupBtn}
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => importInputRef.current?.click()}
          >
            {t.history.importBackupBtn}
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={onStartNew}>
            {t.home.uploadCta}
          </button>
        </div>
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
          aria-label={t.history.sortNewest}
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
          {filteredSessions.map((session) => {
            const isRenaming = renamingId === session.id;
            const hasSegments = Boolean(session.segments && session.segments.length > 0);

            return (
              <article key={session.id} className="surface-card history-session-card">
                <div className="history-card-header">
                  <div className="history-title-group">
                    {isRenaming ? (
                      <div className="history-rename-row">
                        <input
                          type="text"
                          className="text-input"
                          dir="auto"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          aria-label={t.history.renameAction}
                        />
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            if (renameDraft.trim()) {
                              onRenameSession(session.id, renameDraft.trim());
                              onShowToast(t.history.renamedToast, 'success');
                            }
                            setRenamingId(null);
                          }}
                        >
                          {t.history.renameSave}
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setRenamingId(null)}
                        >
                          {t.history.renameCancel}
                        </button>
                      </div>
                    ) : (
                      <h2 className="history-card-title" dir="auto">
                        {session.title}
                      </h2>
                    )}

                    <div className="history-meta-row">
                      <span>{formatSessionDate(session.updatedAt || session.createdAt, uiLanguage)}</span>
                      {session.durationSeconds !== null && (
                        <span>
                          <bdi dir="ltr">{formatDurationClock(session.durationSeconds)}</bdi>
                        </span>
                      )}
                      <span className="format-pill format-pill-sm">
                        <bdi dir="ltr">{session.fileFormat}</bdi>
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
                      <span>
                        <bdi dir="ltr">{formatWordCount(session.wordCount, uiLanguage)}</bdi>
                      </span>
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
                    onClick={() => {
                      setRenamingId(session.id);
                      setRenameDraft(session.title);
                    }}
                  >
                    {t.history.renameAction}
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
                      aria-expanded={exportOpenId === session.id}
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
                          onClick={() => handleExport(session, 'md')}
                        >
                          {t.editor.exportMd}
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
                        {hasSegments && (
                          <>
                            <button
                              type="button"
                              role="menuitem"
                              className="dropdown-item"
                              onClick={() => handleExport(session, 'srt')}
                            >
                              {t.editor.exportSrt}
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              className="dropdown-item"
                              onClick={() => handleExport(session, 'vtt')}
                            >
                              {t.editor.exportVtt}
                            </button>
                          </>
                        )}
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
            );
          })}
        </div>
      )}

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
