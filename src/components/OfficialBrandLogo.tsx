/**
 * Official Application Brand Logo Component (आधिकारिक प्रतिष्ठान प्रतीक)
 * Project: ज्योतिषाचार्य गणेश बहुगुणा
 * 
 * Supports:
 * - 'header': Compact Home Screen header emblem with preserved aspect ratio
 * - 'splash': Complete grand official artwork for Personalized Splash/Welcome Screen
 * - 'full': Standalone complete official emblem
 * - 'emblem': Circular/arched seal for avatars, cards, and compact spaces
 * 
 * Dynamic admin updates from Admin -> Branding, offline caching, and zero distortion.
 */

import React, { useState, useEffect } from 'react';
import { loadAppearance } from '../engine/appearancePreferences.ts';
import { getOfficialAppLogo, DEFAULT_OFFICIAL_LOGO_URL } from '../engine/authSystem.ts';

interface Props {
  variant?: 'header' | 'splash' | 'full' | 'emblem';
  className?: string;
  onClick?: () => void;
  showSubtitle?: boolean;
  /** Signals that the splash artwork (or its visible fallback) is ready. */
  onReady?: () => void;
}

export const OfficialBrandLogo: React.FC<Props> = ({
  variant = 'header',
  className = '',
  onClick,
  showSubtitle = true,
  onReady
}) => {
  const [logoSrc, setLogoSrc] = useState<string>(() => getOfficialAppLogo());
  const [hasError, setHasError] = useState(false);
  const [logoScale, setLogoScale] = useState(() => loadAppearance().logoScale / 100);
  const safeLogoScale = Math.min(1.5, Math.max(0.7, logoScale));
  useEffect(() => {
    const update = () => setLogoScale(loadAppearance().logoScale / 100);
    window.addEventListener('jyotish_appearance_updated', update);
    return () => window.removeEventListener('jyotish_appearance_updated', update);
  }, []);

  useEffect(() => {
    const handleUpdate = () => {
      // Ignore externally supplied logo URLs; the official asset is immutable.
      setLogoSrc(getOfficialAppLogo());
      setHasError(false);
    };

    window.addEventListener('jyotish_official_logo_updated', handleUpdate);
    const handleStorage = () => {
      setLogoSrc(getOfficialAppLogo());
      setHasError(false);
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener('jyotish_official_logo_updated', handleUpdate);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const handleImageError = () => {
    if (logoSrc !== '/assets/official_logo.png') {
      setLogoSrc('/assets/official_logo.png');
    } else {
      setHasError(true);
      onReady?.();
    }
  };

  // 1. COMPACT HOME HEADER VARIANT
  if (variant === 'header') {
    return (
      <div
        onClick={onClick}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        aria-label={onClick ? 'मुख्य पटल पर जाएँ' : undefined}
        onKeyDown={(event) => { if (onClick && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); onClick(); } }}
        className={`flex items-center gap-2 sm:gap-2.5 min-w-0 max-w-full cursor-pointer select-none ${className}`}
        title="ज्योतिषाचार्य गणेश बहुगुणा — आधिकारिक प्रतिष्ठान"
      >
        {/* Official Logo Artwork (Aspect ratio preserved: 1356:1024, object-fit: contain) */}
        <div
          data-testid="brand-logo-header-frame"
          style={{
            width: `clamp(32px, ${Math.round(46 * safeLogoScale)}px, 70px)`,
            height: `clamp(30px, ${Math.round(44 * safeLogoScale)}px, 67px)`
          }}
          className="rounded-xl overflow-hidden shrink-0 border border-[#C69C45]/60 bg-[#FAF6EC] shadow-2xs flex items-center justify-center p-0.5"
        >
          {!hasError ? (
            <img
              src={logoSrc}
              alt="ज्योतिषाचार्य गणेश बहुगुणा लोगो"
              onError={handleImageError}
              className="w-full h-full max-w-full max-h-full object-contain"
              style={{ objectFit: 'contain', maxWidth: '100%', maxHeight: '100%' }}
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-full h-full bg-[#0F766E] text-[#FEF3C7] flex items-center justify-center font-extrabold text-sm">
              ॐ
            </div>
          )}
        </div>

        {/* Clean Devanagari Typography */}
        <div className="min-w-0 flex-1">
          <h1 className="font-extrabold text-[#163B39] text-[15px] sm:text-lg tracking-normal leading-[1.35] line-clamp-2">
            ज्योतिषाचार्य गणेश बहुगुणा
          </h1>
          {showSubtitle && (
            <span className="text-[11px] text-[#0F766E] font-bold block leading-[1.4] whitespace-normal">
              वैदिक ज्योतिष एवं पंचांग
            </span>
          )}
        </div>
      </div>
    );
  }

  // 2. EMBLEM ONLY (Circular Seal / Avatar)
  if (variant === 'emblem') {
    return (
      <div
        onClick={onClick}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        aria-label={onClick ? 'मुख्य पटल पर जाएँ' : undefined}
        onKeyDown={(event) => { if (onClick && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); onClick(); } }}
        data-testid="brand-logo-emblem-frame"
        style={{ width: `${Math.round(46 * safeLogoScale)}px`, height: `${Math.round(46 * safeLogoScale)}px` }}
        className={`relative inline-flex items-center justify-center shrink-0 rounded-xl overflow-hidden border border-[#D4AF37] bg-[#FAF6EC] shadow-xs ${className}`}
      >
        {!hasError ? (
          <img
            src={logoSrc}
            alt="आधिकारिक लोगो"
            onError={handleImageError}
            className="w-full h-full object-contain p-0.5 max-w-full max-h-full"
            style={{ objectFit: 'contain', width: '100%', height: '100%' }}
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="w-full h-full bg-[#0F766E] text-[#FEF3C7] flex items-center justify-center font-extrabold text-sm">
            ॐ
          </div>
        )}
      </div>
    );
  }

  // Phase 415: artwork-only splash. Exact original logo, no border, label,
  // welcome badge, spinner, translucent watermark, or decorative card.
  if (variant === 'splash') {
    return (
      <div
        data-testid="brand-splash-logo-frame"
        className={`flex items-center justify-center ${className}`}
        style={{ width: '100vw', height: '100%', maxWidth: '100%', maxHeight: '100%' }}
      >
        {!hasError ? (
          <img
            data-testid="brand-splash-logo-image"
            src={logoSrc}
            alt=""
            onLoad={onReady}
            onError={handleImageError}
            draggable={false}
            className="block object-contain"
            style={{
              width: '96vw',
              height: '92dvh',
              maxWidth: '960px',
              maxHeight: '92dvh',
              objectFit: 'contain',
              opacity: 1
            }}
            referrerPolicy="no-referrer"
          />
        ) : (
          <img
            src="/assets/official_logo.png"
            alt=""
            onLoad={onReady}
            draggable={false}
            className="block object-contain"
            style={{ width: '96vw', height: '92dvh', maxWidth: '960px', maxHeight: '92dvh' }}
          />
        )}
      </div>
    );
  }

  // 3. SPLASH / FULL SCREEN PROMINENT DISPLAY
  return (
    <div
      onClick={onClick}
      className={`flex flex-col items-center text-center space-y-2 max-w-md w-full ${className}`}
    >
      {/* Official Artwork Frame - Exact 1356:1024 Aspect Ratio Preserved */}
      <div
        data-testid="brand-logo-full-frame"
        style={{ maxWidth: `${Math.round(360 * safeLogoScale)}px` }}
        className="relative w-full aspect-[1356/1024] rounded-2xl overflow-hidden border-2 border-[#D4AF37]/80 shadow-xl bg-[#FAF6EC]/95 p-1 backdrop-blur-xs flex items-center justify-center"
      >
        {!hasError ? (
          <img
            src={logoSrc}
            alt="ज्योतिषाचार्य गणेश बहुगुणा — आधिकारिक प्रतिष्ठान"
            onLoad={onReady}
            onError={handleImageError}
            className="w-full h-full object-contain"
            style={{ objectFit: 'contain' }}
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="w-full h-full bg-linear-to-b from-[#0F766E] to-[#115E59] text-white flex flex-col items-center justify-center p-4">
            <span className="text-3xl font-extrabold text-[#FEF3C7] mb-1">ॐ</span>
            <span className="font-extrabold text-lg text-[#FEF3C7]">ज्योतिषाचार्य गणेश बहुगुणा</span>
            <span className="text-xs text-[#CCFBF1]">वैदिक ज्योतिष एवं पंचांग प्रतिष्ठान</span>
          </div>
        )}
      </div>
    </div>
  );
};
