import { useState } from 'react';
import type { Translations } from '../i18n/translations';
import type { MappedAppError } from '../types';

interface ErrorBannerProps {
  t: Translations;
  error: MappedAppError;
  onRetry: () => void;
  onRetryOriginalAudio?: () => void;
  onOpenSettings?: () => void;
}

export function ErrorBanner({
  t,
  error,
  onRetry,
  onRetryOriginalAudio,
  onOpenSettings,
}: ErrorBannerProps) {
  const [copiedDetails, setCopiedDetails] = useState(false);

  const handleCopyDetails = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(error.technicalDetails);
      } else {
        const temp = document.createElement('textarea');
        temp.value = error.technicalDetails;
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        temp.remove();
      }
      setCopiedDetails(true);
      window.setTimeout(() => setCopiedDetails(false), 2600);
    } catch {
      setCopiedDetails(false);
    }
  };

  return (
    <section className="error-banner" role="alert" aria-live="assertive">
      <h3 className="error-title">{error.title}</h3>

      <div className="error-detail-row">
        <strong>{t.errors.reasonLabel}:</strong> <span>{error.reason}</span>
      </div>

      <div className="error-detail-row">
        <strong>{t.errors.fixLabel}:</strong> <span>{error.fix}</span>
      </div>

      <div className="error-actions">
        <button type="button" className="btn btn-danger btn-sm" onClick={onRetry}>
          {t.errors.retryBtn}
        </button>

        {error.suggestOriginalAudioRetry && onRetryOriginalAudio && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onRetryOriginalAudio}
          >
            {t.errors.retryOriginalBtn}
          </button>
        )}

        {error.suggestOpenSettings && onOpenSettings && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenSettings}>
            {t.errors.openSettingsBtn}
          </button>
        )}

        <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyDetails}>
          {copiedDetails ? t.errors.copiedTechBtn : t.errors.copyTechBtn}
        </button>
      </div>
    </section>
  );
}
