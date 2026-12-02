/**
 * Sacred Vedic Calendar Cell Micro-Icons (पावन पंचांग तिथि प्रतीक)
 * High-precision vector spiritual icons for the 7-Column Hindu Monthly Calendar:
 * - Shankha (शंख) for Ekadashi / Harivasara
 * - Shivling (शिवलिंग) for Trayodashi / Pradosh / Shivaratri
 * - Modak (मोदक) for Chaturthi / Sankashti / Vinayaka
 * - Trishul (त्रिशूल) for Ashtami / Navami / Shakti
 * - Surya Chakra (सूर्य मण्डल) for Sankranti / Ravi Parva
 * - Diya (प्रज्वलित दीप) for Deepavali / Dhanteras / Kartika Parva
 * - Purnima Moon & Amavasya Moon
 */

import React from 'react';

interface IconProps {
  className?: string;
  size?: number;
  title?: string;
}

/** 1. Sacred Shankha (श्री हरि पाञ्चजन्य शंख) — एकादशी व्रत */
export const ShankhaIcon: React.FC<IconProps> = ({ size = 13, className = '', title = 'एकादशी (श्री हरि शंख)' }) => (
  <span title={title} className={`inline-flex items-center shrink-0 ${className}`}>
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="inline-block select-none"
      aria-label={title}
    >
      <title>{title}</title>
      <path
        d="M12 2C7.5 2 4 5.5 4 10C4 13.5 6 16.5 9 18L10 22L13 20C17 19.5 20 16 20 11.5C20 6.5 16.5 2 12 2Z"
        fill="#FFFDF5"
        stroke="#B45309"
        strokeWidth="1.6"
      />
      <path
        d="M12 4C9 4 7 6.5 7 9.5C7 12.5 9 14.5 12 15C14.5 15.5 17 13.5 17 10.5C17 7 14.5 4 12 4Z"
        fill="#FDE68A"
        stroke="#D97706"
        strokeWidth="1.2"
      />
      <path
        d="M12 6C10.5 6 9.5 7.5 9.5 9C9.5 10.5 10.5 11.5 12 11.8C13.5 12 15 11 15 9.5C15 7.8 13.5 6 12 6Z"
        fill="#D97706"
      />
      <circle cx="12" cy="9" r="1.2" fill="#78350F" />
    </svg>
  </span>
);

/** 2. Sacred Shivling (पावन शिवलिंग एवं जलहरी) — त्रयोदशी / प्रदोष / शिवरात्रि */
export const ShivlingIcon: React.FC<IconProps> = ({ size = 13, className = '', title = 'प्रदोष / शिवरात्रि (पावन शिवलिंग)' }) => (
  <span title={title} className={`inline-flex items-center shrink-0 ${className}`}>
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="inline-block select-none"
      aria-label={title}
    >
      <title>{title}</title>
      {/* Jaladhari Base */}
      <ellipse cx="12" cy="18" rx="8" ry="3.2" fill="#134E4A" stroke="#0F766E" strokeWidth="1.2" />
      <path d="M4 18L1 19.5L4 21" stroke="#0F766E" strokeWidth="1.5" strokeLinecap="round" />
      {/* Lingam Pillar */}
      <path
        d="M8.5 18V8C8.5 5 10 3 12 3C14 3 15.5 5 15.5 8V18"
        fill="#0F766E"
        stroke="#CCFBF1"
        strokeWidth="1.2"
      />
      {/* Tripundra (तीन भस्म रेखाएं) */}
      <line x1="10" y1="7.5" x2="14" y2="7.5" stroke="#FEF3C7" strokeWidth="0.9" strokeLinecap="round" />
      <line x1="9.5" y1="9" x2="14.5" y2="9" stroke="#FEF3C7" strokeWidth="0.9" strokeLinecap="round" />
      <line x1="10" y1="10.5" x2="14" y2="10.5" stroke="#FEF3C7" strokeWidth="0.9" strokeLinecap="round" />
      {/* Kumkum Bindu */}
      <circle cx="12" cy="9" r="0.75" fill="#EF4444" />
    </svg>
  </span>
);

