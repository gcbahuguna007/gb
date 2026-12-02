/** Phase 415: Logo-only launch screen. No welcome card, mantra, spinner or shell. */
import React, { useEffect, useRef, useState } from 'react';
import { OfficialBrandLogo } from './OfficialBrandLogo.tsx';

interface Props {
  onFinish: () => void;
  minDurationMs?: number;
}

export const PersonalizedSplashScreen: React.FC<Props> = ({
  onFinish,
  minDurationMs = 1000
}) => {
  const [logoReady, setLogoReady] = useState(false);
  const [fadeOut, setFadeOut] = useState(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    // A damaged asset cannot trap the application indefinitely on its launch page.
    const watchdog = window.setTimeout(() => setLogoReady(true), 2000);
    return () => window.clearTimeout(watchdog);
  }, []);

  useEffect(() => {
    if (!logoReady) return;
    // Keep the logo visible after it loads, rather than counting download time.
    const visibleMs = Math.max(650, minDurationMs);
    const fade = window.setTimeout(() => setFadeOut(true), visibleMs);
    const finish = window.setTimeout(() => onFinishRef.current(), visibleMs + 200);
    return () => { window.clearTimeout(fade); window.clearTimeout(finish); };
  }, [logoReady, minDurationMs]);

  return (
    <div
      data-testid="startup-logo-only"
      role="img"
      aria-label="ज्योतिषाचार्य गणेश बहुगुणा का आधिकारिक लोगो"
      className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden select-none"
      style={{
        backgroundColor: '#FAF6EC',
        width: '100vw',
        height: '100dvh',
        opacity: fadeOut ? 0 : 1,
        transition: 'opacity 200ms ease-out',
        pointerEvents: fadeOut ? 'none' : 'auto'
      }}
    >
      <OfficialBrandLogo variant="splash" onReady={() => setLogoReady(true)} />
    </div>
  );
};
