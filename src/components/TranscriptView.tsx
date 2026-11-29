import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { interpolate, type Translations } from '../i18n/translations';
import {
  detectTextDirection,
  segmentBidiRuns,
  splitIntoReadableParagraphs,
} from '../lib/bidi';
import {
  exportTranscriptAsDocx,
  exportTranscriptAsMarkdown,
  exportTranscriptAsPdf,
  exportTranscriptAsSrt,
  exportTranscriptAsTxt,
  exportTranscriptAsVtt,
} from '../lib/export';
import { countWords, formatDurationClock, formatWordCount } from '../lib/format';
import { classifySegmentQuality, countFlaggedSegments } from '../lib/quality';
import type {
  SegmentQualityLevel,
  TranscriptFontSize,
  TranscriptSegment,
  UiLanguage,
} from '../types';

interface TranscriptViewProps {
  t: Translations;
  uiLanguage: UiLanguage;
  title: string;
  onTitleChange: (title: string) => void;
  transcript: string;
  segments: TranscriptSegment[];
  isBusy: boolean;
  saveStatus: 'saved' | 'saving' | 'unsaved';
  fontSize: TranscriptFontSize;
  onFontSizeChange: (size: TranscriptFontSize) => void;
  durationSeconds?: number | null;
  currentPlaybackTime?: number;
  initialEditMode?: boolean;
  onSeekTo?: (seconds: number) => void;
  onChange: (value: string) => void;
  onUpdateSegmentText?: (segmentId: string, newText: string) => void;
  onClear: () => void;
  onShowToast: (message: string, tone?: 'info' | 'success' | 'warning' | 'danger') => void;
}

const FONT_SIZE_ORDER: TranscriptFontSize[] = ['sm', 'md', 'lg', 'xl'];