/** 3. Sacred Modak (श्री गणेश मोदक / दूर्वा) — संकष्टी एवं विनायक चतुर्थी */
export const ModakIcon: React.FC<IconProps> = ({ size = 13, className = '', title = 'चतुर्थी (श्री गणेश मोदक)' }) => (
  <span title={title} className={`inline-flex items-center shrink-0 ${className}`}>
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="inline-block select-none"
      aria-label={title}
    >
      <title>{title}</title>
      {/* Modak Body */}
      <path
        d="M12 2C12 2 13.5 5 16 8C19 11.5 20 15 18 19C16.5 21.5 8 21.5 6 19C4 15 5 11.5 8 8C10.5 5 12 2 12 2Z"
        fill="#F59E0B"
        stroke="#B45309"
        strokeWidth="1.5"
      />
      {/* Center Crease */}
      <path d="M12 3V20" stroke="#78350F" strokeWidth="1.2" strokeLinecap="round" />
      {/* Side Pleats */}
      <path d="M10 6C8.5 9 8 13.5 9 18" stroke="#D97706" strokeWidth="1" strokeLinecap="round" />
      <path d="M14 6C15.5 9 16 13.5 15 18" stroke="#D97706" strokeWidth="1" strokeLinecap="round" />
      {/* Top Tip Aura */}
      <circle cx="12" cy="2.5" r="1.2" fill="#FEF08A" />
    </svg>
  </span>
);

/** 4. Sacred Trishul (माँ भगवती त्रिशूल / शक्ति प्रतीक) — अष्टमी एवं नवमी */
export const TrishulIcon: React.FC<IconProps> = ({ size = 13, className = '', title = 'दुर्गाष्टमी / नवमी (शक्ति त्रिशूल)' }) => (
  <span title={title} className={`inline-flex items-center shrink-0 ${className}`}>
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="inline-block select-none"
      aria-label={title}
    >
      <title>{title}</title>
      {/* Center Spear */}
      <path d="M12 1L14 6H10L12 1Z" fill="#DC2626" />
      <line x1="12" y1="5" x2="12" y2="23" stroke="#B45309" strokeWidth="1.8" strokeLinecap="round" />
      {/* Left Curved Prong */}
      <path
        d="M6 5C6 11 12 12 12 12"
        stroke="#DC2626"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path d="M5.5 3L7.5 6.5H4L5.5 3Z" fill="#DC2626" />
      {/* Right Curved Prong */}
      <path
        d="M18 5C18 11 12 12 12 12"
        stroke="#DC2626"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path d="M18.5 3L20 6.5H16.5L18.5 3Z" fill="#DC2626" />
      {/* Damru center ring */}
      <circle cx="12" cy="13.5" r="1.4" fill="#D97706" />
    </svg>
  </span>
);

/** 5. Sacred Surya Chakra (सूर्य मण्डल / रथ चक्र) — संक्रान्ति एवं रवि पर्व */
export const SuryaChakraIcon: React.FC<IconProps> = ({ size = 13, className = '', title = 'संक्रान्ति (सूर्य देव)' }) => (
  <span title={title} className={`inline-flex items-center shrink-0 ${className}`}>
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="inline-block select-none"
      aria-label={title}
    >
      <title>{title}</title>
      {/* Center Sun Disk */}
      <circle cx="12" cy="12" r="5" fill="#EA580C" stroke="#D97706" strokeWidth="1.2" />
      <circle cx="12" cy="12" r="2.5" fill="#FEF08A" />
      {/* Cardinal Rays */}
      <line x1="12" y1="1" x2="12" y2="4.5" stroke="#EA580C" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="12" y1="19.5" x2="12" y2="23" stroke="#EA580C" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="1" y1="12" x2="4.5" y2="12" stroke="#EA580C" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="19.5" y1="12" x2="23" y2="12" stroke="#EA580C" strokeWidth="1.6" strokeLinecap="round" />
      {/* Diagonal Rays */}
      <line x1="4.2" y1="4.2" x2="6.8" y2="6.8" stroke="#EA580C" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="17.2" y1="17.2" x2="19.8" y2="19.8" stroke="#EA580C" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="4.2" y1="19.8" x2="6.8" y2="17.2" stroke="#EA580C" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="17.2" y1="6.8" x2="19.8" y2="4.2" stroke="#EA580C" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  </span>
);

