import { useEffect, useState, type ReactNode } from 'react';
import { interpolate, type Translations } from '../i18n/translations';
import type { AppRoute, ThemeMode, UiLanguage } from '../types';

interface AppShellProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  t: Translations;
  uiLanguage: UiLanguage;
  onToggleLanguage: () => void;
  theme: ThemeMode;
  onCycleTheme: () => void;
  hasActiveProviderKey: boolean;
  historyCount: number;
  isWorking: boolean;
  children: ReactNode;
}

function NavIcon({ route }: { route: AppRoute }) {
  switch (route) {
    case 'home':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" />
        </svg>
      );
    case 'transcribe':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z" />
          <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
          <line x1="12" y1="19" x2="12" y2="22" />
        </svg>
      );
    case 'history':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <polyline points="12 7 12 12 15.5 14" />
        </svg>
      );
    case 'settings':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </svg>
      );
    case 'about':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
      );
  }
}

function ThemeModeIcon({ mode }: { mode: ThemeMode }) {
  if (mode === 'dark') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
      </svg>
    );
  }
  if (mode === 'light') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="5" />
        <line x1="12" y1="1" x2="12" y2="3" />
        <line x1="12" y1="21" x2="12" y2="23" />
        <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
        <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
        <line x1="1" y1="12" x2="3" y2="12" />
        <line x1="21" y1="12" x2="23" y2="12" />
        <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
        <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
      <line x1="8" y1="21" x2="16" y2="21" />
      <line x1="12" y1="17" x2="12" y2="21" />
    </svg>
  );
}