function highlightSearchText(text: string, query: string): Array<{ part: string; match: boolean }> {
  const q = query.trim();
  if (!q) return [{ part: text, match: false }];

  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(${escaped})`, 'gi');
  const pieces = text.split(re);
  return pieces
    .filter((p) => p.length > 0)
    .map((part) => ({
      part,
      match: part.toLowerCase() === q.toLowerCase(),
    }));
}

function BidiParagraphContent({ text, query }: { text: string; query: string }) {
  const runs = useMemo(() => segmentBidiRuns(text), [text]);

  return (
    <>
      {runs.map((run, idx) => {
        const chunks = highlightSearchText(run.text, query);
        const content = chunks.map((c, cIdx) =>
          c.match ? (
            <mark key={cIdx} className="search-highlight">
              {c.part}
            </mark>
          ) : (
            <Fragment key={cIdx}>{c.part}</Fragment>
          )
        );

        if (run.dir === 'ltr') {
          return (
            <bdi key={idx} dir="ltr" className="bidi-ltr-run">
              {content}
            </bdi>
          );
        }
        return <Fragment key={idx}>{content}</Fragment>;
      })}
    </>
  );
}

export function TranscriptView({
  t,
  uiLanguage,
  title,
  onTitleChange,
  transcript,
  segments,
  isBusy,
  saveStatus,
  fontSize,
  onFontSizeChange,
  durationSeconds,
  currentPlaybackTime = -1,
  initialEditMode = false,
  onSeekTo,
  onChange,
  onUpdateSegmentText,
  onClear,
  onShowToast,
}: TranscriptViewProps) {
  const [isEditing, setIsEditing] = useState(initialEditMode);
  const [searchQuery, setSearchQuery] = useState('');
  const [showTimestamps, setShowTimestamps] = useState(true);
  const [reviewFilterOnly, setReviewFilterOnly] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  // Inline single-segment editor state (preserves startSec & endSec timestamps)
  const [editingSegmentId, setEditingSegmentId] = useState<string | null>(null);
  const [editingSegmentDraft, setEditingSegmentDraft] = useState<string>('');

  // Undo / Redo stacks for Full-Text Edit Mode
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);

  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const readAreaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setIsEditing(initialEditMode);
  }, [initialEditMode]);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [exportMenuOpen]);

  useEffect(() => {
    if (isBusy && readAreaRef.current) {
      readAreaRef.current.scrollTop = readAreaRef.current.scrollHeight;
    }
  }, [isBusy, transcript]);

  const words = useMemo(() => countWords(transcript), [transcript]);
  const hasContent = words > 0;
  const paragraphs = useMemo(() => splitIntoReadableParagraphs(transcript), [transcript]);
  const hasRealSegments = segments.length > 0;

  const normalizedSegments = useMemo(
    () =>
      segments.map((seg) => ({
        ...seg,
        quality: seg.quality ?? classifySegmentQuality(seg),
      })),
    [segments]
  );

  const flaggedSummary = useMemo(
    () => countFlaggedSegments(normalizedSegments),
    [normalizedSegments]
  );
  const flaggedCount = flaggedSummary.totalFlagged;

  useEffect(() => {
    if (flaggedCount === 0 && reviewFilterOnly) {
      setReviewFilterOnly(false);
    }
  }, [flaggedCount, reviewFilterOnly]);

  const displayedSegments = useMemo(
    () =>
      reviewFilterOnly
        ? normalizedSegments.filter((s) => s.quality && s.quality !== 'good')
        : normalizedSegments,
    [normalizedSegments, reviewFilterOnly]
  );

  const searchMatchCount = useMemo(() => {
    const q = searchQuery.trim();
    if (!q || !transcript) return 0;
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matches = transcript.match(new RegExp(escaped, 'gi'));
    return matches ? matches.length : 0;
  }, [searchQuery, transcript]);

  const handleEditChange = (nextVal: string) => {
    setUndoStack((prev) => [...prev.slice(-29), transcript]);
    setRedoStack([]);
    onChange(nextVal);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, transcript]);
    onChange(previous);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, transcript]);
    onChange(next);
  };

  const handleCopyAll = async () => {
    if (!hasContent) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(transcript);
      } else {
        const temp = document.createElement('textarea');
        temp.value = transcript;
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        temp.remove();
      }
      onShowToast(t.editor.copiedToast, 'success');
    } catch {
      onShowToast(t.editor.copyFallbackToast, 'warning');
    }
  };

  const exportPayload = {
    title: title.trim() || (uiLanguage === 'ar' ? 'تفريغ-محاضرة' : 'lecture-transcript'),
    transcript,
    segments: hasRealSegments ? normalizedSegments : undefined,
    includeTimestamps: hasRealSegments && showTimestamps,
    durationSeconds,
    uiLanguage,
  };

  const handleExportTxt = () => {
    if (!hasContent) return;
    exportTranscriptAsTxt(exportPayload);
    setExportMenuOpen(false);
    onShowToast(t.editor.exportedTxtToast, 'success');
  };

  const handleExportMd = () => {
    if (!hasContent) return;
    exportTranscriptAsMarkdown(exportPayload);
    setExportMenuOpen(false);
    onShowToast(t.editor.exportedMdToast, 'success');
  };

  const handleExportDocx = () => {
    if (!hasContent) return;
    exportTranscriptAsDocx(exportPayload);
    setExportMenuOpen(false);
    onShowToast(t.editor.exportedDocxToast, 'success');
  };

  const handleExportPdf = () => {
    if (!hasContent) return;
    exportTranscriptAsPdf(exportPayload);
    setExportMenuOpen(false);
    onShowToast(t.editor.exportedPdfToast, 'info');
  };

  const handleExportSrt = () => {
    if (!hasRealSegments) return;
    exportTranscriptAsSrt(exportPayload);
    setExportMenuOpen(false);
    onShowToast(t.editor.exportedSrtToast, 'success');
  };

  const handleExportVtt = () => {
    if (!hasRealSegments) return;
    exportTranscriptAsVtt(exportPayload);
    setExportMenuOpen(false);
    onShowToast(t.editor.exportedVttToast, 'success');
  };

  const getQualityBadgeLabel = (quality?: SegmentQualityLevel): string | null => {
    if (!quality || quality === 'good') return null;
    if (quality === 'low-confidence') return t.editor.qualityLowConfidence;
    if (quality === 'possible-silence') return t.editor.qualityPossibleSilence;
    return t.editor.qualityNeedsReview;
  };

  const fontIndex = FONT_SIZE_ORDER.indexOf(fontSize);
  const canShrinkFont = fontIndex > 0;
  const canGrowFont = fontIndex < FONT_SIZE_ORDER.length - 1;

  const canRenderSegments = !isEditing && hasRealSegments && (showTimestamps || reviewFilterOnly);

  return (
    <section className="surface-card editor-card" aria-label={t.editor.titlePlaceholder}>
      {/* Document Title + Live Save & Review Badges */}
      <div className="editor-header-row">
        <input
          type="text"
          className="editor-title-input"
          dir="auto"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder={t.editor.titlePlaceholder}
          aria-label={t.editor.titlePlaceholder}
        />

        <div className="editor-meta-badges">
          <span className="meta-badge">
            <bdi dir="ltr">{formatWordCount(words, uiLanguage)}</bdi>
          </span>

          {flaggedCount > 0 && (
            <button
              type="button"
              className={`meta-badge review-counter-badge ${reviewFilterOnly ? 'is-active' : ''}`}
              title={t.editor.filterReviewOnly}
              aria-pressed={reviewFilterOnly}
              onClick={() => {
                setIsEditing(false);
                setReviewFilterOnly((v) => !v);
              }}
            >
              <span>⚠</span>
              <span>{interpolate(t.editor.reviewCountBadge, { count: flaggedCount })}</span>
            </button>
          )}

          <span className={`meta-badge save-badge ${isBusy ? 'is-live' : `is-${saveStatus}`}`}>
            {isBusy
              ? t.editor.liveStreaming
              : saveStatus === 'saving'
              ? t.editor.saving
              : saveStatus === 'unsaved'
              ? t.editor.unsaved
              : t.editor.savedAuto}
          </span>
        </div>
      </div>

      {/* Professional Editor Toolbar */}
      <div className="editor-toolbar">
        <div className="toolbar-group">
          <button
            type="button"
            className={`btn btn-sm ${!isEditing ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setIsEditing(false)}
          >
            {t.editor.readMode}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${isEditing ? 'btn-primary' : 'btn-secondary'}`}
            disabled={!hasContent || isBusy}
            onClick={() => setIsEditing(true)}
          >
            {t.editor.editMode}
          </button>

          {isEditing && (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm btn-icon-only"
                disabled={undoStack.length === 0}
                onClick={handleUndo}
                title={t.editor.undo}
                aria-label={t.editor.undo}
              >
                ↶
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm btn-icon-only"
                disabled={redoStack.length === 0}
                onClick={handleRedo}
                title={t.editor.redo}
                aria-label={t.editor.redo}
              >
                ↷
              </button>
            </>
          )}

          {hasRealSegments && !isEditing && (
            <button
              type="button"
              className={`btn btn-sm ${showTimestamps ? 'btn-subtle-active' : 'btn-secondary'}`}
              aria-pressed={showTimestamps}
              onClick={() => setShowTimestamps((v) => !v)}
            >
              {t.editor.toggleTimestamps}
            </button>
          )}

          {flaggedCount > 0 && !isEditing && (
            <button
              type="button"
              className={`btn btn-sm ${reviewFilterOnly ? 'btn-subtle-active' : 'btn-secondary'}`}
              aria-pressed={reviewFilterOnly}
              onClick={() => setReviewFilterOnly((v) => !v)}
            >
              {t.editor.filterReviewOnly}
            </button>
          )}
        </div>

        {/* Search + Font Size + Copy + Export */}
        <div className="toolbar-group toolbar-right">
          <div className="search-input-wrap">
            <input
              type="search"
              className="toolbar-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.editor.searchPlaceholder}
              aria-label={t.editor.searchPlaceholder}
            />
            {searchQuery.trim().length > 0 && (
              <span className="search-match-pill">
                {searchMatchCount > 0
                  ? interpolate(t.editor.searchMatches, { count: searchMatchCount })
                  : t.editor.noMatches}
              </span>
            )}
          </div>

          <div className="font-size-controls" role="group" aria-label={t.settings.fontSizeLabel}>
            <button
              type="button"
              className="btn btn-secondary btn-sm btn-icon-only"
              disabled={!canShrinkFont}
              onClick={() => canShrinkFont && onFontSizeChange(FONT_SIZE_ORDER[fontIndex - 1])}
              title={t.editor.fontSizeSmaller}
              aria-label={t.editor.fontSizeSmaller}
            >
              <bdi dir="ltr">A-</bdi>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm btn-icon-only"
              disabled={!canGrowFont}
              onClick={() => canGrowFont && onFontSizeChange(FONT_SIZE_ORDER[fontIndex + 1])}
              title={t.editor.fontSizeLarger}
              aria-label={t.editor.fontSizeLarger}
            >
              <bdi dir="ltr">A+</bdi>
            </button>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={!hasContent}
            onClick={() => void handleCopyAll()}
          >
            {t.editor.copyAll}
          </button>

          <div className="export-dropdown" ref={exportMenuRef}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!hasContent}
              aria-expanded={exportMenuOpen}
              onClick={() => setExportMenuOpen((o) => !o)}
            >
              <span>{t.editor.exportBtn}</span>
              <span aria-hidden="true">▾</span>
            </button>

            {exportMenuOpen && (
              <div className="dropdown-menu" role="menu">
                <button type="button" role="menuitem" className="dropdown-item" onClick={handleExportTxt}>
                  {t.editor.exportTxt}
                </button>
                <button type="button" role="menuitem" className="dropdown-item" onClick={handleExportMd}>
                  {t.editor.exportMd}
                </button>
                <button type="button" role="menuitem" className="dropdown-item" onClick={handleExportDocx}>
                  {t.editor.exportDocx}
                </button>
                <button type="button" role="menuitem" className="dropdown-item" onClick={handleExportPdf}>
                  {t.editor.exportPdf}
                </button>
                {hasRealSegments && (
                  <>
                    <button type="button" role="menuitem" className="dropdown-item" onClick={handleExportSrt}>
                      {t.editor.exportSrt}
                    </button>
                    <button type="button" role="menuitem" className="dropdown-item" onClick={handleExportVtt}>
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
            disabled={!hasContent || isBusy}
            onClick={() => {
              onClear();
              onShowToast(t.editor.clearedToast, 'info');
            }}
          >
            {t.editor.clearBtn}
          </button>
        </div>
      </div>

      {flaggedCount > 0 && !isEditing && (
        <div className="quality-disclaimer-bar" role="note">
          {t.editor.qualityDisclaimer}
        </div>
      )}

      {/* Document Workspace */}
      {isEditing ? (
        <textarea
          id="transcript-editor-textarea"
          className={`editor-textarea font-${fontSize}`}
          dir="auto"
          value={transcript}
          onChange={(e) => handleEditChange(e.target.value)}
          placeholder={t.editor.emptyPlaceholder}
          aria-label={t.editor.editMode}
        />
      ) : (
        <div ref={readAreaRef} className={`transcript-document font-${fontSize}`}>
          {!hasContent ? (
            <p className="transcript-placeholder">{t.editor.emptyPlaceholder}</p>
          ) : canRenderSegments ? (
            <div className="segments-list">
              {displayedSegments.map((seg) => {
                const segDir = detectTextDirection(seg.text);
                const isActiveSeg =
                  currentPlaybackTime >= seg.startSec && currentPlaybackTime < seg.endSec;
                const qualityClass =
                  seg.quality && seg.quality !== 'good'
                    ? `segment-quality-${seg.quality}`
                    : '';
                const qualityLabel = getQualityBadgeLabel(seg.quality);
                const isInlineEditing = editingSegmentId === seg.id;

                return (
                  <article
                    key={seg.id}
                    className={`segment-row ${isActiveSeg ? 'is-active-segment' : ''} ${qualityClass}`}
                    title={!isInlineEditing ? t.editor.clickSegmentHint : undefined}
                    onClick={(e) => {
                      if (isInlineEditing) return;
                      // Do not seek if user is highlighting/selecting text
                      const sel = window.getSelection?.()?.toString();
                      if (sel && sel.length > 0) return;
                      if ((e.target as HTMLElement).closest('button, textarea')) return;
                      onSeekTo?.(seg.startSec);
                    }}
                  >
                    <div className="segment-side-col">
                      <button
                        type="button"
                        className="timestamp-chip"
                        dir="ltr"
                        title={interpolate(t.player.seekToTimestamp, {
                          time: formatDurationClock(seg.startSec),
                        })}
                        onClick={() => onSeekTo?.(seg.startSec)}
                      >
                        ▶ {formatDurationClock(seg.startSec)}
                      </button>

                      {onUpdateSegmentText && !isBusy && !isInlineEditing && (
                        <button
                          type="button"
                          className="segment-edit-btn"
                          title={t.history.editAction}
                          aria-label={t.history.editAction}
                          onClick={() => {
                            setEditingSegmentId(seg.id);
                            setEditingSegmentDraft(seg.text);
                          }}
                        >
                          ✎
                        </button>
                      )}
                    </div>

                    <div className="segment-content-col">
                      {qualityLabel && (
                        <button
                          type="button"
                          className={`segment-quality-pill pill-${seg.quality}`}
                          onClick={() => onSeekTo?.(seg.startSec)}
                        >
                          {qualityLabel}
                        </button>
                      )}

                      {isInlineEditing ? (
                        <div className="segment-inline-editor">
                          <textarea
                            className="text-input segment-inline-textarea"
                            dir="auto"
                            rows={2}
                            value={editingSegmentDraft}
                            onChange={(e) => setEditingSegmentDraft(e.target.value)}
                          />
                          <div className="inline-actions">
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => {
                                if (editingSegmentDraft.trim()) {
                                  onUpdateSegmentText?.(seg.id, editingSegmentDraft.trim());
                                }
                                setEditingSegmentId(null);
                              }}
                            >
                              {t.history.renameSave}
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => setEditingSegmentId(null)}
                            >
                              {t.history.renameCancel}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="transcript-paragraph" dir={segDir}>
                          <BidiParagraphContent text={seg.text} query={searchQuery} />
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="paragraphs-list">
              {paragraphs.map((para, idx) => {
                const paraDir = detectTextDirection(para);
                return (
                  <p key={idx} className="transcript-paragraph" dir={paraDir}>
                    <BidiParagraphContent text={para} query={searchQuery} />
                  </p>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="editor-footer-note">{t.editor.bidiHint}</div>
    </section>
  );
}
