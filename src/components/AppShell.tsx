import { useState, type ReactNode } from 'react';
import type { Translations } from '../i18n/translations';
import type { AppRoute, ThemeMode, UiLanguage } from '../types';

interface AppShellProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  t: Translations;
  uiLanguage: UiLanguage;
  onToggleLanguage: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  hasGroqKey: boolean;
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
  }
}

export function AppShell({
  activeRoute,
  onNavigate,
  t,
  uiLanguage,
  onToggleLanguage,
  theme,
  onToggleTheme,
  hasGroqKey,
  historyCount,
  isWorking,
  children,
}: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navItems: Array<{ route: AppRoute; label: string; badge?: number }> = [
    { route: 'home', label: t.nav.home },
    { route: 'transcribe', label: t.nav.transcribe },
    { route: 'history', label: t.nav.history, badge: historyCount > 0 ? historyCount : undefined },
    { route: 'settings', label: t.nav.settings },
  ];

  const handleSelectRoute = (route: AppRoute) => {
    onNavigate(route);
    setDrawerOpen(false);
  };

  return (
    <div className="saas-layout">
      {/* Desktop & Tablet Collapsible Sidebar */}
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

        <nav className="sidebar-nav" aria-label="Main navigation">
          {navItems.map((item) => (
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
                <span className="nav-count-badge">{item.badge}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className={`key-status-pill ${hasGroqKey ? 'is-ready' : 'is-missing'}`}
            onClick={() => handleSelectRoute('settings')}
          >
            <span className="key-status-dot" aria-hidden="true" />
            <span>{hasGroqKey ? t.nav.apiKeyReady : t.nav.apiKeyMissing}</span>
          </button>

          <div className="sidebar-utility-row">
            <button
              type="button"
              className="utility-btn"
              onClick={onToggleLanguage}
              title={t.nav.switchLang}
            >
              <span className="utility-icon" aria-hidden="true">🌐</span>
              <span>{uiLanguage === 'ar' ? 'English' : 'العربية'}</span>
            </button>

            <button
              type="button"
              className="utility-btn"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? t.nav.switchThemeLight : t.nav.switchThemeDark}
              title={theme === 'dark' ? t.nav.switchThemeLight : t.nav.switchThemeDark}
            >
              <span aria-hidden="true">{theme === 'dark' ? '☀' : '☾'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="saas-main-column">
        {/* Compact Top Bar for Tablet & Mobile */}
        <header className="mobile-topbar">
          <div className="topbar-start">
            <button
              type="button"
              className="icon-square-btn tablet-menu-btn"
              onClick={() => setDrawerOpen(true)}
              aria-label={t.nav.openMenu}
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
            >
              {uiLanguage === 'ar' ? 'EN' : 'عربي'}
            </button>
            <button
              type="button"
              className="icon-square-btn"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? t.nav.switchThemeLight : t.nav.switchThemeDark}
            >
              {theme === 'dark' ? '☀' : '☾'}
            </button>
          </div>
        </header>

        <div className="saas-workspace">{children}</div>

        {/* Mobile Bottom Tab Bar */}
        <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
          {navItems.map((item) => (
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
