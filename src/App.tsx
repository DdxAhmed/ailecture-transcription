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
import { formatHumanDuration, formatWordCount } from './lib/format';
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

  const showUploadPanel =
    transcriber.status === 'idle' ||
    transcriber.status === 'file-selected' ||
    (transcriber.status === 'error' && transcriber.transcript.trim().length === 0);

  const showProcessingPanel =
    transcriber.isWorking ||
    transcriber.status === 'cancelled';

  const showWorkspaceEditor =
    transcriber.transcript.trim().length > 0 ||
    transcriber.status === 'done' ||
    transcriber.status === 'transcribing';

  // Contextual disabled reason directly beneath Start Transcription button
  const missingSelectedProviderKey =
    (transcriber.engine === 'groq' && !transcriber.hasGroqKey) ||
    (transcriber.engine === 'xai' && !transcriber.hasXaiKey);

  const isStartDisabled =
    transcriber.isWorking || !transcriber.selectedAudio || missingSelectedProviderKey;

  const startDisabledReason = transcriber.isWorking
    ? t.upload.disabledReasonBusy
    : !transcriber.selectedAudio
    ? t.upload.disabledReasonNoFile
    : transcriber.engine === 'groq' && !transcriber.hasGroqKey
    ? t.upload.disabledReasonNoGroqKey
    : transcriber.engine === 'xai' && !transcriber.hasXaiKey
    ? t.upload.disabledReasonNoXaiKey
    : null;

  const hasActiveProviderKey =
    transcriber.engine === 'offline'
      ? true
      : transcriber.engine === 'xai'
      ? transcriber.hasXaiKey
      : transcriber.hasGroqKey;

  const canRunAbComparison =
    Boolean(transcriber.selectedAudio) &&
    !transcriber.isWorking &&
    (transcriber.hasGroqKey || transcriber.hasXaiKey);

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
      hasActiveProviderKey={hasActiveProviderKey}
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

        {/* 2. TRANSCRIBE & PROFESSIONAL EDITOR WORKSPACE */}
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
            </header>

            {/* Upload & Engine Settings Card */}
            {showUploadPanel && (
              <section className="surface-card upload-setup-card">
                <FilePicker
                  t={t}
                  uiLanguage={preferences.uiLanguage}
                  selectedAudio={transcriber.selectedAudio}
                  disabled={transcriber.isWorking}
                  onFileSelected={(file) => void transcriber.selectFile(file)}
                  onRemoveFile={transcriber.removeSelectedFile}
                />

                <ModelSettings
                  t={t}
                  uiLanguage={preferences.uiLanguage}
                  engine={transcriber.engine}
                  groqModel={transcriber.groqModel}
                  hasGroqKey={transcriber.hasGroqKey}
                  hasXaiKey={transcriber.hasXaiKey}
                  modelId={transcriber.modelId}
                  language={transcriber.language}
                  terminology={transcriber.terminology}
                  terminologyPresets={transcriber.terminologyPresets}
                  normalizeLoudness={preferences.normalizeLoudness}
                  noiseReduction={preferences.noiseReduction}
                  pendingOfflineConfirm={transcriber.pendingOfflineConfirm}
                  disabled={transcriber.isWorking}
                  onEngineChange={transcriber.setEngine}
                  onGroqModelChange={transcriber.setGroqModel}
                  onModelChange={transcriber.setModelId}
                  onLanguageChange={transcriber.setLanguage}
                  onTerminologyChange={transcriber.setTerminology}
                  onSavePreset={transcriber.addTerminologyPreset}
                  onDeletePreset={transcriber.removeTerminologyPreset}
                  onToggleNormalize={(val) => updatePreferences({ normalizeLoudness: val })}
                  onToggleNoiseReduction={(val) => updatePreferences({ noiseReduction: val })}
                  onConfirmOfflineDownload={transcriber.confirmOfflineDownloadAndStart}
                  onCancelOfflineDownload={transcriber.cancelOfflineDownloadPrompt}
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

                    {canRunAbComparison && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-lg"
                        disabled={transcriber.isComparing}
                        onClick={() => void transcriber.runProviderComparison()}
                      >
                        {transcriber.isComparing ? t.upload.compareRunning : t.upload.compareBtn}
                      </button>
                    )}
                  </div>

                  {startDisabledReason && (
                    <p id="start-disabled-reason" className="cta-disabled-reason" role="note">
                      {startDisabledReason}
                    </p>
                  )}
                </div>
              </section>
            )}

            {/* Reproducible Provider A/B Comparison Results */}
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

                <div className="compare-runs-grid">
                  {transcriber.comparisonRuns.map((run) => (
                    <article key={run.id} className="compare-run-box">
                      <div className="compare-run-head">
                        <strong dir="ltr">
                          {run.provider.toUpperCase()} · {run.model}
                        </strong>
                        <span className="meta-badge" dir="ltr">
                          {(run.durationMs / 1000).toFixed(1)}s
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
                            {run.reviewSegmentCount > 0 && (
                              <span className="status-pill tone-warning">
                                {run.reviewSegmentCount} ⚠
                              </span>
                            )}
                          </div>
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

            {/* Processing Interface */}
            {showProcessingPanel && (
              <StatusPanel
                t={t}
                uiLanguage={preferences.uiLanguage}
                engine={transcriber.engine}
                groqModel={transcriber.groqModel}
                status={transcriber.status}
                isStalled={transcriber.isStalled}
                selectedAudio={transcriber.selectedAudio}
                modelId={transcriber.modelId}
                backend={transcriber.backend}
                webgpuFallbackNotice={transcriber.webgpuFallbackNotice}
                onDismissWebgpuNotice={transcriber.dismissWebgpuNotice}
                downloadProgress={transcriber.downloadProgress}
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
                onOpenSettings={() => navigateTo('settings')}
                onSwitchToOffline={transcriber.switchToOfflineFallback}
              />
            )}

            {/* Synchronized Audio Player + Professional Bilingual Transcript Editor */}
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
            savedXaiKey={transcriber.xaiApiKey}
            onSaveXaiKey={transcriber.saveXaiKey}
            onDeleteXaiKey={transcriber.removeXaiKey}
            historyCount={transcriber.historySessions.length}
            onExportHistoryBackup={handleExportHistoryBackup}
            onImportHistoryBackup={handleImportHistoryBackup}
            onClearAllHistory={transcriber.clearAllHistory}
            onSyncEngine={transcriber.setEngine}
            onSyncGroqModel={transcriber.setGroqModel}
            onSyncAudioLanguage={transcriber.setLanguage}
            onSyncOfflineModel={transcriber.setModelId}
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