export function AppShell({
  activeRoute,
  onNavigate,
  t,
  uiLanguage,
  onToggleLanguage,
  theme,
  onCycleTheme,
  hasActiveProviderKey,
  historyCount,
  isWorking,
  children,
}: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isCompactViewport, setIsCompactViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 1024 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 1024px)');
    const sync = () => {
      setIsCompactViewport(mq.matches);
      if (!mq.matches) setDrawerOpen(false);
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const sidebarItems: Array<{ route: AppRoute; label: string; badge?: number }> = [
    { route: 'home', label: t.nav.home },
    { route: 'transcribe', label: t.nav.transcribe },
    { route: 'history', label: t.nav.history, badge: historyCount > 0 ? historyCount : undefined },
    { route: 'settings', label: t.nav.settings },
    { route: 'about', label: t.nav.about },
  ];

  const bottomNavItems = sidebarItems.slice(0, 4);

  const themeModeLabel =
    theme === 'dark'
      ? t.nav.themeDark
      : theme === 'light'
      ? t.nav.themeLight
      : t.nav.themeAuto;

  const themeAriaLabel = interpolate(t.nav.themeCycleLabel, { mode: themeModeLabel });

  const handleSelectRoute = (route: AppRoute) => {
    onNavigate(route);
    setDrawerOpen(false);
  };

  // Off-canvas mobile/tablet sidebar must not intercept focus when closed
  const isSidebarHiddenOffCanvas = isCompactViewport && !drawerOpen;

  return (
    <div className="saas-layout">
      <a href="#main-content" className="skip-link">
        {t.skipToContent}
      </a>

      {drawerOpen && (
        <div
          className="sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      <aside
        className={`saas-sidebar ${drawerOpen ? 'is-open' : ''}`}
        aria-label={t.appName}
        aria-hidden={isSidebarHiddenOffCanvas ? true : undefined}
        inert={isSidebarHiddenOffCanvas ? true : undefined}
      >
        <div className="sidebar-brand-row">
          <button
            type="button"
            className="sidebar-brand-btn"
            onClick={() => handleSelectRoute('home')}
          >
            <span className="brand-emblem" aria-hidden="true">
              <svg viewBox="0 0 28 28" fill="none">
                <rect x="4" y="10" width="3" height="8" rx="1.5" fill="currentColor" />
                <rect x="10" y="5" width="3" height="18" rx="1.5" fill="currentColor" />
                <rect x="16" y="8" width="3" height="12" rx="1.5" fill="currentColor" opacity="0.85" />
                <rect x="22" y="11" width="3" height="6" rx="1.5" fill="currentColor" opacity="0.7" />
              </svg>
            </span>
            <span className="brand-wordmark">
              <strong>{t.appName}</strong>
              <span>{t.appTagline}</span>
            </span>
          </button>

          <button
            type="button"
            className="sidebar-close-btn"
            onClick={() => setDrawerOpen(false)}
            aria-label={t.nav.closeMenu}
          >
            ✕
          </button>
        </div>

        <nav className="sidebar-nav" aria-label={uiLanguage === 'ar' ? 'التنقل الرئيسي' : 'Main navigation'}>
          {sidebarItems.map((item) => (
            <button
              key={item.route}
              type="button"
              className={`nav-item ${activeRoute === item.route ? 'is-active' : ''}`}
              aria-current={activeRoute === item.route ? 'page' : undefined}
              onClick={() => handleSelectRoute(item.route)}
            >
              <span className="nav-item-icon">
                <NavIcon route={item.route} />
              </span>
              <span className="nav-item-label">{item.label}</span>
              {item.route === 'transcribe' && isWorking && (
                <span className="nav-live-dot" aria-hidden="true" />
              )}
              {item.badge !== undefined && (
                <span className="nav-count-badge">
                  <bdi dir="ltr">{item.badge}</bdi>
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className={`key-status-pill ${hasActiveProviderKey ? 'is-ready' : 'is-missing'}`}
            onClick={() => handleSelectRoute('settings')}
          >
            <span className="key-status-dot" aria-hidden="true" />
            <span>{hasActiveProviderKey ? t.nav.apiKeyReady : t.nav.apiKeyMissing}</span>
          </button>

          <div className="sidebar-utility-row">
            <button
              type="button"
              className="utility-btn"
              onClick={onToggleLanguage}
              title={t.nav.switchLang}
              aria-label={t.nav.switchLang}
            >
              <span className="utility-icon" aria-hidden="true">🌐</span>
              <span>{uiLanguage === 'ar' ? 'English' : 'العربية'}</span>
            </button>

            <button
              type="button"
              className="utility-btn utility-theme-btn"
              onClick={onCycleTheme}
              aria-label={themeAriaLabel}
              title={themeAriaLabel}
            >
              <span className="theme-btn-icon">
                <ThemeModeIcon mode={theme} />
              </span>
              <span className="theme-mode-short">
                {theme === 'auto' ? (uiLanguage === 'ar' ? 'تلقائي' : 'Auto') : ''}
              </span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="saas-main-column">
        <header className="mobile-topbar">
          <div className="topbar-start">
            <button
              type="button"
              className="icon-square-btn tablet-menu-btn"
              onClick={() => setDrawerOpen(true)}
              aria-label={t.nav.openMenu}
              aria-expanded={drawerOpen}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <line x1="4" y1="7" x2="20" y2="7" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="17" x2="20" y2="17" />
              </svg>
            </button>

            <button
              type="button"
              className="topbar-brand"
              onClick={() => handleSelectRoute('home')}
            >
              <span className="brand-emblem brand-emblem-sm" aria-hidden="true">
                <svg viewBox="0 0 28 28" fill="none">
                  <rect x="4" y="10" width="3" height="8" rx="1.5" fill="currentColor" />
                  <rect x="10" y="5" width="3" height="18" rx="1.5" fill="currentColor" />
                  <rect x="16" y="8" width="3" height="12" rx="1.5" fill="currentColor" opacity="0.85" />
                  <rect x="22" y="11" width="3" height="6" rx="1.5" fill="currentColor" opacity="0.7" />
                </svg>
              </span>
              <strong>{t.appName}</strong>
            </button>
          </div>

          <div className="topbar-end">
            <button
              type="button"
              className="topbar-lang-btn"
              onClick={onToggleLanguage}
              aria-label={t.nav.switchLang}
            >
              {uiLanguage === 'ar' ? 'EN' : 'عربي'}
            </button>
            <button
              type="button"
              className="icon-square-btn"
              onClick={onCycleTheme}
              aria-label={themeAriaLabel}
              title={themeAriaLabel}
            >
              <ThemeModeIcon mode={theme} />
            </button>
          </div>
        </header>

        <main id="main-content" className="saas-workspace" tabIndex={-1}>
          {children}
        </main>

        <nav
          className="mobile-bottom-nav"
          aria-label={uiLanguage === 'ar' ? 'شريط التنقل السفلي' : 'Mobile navigation'}
        >
          {bottomNavItems.map((item) => (
            <button
              key={item.route}
              type="button"
              className={`bottom-tab ${activeRoute === item.route ? 'is-active' : ''}`}
              aria-current={activeRoute === item.route ? 'page' : undefined}
              onClick={() => handleSelectRoute(item.route)}
            >
              <span className="bottom-tab-icon">
                <NavIcon route={item.route} />
                {item.route === 'transcribe' && isWorking && (
                  <span className="nav-live-dot" aria-hidden="true" />
                )}
              </span>
              <span className="bottom-tab-label">{item.label}</span>
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}
