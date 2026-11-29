import type { UiLanguage } from '../types';

/**
 * Bilingual formatting helpers (Arabic + English)
 */

export function formatBytes(bytes: number, lang: UiLanguage = 'ar'): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return lang === 'ar' ? '0 ك.ب' : '0 KB';
  if (bytes < 1024 * 1024) {
    const kb = Math.max(1, Math.round(bytes / 1024));
    return lang === 'ar' ? `${kb} ك.ب` : `${kb} KB`;
  }
  const mb = (bytes / (1024 * 1024)).toFixed(1);
  return lang === 'ar' ? `${mb} م.ب` : `${mb} MB`;
}

export function formatBytesAr(bytes: number): string {
  return formatBytes(bytes, 'ar');
}

export function formatMegabytesPair(
  loadedBytes: number,
  totalBytes: number,
  lang: UiLanguage = 'ar'
): string {
  const loadedMb = Math.max(0, loadedBytes / (1024 * 1024)).toFixed(1);
  if (!Number.isFinite(totalBytes) || totalBytes <= 0) {
    return lang === 'ar' ? `${loadedMb} م.ب` : `${loadedMb} MB`;
  }
  const totalMb = (totalBytes / (1024 * 1024)).toFixed(1);
  return lang === 'ar' ? `${loadedMb} من ${totalMb} م.ب` : `${loadedMb} / ${totalMb} MB`;
}

export function formatMegabytesPairAr(loadedBytes: number, totalBytes: number): string {
  return formatMegabytesPair(loadedBytes, totalBytes, 'ar');
}

export function formatSpeed(bytesPerSec: number, lang: UiLanguage = 'ar'): string {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return '';
  if (bytesPerSec < 1024 * 1024) {
    const kbps = Math.max(1, Math.round(bytesPerSec / 1024));
    return lang === 'ar' ? `${kbps} ك.ب/ث` : `${kbps} KB/s`;
  }
  const mbps = (bytesPerSec / (1024 * 1024)).toFixed(1);
  return lang === 'ar' ? `${mbps} م.ب/ث` : `${mbps} MB/s`;
}

export function formatSpeedAr(bytesPerSec: number): string {
  return formatSpeed(bytesPerSec, 'ar');
}

export function formatDurationClock(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return '--:--';
  }
  const total = Math.round(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function formatHumanDuration(seconds: number, lang: UiLanguage = 'ar'): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return lang === 'ar' ? 'أقل من ثانية' : '< 1s';
  }
  const total = Math.max(1, Math.round(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  if (lang === 'en') {
    if (mins === 0) return `${secs}s`;
    if (secs === 0) return `${mins}m`;
    return `${mins}m ${secs}s`;
  }
  if (mins === 0) return `${secs} ثانية`;
  if (secs === 0) return `${mins} دقيقة`;
  return `${mins} دقيقة و${secs} ثانية`;
}

export function formatHumanDurationAr(seconds: number): string {
  return formatHumanDuration(seconds, 'ar');
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function formatWordCount(count: number, lang: UiLanguage = 'ar'): string {
  if (lang === 'en') {
    return `${count.toLocaleString('en-US')} ${count === 1 ? 'word' : 'words'}`;
  }
  if (count <= 0) return '0 كلمة';
  return `${count.toLocaleString('ar-EG')} كلمة`;
}

export function formatWordCountAr(count: number): string {
  return formatWordCount(count, 'ar');
}

export function formatSessionDate(iso: string, lang: UiLanguage = 'ar'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
