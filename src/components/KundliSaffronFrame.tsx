/**
 * One shared on-screen North Indian kundli frame for D1/D9/varga, transit,
 * prashna, matching, annual charts and the compact chart previews.
 *
 * All measurements are defined in a 400x400 viewBox. Consumers only scale this
 * frame; the original house/sign/planet computations and interaction polygons
 * remain their own responsibility. PDF renderers intentionally do not import it.
 */
import React from 'react';

export const KUNDLI_SAFFRON = '#FF6716';
export const KUNDLI_FRAME_STYLE = 'saffron-thin-unified-v2';

interface KundliSaffronFrameProps {
  /** The coordinate system size of the receiving SVG (400 for full, 200 for compact). */
  size?: number;
  /** Optional watermark: it is always placed UNDER the orange lines and swastika. */
  children?: React.ReactNode;
}

export const KundliSaffronFrame: React.FC<KundliSaffronFrameProps> = ({ size = 400, children }) => {
  const id = React.useId().replace(/:/g, '');
  const patternId = `kundli-saffron-texture-${id}`;
  const glowId = `kundli-saffron-glow-${id}`;
  const scale = size / 400;

  return (
    <g
      data-kundli-frame={KUNDLI_FRAME_STYLE}
      transform={`scale(${scale})`}
      pointerEvents="none"
      aria-hidden="true"
    >
      <defs>
        <pattern id={patternId} patternUnits="userSpaceOnUse" width="12" height="12">
          <rect width="12" height="12" fill="#FFF8F4" fillOpacity="0.12" />
          <rect x="0" y="0" width="6" height="6" fill="#FFEDE3" fillOpacity="0.12" />
          <rect x="6" y="6" width="6" height="6" fill="#FFEDE3" fillOpacity="0.12" />
        </pattern>
        <radialGradient id={glowId} cx="50%" cy="48%" r="68%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.14" />
          <stop offset="68%" stopColor="#FFFFFF" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#FFD9C1" stopOpacity="0.04" />
        </radialGradient>
      </defs>

      {/* The original artwork has warm, translucent, lightly textured paper. */}
      <rect x="6" y="6" width="388" height="388" rx="15" fill={`url(#${patternId})`} />
      <rect x="6" y="6" width="388" height="388" rx="15" fill={`url(#${glowId})`} />

      {/* Brand marks must never obscure the chart boundary or central auspicious motif. */}
      {children}

      {/* Crossed corners and gently rounded petals follow the supplied reference. */}
      <g fill="none" stroke={KUNDLI_SAFFRON} strokeWidth="1.85" strokeLinejoin="round" strokeLinecap="round">
        <path d="M 18 18 L 382 382 M 382 18 L 18 382" />
        <path d="M 200 17 C 204 66 280 80 286 124 C 336 128 348 188 383 200 C 348 212 336 272 286 276 C 280 320 204 334 200 383 C 196 334 120 320 114 276 C 64 272 52 212 17 200 C 52 188 64 128 114 124 C 120 80 196 66 200 17 Z" />
      </g>
      <rect x="8" y="8" width="384" height="384" rx="15" fill="none" stroke={KUNDLI_SAFFRON} strokeWidth="2.9" />

      {/* Auspicious center, always above the watermark; never used as a house label. */}
      <g transform="translate(200 200)" fill="none" strokeLinejoin="round" strokeLinecap="round">
        <path
          d="M 0 -15 V 15 M -15 0 H 15 M 0 -15 H 16 M 15 0 V 16 M 0 15 H -16 M -15 0 V -16"
          stroke="#FFFFFF" strokeWidth="7" />
        <path
          d="M 0 -15 V 15 M -15 0 H 15 M 0 -15 H 16 M 15 0 V 16 M 0 15 H -16 M -15 0 V -16"
          stroke="#E9360B" strokeWidth="3.3" />
        {[[-9,-9],[9,-9],[-9,9],[9,9]].map(([x,y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r="4" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="1.5" />
            <circle cx={x} cy={y} r="2.2" fill="#E9360B" />
          </g>
        ))}
      </g>
    </g>
  );
};