/** 6. Sacred Diya (प्रज्वलित दीप) — दीपावली / धनतेरस / कार्तिक पर्व */
export const DiyaIcon: React.FC<IconProps> = ({ size = 13, className = '', title = 'दीपावली (प्रज्वलित दीप)' }) => (
  <span title={title} className={`inline-flex items-center shrink-0 ${className}`}>
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="inline-block select-none"
      aria-label={title}
    >
      <title>{title}</title>
      {/* Diya Base Clay Bowl */}
      <path
        d="M3 14C3 19 8 21 12 21C16 21 21 19 21 14H3Z"
        fill="#9A3412"
        stroke="#7C2D12"
        strokeWidth="1.2"
      />
      <path d="M2 14H22" stroke="#FDE68A" strokeWidth="1.2" strokeLinecap="round" />
      {/* Golden Flame */}
      <path
        d="M12 2C12 2 15 6 15 9C15 11 13.5 13 12 13C10.5 13 9 11 9 9C9 6 12 2 12 2Z"
        fill="#F59E0B"
        stroke="#D97706"
        strokeWidth="1"
      />
      {/* Inner Flame Core */}
      <ellipse cx="12" cy="9.5" rx="1.5" ry="2.2" fill="#FEF08A" />
    </svg>
  </span>
);

/** 7. Sacred Purnima (पूर्ण चन्द्र / पूर्णिमा) — शुक्ल पक्ष समाप्ति */
export const PurnimaIcon: React.FC<IconProps> = ({ size = 14, className = '', title = 'पूर्णिमा (पूर्ण चन्द्र)' }) => (
  <span title={title} className={`inline-flex items-center shrink-0 ${className}`}>
    <svg
      width={size}
      height={size}
      viewBox="-1 -1 26 26"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="inline-block select-none overflow-visible"
      aria-label={title}
    >
      <title>{title}</title>
      <circle cx="12" cy="12" r="10" fill="#FFFDF2" stroke="#D97706" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="7.5" fill="#FEF3C7" opacity="0.65" />
      <circle cx="9" cy="9.5" r="2.2" fill="#FDE68A" opacity="0.75" />
      <circle cx="14.5" cy="14" r="2.6" fill="#FDE68A" opacity="0.75" />
      <circle cx="15.5" cy="8.5" r="1.3" fill="#FDE68A" opacity="0.65" />
    </svg>
  </span>
);

/** 8. Sacred Amavasya (दर्श अमावस्या / दर्श चन्द्र) — कृष्ण पक्ष समाप्ति */
export const AmavasyaIcon: React.FC<IconProps> = ({ size = 14, className = '', title = 'अमावस्या (दर्श चन्द्र)' }) => (
  <span title={title} className={`inline-flex items-center shrink-0 ${className}`}>
    <svg
      width={size}
      height={size}
      viewBox="-1 -1 26 26"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="inline-block select-none overflow-visible"
      aria-label={title}
    >
      <title>{title}</title>
      <circle cx="12" cy="12" r="10" fill="#18181B" stroke="#D4A856" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="8.5" stroke="#3F3F46" strokeWidth="1" strokeDasharray="2 2" />
      <circle cx="9.5" cy="10" r="1.6" fill="#27272A" />
      <circle cx="14" cy="13.5" r="2.2" fill="#27272A" />
    </svg>
  </span>
);

/* ==========================================================================
   Toolbar Action Icons (High-Resolution Crisp Vector Icons for Top Strip)
   ========================================================================== */

