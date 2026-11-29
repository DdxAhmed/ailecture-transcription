import { useEffect, useRef } from 'react';

type NavigatorWithWakeLock = Navigator & {
  wakeLock?: {
    request: (type: 'screen') => Promise<{ release: () => Promise<void> }>;
  };
};

/**
 * خطّاف لإبقاء شاشة الهاتف مضاءة أثناء التفريغ، مع إعادة الطلب تلقائياً عند العودة للتبويب.
 * يفشل بصمت تام في المتصفحات أو الأوضاع غير الداعمة.
 */
export function useWakeLock(active: boolean): void {
  const sentinelRef = useRef<{ release: () => Promise<void> } | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function acquire() {
      if (!active || cancelled) return;
      try {
        const nav = navigator as NavigatorWithWakeLock;
        if (nav.wakeLock && document.visibilityState === 'visible' && !sentinelRef.current) {
          sentinelRef.current = await nav.wakeLock.request('screen');
        }
      } catch {
        // فشل صامت عند عدم الدعم أو انخفاض البطارية
      }
    }

    async function release() {
      try {
        if (sentinelRef.current) {
          await sentinelRef.current.release();
          sentinelRef.current = null;
        }
      } catch {
        sentinelRef.current = null;
      }
    }

    if (active) {
      void acquire();
    } else {
      void release();
    }

    const handleVisibilityChange = () => {
      if (active && document.visibilityState === 'visible') {
        sentinelRef.current = null;
        void acquire();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      void release();
    };
  }, [active]);
}
