import { useEffect, useRef, useState } from 'react';
import type { Translations } from '../i18n/translations';
import { formatDurationClock, formatSessionDate, formatWordCount } from '../lib/format';
import type { TranscriptSession, UiLanguage } from '../types';

interface HomePageProps {
  t: Translations;
  uiLanguage: UiLanguage;
  recentSessions: TranscriptSession[];
  onGoToUpload: () => void;
  onRecordedAudioReady: (file: File) => void;
  onOpenSession: (session: TranscriptSession) => void;
  onViewAllHistory: () => void;
  onShowToast: (message: string, tone?: 'info' | 'success' | 'warning' | 'danger') => void;
}

const SUPPORTED_FORMATS = ['MP3', 'WAV', 'M4A', 'AAC', 'OGG', 'FLAC', 'MP4'];

export function HomePage({
  t,
  uiLanguage,
  recentSessions,
  onGoToUpload,
  onRecordedAudioReady,
  onOpenSession,
  onViewAllHistory,
  onShowToast,
}: HomePageProps) {
  const canRecord =
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia);

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  const startRecording = async () => {
    if (!canRecord) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const preferredTypes = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'];
      const mimeType = preferredTypes.find((type) => MediaRecorder.isTypeSupported(type)) || '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        if (timerRef.current !== null) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stream.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
        setIsRecording(false);

        const actualType = recorder.mimeType || mimeType || 'audio/webm';
        const ext = actualType.includes('mp4')
          ? 'm4a'
          : actualType.includes('ogg')
          ? 'ogg'
          : 'webm';
        const blob = new Blob(chunksRef.current, { type: actualType });
        if (blob.size > 0) {
          const timestamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
          const file = new File([blob], `lecture-${timestamp}.${ext}`, { type: actualType });
          onRecordedAudioReady(file);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(500);
      setRecordSeconds(0);
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      onShowToast(t.home.recordingPermissionError, 'danger');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  return (
    <div className="page-stack page-enter">
      {/* Hero Section */}
      <section className="hero-card">
        <span className="hero-badge">{t.home.badge}</span>
        <h1 className="hero-title">{t.home.welcomeTitle}</h1>
        <p className="hero-desc">{t.home.welcomeDesc}</p>

        {isRecording ? (
          <div className="live-recorder-banner" role="status">
            <div className="recorder-status-group">
              <span className="recording-pulse" aria-hidden="true" />
              <strong>{t.home.recordingLive}</strong>
              <span className="recorder-clock" dir="ltr">
                {formatDurationClock(recordSeconds)}
              </span>
            </div>
            <button type="button" className="btn btn-danger" onClick={stopRecording}>
              {t.home.stopRecording}
            </button>
          </div>
        ) : (
          <div className="hero-actions">
            <button type="button" className="btn btn-primary btn-lg" onClick={onGoToUpload}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              <span>{t.home.uploadCta}</span>
            </button>

            {canRecord && (
              <button
                type="button"
                className="btn btn-secondary btn-lg"
                onClick={startRecording}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                  <line x1="12" y1="19" x2="12" y2="22" />
                </svg>
                <span>{t.home.recordCta}</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Supported Formats */}
      <section className="surface-card formats-card" aria-label={t.home.supportedFormatsTitle}>
        <div className="formats-header">
          <h2 className="section-title-sm">{t.home.supportedFormatsTitle}</h2>
          <div className="format-pills" dir="ltr">
            {SUPPORTED_FORMATS.map((fmt) => (
              <span key={fmt} className="format-pill">
                {fmt}
              </span>
            ))}
          </div>
        </div>
        <p className="muted-caption">{t.home.supportedFormatsNote}</p>
      </section>

      {/* Recent Transcription Sessions */}
      <section className="surface-card">
        <div className="section-header-row">
          <h2 className="section-title">{t.home.recentTitle}</h2>
          {recentSessions.length > 0 && (
            <button type="button" className="btn-ghost-link" onClick={onViewAllHistory}>
              {t.home.viewAllHistory}
            </button>
          )}
        </div>

        {recentSessions.length === 0 ? (
          <div className="empty-state-box">
            <div className="empty-state-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="8" y1="13" x2="16" y2="13" />
                <line x1="8" y1="17" x2="13" y2="17" />
              </svg>
            </div>
            <h3>{t.home.noRecentTitle}</h3>
            <p>{t.home.noRecentDesc}</p>
          </div>
        ) : (
          <div className="recent-grid">
            {recentSessions.slice(0, 4).map((session) => (
              <button
                key={session.id}
                type="button"
                className="recent-session-card"
                onClick={() => onOpenSession(session)}
              >
                <div className="recent-card-top">
                  <strong className="recent-card-title">{session.title}</strong>
                  <span className="format-pill format-pill-sm" dir="ltr">
                    {session.fileFormat}
                  </span>
                </div>
                <p className="recent-card-preview" dir="auto">
                  {session.transcript.slice(0, 110)}
                  {session.transcript.length > 110 ? '…' : ''}
                </p>
                <div className="recent-card-meta">
                  <span>{formatSessionDate(session.updatedAt || session.createdAt, uiLanguage)}</span>
                  <span>{formatWordCount(session.wordCount, uiLanguage)}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