/** 1. Toolbar Action: PDF Download Icon (2027 पीडीएफ) */
export const PanchangPdfActionIcon: React.FC<{ size?: number }> = ({ size = 32 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="shrink-0 overflow-visible"
  >
    <defs>
      <linearGradient id="pdfGrad" x1="4" y1="2" x2="32" y2="34" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#DC2626" />
        <stop offset="100%" stopColor="#991B1B" />
      </linearGradient>
    </defs>
    {/* PDF Document Base Sheet */}
    <rect x="7" y="4" width="22" height="28" rx="3.5" fill="#FFFDF7" stroke="#D4A856" strokeWidth="1.2" />
    {/* Red PDF Header Banner */}
    <path d="M7 7.5C7 5.57 8.57 4 10.5 4H25.5C27.43 4 29 5.57 29 7.5V13H7V7.5Z" fill="url(#pdfGrad)" />
    <text x="18" y="10.8" fill="#FFFFFF" fontSize="7" fontWeight="bold" fontFamily="system-ui, sans-serif" textAnchor="middle">
      PDF
    </text>
    {/* Download Arrow Circle Badge */}
    <circle cx="24" cy="24" r="7" fill="#0F766E" stroke="#FFF" strokeWidth="1.2" />
    <path d="M24 20.5V26M24 26L21.5 23.5M24 26L26.5 23.5" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    {/* Subtle Document Lines */}
    <line x1="11" y1="18" x2="18" y2="18" stroke="#D1D5DB" strokeWidth="1.2" strokeLinecap="round" />
    <line x1="11" y1="22" x2="16" y2="22" stroke="#D1D5DB" strokeWidth="1.2" strokeLinecap="round" />
    <line x1="11" y1="26" x2="15" y2="26" stroke="#D1D5DB" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

/** 2. Toolbar Action: Horizontal Calendar View Icon (हॉरिजॉन्टल) */
export const PanchangHorizontalActionIcon: React.FC<{ size?: number }> = ({ size = 32 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="shrink-0 overflow-visible"
  >
    <defs>
      <linearGradient id="gridGrad" x1="5" y1="5" x2="31" y2="31" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#EA580C" />
        <stop offset="100%" stopColor="#C2410C" />
      </linearGradient>
    </defs>
    {/* Outer Calendar Pad */}
    <rect x="5" y="6" width="26" height="24" rx="4" fill="#FFFBEB" stroke="#D97706" strokeWidth="1.4" />
    {/* Top Header Strip */}
    <path d="M5 10C5 7.79 6.79 6 9 6H27C29.21 6 31 7.79 31 10V13H5V10Z" fill="url(#gridGrad)" />
    {/* Weekday indicators */}
    <text x="9.5" y="11" fill="#FFFFFF" fontSize="4.5" fontWeight="bold" fontFamily="sans-serif">S</text>
    <text x="18" y="11" fill="#FFFFFF" fontSize="4.5" fontWeight="bold" fontFamily="sans-serif" textAnchor="middle">M</text>
    <text x="26.5" y="11" fill="#FFFFFF" fontSize="4.5" fontWeight="bold" fontFamily="sans-serif" textAnchor="end">T</text>
    {/* 3x3 Grid Dots/Boxes */}
    <rect x="8.5" y="15.5" width="4.5" height="3" rx="0.8" fill="#FBBF24" />
    <rect x="15.8" y="15.5" width="4.5" height="3" rx="0.8" fill="#FBBF24" />
    <rect x="23" y="15.5" width="4.5" height="3" rx="0.8" fill="#EA580C" />
    <rect x="8.5" y="20.5" width="4.5" height="3" rx="0.8" fill="#FBBF24" />
    <rect x="15.8" y="20.5" width="4.5" height="3" rx="0.8" fill="#0F766E" />
    <rect x="23" y="20.5" width="4.5" height="3" rx="0.8" fill="#FBBF24" />
    <rect x="8.5" y="25.5" width="4.5" height="3" rx="0.8" fill="#DC2626" />
    <rect x="15.8" y="25.5" width="4.5" height="3" rx="0.8" fill="#FBBF24" />
    <rect x="23" y="25.5" width="4.5" height="3" rx="0.8" fill="#FBBF24" />
  </svg>
);

/** 3. Toolbar Action: Purnimanta/Amanta Toggle Icon (पूर्णिमान्त / अमान्त) */
export const PanchangPurnimantaActionIcon: React.FC<{ size?: number }> = ({ size = 32 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="shrink-0 overflow-visible"
  >
    <defs>
      <radialGradient id="lunarSphere" cx="40%" cy="35%" r="65%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="55%" stopColor="#E2E8F0" />
        <stop offset="100%" stopColor="#94A3B8" />
      </radialGradient>
      <linearGradient id="ringGrad" x1="6" y1="18" x2="30" y2="18" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#D97706" />
      </linearGradient>
    </defs>
    {/* Silver Moon Sphere */}
    <circle cx="18" cy="18" r="11" fill="url(#lunarSphere)" stroke="#CBD5E1" strokeWidth="1.2" />
    {/* Moon Crater accents */}
    <circle cx="15" cy="15" r="2.2" fill="#94A3B8" opacity="0.4" />
    <circle cx="21" cy="20" r="2.8" fill="#94A3B8" opacity="0.35" />
    <circle cx="19" cy="13" r="1.4" fill="#94A3B8" opacity="0.3" />
    {/* Golden Orbital Ring */}
    <ellipse cx="18" cy="18" rx="14.5" ry="5.5" transform="rotate(-25 18 18)" stroke="url(#ringGrad)" strokeWidth="1.6" strokeDasharray="32 12" />
  </svg>
);

/** 4. Toolbar Action: Date Picker Icon (दिनाङ्क) */
export const PanchangDateActionIcon: React.FC<{ size?: number }> = ({ size = 32 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="shrink-0 overflow-visible"
  >
    {/* Calendar Card */}
    <rect x="6" y="7" width="24" height="23" rx="3.5" fill="#FFFFFF" stroke="#475569" strokeWidth="1.3" />
    {/* Top Binder Rings */}
    <rect x="10" y="4.5" width="2.5" height="4.5" rx="1.2" fill="#334155" />
    <rect x="23.5" y="4.5" width="2.5" height="4.5" rx="1.2" fill="#334155" />
    {/* Red Top Bar */}
    <path d="M6 10.5C6 8.57 7.57 7 9.5 7H26.5C28.43 7 30 8.57 30 10.5V13H6V10.5Z" fill="#DC2626" />
    {/* Date Number 31 */}
    <text
      x="18"
      y="25"
      fill="#1E293B"
      fontSize="13"
      fontWeight="bold"
      fontFamily="'Poppins', system-ui, sans-serif"
      textAnchor="middle"
    >
      31
    </text>
  </svg>
);

/** 5. Toolbar Action: Today Icon (आज का दिन) */
export const PanchangTodayActionIcon: React.FC<{ size?: number }> = ({ size = 32 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="shrink-0 overflow-visible"
  >
    {/* Calendar Body */}
    <rect x="6" y="7" width="24" height="23" rx="3.5" fill="#FFFDF5" stroke="#0284C7" strokeWidth="1.3" />
    {/* Top Binder Rings */}
    <rect x="10" y="4.5" width="2.5" height="4.5" rx="1.2" fill="#0284C7" />
    <rect x="23.5" y="4.5" width="2.5" height="4.5" rx="1.2" fill="#0284C7" />
    {/* Blue Header Bar */}
    <path d="M6 10.5C6 8.57 7.57 7 9.5 7H26.5C28.43 7 30 8.57 30 10.5V13H6V10.5Z" fill="#0284C7" />
    <text x="18" y="11.2" fill="#FFFFFF" fontSize="5.5" fontWeight="bold" fontFamily="'Noto Sans Devanagari', sans-serif" textAnchor="middle">
      आज
    </text>
    {/* Today's Highlighted Number */}
    <text
      x="18"
      y="25"
      fill="#DC2626"
      fontSize="13"
      fontWeight="bold"
      fontFamily="'Poppins', system-ui, sans-serif"
      textAnchor="middle"
    >
      4
    </text>
  </svg>
);

/** 6. Toolbar Action: Calendar Detail / Traditional Panchang Icon (कैलेण्डर) */
export const PanchangDetailActionIcon: React.FC<{ size?: number }> = ({ size = 32 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="shrink-0 overflow-visible"
  >
    <defs>
      <linearGradient id="scrollGrad" x1="5" y1="5" x2="31" y2="31" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#F59E0B" />
        <stop offset="100%" stopColor="#D97706" />
      </linearGradient>
    </defs>
    {/* Rolled Panchang Scroll Body */}
    <rect x="7" y="9" width="22" height="18" rx="2" fill="#FEF3C7" stroke="#B45309" strokeWidth="1.3" />
    {/* Upper Wooden Roller */}
    <rect x="5" y="6" width="26" height="4" rx="2" fill="url(#scrollGrad)" stroke="#78350F" strokeWidth="1" />
    {/* Lower Wooden Roller */}
    <rect x="5" y="26" width="26" height="4" rx="2" fill="url(#scrollGrad)" stroke="#78350F" strokeWidth="1" />
    {/* Sacred Swastika / Om Inscription */}
    <circle cx="18" cy="18" r="4.5" fill="#FFFBEB" stroke="#B45309" strokeWidth="0.8" />
    <path d="M18 15V21M15 18H21M15 15H18M21 15V18M21 21H18M15 21V18" stroke="#DC2626" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);
