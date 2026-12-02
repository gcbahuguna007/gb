/** Offline, per-device PDF branding profiles. No network or astrology state changes. */
import type { PdfBrandingConfig } from './pdfGeneratorEngine.ts';
export interface PdfBrandProfile {
  id: string;
  label: string;
  acharyaName: string;
  designation: string;
  organization: string;
  phone: string;
  whatsapp: string;
  address: string;
  email: string;
  website: string;
  logoDataUrl: string;
  showPhone: boolean;
}
const KEY = 'jgb.pdf.brand.profiles.v1';
const ACTIVE = 'jgb.pdf.brand.active.v1';
export const defaultPdfBrandProfile: PdfBrandProfile = {
  id: 'default', label: 'मुख्य ब्रांडिंग', acharyaName: 'ज्योतिषाचार्य गणेश बहुगुणा',
  designation: 'वैदिक ज्योतिषाचार्य', organization: '', phone: '', whatsapp: '',
  address: '', email: '', website: '', logoDataUrl: '', showPhone: true
};
export function readPdfBrandProfiles(): PdfBrandProfile[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!Array.isArray(parsed)) return [defaultPdfBrandProfile];
    const profiles = parsed.filter((p): p is PdfBrandProfile => Boolean(p && typeof p === 'object' && typeof p.id === 'string' && typeof p.acharyaName === 'string'));
    return profiles.length ? profiles : [defaultPdfBrandProfile];
  } catch { return [defaultPdfBrandProfile]; }
}
export function savePdfBrandProfiles(profiles: PdfBrandProfile[]): void {
  localStorage.setItem(KEY, JSON.stringify(profiles));
}
export function getActivePdfBrandProfileId(): string {
  try { return localStorage.getItem(ACTIVE) || 'default'; } catch { return 'default'; }
}
export function setActivePdfBrandProfileId(id: string): void { localStorage.setItem(ACTIVE, id); }
export function profileToPdfBranding(profile: PdfBrandProfile): Partial<PdfBrandingConfig> {
  const contact = [profile.address, profile.email, profile.website, profile.whatsapp ? `WhatsApp: ${profile.whatsapp}` : ''].filter(Boolean).join(' • ');
  return {
    acharyaName: profile.acharyaName.trim() || defaultPdfBrandProfile.acharyaName,
    designation: profile.designation.trim(), organization: profile.organization.trim(),
    phone: profile.phone.trim(), showPhone: profile.showPhone,
    ...(profile.logoDataUrl ? { officialLogoUrl: profile.logoDataUrl } : {}),
    ...(contact ? { footerMantra: contact } : {})
  };
}
