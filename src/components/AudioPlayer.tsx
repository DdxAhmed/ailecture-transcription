import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { Translations } from '../i18n/translations';
import { formatDurationClock } from '../lib/format';

interface AudioPlayerProps {
  t: Translations;
  audioUrl: string | null;
  waveformPeaks: number[];
  fallbackDuration?: number | null;
  seekRequest: { timeSec: number; nonce: number } | null;
  onTimeUpdate?: (currentTimeSec: number) => void;
  onAttachAudio: (file: File) => void;
}

const PLAYBACK_SPEEDS = [0.75, 1, 1.25, 1.5, 2] as const;
const FALLBACK_BARS = Array.from({ length: 64 }, (_, i) =>
  0.22 + 0.55 * Math.abs(Math.sin(i * 0.37) * Math.cos(i * 0.19))
);

export function AudioPlayer({
  t,
  audioUrl,
  waveformPeaks,
  fallbackDuration,
  seekRequest,
  onTimeUpdate,
  onAttachAudio,
}: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const attachInputRef = useRef<HTMLInputElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(fallbackDuration || 0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [volume, setVolume] = useState<number>(1);
  const [isMuted, setIsMuted] = useState(false);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(fallbackDuration || 0);
  }, [audioUrl, fallbackDuration]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  // Handle clicking a timestamp in the Transcript Editor
  useEffect(() => {
    if (!seekRequest || !audioRef.current || !audioUrl) return;
    const audio = audioRef.current;
    const target = Math.max(0, Math.min(seekRequest.timeSec, audio.duration || seekRequest.timeSec));
    audio.currentTime = target;
    setCurrentTime(target);
    onTimeUpdate?.(target);
    void audio.play().catch(() => {
      // autoplay blocked if not user gesture
    });
  }, [seekRequest, audioUrl, onTimeUpdate]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !audioUrl) return;
    if (audio.paused) {
      void audio.play();
    } else {
      audio.pause();
    }
  };

  const handleSeekRatio = (ratio: number) => {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    const nextSec = clamped * duration;
    audio.currentTime = nextSec;
    setCurrentTime(nextSec);
    onTimeUpdate?.(nextSec);
  };

  const handleAttachChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onAttachAudio(file);
    e.target.value = '';
  };

  const bars = waveformPeaks.length > 0 ? waveformPeaks : FALLBACK_BARS;
  const progressRatio = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  if (!audioUrl) {
    return (
      <div className="audio-player-empty">
        <input
          ref={attachInputRef}
          type="file"
          className="visually-hidden-input"
          accept=".mp3,.wav,.m4a,.aac,.ogg,.flac,.mp4,audio/*,video/mp4"
          onChange={handleAttachChange}
        />
        <span className="audio-empty-note">{t.player.noAudioAttached}</span>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => attachInputRef.current?.click()}
        >
          {t.player.attachAudioBtn}
        </button>
      </div>
    );
  }

  return (
    <div className="audio-player-card" dir="ltr">
      <audio
        ref={audioRef}
        src={audioUrl}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onTimeUpdate={(e) => {
          const ct = e.currentTarget.currentTime;
          setCurrentTime(ct);
          onTimeUpdate?.(ct);
        }}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
      />

      <div className="player-main-row">
        <button
          type="button"
          className="player-play-btn"
          onClick={togglePlay}
          aria-label={isPlaying ? t.player.pause : t.player.play}
        >
          {isPlaying ? (
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <rect x="6" y="5" width="4.5" height="14" rx="1.2" />
              <rect x="13.5" y="5" width="4.5" height="14" rx="1.2" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l11.02-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14Z" />
            </svg>
          )}
        </button>

        <div className="player-timeline-col">
          {/* Interactive Waveform Bars */}
          <div
            className="waveform-scrubber"
            role="presentation"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = (e.clientX - rect.left) / rect.width;
              handleSeekRatio(ratio);
            }}
          >
            {bars.map((peak, idx) => {
              const barRatio = (idx + 0.5) / bars.length;
              const isPlayed = barRatio <= progressRatio;
              return (
                <span
                  key={idx}
                  className={`waveform-bar ${isPlayed ? 'is-played' : ''}`}
                  style={{ height: `${Math.round(Math.max(12, peak * 100))}%` }}
                />
              );
            })}
          </div>

          <div className="player-range-row">
            <span className="player-time">{formatDurationClock(currentTime)}</span>
            <input
              type="range"
              className="player-seek-slider"
              aria-label="Seek audio"
              min={0}
              max={duration || 100}
              step={0.1}
              value={currentTime}
              onChange={(e) => {
                const sec = Number(e.target.value);
                if (audioRef.current) {
                  audioRef.current.currentTime = sec;
                  setCurrentTime(sec);
                  onTimeUpdate?.(sec);
                }
              }}
            />
            <span className="player-time">{formatDurationClock(duration)}</span>
          </div>
        </div>
      </div>

      <div className="player-controls-row">
        {/* Playback Speed Buttons: 0.75x, 1x, 1.25x, 1.5x, 2x */}
        <div className="speed-group" role="group" aria-label={t.player.speedLabel}>
          {PLAYBACK_SPEEDS.map((spd) => (
            <button
              key={spd}
              type="button"
              className={`speed-pill ${playbackRate === spd ? 'is-active' : ''}`}
              onClick={() => setPlaybackRate(spd)}
            >
              {spd}x
            </button>
          ))}
        </div>

        {/* Volume Control */}
        <div className="volume-group">
          <button
            type="button"
            className="icon-ghost-btn"
            onClick={() => setIsMuted((m) => !m)}
            aria-label={isMuted ? t.player.unmute : t.player.mute}
          >
            {isMuted || volume === 0 ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            )}
          </button>
          <input
            type="range"
            className="volume-slider"
            aria-label={t.player.volumeLabel}
            min={0}
            max={1}
            step={0.05}
            value={isMuted ? 0 : volume}
            onChange={(e) => {
              const v = Number(e.target.value);
              setVolume(v);
              if (v > 0 && isMuted) setIsMuted(false);
            }}
          />
        </div>
      </div>
    </div>
  );
}
