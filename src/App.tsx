import { useCallback, useEffect, useState } from 'react';
import { AboutPage } from './components/AboutPage';
import { AppShell } from './components/AppShell';
import { AudioPlayer } from './components/AudioPlayer';
import { ErrorBanner } from './components/ErrorBanner';
import { FilePicker } from './components/FilePicker';
import { Footer } from './components/Footer';
import { HistoryPage } from './components/HistoryPage';
import { HomePage } from './components/HomePage';
import { InstallHint } from './components/InstallHint';
import { ModelSettings } from './components/ModelSettings';
import { SettingsPage } from './components/SettingsPage';
import { StatusPanel } from './components/StatusPanel';
import { ToastStack } from './components/ToastStack';
import { TranscriptView } from './components/TranscriptView';
import { WelcomeModal } from './components/WelcomeModal';
import { usePreferences } from './hooks/usePreferences';
import { useTranscriber } from './hooks/useTranscriber';
import { TRANSLATIONS } from './i18n/translations';
import { triggerBlobDownload } from './lib/export';
import { formatBytes, formatHumanDuration, formatWordCount } from './lib/format';
import { buildPathForRoute, resolveRouteFromLocation } from './lib/router';
import { hasSeenWelcomeModal, markWelcomeModalSeen } from './lib/welcomeStorage';
import type { AppRoute, ThemeMode, ToastItem, TranscriptSession } from './types';

const THEME_CYCLE: ThemeMode[] = ['dark', 'light', 'auto'];

