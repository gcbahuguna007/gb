/** Presentation settings only. Official name and logo source remain locked. */
export type Appearance = {
  logoScale: number;
  font: 'noto' | 'vesper' | 'sumana' | 'serif' | 'system';
  textScale: number;
  density: 'compact' | 'normal' | 'comfortable';
  corners: 'square' | 'soft' | 'round';
  palette: 'classic' | 'royal' | 'indigo' | 'rose';
  motion: 'normal' | 'reduced';
  contrast: 'standard' | 'high';
  buttonShape: 'square' | 'soft' | 'pill';
  borders: 'subtle' | 'normal' | 'strong';
};
/** Shared presentation-only tokens. Keep charts, print, and compass bearings unchanged. */
export const APPEARANCE_PALETTES = {
  classic: { accent: '#0F766E', surface: '#F6FBF9', panel: '#FFFFFF', ink: '#163B39', muted: '#4A6B68', border: '#DCEBE5', active: '#E2F6EF' },
  royal: { accent: '#815F23', surface: '#FFFAF0', panel: '#FFFFFF', ink: '#413019', muted: '#725638', border: '#E7D7B7', active: '#F7EBD2' },
  indigo: { accent: '#5146A8', surface: '#F8F7FF', panel: '#FFFFFF', ink: '#27234C', muted: '#5B5581', border: '#DEDDF5', active: '#EAE7FF' },
  rose: { accent: '#A23B62', surface: '#FFF8FA', panel: '#FFFFFF', ink: '#482639', muted: '#765064', border: '#EFD9E4', active: '#FAE4EF' }
} as const;

export function getAppearancePaletteTokens(
  palette: Appearance['palette'],
  contrast: Appearance['contrast'] = 'standard'
) {
  const base = APPEARANCE_PALETTES[palette] ?? APPEARANCE_PALETTES.classic;
  return contrast === 'high' ? { ...base, border: base.accent, muted: base.ink } : { ...base };
}

export const DEFAULT_APPEARANCE: Appearance = { logoScale: 110, font: 'noto', textScale: 105, density: 'normal', corners: 'soft', palette: 'classic', motion: 'normal', contrast: 'standard', buttonShape: 'soft', borders: 'normal' };
const KEY = 'jyotish_appearance_v2';
const options = {
  font: ['noto','vesper','sumana','serif','system'], density: ['compact','normal','comfortable'],
  corners: ['square','soft','round'], palette: ['classic','royal','indigo','rose'], motion: ['normal','reduced'], contrast: ['standard','high'], buttonShape: ['square','soft','pill'], borders: ['subtle','normal','strong']
};
function validate(value: any): Appearance {
  const safe = value && typeof value === 'object' ? value : {};
  const choice = <K extends keyof typeof options>(key: K): Appearance[K] => (options[key].includes(safe[key]) ? safe[key] : DEFAULT_APPEARANCE[key]) as Appearance[K];
  const bounded = (key: 'logoScale'|'textScale', min: number, max: number) => typeof safe[key] === 'number' && Number.isFinite(safe[key]) ? Math.min(max,Math.max(min,safe[key])) : DEFAULT_APPEARANCE[key];
  return { logoScale: bounded('logoScale',70,150), textScale: bounded('textScale',90,150), font: choice('font'), density: choice('density'), corners: choice('corners'), palette: choice('palette'), motion: choice('motion'), contrast: choice('contrast'), buttonShape: choice('buttonShape'), borders: choice('borders') };
}
export function loadAppearance(): Appearance {
  try { return validate(JSON.parse(localStorage.getItem(KEY) || localStorage.getItem('jyotish_appearance_v1') || '{}')); }
  catch { return { ...DEFAULT_APPEARANCE }; }
}
export function applyAppearance(raw: Appearance) {
  if (typeof document === 'undefined') return;
  const value = validate(raw);
  const root = document.documentElement;
  const fonts = {
    noto: "'Jyotish Bilingual', 'Noto Sans Devanagari', 'Mangal', sans-serif",
    vesper: "'JGB Vesper Libre', 'Jyotish Bilingual', 'Mangal', serif",
    sumana: "'JGB Sumana', 'Jyotish Bilingual', 'Mangal', serif",
    serif: "'Noto Serif Devanagari', 'Jyotish Bilingual', Georgia, serif",
    system: "'Nirmala UI', 'Mangal', 'Jyotish Bilingual', system-ui, sans-serif"
  };
  const palette = getAppearancePaletteTokens(value.palette, value.contrast);
  root.style.setProperty('--font-devanagari',fonts[value.font]);
  root.style.setProperty('--appearance-text-scale',String(value.textScale/100));
  root.style.setProperty('--appearance-logo-scale',String(value.logoScale/100));
  root.style.setProperty('--appearance-density',value.density === 'compact' ? '.85' : value.density === 'comfortable' ? '1.15' : '1');
  root.style.setProperty('--appearance-radius',value.corners === 'square' ? '4px' : value.corners === 'round' ? '22px' : '12px');
  root.style.setProperty('--appearance-accent',palette.accent);
  root.style.setProperty('--appearance-surface',palette.surface);
  root.style.setProperty('--appearance-panel',palette.panel);
  root.style.setProperty('--appearance-ink',palette.ink);
  root.style.setProperty('--appearance-muted',palette.muted);
  root.style.setProperty('--appearance-border',palette.border);
  root.style.setProperty('--appearance-active',palette.active);
  root.dataset.appearancePalette = value.palette;
  root.dataset.appearanceMotion = value.motion;
  root.dataset.appearanceContrast = value.contrast;
  root.dataset.appearanceBorders = value.borders;
  root.style.setProperty('--appearance-button-radius', value.buttonShape === 'pill' ? '999px' : value.buttonShape === 'square' ? '3px' : '10px');
  root.style.setProperty('--appearance-border-width', value.borders === 'strong' ? '2px' : value.borders === 'subtle' ? '0.5px' : '1px');
  window.dispatchEvent(new Event('jyotish_appearance_updated'));
}
export function saveAppearance(value: Appearance) {
  const safe = validate(value);
  localStorage.setItem(KEY,JSON.stringify(safe));
  applyAppearance(safe);
}
