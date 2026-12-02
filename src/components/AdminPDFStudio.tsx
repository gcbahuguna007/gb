/**
 * Custom Vedic PDF & Print Studio (18 आधार / 46 विस्तारित गणनात्मक पृष्ठ)
 * The historical predictive 46-page layout remains excluded; the new 46-page option is purely tabular.
 *
 * Designed for 100% offline Android & Web operation:
 * - 18 core calculation pages, optional 28-page Vimshottari calculation appendix (46 total)
 * - First page with Lord Ganesha image, Jataka Bio, and Acharya Ganesh Bahuguna designation
 * - Vector SVG North Indian Kundlis, Sudarshan Chakra & Shadbala comparative charts
 * - Full Preview, Single-Page / All-Pages view, Page Jumper (1 to 18 or 46)
 * - Print (A4 with exact page breaks), Offline Download, Share & Custom Branding
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { CityLocation } from '../engine/citiesData.ts';
import {
  assembleAuthoritativePdfPayload,
  VedicPdfReportInput,
  type KundliPdfSourceDetails
} from '../engine/pdfGeneratorEngine.ts';
import {
  renderVedicUnicodePdf,
  saveVedicUnicodePdf,
  shareVedicUnicodePdf,
  vedicPdfFilename
} from '../engine/vedicUnicodePdfEngine.ts';
import { isNativeMobilePlatform, isNativeAndroid, printPdfWithAndroidSystem, printHtmlPreviewWithAndroidSystem } from '../engine/capacitorBridge.ts';
import {formatFullKundliAiCopyPhase138} from '../utils/kundliFullAiCopyPhase138.ts';
import {safeCopyToClipboard} from '../utils/kundliShareUtils.ts';
import { SCREEN_EXPORT_EVENT } from './ScreenExportMenu.tsx';
import {
  assembleKundli46PageData,
  Kundli46PageData
} from '../engine/kundli46PageEngine.ts';
import { Kundli46PageRenderer } from './Kundli46PageDocument.tsx';
import { loadExtraBodyVisibility, expectedVisibleExtraBodyCount } from '../engine/extraBodyVisibility.ts';
import { loadLagnaExtras, subscribeToLagnaExtras } from '../engine/lagnaExtrasPreferences.ts';
import { calculatePdfVisibleExtraBodiesResult, assertCompletePdfExtraBodies } from '../engine/extraBodyPdfOverlay.ts';
import { confirmedPdfBirthCity } from '../engine/pdfBirthLocationSafety.ts';
import { createPdfExtraPointMemo } from '../engine/pdfExtraPointMemo.ts';
import type { LagnaExtrasPoint } from '../engine/lagnaExtrasEngine.ts';
import { readPdfExtraVisibilitySnapshot, generateWithStablePdfExtraVisibility } from '../engine/pdfExtraVisibilitySafety.ts';
import { buildVimshottariAppendix } from '../engine/vimshottariAppendix.mjs';
import {
  Download,
  Check,
  FileCheck2,
  Printer,
  Share2,
  Copy,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Layers,
  Settings,
  RefreshCw
} from 'lucide-react';
import {
  PdfBrandProfile,
  readPdfBrandProfiles,
  savePdfBrandProfiles,
  getActivePdfBrandProfileId,
  setActivePdfBrandProfileId,
  profileToPdfBranding,
  defaultPdfBrandProfile
} from '../engine/pdfBrandProfiles.ts';

interface Props {
  onBack?: () => void;
  personName?: string;
  birthDate?: string;
  birthTime?: string;
  cityName?: string;
  city?: CityLocation;
  ayanamsha?: 'Lahiri' | 'Raman' | 'KP';
  gender?: KundliPdfSourceDetails['gender'];
  calculationOptions?: KundliPdfSourceDetails['calculationOptions'];
  precalculatedReport?: VedicPdfReportInput;
  /** Internal Kundli-only preview: PDF/AI actions live in app header's 3-dot menu. */
  menuOnly?: boolean;
  requestedPages?: 18 | 46;
}

/** Reject any missing/invalid birthplace before any natal calculation or export hook runs. */
export const AdminPDFStudio: React.FC<Props> = (props) => {
  const confirmedCity = confirmedPdfBirthCity(
    props.city, props.precalculatedReport?.birthDetails?.city
  );
  if (!confirmedCity) return (
    <section role="alert" data-testid="pdf-birthplace-required"
      className="rounded-xl border border-amber-400 bg-amber-50 p-4 text-sm font-bold text-amber-950">
      PDF नहीं बनाई गई: जन्मस्थान के मान्य निर्देशांक और समयक्षेत्र उपलब्ध नहीं हैं।
      जन्मकुंडली में सही जन्मस्थान चुनकर पुनः खोलें; किसी डिफॉल्ट शहर की गणना नहीं की जाएगी।
    </section>
  );
  return <AdminPDFStudioReady {...props} city={confirmedCity} />;
};

