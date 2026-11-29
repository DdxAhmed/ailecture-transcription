import { useCallback, useState } from 'react';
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
import { formatHumanDuration } from './lib/format';
import { hasSeenWelcomeModal, markWelcomeModalSeen } from './lib/welcomeStorage';
import type { AppRoute, ToastItem, TranscriptSession } from './types';

export default function App() {
  const { preferences, updatePreferences } = usePreferences();
  const t = TRANSLATIONS[preferences.uiLanguage];

  const transcriber = useTranscriber(preferences);

  const [route, setRoute] = useState<AppRoute>('home');
  const [openEditorInEditMode, setOpenEditorInEditMode] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState<boolean>(() => !hasSeenWelcomeModal());
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const handleCloseWelcome = useCallback(() => {
    markWelcomeModalSeen();
    setWelcomeOpen(false);
  }, []);
  const [currentPlaybackTime, setCurrentPlaybackTime] = useState(-1);
  const [seekRequest, setSeekRequest] = useState<{ timeSec: number; nonce: number } | null>(null);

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

  const handleToggleTheme = () => {
    updatePreferences({
      theme: preferences.theme === 'dark' ? 'light' : 'dark',
    });
  };

  const handleOpenHistorySession = (session: TranscriptSession, startInEditMode = false) => {
    transcriber.loadHistorySession(session);
    setOpenEditorInEditMode(startInEditMode);
    setCurrentPlaybackTime(-1);
    setRoute('transcribe');
  };

  const handleStartFreshUpload = () => {
    transcriber.removeSelectedFile();
    transcriber.clearTranscript();
    setOpenEditorInEditMode(false);
    setRoute('transcribe');
  };

  const handleRecordedAudioReady = (file: File) => {
    void transcriber.selectFile(file);
    setOpenEditorInEditMode(false);
    setRoute('transcribe');
  };

  const handleSeekTo = useCallback((seconds: number) => {
    setSeekRequest({ timeSec: seconds, nonce: Date.now() });
  }, []);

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

  return (
    <AppShell
      activeRoute={route}
      onNavigate={(nextRoute) => {
        setOpenEditorInEditMode(false);
        setRoute(nextRoute);
      }}
      t={t}
      uiLanguage={preferences.uiLanguage}
      onToggleLanguage={handleToggleLanguage}
      theme={preferences.theme}
      onToggleTheme={handleToggleTheme}
      hasGroqKey={transcriber.hasGroqKey}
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
                setRoute('transcribe');
              }
            }}
            onRecordedAudioReady={handleRecordedAudioReady}
            onOpenSession={(session) => handleOpenHistorySession(session, false)}
            onViewAllHistory={() => setRoute('history')}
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
                  hasGroqKey={transcriber.hasGroqKey}
                  modelId={transcriber.modelId}
                  language={transcriber.language}
                  disabled={transcriber.isWorking}
                  onEngineChange={transcriber.setEngine}
                  onModelChange={transcriber.setModelId}
                  onLanguageChange={transcriber.setLanguage}
                  onOpenSettings={() => setRoute('settings')}
                />

                <div className="primary-cta-row">
                  <button
                    type="button"
                    className="btn btn-primary btn-lg btn-full"
                    disabled={transcriber.isWorking || !transcriber.selectedAudio}
                    onClick={transcriber.startTranscription}
                  >
                    {t.upload.startBtn}
                  </button>
                </div>
              </section>
            )}

            {/* Processing Interface */}
            {showProcessingPanel && (
              <StatusPanel
                t={t}
                uiLanguage={preferences.uiLanguage}
                engine={transcriber.engine}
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
                onOpenSettings={() => setRoute('settings')}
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
            onDeleteSession={transcriber.removeHistorySession}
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
            savedApiKey={transcriber.groqApiKey}
            onSaveApiKey={transcriber.saveApiKey}
            onDeleteApiKey={transcriber.removeApiKey}
            onSyncEngine={transcriber.setEngine}
            onSyncAudioLanguage={transcriber.setLanguage}
            onSyncOfflineModel={transcriber.setModelId}
            onShowToast={showToast}
          />
        )}

        <Footer t={t} onOpenAbout={() => setWelcomeOpen(true)} />
      </div>

      <WelcomeModal isOpen={welcomeOpen} t={t} onClose={handleCloseWelcome} />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </AppShell>
  );
}
