import { useEffect, useState } from 'react';
import type { Translations } from '../i18n/translations';

const IOS_HINT_DISMISSED_KEY = 'tafreegh_ios_install_dismissed_v1';

interface InstallHintProps {
  t: Translations;
}

export function InstallHint({ t }: InstallHintProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent || '';
    const isIOS =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const nav = window.navigator as Navigator & { standalone?: boolean };
    const isStandalone =
      nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches;

    let dismissed = false;
    try {
      dismissed = localStorage.getItem(IOS_HINT_DISMISSED_KEY) === '1';
    } catch {
      dismissed = false;
    }

    if (isIOS && !isStandalone && !dismissed) {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  const handleDismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(IOS_HINT_DISMISSED_KEY, '1');
    } catch {
      // ignore
    }
  };

  return (
    <aside className="ios-hint" aria-label={t.installHint.addHome}>
      <p>
        {t.installHint.textBefore} <strong>{t.installHint.share}</strong> {t.installHint.middle}{' '}
        <strong>{t.installHint.addHome}</strong>.
      </p>
      <button type="button" className="ios-hint-close" onClick={handleDismiss}>
        {t.installHint.dismiss}
      </button>
    </aside>
  );
}
