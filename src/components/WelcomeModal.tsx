import { useEffect, useRef } from 'react';
import { siteConfig, type SocialIconName } from '../config/site';
import type { Translations } from '../i18n/translations';
import type { UiLanguage } from '../types';
import { SocialSvgIcon } from './SocialIcons';

interface WelcomeModalProps {
  isOpen: boolean;
  t: Translations;
  uiLanguage: UiLanguage;
  onClose: () => void;
}

const FEATURED_MODAL_PLATFORMS: readonly SocialIconName[] = ['instagram', 'tiktok', 'youtube'];

export function WelcomeModal({ isOpen, t, uiLanguage, onClose }: WelcomeModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const startButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    startButtonRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first || !dialogRef.current.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const featuredSocials = FEATURED_MODAL_PLATFORMS.map((platform) =>
    siteConfig.socials.find((s) => s.icon === platform && s.url.trim().length > 0)
  ).filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <div
      className="modal-backdrop welcome-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-modal-title"
      aria-describedby="welcome-modal-message"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={dialogRef} className="welcome-modal-card">
        <button
          type="button"
          className="welcome-close-btn"
          onClick={onClose}
          aria-label={t.welcomeModal.closeAria}
        >
          ✕
        </button>

        <div className="welcome-badge-row">
          <span className="welcome-emblem" aria-hidden="true">
            <svg viewBox="0 0 28 28" fill="none">
              <rect x="4" y="10" width="3" height="8" rx="1.5" fill="currentColor" />
              <rect x="10" y="5" width="3" height="18" rx="1.5" fill="currentColor" />
              <rect x="16" y="8" width="3" height="12" rx="1.5" fill="currentColor" opacity="0.88" />
              <rect x="22" y="11" width="3" height="6" rx="1.5" fill="currentColor" opacity="0.72" />
            </svg>
          </span>
          <span className="welcome-pill">{t.welcomeModal.greetingBadge}</span>
        </div>

        <h2 id="welcome-modal-title" className="welcome-title">
          {t.welcomeModal.heading}
        </h2>

        <p className="welcome-dev-line">{t.welcomeModal.developerCredit}</p>

        <p id="welcome-modal-message" className="welcome-personal-note">
          {t.welcomeModal.personalMessage}
        </p>

        {featuredSocials.length > 0 && (
          <div className="welcome-social-section">
            <span className="welcome-social-heading">{t.welcomeModal.followHeading}</span>
            <div className="welcome-social-grid">
              {featuredSocials.map((item) => (
                <a
                  key={item.name}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={uiLanguage === 'ar' ? item.ariaLabelAr : item.ariaLabelEn}
                  className={`welcome-social-card platform-${item.icon}`}
                >
                  <span className="welcome-social-icon" aria-hidden="true">
                    <SocialSvgIcon icon={item.icon} />
                  </span>
                  <span className="welcome-social-name">
                    <bdi dir="ltr">{item.name}</bdi>
                  </span>
                </a>
              ))}
            </div>
          </div>
        )}

        <div className="welcome-cta-row">
          <button
            ref={startButtonRef}
            type="button"
            className="btn btn-primary btn-lg btn-full"
            onClick={onClose}
          >
            {t.welcomeModal.getStartedBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