const AdminPDFStudioReady: React.FC<Props> = ({
  onBack,
  personName = 'प्रीति रानी',
  birthDate = '1999-09-19',
  birthTime = '14:25',
  cityName,
  city,
  ayanamsha = 'Lahiri',
  gender = 'स्त्री',
  calculationOptions,
  precalculatedReport,
  menuOnly = false,
  requestedPages = 18
}) => {
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [viewAllPages, setViewAllPages] = useState<boolean>(false);
  const [extendedMode, setExtendedMode] = useState(false);
  const [pendingMenuPages, setPendingMenuPages] = useState<18 | 46 | null>(() => menuOnly ? requestedPages : null);
  const [exportStatus, setExportStatus] = useState<{
    exported: boolean;
    pages: number;
    bytesCount: number;
  } | null>(null);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const generatedPdfRef = useRef<{ report: VedicPdfReportInput; visibilityKey: string; bytes: Uint8Array } | null>(null);
  const extraPointMemoRef = useRef(createPdfExtraPointMemo<VedicPdfReportInput, LagnaExtrasPoint>());
  const extraPointWarningsRef = useRef<{
    report: VedicPdfReportInput; key: string; warningsHindi: string[]
  } | null>(null);
  const [extraVisibility, setExtraVisibility] = useState(loadExtraBodyVisibility);
  const [extrasMethodRevision, setExtrasMethodRevision] = useState(0);
  const [printSafetyError, setPrintSafetyError] = useState<string | null>(null);
  const checkCurrentPrintExtrasRef = useRef<() => string | null>(() => null);
  useEffect(() => subscribeToLagnaExtras(() => {
    setExtraVisibility(loadExtraBodyVisibility());
    setExtrasMethodRevision(current => current + 1);
    generatedPdfRef.current = null; // never reuse a PDF with stale visibility or Mandi method
  }), []);
  const printWhenMountedRef = useRef(false);
  // Also support Ctrl+P/browser-menu print from single-page mode. The DOM must
  // synchronously contain all active pages before the browser snapshots it.
  useEffect(() => {
    const beforePrint = () => {
      // Browser menu/Ctrl+P is also an export path. Refresh the *current*
      // Main Settings snapshot before Chromium/WebView takes its print DOM.
      const snapshot = readPdfExtraVisibilitySnapshot();
      // Ctrl+P cannot be reliably cancelled in every browser. If extra positions
      // are unavailable, print a clear warning instead of a misleading chart.
      const unsafeReason = checkCurrentPrintExtrasRef.current();
      flushSync(() => {
        setPrintSafetyError(unsafeReason);
        setExtraVisibility(snapshot.visibility);
        setExtrasMethodRevision(current => current + 1);
        setViewAllPages(true);
      });
    };
    const afterPrint = () => setPrintSafetyError(null);
    window.addEventListener('beforeprint', beforePrint);
    window.addEventListener('afterprint', afterPrint);
    return () => {
      window.removeEventListener('beforeprint', beforePrint);
      window.removeEventListener('afterprint', afterPrint);
    };
  }, []);
  useEffect(() => {
    if (!viewAllPages || !printWhenMountedRef.current) return;
    printWhenMountedRef.current = false;
    // Print only after React has committed all active pages and the browser has
    // had a layout/paint opportunity. A fixed timeout can print an empty page.
    const first = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => window.print());
    });
    return () => window.cancelAnimationFrame(first);
  }, [viewAllPages]);
  const [reportAsOfUtc, setReportAsOfUtc] = useState(() => precalculatedReport?.generatedAtIso ?? new Date().toISOString());
  useEffect(() => {
    if (precalculatedReport?.generatedAtIso) setReportAsOfUtc(precalculatedReport.generatedAtIso);
  }, [precalculatedReport?.generatedAtIso]);

  // The parent has already validated actual selected/report coordinates.
  // No city-name lookup or first-offline-city fallback is permitted for a natal PDF.
  const resolvedCity: CityLocation = city!;

  // Brand Profiles
  const [profiles, setProfiles] = useState<PdfBrandProfile[]>(readPdfBrandProfiles);
  const [activeProfileId, setActiveProfileId] = useState(getActivePdfBrandProfileId);
  const [showBrandSettings, setShowBrandSettings] = useState(false);
  const [showBirthPageDetails, setShowBirthPageDetails] = useState(false);
  // Optional client-only values for the reference-style second page. We do
  // not guess lineage from a name or persist it without the user's consent.
  const [birthPageFamily, setBirthPageFamily] = useState({
    grandfatherName:'',fatherName:'',motherName:'',caste:'',gotra:''
  });
  const selectedProfile = profiles.find(p => p.id === activeProfileId) || profiles[0] || defaultPdfBrandProfile;

  const updateProfile = (field: keyof PdfBrandProfile, value: string | boolean) => {
    const updated = profiles.map(p => (p.id === selectedProfile.id ? { ...p, [field]: value } : p));
    setProfiles(updated);
    try {
      savePdfBrandProfiles(updated);
    } catch {
      /* storage quota */
    }
  };

  const addProfile = () => {
    const id = `brand-${Date.now()}`;
    const updated = [...profiles, { ...defaultPdfBrandProfile, id, label: 'नई ब्रांडिंग', acharyaName: '' }];
    setProfiles(updated);
    try {
      savePdfBrandProfiles(updated);
      setActivePdfBrandProfileId(id);
    } catch {
      /* storage unavailable */
    }
    setActiveProfileId(id);
  };

  const selectProfile = (id: string) => {
    setActiveProfileId(id);
    try {
      setActivePdfBrandProfileId(id);
    } catch {
      /* storage unavailable */
    }
  };

  const handleLogoFile = (file?: File) => {
    if (!file || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') updateProfile('logoDataUrl', reader.result);
    };
    reader.readAsDataURL(file);
  };

  // Core 18 pages; the 28 additional appendix pages use the same natal dasha payload.
  const kundli46Data: Kundli46PageData = useMemo(() => {
    return assembleKundli46PageData({
      personName: precalculatedReport?.birthDetails.personName || personName,
      gender: precalculatedReport?.gender || gender,
      birthDate: precalculatedReport?.birthDetails.birthDate || birthDate,
      birthTime: precalculatedReport?.birthDetails.birthTime || birthTime,
      city: precalculatedReport?.birthDetails.city || resolvedCity,
      cityName,
      ayanamsha: precalculatedReport?.birthDetails.ayanamsha || ayanamsha,
      calculationOptions: precalculatedReport?.birthDetails.calculationOptions || calculationOptions,
      familyDetails: Object.values(birthPageFamily).some(value => value.trim()) ? birthPageFamily : precalculatedReport?.familyDetails,
      branding: {
        acharyaName: selectedProfile.acharyaName || 'ज्योतिषाचार्य गणेश बहुगुणा',
        designation: selectedProfile.designation,
        organization: selectedProfile.organization,
        phone: selectedProfile.showPhone ? selectedProfile.phone : '',
        locationLine: selectedProfile.address,
        logoUrl: selectedProfile.logoDataUrl || '/assets/aistudio/IMG_20261019_200609_b2560f1b.png'
      }
    }, precalculatedReport);
  }, [personName, birthDate, birthTime, resolvedCity, cityName, ayanamsha, gender, calculationOptions, selectedProfile, birthPageFamily, precalculatedReport]);

  const dashaAppendix = useMemo(
    () => buildVimshottariAppendix(kundli46Data.vimshottariDasha),
    [kundli46Data.vimshottariDasha]
  );
  const activeTotalPages = extendedMode && dashaAppendix.ready ? 46 : 18;
  const setReportMode = (extended: boolean) => {
    if (extended && !dashaAppendix.ready) return;
    setExtendedMode(extended);
    setCurrentPage(page => extended ? page : Math.min(page, 18));
    // The already-generated binary PDF is a different pagination format.
    setExportStatus(null);
  };

  // Offline Binary PDF Report Payload
  const reportPayload: VedicPdfReportInput = useMemo(() => {
    const filledFamily=Object.values(birthPageFamily).some(value=>value.trim())?birthPageFamily:undefined;
    if (precalculatedReport) {
      return { ...precalculatedReport, gender: precalculatedReport.gender || gender, generatedAtIso: precalculatedReport.generatedAtIso || reportAsOfUtc,
        familyDetails:filledFamily||precalculatedReport.familyDetails,
        branding: profileToPdfBranding(selectedProfile) };
    }
    const assembled = assembleAuthoritativePdfPayload({
      personName,
      birthDate,
      birthTime,
      city: resolvedCity,
      cityName,
      ayanamsha,
      calculationOptions,
      includeVargas: true,
      includeShadbala: true,
      includeAshtakavarga: true,
      includeKP: true,
      includeJaimini: true,
      includePanchang: true,
      includeMuhurat: true,
      generatedAtIso: reportAsOfUtc
    });
    return { ...assembled, gender, familyDetails:filledFamily,
      branding: profileToPdfBranding(selectedProfile) };
  }, [precalculatedReport, personName, birthDate, birthTime, resolvedCity, cityName, ayanamsha, gender, calculationOptions, selectedProfile, birthPageFamily, reportAsOfUtc]);

  // Only five presentation bodies; preserve the failure reason across memo hits.
  const getPdfExtras = (current: ReturnType<typeof readPdfExtraVisibilitySnapshot>) => {
    const expectedCount = expectedVisibleExtraBodyCount(current.visibility);
    const points = extraPointMemoRef.current.get(reportPayload, current.key, expectedCount, () => {
      const result = calculatePdfVisibleExtraBodiesResult(reportPayload, current.visibility);
      extraPointWarningsRef.current = { report: reportPayload, key: current.key,
        warningsHindi: result.warningsHindi };
      return result.points;
    });
    const stored = extraPointWarningsRef.current;
    const warningsHindi = stored?.report === reportPayload && stored.key === current.key
      ? stored.warningsHindi : [];
    return { points, warningsHindi };
  };
  const visibleExtrasResult = useMemo(() => getPdfExtras(readPdfExtraVisibilitySnapshot()),
    [reportPayload, extraVisibility, extrasMethodRevision]);
  const visibleExtras = visibleExtrasResult.points;
  checkCurrentPrintExtrasRef.current = () => {
    const snapshot = readPdfExtraVisibilitySnapshot();
    const result = getPdfExtras(snapshot);
    try {
      assertCompletePdfExtraBodies(result.points, snapshot.visibility, result.warningsHindi);
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : 'अतिरिक्त ग्रहों की गणना अपूर्ण है';
    }
  };
  const getShapedPdfBytes = async () => {
    const { value: bytes, snapshot } = await generateWithStablePdfExtraVisibility(async current => {
      if (generatedPdfRef.current?.report === reportPayload &&
          generatedPdfRef.current.visibilityKey === current.key) return generatedPdfRef.current.bytes;
      const result = getPdfExtras(current);
      assertCompletePdfExtraBodies(result.points, current.visibility, result.warningsHindi);
      return renderVedicUnicodePdf(reportPayload, result.points);
    });
    generatedPdfRef.current = { report: reportPayload, visibilityKey: snapshot.key, bytes };
    return bytes;
  };

  /**
   * A4 export MUST render exactly the selected page set, not the separate
   * Canvas PDF layout. Await fonts/images before giving the WebView to Android.
   */
  const prepareFullA4Preview = async () => {
    const initial = readPdfExtraVisibilitySnapshot();
    const initialExtras = getPdfExtras(initial);
    assertCompletePdfExtraBodies(initialExtras.points, initial.visibility, initialExtras.warningsHindi);
    flushSync(() => {
      setExtraVisibility(initial.visibility);
      setExtrasMethodRevision(current => current + 1);
      setViewAllPages(true);
    });
    await document.fonts?.ready;
    const images = Array.from(document.querySelectorAll<HTMLImageElement>('.pdf-studio-pages img'));
    await Promise.all(images.filter(img => !img.complete).map(img => new Promise<void>((resolve, reject) => {
      const cleanup = () => {
        window.clearTimeout(timer);
        img.removeEventListener('load', done);
        img.removeEventListener('error', done);
      };
      const done = () => { cleanup(); resolve(); };
      const timer = window.setTimeout(() => {
        cleanup();
        reject(new Error('कवर चित्र का लोड पूरा नहीं हुआ। कृपया पुनः प्रयास करें।'));
      }, 12000);
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
      if (img.complete) done();
    })));
    await new Promise<void>(resolve => window.requestAnimationFrame(() =>
      window.requestAnimationFrame(() => resolve())));
    const pages = Array.from(document.querySelectorAll<HTMLElement>('.pdf-studio-pages .print-page-break'));
    if (pages.length !== activeTotalPages || pages.some((node, index) =>
      Number(node.dataset.printPageNumber) !== index + 1)) {
      throw new Error(`${activeTotalPages} पृष्ठों का क्रमबद्ध A4 प्रिंट-प्रीव्यू तैयार नहीं हुआ।`);
    }
    if (readPdfExtraVisibilitySnapshot().key !== initial.key) {
      throw new Error('A4 प्रिंट तैयार होते समय दृश्यता या मांदी की गणना-विधि बदली। दोबारा प्रिंट करें।');
    }
  };

  // Android's WebView produces 18/46 A4 pages through the platform print
  // dialog. A dialog-open acknowledgment is NOT a completed save or print.
  const handleExportSelectedA4Pdf = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setExportStatus(null);
    try {
      await prepareFullA4Preview();
      if (isNativeAndroid()) {
        await printHtmlPreviewWithAndroidSystem();
        setShareToast(`Android प्रिंट संवाद में “Save as PDF” चुनें। फ़ाइल सेव होने के बाद उसके वास्तविक ${activeTotalPages} पृष्ठ जाँचें।`);
      } else if (isNativeMobilePlatform()) {
        throw new Error('इस डिवाइस में समान-पृष्ठ A4 PDF निर्यात उपलब्ध नहीं; सिस्टम प्रिंट चुनें।');
      } else {
        window.print();
        setShareToast(`प्रिंट संवाद में “Save as PDF” चुनें; फ़ाइल खोलकर ${activeTotalPages} पृष्ठों की पुष्टि करें।`);
      }
    } catch (error) {
      setShareToast(error instanceof Error ? error.message : 'A4 PDF प्रिंट संवाद नहीं खुल सका।');
    } finally {
      setIsExporting(false);
    }
  };

  // Alternate, independent Canvas report. Preserved for backwards compatibility
  // and offline fallback, but NEVER identified as a 18/46 page A4 PDF.
  const handleExportPdf = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const bytes = await getShapedPdfBytes();
      await saveVedicUnicodePdf(bytes, vedicPdfFilename(reportPayload));
      setExportStatus({ exported: true, pages: 0, bytesCount: bytes.byteLength });
      setShareToast('वैकल्पिक गणना PDF सुरक्षित हुई; इसकी पृष्ठ-संख्या A4 प्रिंट से अलग हो सकती है।');
    } catch (error) {
      setShareToast(error instanceof Error ? error.message : 'वैकल्पिक PDF तैयार नहीं हुई');
    } finally {
      setIsExporting(false);
    }
  };

  const handleCompleteAiCopy = async () => {
    try {
      const text = formatFullKundliAiCopyPhase138(reportPayload);
      if (!await safeCopyToClipboard(text)) throw Error('क्लिपबोर्ड अनुमति नहीं मिली; कॉपी नहीं हुआ।');
      setShareToast('पूरी कुंडली का वास्तविक गणना-डेटा AI फॉर्मेट में कॉपी हो गया।');
    } catch (error) {
      setShareToast(error instanceof Error ? error.message : 'AI कॉपी उपलब्ध नहीं है।');
    }
  };

  // A4 system printing uses the current WebView preview. Switching
  // 18 <-> 46 must commit the corresponding HTML pages before export starts.
  useEffect(() => {
    if (!menuOnly || pendingMenuPages === null || isExporting) return;
    if (pendingMenuPages === 46 && !dashaAppendix.ready) {
      setShareToast('46 पृष्ठों के लिए पूर्ण दशा-परिशिष्ट उपलब्ध नहीं है; अपूर्ण PDF नहीं बनाई गई।');
      setPendingMenuPages(null);
      return;
    }
    if (activeTotalPages !== pendingMenuPages) {
      setReportMode(pendingMenuPages === 46);
      return;
    }
    setPendingMenuPages(null);
    void handleExportSelectedA4Pdf();
  }, [pendingMenuPages, activeTotalPages, menuOnly, dashaAppendix.ready, isExporting]);

  useEffect(() => {
    if (!menuOnly) return;
    const onExport = (event: Event) => {
      const { screen, action } = (event as CustomEvent<{ screen: string; action: string }>).detail || {};
      if (screen !== 'kundli') return;
      if (action === 'ai-copy') void handleCompleteAiCopy();
      if (action === 'pdf-18') setPendingMenuPages(18);
      if (action === 'pdf-46') setPendingMenuPages(46);
    };
    window.addEventListener(SCREEN_EXPORT_EVENT, onExport);
    return () => window.removeEventListener(SCREEN_EXPORT_EVENT, onExport);
  });

  // Android prints the SAME active 18/46-page HTML preview as desktop first. The PDF
  // system-print and save actions are explicit fallbacks for older APKs.
  const handleNativePrint = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      await prepareFullA4Preview();
      if (document.querySelectorAll('.pdf-studio-pages .print-page-break').length !== activeTotalPages) {
        throw new Error(`${activeTotalPages}-पृष्ठीय प्रिंट-प्रीव्यू तैयार नहीं हुआ।`);
      }
      await printHtmlPreviewWithAndroidSystem();
      setShareToast(`${activeTotalPages}-पृष्ठीय वेब-प्रीव्यू का Android प्रिंट संवाद खोला गया; प्रिंट पूरा होना अलग से जाँचें।`);
    } catch {
      try {
        const bytes = await getShapedPdfBytes();
        await printPdfWithAndroidSystem(bytes, vedicPdfFilename(reportPayload));
        setShareToast('वेब-प्रीव्यू प्रिंट उपलब्ध नहीं है; गणना-आधारित PDF का सिस्टम प्रिंट संवाद खोला गया (पृष्ठ-संख्या अलग हो सकती है)।');
      } catch {
        try {
          const bytes = await getShapedPdfBytes();
          await saveVedicUnicodePdf(bytes, vedicPdfFilename(reportPayload));
          setShareToast('सिस्टम प्रिंट उपलब्ध नहीं है; PDF सुरक्षित की गई। PDF viewer से प्रिंट करें।');
        } catch (error) {
          setShareToast(error instanceof Error ? error.message : 'Android प्रिंट और PDF सुरक्षित करना असफल रहा।');
        }
      }
    } finally {
      setIsExporting(false);
    }
  };

  // Handle Native Print / Export
  const handlePrint = () => {
    if (isNativeMobilePlatform()) {
      void handleNativePrint();
    } else {
      if (viewAllPages) {
        window.requestAnimationFrame(() => window.requestAnimationFrame(() => window.print()));
      } else {
        printWhenMountedRef.current = true;
        setViewAllPages(true);
      }
    }
  };

  // A separate offline-generated PDF can be shared. Never label it as the
  // HTML WebView A4 preview or claim 18/46 identical printed pages.
  const handleShare = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const bytes = await getShapedPdfBytes();
      const filename = vedicPdfFilename(reportPayload);
      await shareVedicUnicodePdf(bytes, filename, `${personName} — गणनात्मक जन्मकुण्डली`);
      setShareToast('वैकल्पिक गणना PDF शेयर करने के लिए भेजी गई; इसकी पृष्ठ-संख्या A4 प्रीव्यू से अलग हो सकती है।');
    } catch (error) {
      if ((error as Error)?.name !== 'AbortError') {
        setShareToast(error instanceof Error ? error.message : 'PDF शेयर उपलब्ध नहीं है');
      }
    } finally {
      setIsExporting(false);
      setTimeout(() => setShareToast(null), 5000);
    }
  };

  return (
    <div data-pdf-print-unsafe={printSafetyError ? 'true' : 'false'} className="pdf-studio-root space-y-4 pb-16 animate-fade-in font-devanagari">
      {/* Print-specific style injection to guarantee A4 pagination */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 0;
          }
          /* Remove app shell width/padding/scroll clipping from print output. */
          .app-readable-shell, #root {
            overflow: visible !important;
            min-height: 0 !important;
            display: block !important;
          }
          main[data-app-screen="pdf"] {
            display: block !important;
            width: 210mm !important;
            max-width: 210mm !important;
            min-height: 0 !important;
            padding: 0 !important;
            margin: 0 !important;
            overflow: visible !important;
          }
          body {
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .pdf-studio-root, .pdf-studio-pages {
            display: block !important;
            width: 210mm !important;
            max-width: none !important;
            padding: 0 !important;
            margin: 0 !important;
            gap: 0 !important;
          }
          /* Tailwind space-y-* adds real child margins, not CSS gap.
             Without this reset A4 sheets can overflow to page 47+. */
          .pdf-studio-root > :not(:last-child),
          .pdf-studio-pages > :not(:last-child),
          .pdf-studio-pages > .print-page-break {
            margin-block: 0 !important;
            margin-top: 0 !important;
            margin-bottom: 0 !important;
          }
          .pdf-studio-root, .pdf-studio-root * {
            animation: none !important;
            transition: none !important;
          }
          nav, header, .print\\:hidden, button, select, input, textarea {
            display: none !important;
          }
          .print-page-break {
            page-break-after: always !important;
            break-after: page !important;
            page-break-inside: avoid !important;
            break-inside: avoid-page !important;
            width: 210mm !important;
            height: 297mm !important;
            box-sizing: border-box !important;
            margin: 0 !important;
            padding: 0 !important;
            border: 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
          }
          .print-page-break:last-child { page-break-after: auto !important; break-after: auto !important; }
          .print-page-break .kundli-document-page {
            width: 210mm !important;
            max-width: none !important;
            height: 297mm !important;
            min-height: 297mm !important;
            max-height: 297mm !important;
            box-sizing: border-box !important;
            padding: 7mm !important;
            margin: 0 !important;
            border: 1.2pt solid #D94B4B !important;
            border-radius: 0 !important;
            box-shadow: none !important;
          }
          .print-page-break svg, .print-page-break img { max-width: 100% !important; }
          .print-page-break table { width: 100%; table-layout: fixed; }
          .print-page-break td, .print-page-break th { overflow-wrap: anywhere; }
          .print-page-break tr { break-inside: avoid; page-break-inside: avoid; }
          .print-page-break [class*="grid-cols-"] { min-width: 0; }
          .print-page-break [class*="grid-cols-"] > * { min-width: 0; }
        }
      `}</style>

      {!city && !precalculatedReport && (
        <p role="note" data-testid="pdf-sample-data-warning" className="print:hidden rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950">
          यह उदाहरण जन्म विवरण की PDF है। अपनी वास्तविक कुंडली और उसी की गणना सेटिंग्स से पत्रिका बनाने के लिए
          कुंडली खोलें → सेटिंग्स → अभिलेख → “इसी कुंडली की PDF खोलें” चुनें।
        </p>
      )}

      {precalculatedReport && (
        <p role="note" className="print:hidden rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
          प्रिंट-प्रीव्यू में उपलब्ध सहेजे ग्रह, वर्ग, दशा और बल के मान ही प्राथमिक हैं। स्रोत में अनुपलब्ध सहायक विवरण पुनर्गणित हो सकते हैं। पुरानी गोचर स्थिति बदलने के लिए मूल कुंडली दोबारा खोलें।
        </p>
      )}
      <div className="print:hidden rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs text-teal-950 flex flex-wrap items-center justify-between gap-2" data-testid="pdf-current-transit-reference">
        <span>PDF इन्दु लग्न गोचर संदर्भ: <strong>{new Date(reportPayload.generatedAtIso!).toLocaleString('hi-IN', { timeZone: (precalculatedReport?.birthDetails.city || resolvedCity).timezoneId || 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'medium' })}</strong> ({(precalculatedReport?.birthDetails.city || resolvedCity).timezoneId || 'Asia/Kolkata'})</span>
        <button type="button" disabled={Boolean(precalculatedReport)}
          title={precalculatedReport ? 'आयातित रिपोर्ट को केवल समय बदलकर पुनर्गणित नहीं किया जा सकता' : 'गोचर वर्तमान समय से पुनर्गणित करें'}
          onClick={() => { setReportAsOfUtc(new Date().toISOString()); setExportStatus(null); }}
          className="inline-flex items-center gap-1 rounded-lg border border-teal-400 bg-white px-3 py-1.5 font-semibold text-teal-900 disabled:cursor-not-allowed disabled:opacity-50">
          <RefreshCw className="h-3.5 w-3.5"/> वर्तमान समय से गोचर अपडेट करें
        </button>
      </div>

      {/* Action Bar (Header Controls) */}
      <div className="print:hidden bg-white p-3.5 sm:p-4 rounded-2xl border border-[#E2ECE8] shadow-xs flex flex-wrap items-center justify-between gap-3 sticky top-14 z-30">
        <div className="flex items-center gap-2">
          
          <div className="flex flex-col">
            <span className="text-xs font-black text-[#832729] flex items-center gap-1">
              <BookOpen className="w-4 h-4 text-[#C69C45]" />
              गणनात्मक जन्मकुण्डली ({activeTotalPages} पृष्ठ • स्वचालित फलादेश रहित)
            </span>
            <span className="text-[10px] text-gray-500 font-bold">
              जातक: {personName} • {kundli46Data.formattedDate} ({kundli46Data.formattedTime})
            </span>
          </div>
        </div>

        {/* Action Buttons: Print, Download, Share */}
        <div className="flex items-center flex-wrap gap-2">
          {shareToast && (
            <span className="text-[11px] font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2 py-1 rounded-lg">
              {shareToast}
            </span>
          )}

          {exportStatus && (
            <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-lg flex items-center gap-1">
              <FileCheck2 className="w-3.5 h-3.5 text-emerald-700" />
              {isNativeMobilePlatform() ? 'PDF सुरक्षित' : 'PDF डाउनलोड प्रारंभ'}{exportStatus.pages ? ` • ${exportStatus.pages} A4 पृष्ठ` : ' • वैकल्पिक PDF'} • {(exportStatus.bytesCount / 1024 / 1024).toFixed(1)} MB
            </span>
          )}

          {!menuOnly && <button
            type="button"
            onClick={handleShare}
            disabled={isExporting}
            title="व्हाट्सएप व अन्य माध्यमों पर शेयर करें"
            className="px-2.5 py-1.5 bg-[#F6FBF9] text-[#163B39] hover:bg-[#E2ECE8] rounded-xl text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer border border-[#E2ECE8]"
          >
            <Share2 className="w-3.5 h-3.5 text-[#0F766E]" />
            <span className="hidden sm:inline">शेयर</span>
          </button>}

          <button
            type="button"
            onClick={() => setShowBrandSettings(v => !v)}
            title="ब्रांडिंग व ज्योतिषी विवरण बदलें"
            className="p-1.5 bg-[#F6FBF9] text-[#163B39] hover:bg-[#E2ECE8] rounded-xl text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer border border-[#E2ECE8]"
          >
            <Settings className="w-4 h-4 text-gray-600" />
          </button>
        </div>
      </div>

      <div className="print:hidden rounded-xl border border-[#E2ECE8] bg-white px-3 py-2">
        <button type="button" onClick={()=>setShowBirthPageDetails(current=>!current)}
          className="text-xs font-bold text-[#832729]" aria-expanded={showBirthPageDetails}>
          {showBirthPageDetails?'−':'+'} पृष्ठ 2 के लिए पारिवारिक विवरण (वैकल्पिक)
        </button>
        {showBirthPageDetails&&(
          <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {([
              ['grandfatherName','दादा का नाम'],['fatherName','पिता का नाम'],
              ['motherName','माता का नाम'],['caste','जाति'],['gotra','गोत्र']
            ] as const).map(([key,label])=>(
              <label key={key} className="text-xs text-[#365A55]">{label}
                <input type="text" maxLength={100} value={birthPageFamily[key]}
                  onChange={event=>setBirthPageFamily(existing=>({...existing,[key]:event.target.value}))}
                  className="mt-1 block w-full rounded-lg border border-[#D4E6E0] p-2 text-sm text-[#163B39]" />
              </label>
            ))}
            <p className="self-end text-[11px] text-gray-600">ये मान केवल वर्तमान PDF में उपयोग होंगे; कोई स्थायी रिकॉर्ड नहीं बदलेगा।</p>
          </div>
        )}
      </div>

      {!menuOnly && <p role="note" data-testid="pdf-renderer-difference-note" className="print:hidden text-xs text-gray-600 px-1">
        46-पृष्ठीय विकल्प में पृष्ठ 19–45 वास्तविक दशा/प्रत्यन्तर सारणियाँ तथा 46वाँ गणना-सारांश है; पुराने फलादेश नहीं। Android ऐप में मुख्य A4 PDF बटन इसी प्रिंट-प्रीव्यू से PDF बनाकर वास्तविक पृष्ठ-संख्या 18/46 सत्यापित करता है; असमान संख्या पर निर्यात रोकता है। कंप्यूटर पर मुख्य बटन के बाद प्रिंट में “Save as PDF” चुनें। अलग “वैकल्पिक गणना PDF” दूसरे रेंडरर की है और उसकी पृष्ठ-संख्या भिन्न हो सकती है। सटीक 46-पृष्ठीय PDF के लिए सिस्टम प्रिंट में “Save as PDF” चुनें।
      </p>}

      {/* Calculation appendix is available ONLY with full source periods. */}
      <section className="print:hidden flex flex-wrap items-center gap-2 rounded-xl border border-[#D6E7E0] bg-white px-3 py-2 text-xs" aria-label="पत्रिका संस्करण">
        <strong className="text-[#365A55] mr-1">पत्रिका प्रकार:</strong>
        <button type="button" onClick={() => setReportMode(false)} aria-pressed={!extendedMode}
          className={`rounded-lg border px-3 py-1.5 font-bold ${!extendedMode ? 'border-teal-700 bg-teal-700 text-white' : 'border-teal-200 bg-white text-teal-800'}`}>
          मूल 18 पृष्ठ
        </button>
        <button type="button" onClick={() => setReportMode(true)} aria-pressed={extendedMode}
          disabled={!dashaAppendix.ready} title={dashaAppendix.ready ? 'विंशोत्तरी गणनात्मक परिशिष्ट सहित 46 पृष्ठ' : dashaAppendix.reason}
          className={`rounded-lg border px-3 py-1.5 font-bold disabled:opacity-40 disabled:cursor-not-allowed ${extendedMode ? 'border-teal-700 bg-teal-700 text-white' : 'border-teal-200 bg-white text-teal-800'}`}>
          विस्तारित 46 पृष्ठ
        </button>
        {!dashaAppendix.ready && <span role="status" className="text-amber-900">विस्तार उपलब्ध नहीं: {dashaAppendix.reason}</span>}
        {extendedMode && <span className="text-[#365A55]">पृष्ठ 19–46 गणनात्मक; भविष्यफल व रत्न-सुझाव नहीं</span>}
      </section>

      {/* Page Navigation & Jumper Toolbar */}
      <div className="print:hidden bg-white p-2.5 sm:p-3 rounded-2xl border border-[#E2ECE8] shadow-xs flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1 || viewAllPages}
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            className="p-1.5 rounded-lg border border-[#E2ECE8] text-[#163B39] hover:bg-[#F6FBF9] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            title="पिछला पृष्ठ"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span className="font-bold text-[#832729] px-2">
            पृष्ठ {currentPage} / {activeTotalPages}
          </span>

          <button
            type="button"
            disabled={currentPage >= activeTotalPages || viewAllPages}
            onClick={() => setCurrentPage(p => Math.min(activeTotalPages, p + 1))}
            className="p-1.5 rounded-lg border border-[#E2ECE8] text-[#163B39] hover:bg-[#F6FBF9] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            title="अगला पृष्ठ"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {/* Quick Page Jump Selector */}
          <select
            aria-label="सीधे किसी पृष्ठ पर जाएं"
            value={currentPage}
            disabled={viewAllPages}
            onChange={e => setCurrentPage(Number(e.target.value))}
            className="ml-2 px-2 py-1 bg-[#FAFDFB] border border-[#E2ECE8] rounded-lg text-xs font-bold text-[#0F766E] disabled:opacity-40"
          >
            {Array.from({ length: activeTotalPages }, (_, i) => i + 1).map(num => (
              <option key={num} value={num}>
                पृष्ठ {num}: {
                  num === 1 ? 'मुखपृष्ठ (गणेश जी)' :
                  num === 2 ? 'जन्म विवरण व पंचांग' :
                  num === 3 ? 'जन्म कुण्डली (D1, D9)' :
                  num === 4 ? 'षोडशवर्ग I' :
                  num === 5 ? 'षोडशवर्ग II' :
                  num === 6 ? 'षोडशवर्ग III' :
                  num === 7 ? 'षोडशवर्ग IV' :
                  num === 8 ? 'षड्बल व भाव बल' :
                  num === 9 ? 'भाव (श्रीपति) कुण्डली' :
                  num === 10 ? 'सुदर्शन चक्र' :
                  num === 11 ? 'षोडशवर्ग सारणी' :
                  num === 12 ? 'विंशोत्तरी महादशा' :
                  num === 13 || num === 14 ? `विंशोत्तरी प्रत्यन्तर (${num - 12})` :
                  num === 15 ? 'अष्टकवर्ग चक्र' :
                  num === 16 || num === 17 ? `योगिनी दशा (${num - 15})` :
                  num === 18 ? 'पंचांग व घात चक्र' :
                  num >= 19 && num <= 45 ? `विंशोत्तरी प्रत्यन्तर सारणी (${num - 18}/27)` :
                  num === 46 ? 'गणना-सारांश एवं पद्धति' : 'अनुपलब्ध पृष्ठ' 
                }
              </option>
            ))}
          </select>
        </div>

        {/* View Mode Switcher */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewAllPages(false)}
            className={`px-3 py-1 rounded-lg font-bold border transition-colors cursor-pointer ${
              !viewAllPages
                ? 'bg-[#0F766E] text-white border-[#0F766E]'
                : 'bg-white text-gray-700 border-[#E2ECE8] hover:bg-[#F6FBF9]'
            }`}
          >
            एकल पृष्ठ
          </button>
          <button
            type="button"
            onClick={() => setViewAllPages(true)}
            className={`px-3 py-1 rounded-lg font-bold border transition-colors flex items-center gap-1 cursor-pointer ${
              viewAllPages
                ? 'bg-[#0F766E] text-white border-[#0F766E]'
                : 'bg-white text-gray-700 border-[#E2ECE8] hover:bg-[#F6FBF9]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>सभी {activeTotalPages} गणना-पृष्ठ</span>
          </button>
        </div>
      </div>

      {/* Brand Profile Editor (Collapsible) */}
      {showBrandSettings && (
        <section className="print:hidden bg-white border border-[#E2ECE8] rounded-xl p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2ECE8] pb-2">
            <strong className="text-sm text-[#832729]">ज्योतिषी एवं संस्था ब्रांडिंग सेटिंग</strong>
            <div className="flex gap-2">
              <select
                aria-label="ब्रांडिंग प्रोफाइल"
                className="border rounded-lg p-1.5 text-xs font-bold text-[#0F766E]"
                value={selectedProfile.id}
                onChange={e => selectProfile(e.target.value)}
              >
                {profiles.map(p => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
              <button className="border rounded-lg px-2 py-1 text-xs font-bold bg-[#F6FBF9]" onClick={addProfile}>+ नया</button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {([
              ['acharyaName', 'ज्योतिषी का नाम (Acharya Name)'],
              ['designation', 'उपाधि / पद'],
              ['organization', 'संस्था / आश्रम / धाम'],
              ['phone', 'मोबाइल / फोन'],
              ['address', 'स्थान (जैसे: Devbhumi Uttarakhand, Bharat)'],
              ['whatsapp', 'WhatsApp सम्पर्क']
            ] as const).map(([key, label]) => (
              <label key={key} className="text-gray-600 block">
                {label}
                <input
                  className="block w-full border rounded-lg p-1.5 mt-0.5 text-xs text-[#163B39] font-bold"
                  value={selectedProfile[key]}
                  onChange={e => updateProfile(key, e.target.value)}
                />
              </label>
            ))}
            <label className="text-xs sm:col-span-2">
              लोगो / गणेश जी का चित्र (PNG/JPG/WebP)
              <input type="file" accept="image/png,image/jpeg,image/webp" className="block w-full mt-1" onChange={e => handleLogoFile(e.target.files?.[0])} />
            </label>
          </div>
        </section>
      )}

      {printSafetyError && <div role="alert" data-testid="pdf-direct-print-blocked"
        className="pdf-print-safety-error rounded-lg border border-red-600 bg-white p-4 text-sm font-bold text-red-900">
        PDF प्रिंट रोका गया: {printSafetyError}
      </div>}
      <style>{`@media print {
        .pdf-studio-root[data-pdf-print-unsafe="true"] .pdf-studio-pages,
        .pdf-studio-root[data-pdf-print-unsafe="true"] .pdf-studio-preview-single { display: none !important; }
        .pdf-studio-root[data-pdf-print-unsafe="true"] .pdf-print-safety-error { display: block !important; }
      }`}</style>
      {/* DOCUMENT PREVIEW CONTAINER */}
      {visibleExtrasResult.warningsHindi.length > 0 && (
        <div role="alert" data-testid="pdf-extra-calculation-warning"
          className="rounded-lg border border-amber-400 bg-amber-50 px-3 py-2 text-xs text-amber-950">
          <strong>अतिरिक्त ग्रह/उपग्रह — गणना सूचना:</strong>
          {visibleExtrasResult.warningsHindi.map((message, index) =>
            <p key={index}>{message}</p>)}
        </div>
      )}
      <div className="w-full">
        {viewAllPages ? (
          // 18 core pages plus 28 optional calculation appendix pages; prediction templates excluded.
          <div className="pdf-studio-pages space-y-6">
            {Array.from({ length: activeTotalPages }, (_, i) => i + 1).map(pNum => (
              <div key={pNum} className="print-page-break" data-print-page-number={pNum}>
                <Kundli46PageRenderer data={kundli46Data} pageNumber={pNum} totalPages={activeTotalPages} visibleExtraPoints={visibleExtras} />
              </div>
            ))}
          </div>
        ) : (
          // RENDER CURRENT SELECTED PAGE
          <div className="pdf-studio-preview-single">
            <Kundli46PageRenderer data={kundli46Data} pageNumber={Math.min(currentPage, activeTotalPages)} totalPages={activeTotalPages} visibleExtraPoints={visibleExtras} />
          </div>
        )}
      </div>

      {/* Floating Bottom Page Navigator when in single-page mode */}
      {!viewAllPages && (
        <div className="print:hidden fixed bottom-16 left-1/2 -translate-x-1/2 z-30 bg-white/95 backdrop-blur-md px-4 py-2 rounded-full border border-[#E2ECE8] shadow-lg flex items-center gap-3 text-xs font-bold">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            className="p-1 rounded-full hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-[#832729]">पृष्ठ {currentPage} / {activeTotalPages}</span>
          <button
            type="button"
            disabled={currentPage >= activeTotalPages}
            onClick={() => setCurrentPage(p => Math.min(activeTotalPages, p + 1))}
            className="p-1 rounded-full hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
