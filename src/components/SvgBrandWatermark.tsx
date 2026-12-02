/** Pure SVG image layer rendered after a chart's background and before its labels/lines. */
import React, { useEffect, useState } from 'react';
import {
  BRAND_WATERMARK_LOGO_URL, BRAND_WATERMARK_UPDATED_EVENT,
  getBrandWatermarkSettings
} from '../engine/brandWatermark.ts';

interface Props {
  centerX: number;
  centerY: number;
  width: number;
  /** Original official logo ratio 1356:1024; CSS and SVG never stretch it. */
  opacityScale?: number;
}

export const SvgBrandWatermark: React.FC<Props> = ({ centerX, centerY, width, opacityScale = 1 }) => {
  const [settings, setSettings] = useState(getBrandWatermarkSettings);
  useEffect(() => {
    const refresh = () => setSettings(getBrandWatermarkSettings());
    window.addEventListener(BRAND_WATERMARK_UPDATED_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(BRAND_WATERMARK_UPDATED_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  if (!settings.kundliEnabled || !settings.kundliOpacity) return null;
  const height = width * 1024 / 1356;
  return (
    <image
      data-brand-chart-watermark="true"
      href={BRAND_WATERMARK_LOGO_URL}
      x={centerX - width / 2}
      y={centerY - height / 2}
      width={width}
      height={height}
      opacity={Math.min(0.12, settings.kundliOpacity * opacityScale)}
      preserveAspectRatio="xMidYMid meet"
      pointerEvents="none"
      aria-hidden="true"
    />
  );
};
