import { siteConfig } from '../config/site';
import type { Translations } from '../i18n/translations';
import type { UiLanguage } from '../types';
import { SocialSvgIcon } from './SocialIcons';

interface AboutPageProps {
  t: Translations;
  uiLanguage: UiLanguage;
  onStartTranscribing: () => void;
}

export function AboutPage({ t, uiLanguage, onStartTranscribing }: AboutPageProps) {
  const visibleSocials = siteConfig.socials.filter((item) => item.url.trim().length > 0);

  return (
    <div className="page-stack page-enter">
      <header className="page-header">
        <div>
          <h1 className="page-title">{t.about.pageTitle}</h1>
          <p className="page-subtitle">{t.about.pageSubtitle}</p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={onStartTranscribing}>
          {t.home.uploadCta}
        </button>
      </header>

      <section className="surface-card about-hero-card">
        <div className="about-identity-row">
          <span className="brand-emblem" aria-hidden="true">
            <svg viewBox="0 0 28 28" fill="none">
              <rect x="4" y="10" width="3" height="8" rx="1.5" fill="currentColor" />
              <rect x="10" y="5" width="3" height="18" rx="1.5" fill="currentColor" />
              <rect x="16" y="8" width="3" height="12" rx="1.5" fill="currentColor" opacity="0.88" />
              <rect x="22" y="11" width="3" height="6" rx="1.5" fill="currentColor" opacity="0.72" />
            </svg>
          </span>
          <div>
            <span className="welcome-pill">{t.about.roleBadge}</span>
            <h2 className="section-title about-author-heading">
              <bdi dir="ltr">{siteConfig.authorName}</bdi>
            </h2>
          </div>
        </div>

        <p className="about-paragraph">{t.about.bioParagraph1}</p>
        <p className="about-paragraph">{t.about.bioParagraph2}</p>
      </section>

      <section className="surface-card settings-section">
        <h2 className="section-title">{t.about.architectureTitle}</h2>
        <ul className="about-principles-list">
          {t.about.architecturePoints.map((point, idx) => (
            <li key={idx} className="about-principle-item">
              <span className="timeline-check" aria-hidden="true">
                ✓
              </span>
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </section>

      {visibleSocials.length > 0 && (
        <section className="surface-card settings-section">
          <h2 className="section-title">{t.about.connectTitle}</h2>
          <div className="about-socials-grid">
            {visibleSocials.map((item) => (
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
        </section>
      )}
    </div>
  );
}
