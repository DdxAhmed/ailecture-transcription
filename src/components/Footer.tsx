import { siteConfig } from '../config/site';
import type { Translations } from '../i18n/translations';
import { SocialSvgIcon } from './SocialIcons';

interface FooterProps {
  t: Translations;
  onOpenAbout: () => void;
}

export function Footer({ t, onOpenAbout }: FooterProps) {
  const visibleSocials = siteConfig.socials.filter((entry) => entry.url.trim().length > 0);
  const currentYear = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="footer-brand-col">
          <div className="author-credit">
            <span>{t.footer.developedWithLove}</span>
            <span className="credit-divider" aria-hidden="true">
              ·
            </span>
            <button type="button" className="footer-about-btn" onClick={onOpenAbout}>
              {t.footer.aboutDeveloper}
            </button>
          </div>
          <div className="footer-copyright">
            © {currentYear} {siteConfig.authorName} — {t.footer.copyright}
          </div>
        </div>

        {visibleSocials.length > 0 && (
          <nav className="social-links" aria-label={t.welcomeModal.followHeading}>
            {visibleSocials.map((item) => (
              <a
                key={item.name}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={item.ariaLabel}
                title={item.name}
                className="social-icon-link"
              >
                <SocialSvgIcon icon={item.icon} />
              </a>
            ))}
          </nav>
        )}
      </div>
    </footer>
  );
}
