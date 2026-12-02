/** Shared, non-interactive screen background. A single instance lives in AppShell. */
import React, { useEffect, useState } from 'react';
import {
  BRAND_WATERMARK_LOGO_URL, BRAND_WATERMARK_UPDATED_EVENT,
  getBrandWatermarkSettings
} from '../engine/brandWatermark.ts';

export interface GlobalAppWatermarkProps { className?: string; }

export const GlobalAppWatermark: React.FC<GlobalAppWatermarkProps> = ({ className = '' }) => {
  const [settings, setSettings] = useState(getBrandWatermarkSettings);
  useEffect(() => {
    const refresh = () => {
      const next = getBrandWatermarkSettings();
      setSettings(next);
      document.documentElement.style.setProperty('--brand-print-opacity', String(next.pdfEnabled ? next.pdfOpacity : 0));
      document.documentElement.style.setProperty('--brand-screen-opacity', String(next.globalEnabled ? next.pageOpacity : 0));
    };
    refresh();
    window.addEventListener(BRAND_WATERMARK_UPDATED_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(BRAND_WATERMARK_UPDATED_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  if (!settings.globalEnabled || settings.pageOpacity === 0) return null;
  return (
    <div
      data-testid="global-app-watermark-layer"
      aria-hidden="true"
      className={`brand-global-watermark fixed inset-0 z-0 flex items-center justify-center pointer-events-none select-none ${className}`}
    >
      <img
        src={BRAND_WATERMARK_LOGO_URL}
        alt=""
        data-testid="global-app-watermark-image"
        draggable={false}
        className="pointer-events-none select-none object-contain"
        style={{ width: 'min(94vw, 960px)', height: 'min(82dvh, 860px)', opacity: settings.pageOpacity }}
      />
    </div>
  );
};

export default GlobalAppWatermark;