export default function App() {
  const [route, setRouteState] = useState<AppRoute>(() =>
    typeof window !== 'undefined'
      ? resolveRouteFromLocation(window.location.pathname, import.meta.env.BASE_URL)
      : 'home'
  );

  const { preferences, updatePreferences } = usePreferences(route);
  const t = TRANSLATIONS[preferences.uiLanguage];

  const transcriber = useTranscriber(preferences);

  const [openEditorInEditMode, setOpenEditorInEditMode] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState<boolean>(() => !hasSeenWelcomeModal());
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [currentPlaybackTime, setCurrentPlaybackTime] = useState(-1);
  const [seekRequest, setSeekRequest] = useState<{ timeSec: number; nonce: number } | null>(null);
  const [comparisonRefText, setComparisonRefText] = useState('');
  const [compareIncludeAudioModes, setCompareIncludeAudioModes] = useState(false);

  const navigateTo = useCallback((nextRoute: AppRoute) => {
    setRouteState(nextRoute);
    if (typeof window !== 'undefined') {
      const targetPath = buildPathForRoute(nextRoute, import.meta.env.BASE_URL);
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ route: nextRoute }, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setRouteState(resolveRouteFromLocation(window.location.pathname, import.meta.env.BASE_URL));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleCloseWelcome = useCallback(() => {
    markWelcomeModalSeen();
    setWelcomeOpen(false);
  }, []);

  const showToast = useCallback(
    (message: string, tone: ToastItem['tone'] = 'info') => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleToggleLanguage = () => {
    updatePreferences({
      uiLanguage: preferences.uiLanguage === 'ar' ? 'en' : 'ar',
    });
  };

  const handleCycleTheme = () => {
    const idx = THEME_CYCLE.indexOf(preferences.theme);
    const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
    updatePreferences({ theme: next });
  };

  const handleOpenHistorySession = (session: TranscriptSession, startInEditMode = false) => {
    transcriber.loadHistorySession(session);
    setOpenEditorInEditMode(startInEditMode);
    setCurrentPlaybackTime(-1);
    navigateTo('transcribe');
  };

  const handleStartFreshUpload = () => {
    transcriber.removeSelectedFile();
    transcriber.clearTranscript();
    setOpenEditorInEditMode(false);
    navigateTo('transcribe');
  };

  const handleRecordedAudioReady = (file: File) => {
    void transcriber.selectFile(file);
    setOpenEditorInEditMode(false);
    navigateTo('transcribe');
  };

  const handleSeekTo = useCallback((seconds: number) => {
    setSeekRequest({ timeSec: seconds, nonce: Date.now() });
  }, []);

  const handleExportHistoryBackup = useCallback(() => {
    const json = transcriber.exportHistoryJson();
    const dateStamp = new Date().toISOString().slice(0, 10);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    triggerBlobDownload(blob, `tafreegh-history-backup-${dateStamp}.json`);
  }, [transcriber]);

  const handleImportHistoryBackup = useCallback(
    (rawJson: string): { ok: boolean; importedCount: number } => {
      try {
        const importedCount = transcriber.importHistoryJson(rawJson);
        return { ok: true, importedCount };
      } catch {
        return { ok: false, importedCount: 0 };
      }
    },
    [transcriber]
  );

  const isInspectingAudio = transcriber.status === 'inspecting-audio';

  const showUploadPanel =
    transcriber.status === 'idle' ||
    transcriber.status === 'inspecting-audio' ||
    transcriber.status === 'file-selected' ||
    (transcriber.status === 'error' && transcriber.transcript.trim().length === 0);

  const showProcessingPanel =
    (transcriber.isWorking && transcriber.status !== 'inspecting-audio') ||
    transcriber.status === 'cancelled';

  const showWorkspaceEditor =
    transcriber.transcript.trim().length > 0 ||
    transcriber.status === 'done' ||
    transcriber.status === 'transcribing' ||
    transcriber.status === 'processing-transcript';

  const isStartDisabled =
    transcriber.isWorking || !transcriber.selectedAudio || !transcriber.hasGroqKey;

  const startDisabledReason = isInspectingAudio
    ? t.upload.disabledReasonInspecting
    : transcriber.isWorking
    ? t.upload.disabledReasonBusy
    : !transcriber.selectedAudio
    ? t.upload.disabledReasonNoFile
    : !transcriber.hasGroqKey
    ? t.upload.disabledReasonNoGroqKey
    : null;

  const canCompareGroqModels =
    Boolean(transcriber.selectedAudio) && !transcriber.isWorking && transcriber.hasGroqKey;

  return (
    <AppShell
      activeRoute={route}
      onNavigate={(nextRoute) => {
        setOpenEditorInEditMode(false);
        navigateTo(nextRoute);
      }}
      t={t}
      uiLanguage={preferences.uiLanguage}
      onToggleLanguage={handleToggleLanguage}
      theme={preferences.theme}
      onCycleTheme={handleCycleTheme}
      hasActiveProviderKey={transcriber.hasGroqKey}
      historyCount={transcriber.historySessions.length}
      isWorking={transcriber.isWorking}
    >
      <div className="workspace-inner">
        <InstallHint t={t} />

        {/* 1. HOME PAGE */}
        {route === 'home' && (
          <HomePage
            t={t}
            uiLanguage={preferences.uiLanguage}
            recentSessions={transcriber.historySessions}
            onGoToUpload={() => {
              if (!transcriber.isWorking && transcriber.status === 'done') {
                handleStartFreshUpload();
              } else {
                navigateTo('transcribe');
              }
            }}
            onRecordedAudioReady={handleRecordedAudioReady}
            onOpenSession={(session) => handleOpenHistorySession(session, false)}
            onViewAllHistory={() => navigateTo('history')}
            onShowToast={showToast}
          />
        )}

        {/* 2. TRANSCRIBE & SYNCED EDITOR WORKSPACE */}
        {route === 'transcribe' && (
          <div className="page-stack page-enter">
            <header className="page-header">
              <div>
                <h1 className="page-title">{t.upload.pageTitle}</h1>
                <p className="page-subtitle">
                  {transcriber.status === 'done' && transcriber.totalTimeTakenSeconds > 0
                    ? `${t.processing.statusDone} · ${formatHumanDuration(
                        transcriber.totalTimeTakenSeconds,
                        preferences.uiLanguage
                      )}`
                    : t.upload.pageSubtitle}
                </p>
              </div>

              <div className="inline-actions">
                {!transcriber.isWorking &&
                  transcriber.status === 'done' &&
                  transcriber.selectedAudio &&
                  transcriber.audioMode === 'optimized' && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={transcriber.retryWithOriginalAudio}
                    >
                      {t.upload.retryOriginalBtn}
                    </button>
                  )}

                {!transcriber.isWorking &&
                  (transcriber.status === 'done' || transcriber.transcript.trim().length > 0) && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={handleStartFreshUpload}
                    >
                      {t.upload.newSessionBtn}
                    </button>
                  )}
              </div>
            </header>

            {/* Upload, Inspection & Groq Settings Card */}
            {showUploadPanel && (
              <section className="surface-card upload-setup-card">
                <FilePicker
                  t={t}
                  uiLanguage={preferences.uiLanguage}
                  selectedAudio={transcriber.selectedAudio}
                  disabled={transcriber.isWorking && !isInspectingAudio}
                  onFileSelected={(file) => void transcriber.selectFile(file)}
                  onRemoveFile={transcriber.removeSelectedFile}
                />

                <ModelSettings
                  t={t}
                  uiLanguage={preferences.uiLanguage}
                  selectedAudio={transcriber.selectedAudio}
                  isInspecting={isInspectingAudio}
                  groqTier={preferences.groqTier}
                  groqModel={transcriber.groqModel}
                  hasGroqKey={transcriber.hasGroqKey}
                  language={transcriber.language}
                  audioMode={transcriber.audioMode}
                  disabled={transcriber.isWorking}
                  onGroqModelChange={transcriber.setGroqModel}
                  onLanguageChange={transcriber.setLanguage}
                  onAudioModeChange={transcriber.setAudioMode}
                  onOpenSettings={() => navigateTo('settings')}
                />

                <div className="primary-cta-stack">
                  <div className="primary-cta-row">
                    <button
                      type="button"
                      className="btn btn-primary btn-lg btn-full"
                      disabled={isStartDisabled}
                      aria-describedby={startDisabledReason ? 'start-disabled-reason' : undefined}
                      onClick={transcriber.startTranscription}
                    >
                      {t.upload.startBtn}
                    </button>

                    {canCompareGroqModels && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-lg"
                        disabled={transcriber.isComparing}
                        onClick={() =>
                          void transcriber.runGroqModelComparison(
                            comparisonRefText,
                            compareIncludeAudioModes
                          )
                        }
                      >
                        {transcriber.isComparing ? t.upload.compareRunning : t.upload.compareBtn}
                      </button>
                    )}
                  </div>

                  {canCompareGroqModels && (
                    <label className="inline-check-label">
                      <input
                        type="checkbox"
                        checked={compareIncludeAudioModes}
                        onChange={(e) => setCompareIncludeAudioModes(e.target.checked)}
                      />
                      <span>{t.upload.compareIncludeAudioModes}</span>
                    </label>
                  )}

                  {startDisabledReason && (
                    <p id="start-disabled-reason" className="cta-disabled-reason" role="note">
                      {startDisabledReason}
                    </p>
                  )}
                </div>
              </section>
            )}

            {/* Groq Model & Original-vs-Optimized Comparison Results */}
            {transcriber.comparisonRuns.length > 0 && (
              <section className="surface-card compare-results-card" aria-label={t.upload.compareTitle}>
                <div className="section-header-row">
                  <div>
                    <h2 className="section-title">{t.upload.compareTitle}</h2>
                    <p className="muted-caption">{t.upload.compareSubtitle}</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={transcriber.clearComparisonRuns}
                  >
                    {t.upload.compareClose}
                  </button>
                </div>

                <div className="field">
                  <label htmlFor="compare-ref-textarea">{t.upload.compareRefLabel}</label>
                  <textarea
                    id="compare-ref-textarea"
                    className="text-input terminology-textarea"
                    dir="auto"
                    rows={2}
                    value={comparisonRefText}
                    onChange={(e) => setComparisonRefText(e.target.value)}
                    placeholder={t.upload.compareRefPlaceholder}
                  />
                  {comparisonRefText.trim().length > 0 && (
                    <div className="inline-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={transcriber.isComparing}
                        onClick={() =>
                          void transcriber.runGroqModelComparison(
                            comparisonRefText,
                            compareIncludeAudioModes
                          )
                        }
                      >
                        {t.upload.compareRunWithRefBtn}
                      </button>
                    </div>
                  )}
                </div>

                <div className="compare-runs-grid">
                  {transcriber.comparisonRuns.map((run) => (
                    <article key={run.id} className="compare-run-box">
                      <div className="compare-run-head">
                        <strong dir="ltr">{run.label}</strong>
                        <span className="meta-badge" dir="ltr">
                          {(run.durationMs / 1000).toFixed(2)}s ·{' '}
                          {formatBytes(run.uploadBytes, preferences.uiLanguage)}
                        </span>
                      </div>
                      {run.error ? (
                        <p className="inline-validation-error">{run.error}</p>
                      ) : (
                        <>
                          <div className="compare-run-stats">
                            <span>
                              <bdi dir="ltr">
                                {formatWordCount(run.wordCount, preferences.uiLanguage)}
                              </bdi>
                            </span>
                            <span className="muted-caption" dir="ltr">
                              {run.apiRequests} req · {run.billedSeconds}s billed
                            </span>
                            {run.reviewSegmentCount > 0 && (
                              <span className="status-pill tone-warning">
                                <bdi dir="ltr">{run.reviewSegmentCount} ⚠</bdi>
                              </span>
                            )}
                          </div>

                          {run.metrics && (
                            <div className="compare-metrics-strip" dir="ltr">
                              <span className="format-pill format-pill-sm">
                                WER: {(run.metrics.wordErrorRate * 100).toFixed(1)}%
                              </span>
                              <span className="format-pill format-pill-sm">
                                CER: {(run.metrics.characterErrorRate * 100).toFixed(1)}%
                              </span>
                              <span className="format-pill format-pill-sm">
                                AR Acc: {(run.metrics.arabicWordAccuracy * 100).toFixed(1)}%
                              </span>
                              <span className="format-pill format-pill-sm">
                                EN Acc: {(run.metrics.englishTermAccuracy * 100).toFixed(1)}%
                              </span>
                              <span className="format-pill format-pill-sm">
                                Missing: {run.metrics.missingWordCount} · Dup: {run.metrics.duplicatedWordCount}
                              </span>
                            </div>
                          )}

                          <p className="compare-run-text" dir="auto">
                            {run.transcript}
                          </p>
                        </>
                      )}
                    </article>
                  ))}
                </div>
              </section>
            )}

            {/* Real Stage Processing Interface */}
            {showProcessingPanel && (
              <StatusPanel
                t={t}
                uiLanguage={preferences.uiLanguage}
                groqModel={transcriber.groqModel}
                status={transcriber.status}
                isStalled={transcriber.isStalled}
                selectedAudio={transcriber.selectedAudio}
                groqChunks={transcriber.groqChunks}
                rateLimitCountdown={transcriber.rateLimitCountdown}
                onRetryRateLimitNow={transcriber.retryRateLimitNow}
                transcriptionProgress={transcriber.transcriptionProgress}
                completedSteps={transcriber.completedSteps}
                canResume={transcriber.canResume}
                onCancel={transcriber.cancelTranscription}
                onResume={transcriber.resumeTranscription}
                onStartOver={transcriber.startOver}
              />
            )}

            {/* Specific Error Handling Banner */}
            {transcriber.status === 'error' && transcriber.appError && (
              <ErrorBanner
                t={t}
                error={transcriber.appError}
                onRetry={transcriber.retryAfterError}
                onRetryOriginalAudio={transcriber.retryWithOriginalAudio}
                onOpenSettings={() => navigateTo('settings')}
              />
            )}

            {/* Synchronized Original Audio Player + Bilingual Transcript Editor */}
            {showWorkspaceEditor && (
              <div className="editor-workspace-stack">
                <AudioPlayer
                  t={t}
                  audioUrl={transcriber.audioObjectUrl}
                  waveformPeaks={transcriber.waveformPeaks}
                  fallbackDuration={transcriber.selectedAudio?.durationSeconds}
                  seekRequest={seekRequest}
                  onTimeUpdate={setCurrentPlaybackTime}
                  onAttachAudio={(file) => void transcriber.attachAudioToActiveSession(file)}
                />

                <TranscriptView
                  t={t}
                  uiLanguage={preferences.uiLanguage}
                  title={transcriber.sessionTitle}
                  onTitleChange={transcriber.updateSessionTitle}
                  transcript={transcriber.transcript}
                  segments={transcriber.segments}
                  isBusy={transcriber.isWorking}
                  saveStatus={transcriber.saveStatus}
                  fontSize={preferences.transcriptFontSize}
                  onFontSizeChange={(sz) => updatePreferences({ transcriptFontSize: sz })}
                  durationSeconds={transcriber.selectedAudio?.durationSeconds}
                  currentPlaybackTime={currentPlaybackTime}
                  initialEditMode={openEditorInEditMode}
                  onSeekTo={handleSeekTo}
                  onChange={transcriber.setTranscript}
                  onUpdateSegmentText={transcriber.updateSegmentText}
                  onClear={transcriber.clearTranscript}
                  onShowToast={showToast}
                />
              </div>
            )}
          </div>
        )}

        {/* 3. TRANSCRIPTION HISTORY PAGE */}
        {route === 'history' && (
          <HistoryPage
            t={t}
            uiLanguage={preferences.uiLanguage}
            sessions={transcriber.historySessions}
            hasLoadError={transcriber.historyLoadError}
            onOpenSession={handleOpenHistorySession}
            onRenameSession={transcriber.renameHistorySession}
            onDeleteSession={transcriber.removeHistorySession}
            onExportBackup={handleExportHistoryBackup}
            onImportBackup={handleImportHistoryBackup}
            onStartNew={handleStartFreshUpload}
            onShowToast={showToast}
          />
        )}

        {/* 4. SETTINGS PAGE */}
        {route === 'settings' && (
          <SettingsPage
            t={t}
            preferences={preferences}
            onUpdatePreferences={updatePreferences}
            savedGroqKey={transcriber.groqApiKey}
            onSaveGroqKey={transcriber.saveApiKey}
            onDeleteGroqKey={transcriber.removeApiKey}
            historyCount={transcriber.historySessions.length}
            onExportHistoryBackup={handleExportHistoryBackup}
            onImportHistoryBackup={handleImportHistoryBackup}
            onClearAllHistory={transcriber.clearAllHistory}
            onSyncGroqModel={transcriber.setGroqModel}
            onSyncAudioLanguage={transcriber.setLanguage}
            onSyncAudioMode={transcriber.setAudioMode}
            onShowToast={showToast}
          />
        )}

        {/* 5. DEDICATED ABOUT DEVELOPER PAGE */}
        {route === 'about' && (
          <AboutPage
            t={t}
            uiLanguage={preferences.uiLanguage}
            onStartTranscribing={() => navigateTo('transcribe')}
          />
        )}

        <Footer
          t={t}
          uiLanguage={preferences.uiLanguage}
          onOpenAbout={() => navigateTo('about')}
        />
      </div>

      <WelcomeModal
        isOpen={welcomeOpen}
        t={t}
        uiLanguage={preferences.uiLanguage}
        onClose={handleCloseWelcome}
      />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </AppShell>
  );
}
