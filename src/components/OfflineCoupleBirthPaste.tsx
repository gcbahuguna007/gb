import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  parseOfflineCoupleBirthText,
  resolveOfflineBirthPlace,
  ParsedCoupleBirthText
} from '../engine/offlineBirthTextParser.ts';
import { queryLocations } from '../engine/locationDatabase.ts';
import { CityLocation } from '../engine/citiesData.ts';
import {
  ClipboardPaste,
  CheckCircle2,
  AlertTriangle,
  ArrowLeftRight,
  X,
  Eye
} from 'lucide-react';
import { AnalogClockTimePicker } from './AnalogClockTimePicker.tsx';
import { SmartBirthplaceSearch } from './SmartBirthplaceSearch.tsx';
import { validateMatchmakingBirthDetails } from '../engine/matchmakingBirthValidation.ts';
import { findMatchedCityIndex } from '../engine/birthplaceMatchedCitySelection.ts';
import { getDefaultLocation } from '../engine/timezoneEngine.ts';
import { getCoupleBirthQuickFill, getUnambiguousPasteCity } from '../engine/birthPasteQuickFill.ts';

export interface CouplePartnerApplyData {
  name: string;
  date: string;
  time: string;
  city: CityLocation;
}

interface OfflineCoupleBirthPasteProps {
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTriggerButton?: boolean;
  onApplyCouple: (data: {
    groom: CouplePartnerApplyData;
    bride: CouplePartnerApplyData;
  }) => void;
}

function formatIsoToDdMm(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export const OfflineCoupleBirthPaste: React.FC<OfflineCoupleBirthPasteProps> = ({
  isOpen: controlledIsOpen,
  onOpenChange,
  hideTriggerButton = false,
  onApplyCouple
}) => {
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalIsOpen;
  const setIsOpen = (next: boolean) => {
    setInternalIsOpen(next);
    if (onOpenChange) {
      onOpenChange(next);
    }
  };
  const [text, setText] = useState('');
  const clipboardRequestRef = useRef(0);
  const [readingClipboard, setReadingClipboard] = useState(false);
  const [clipboardHint, setClipboardHint] = useState('');
  useEffect(() => {
    if (!isOpen) clipboardRequestRef.current += 1;
  }, [isOpen]);
  const [parsedResult, setParsedResult] = useState<ParsedCoupleBirthText | null>(null);
  // This snapshot ties each preview to the exact source text it was parsed from.
  const [parsedSourceText, setParsedSourceText] = useState<string | null>(null);
  const [requiresReparse, setRequiresReparse] = useState(false);
  const [autoFillBanner, setAutoFillBanner] = useState<string | null>(null);
  const [roleConfirmedByUser, setRoleConfirmedByUser] = useState(false);

  // Groom editable preview states
  const [groomName, setGroomName] = useState('');
  const [groomDate, setGroomDate] = useState('');
  const [groomTime, setGroomTime] = useState('');
  const [groomPlaceQuery, setGroomPlaceQuery] = useState('');
  const [groomCityIdx, setGroomCityIdx] = useState<number>(-1);
  const [verifiedGroomCity, setVerifiedGroomCity] = useState<CityLocation | null>(null);
  const [groomPlacePickerOpen, setGroomPlacePickerOpen] = useState(false);
  const [groomPlaceStatus, setGroomPlaceStatus] = useState<
    'exact_city' | 'state_only' | 'ambiguous' | 'not_found'
  >('not_found');
  const [groomPlaceMessage, setGroomPlaceMessage] = useState<string | undefined>(undefined);

  // Bride editable preview states
  const [brideName, setBrideName] = useState('');
  const [brideDate, setBrideDate] = useState('');
  const [brideTime, setBrideTime] = useState('');
  const [bridePlaceQuery, setBridePlaceQuery] = useState('');
  const [brideCityIdx, setBrideCityIdx] = useState<number>(-1);
  const [verifiedBrideCity, setVerifiedBrideCity] = useState<CityLocation | null>(null);
  const [bridePlacePickerOpen, setBridePlacePickerOpen] = useState(false);
  const [bridePlaceStatus, setBridePlaceStatus] = useState<
    'exact_city' | 'state_only' | 'ambiguous' | 'not_found'
  >('not_found');
  const [bridePlaceMessage, setBridePlaceMessage] = useState<string | undefined>(undefined);

  const getCandidateCities = (placeQuery: string): CityLocation[] => {
    if (!placeQuery.trim()) return [];
    const resolution = resolveOfflineBirthPlace(placeQuery);
    return resolution.candidateCities.length > 0
      ? resolution.candidateCities
      : queryLocations({ query: placeQuery, limit: 8 });
  };
  const groomLocationMatches = useMemo(() => getCandidateCities(groomPlaceQuery), [groomPlaceQuery]);
  const brideLocationMatches = useMemo(() => getCandidateCities(bridePlaceQuery), [bridePlaceQuery]);

  const invalidateParsedPreview = () => {
    // A preview/verified birthplace must never survive a change in the source text.
    setParsedResult(null);
    setParsedSourceText(null);
    setRoleConfirmedByUser(false);
    setAutoFillBanner(null);
    setGroomName('');
    setGroomDate('');
    setGroomTime('');
    setGroomPlaceQuery('');
    setGroomCityIdx(-1);
    setVerifiedGroomCity(null);
    setGroomPlacePickerOpen(false);
    setGroomPlaceStatus('not_found');
    setGroomPlaceMessage(undefined);
    setBrideName('');
    setBrideDate('');
    setBrideTime('');
    setBridePlaceQuery('');
    setBrideCityIdx(-1);
    setVerifiedBrideCity(null);
    setBridePlacePickerOpen(false);
    setBridePlaceStatus('not_found');
    setBridePlaceMessage(undefined);
    setRequiresReparse(true);
  };

  const handleSourceTextChange = (nextText: string) => {
    if (nextText === text) return;
    ++clipboardRequestRef.current;
    setReadingClipboard(false);
    setClipboardHint('');
    setText(nextText);
    if (parsedResult !== null || parsedSourceText !== null) {
      invalidateParsedPreview();
    }
  };

  const handleParseAndPreview = (providedText?: string) => {
    const sourceSnapshot = text;
    const actualSourceSnapshot = providedText ?? sourceSnapshot;
    if (actualSourceSnapshot.length > 12000) {
      setClipboardHint('बहुत लंबा विवरण है। कृपया केवल वर-वधू के जन्म विवरण पेस्ट करें।');
      return;
    }
    const res = parseOfflineCoupleBirthText(actualSourceSnapshot);
    setParsedResult(res);
    setParsedSourceText(actualSourceSnapshot);
    setRequiresReparse(false);
    const groomAutoCity = getUnambiguousPasteCity(res.groom.placeResolution);
    const brideAutoCity = getUnambiguousPasteCity(res.bride.placeResolution);
    setVerifiedGroomCity(groomAutoCity);
    setVerifiedBrideCity(brideAutoCity);
    setAutoFillBanner(null);
    setRoleConfirmedByUser(!res.requiresRoleConfirmation);

    // Populate Groom Preview
    const g = res.groom;
    setGroomName(g.name || '');
    setGroomDate(g.date || '');
    setGroomTime(g.time || '');
    setGroomPlaceQuery(g.place || '');
    const gRes = g.placeResolution || resolveOfflineBirthPlace(g.place || '');
    setGroomPlaceStatus(gRes.status);
    setGroomPlaceMessage(gRes.message);
    setGroomCityIdx(groomAutoCity && gRes.status === 'exact_city' ? findMatchedCityIndex(getCandidateCities(g.place || ''), gRes.matchedCity) : -1);

    // Populate Bride Preview
    const b = res.bride;
    setBrideName(b.name || '');
    setBrideDate(b.date || '');
    setBrideTime(b.time || '');
    setBridePlaceQuery(b.place || '');
    const bRes = b.placeResolution || resolveOfflineBirthPlace(b.place || '');
    setBridePlaceStatus(bRes.status);
    setBridePlaceMessage(bRes.message);
    setBrideCityIdx(brideAutoCity && bRes.status === 'exact_city' ? findMatchedCityIndex(getCandidateCities(b.place || ''), bRes.matchedCity) : -1);

    // Explicitly labeled roles and both verified birth instants: one-click Auto-Fill.
    const quickFill = getCoupleBirthQuickFill(res);
    if (quickFill) {
      onApplyCouple(quickFill);
      setAutoFillBanner('✓ वर-वधू के सत्यापित विवरण और जन्मस्थान सीधे दोनों फॉर्म में भर दिए गए।');
      setIsOpen(false);
    }
  };

  // User-triggered clipboard read: one tap recognizes and fills both records when safe.
  const readCoupleFromClipboard = async () => {
    const request = ++clipboardRequestRef.current;
    setReadingClipboard(true);
    setClipboardHint('');
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) {
        throw new Error('clipboard-unavailable');
      }
      const pasted = await navigator.clipboard.readText();
      if (request !== clipboardRequestRef.current) return;
      if (!pasted.trim()) {
        setClipboardHint('क्लिपबोर्ड खाली है। कृपया वर-वधू विवरण नीचे पेस्ट करें।');
        return;
      }
      if (pasted.length > 12000) {
        setClipboardHint('बहुत लंबा विवरण है। केवल वर-वधू के जन्म विवरण कॉपी करें।');
        return;
      }
      setText(pasted);
      handleParseAndPreview(pasted);
    } catch {
      if (request !== clipboardRequestRef.current) return;
      setClipboardHint('क्लिपबोर्ड पढ़ने की अनुमति नहीं मिली। नीचे बॉक्स में पेस्ट करके “विवरण पहचानें” दबाएँ।');
    } finally {
      if (request === clipboardRequestRef.current) setReadingClipboard(false);
    }
  };

  const handleGroomPlaceChange = (newPlace: string) => {
    const resolution = resolveOfflineBirthPlace(newPlace);
    setVerifiedGroomCity(getUnambiguousPasteCity(resolution));
    setGroomPlaceQuery(newPlace);
    setAutoFillBanner(null);
    setGroomPlaceStatus(resolution.status);
    setGroomPlaceMessage(resolution.message);
    setGroomCityIdx(getUnambiguousPasteCity(resolution) && resolution.status === 'exact_city' ? findMatchedCityIndex(getCandidateCities(newPlace), resolution.matchedCity) : -1);
  };

  const handleBridePlaceChange = (newPlace: string) => {
    const resolution = resolveOfflineBirthPlace(newPlace);
    setVerifiedBrideCity(getUnambiguousPasteCity(resolution));
    setBridePlaceQuery(newPlace);
    setAutoFillBanner(null);
    setBridePlaceStatus(resolution.status);
    setBridePlaceMessage(resolution.message);
    setBrideCityIdx(getUnambiguousPasteCity(resolution) && resolution.status === 'exact_city' ? findMatchedCityIndex(getCandidateCities(newPlace), resolution.matchedCity) : -1);
  };

  const handleSwapGroomBridePreview = () => {
    const tmpName = groomName;
    const tmpDate = groomDate;
    const tmpTime = groomTime;
    const tmpPlaceQuery = groomPlaceQuery;
    const tmpCityIdx = groomCityIdx;
    const tmpVerifiedCity = verifiedGroomCity;
    const tmpStatus = groomPlaceStatus;
    const tmpMsg = groomPlaceMessage;

    setGroomName(brideName);
    setGroomDate(brideDate);
    setGroomTime(brideTime);
    setGroomPlaceQuery(bridePlaceQuery);
    setGroomCityIdx(brideCityIdx);
    setVerifiedGroomCity(verifiedBrideCity);
    setGroomPlaceStatus(bridePlaceStatus);
    setGroomPlaceMessage(bridePlaceMessage);

    setBrideName(tmpName);
    setBrideDate(tmpDate);
    setBrideTime(tmpTime);
    setBridePlaceQuery(tmpPlaceQuery);
    setBrideCityIdx(tmpCityIdx);
    setVerifiedBrideCity(tmpVerifiedCity);
    setBridePlaceStatus(tmpStatus);
    setBridePlaceMessage(tmpMsg);

    setRoleConfirmedByUser(true);
    setAutoFillBanner(null);
  };

  const selectedGroomCity = verifiedGroomCity || (
    groomCityIdx >= 0 && groomCityIdx < groomLocationMatches.length
      ? groomLocationMatches[groomCityIdx]
      : undefined);

  const selectedBrideCity = verifiedBrideCity || (
    brideCityIdx >= 0 && brideCityIdx < brideLocationMatches.length
      ? brideLocationMatches[brideCityIdx]
      : undefined);

  const groomValidationError = selectedGroomCity
    ? validateMatchmakingBirthDetails(groomName, groomDate, groomTime, selectedGroomCity)
    : 'वर का सही जन्मस्थान चुनें।';
  const brideValidationError = selectedBrideCity
    ? validateMatchmakingBirthDetails(brideName, brideDate, brideTime, selectedBrideCity)
    : 'वधू का सही जन्मस्थान चुनें।';
  const isGroomReady = Boolean(
    groomName.trim() && groomDate && groomTime && selectedGroomCity && !groomValidationError
  );
  const isBrideReady = Boolean(
    brideName.trim() && brideDate && brideTime && selectedBrideCity && !brideValidationError
  );

  // A final check prevents stale data from being submitted even if UI events race.
  const isPreviewCurrent = parsedResult !== null
    && parsedSourceText !== null
    && parsedSourceText === text;

  const canAutoFillBoth = Boolean(
    isPreviewCurrent && isGroomReady && isBrideReady && roleConfirmedByUser
  );

  const handleConfirmAutoFill = () => {
    if (!isPreviewCurrent || !canAutoFillBoth || !selectedGroomCity || !selectedBrideCity) return;
    // Revalidate at the action boundary, not only while rendering button states.
    if (validateMatchmakingBirthDetails(groomName, groomDate, groomTime, selectedGroomCity) ||
        validateMatchmakingBirthDetails(brideName, brideDate, brideTime, selectedBrideCity)) return;
    onApplyCouple({
      groom: {
        name: groomName.trim(),
        date: groomDate,
        time: groomTime,
        city: selectedGroomCity
      },
      bride: {
        name: brideName.trim(),
        date: brideDate,
        time: brideTime,
        city: selectedBrideCity
      }
    });
    setAutoFillBanner(
      '✓ वर और वधू के सत्यापित जन्म विवरण दोनों फॉर्म में सफलतापूर्वक भर दिए गए हैं!'
    );
    if (hideTriggerButton) {
      setIsOpen(false);
    }
  };

  if (hideTriggerButton && !isOpen && !autoFillBanner) {
    return null;
  }

  return (
    <div
      className={
        hideTriggerButton
          ? 'bg-[#F6FBF9] rounded-xl p-3 border border-[#B7D2CB] shadow-2xs'
          : 'bg-white rounded-2xl p-3.5 sm:p-4 border border-[#E2ECE8] shadow-xs'
      }
    >
      {!hideTriggerButton ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="couple-birth-paste-toggle"
              onClick={() => {
                setIsOpen(!isOpen);
                setAutoFillBanner(null);
              }}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#EEF8F6] hover:bg-[#DDF2EE] text-[#0F766E] border border-[#B7D2CB] text-xs sm:text-sm font-extrabold transition-colors shadow-2xs"
            >
              <ClipboardPaste className="w-4 h-4 shrink-0" />
              वर-वधू विवरण पेस्ट करें
            </button>
            
          </div>

          {isOpen && (
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="वर-वधू पेस्ट बॉक्स बंद करें"
              className="text-xs font-semibold text-[#4A6B68] hover:text-[#163B39] flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-[#F6FBF9]"
            >
              <X className="w-3.5 h-3.5" /> बंद करें
            </button>
          )}
        </div>
      ) : (
        isOpen && (
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#D5E6E1]">
            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-[#0F766E]">
              <ClipboardPaste className="w-4 h-4 shrink-0" />
              <span>वर-वधू विवरण पेस्ट करें</span>
            </div>
            <button
              type="button"
              data-testid="couple-birth-paste-close"
              onClick={() => setIsOpen(false)}
              aria-label="वर-वधू पेस्ट बॉक्स बंद करें"
              className="text-xs font-semibold text-[#4A6B68] hover:text-[#163B39] flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> बंद करें
            </button>
          </div>
        )
      )}

      {autoFillBanner && (
        <div
          data-testid="couple-autofill-success"
          className={`${isOpen || !hideTriggerButton ? 'mt-2.5' : ''} flex items-center justify-between gap-2 text-xs text-emerald-900 bg-emerald-50 border border-emerald-300 p-2.5 rounded-xl font-bold`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{autoFillBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              setAutoFillBanner(null);
            }}
            className="text-[11px] underline text-emerald-800 hover:text-emerald-950 shrink-0 cursor-pointer"
          >
            प्रीव्यू छिपाएँ
          </button>
        </div>
      )}

      {isOpen && (
        <div
          data-testid="couple-birth-paste-panel"
          className={`${hideTriggerButton ? 'mt-2.5' : 'mt-3 pt-3 border-t border-[#E2ECE8]'} space-y-3`}
        >
          <div className="space-y-2">
            
            <label
              htmlFor="couple-birth-paste-textarea"
              className="block text-xs font-bold text-[#163B39]"
            >वर-वधू का विवरण पेस्ट करें:</label>
            <textarea
              id="couple-birth-paste-textarea"
              data-testid="couple-birth-paste-textarea"
              value={text}
              onChange={e => handleSourceTextChange(e.target.value)}
              placeholder={`उदाहरण 1 (लेबल सहित):\nवर विवरण:\nरोहित शर्मा\n14/05/1996\n07:30 AM\nउज्जैन\n\nवधू विवरण:\nअंकिता बहुगुणा\n22/09/1998\n02:45 PM\nदेहरादून`}
              rows={5}
              className="w-full p-2.5 text-xs sm:text-sm rounded-xl border border-[#B7D2CB] bg-white text-[#163B39] focus:border-[#0F766E] outline-hidden font-medium"
            />
            {clipboardHint && (
              <p role="status" data-testid="couple-clipboard-hint"
                className="text-xs font-semibold text-[#526B67] bg-[#F6FBF9] border border-[#D5E6E1] rounded-lg px-3 py-2">
                {clipboardHint}
              </p>
            )}
            {requiresReparse && (
              <p role="status" data-testid="couple-paste-reparse-required"
                className="text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded-lg px-3 py-2">
                पेस्ट किया विवरण बदल गया है। पुराने प्रीव्यू और चयनित स्थान साफ कर दिए गए हैं। कृपया “विवरण पहचानें” दोबारा दबाएँ।
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="couple-birth-clipboard-auto-btn"
                onClick={() => { void readCoupleFromClipboard(); }}
                disabled={readingClipboard}
                className="min-h-11 flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E5F5F1] text-[#0F766E] border border-[#99D5CB] text-xs sm:text-sm font-bold disabled:opacity-50 cursor-pointer"
              >
                <ClipboardPaste className="w-4 h-4" />
                {readingClipboard ? 'पढ़ रहे हैं…' : 'क्लिपबोर्ड से तुरंत भरें'}
              </button>
              <button
                type="button"
                data-testid="couple-birth-parse-btn"
                onClick={() => { handleParseAndPreview(); }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F766E] text-white text-xs sm:text-sm font-bold hover:bg-[#0D645D] transition-colors shadow-2xs cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                विवरण पहचानें · सही होने पर तुरंत Auto-Fill
              </button>
              {isPreviewCurrent && parsedResult && (
                <button
                  type="button"
                  data-testid="couple-preview-swap-btn"
                  onClick={handleSwapGroomBridePreview}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FFFDF8] text-[#8B6514] border border-[#E5D2A6] hover:bg-[#FDF6E4] text-xs font-bold transition-colors"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  वर ⇄ वधू आपस में बदलें
                </button>
              )}
            </div>
          </div>

          {/* Preview Panel Before Auto-Fill */}
          {isPreviewCurrent && parsedResult && (
            <div
              data-testid="couple-birth-preview-panel"
              className="space-y-3 pt-2 border-t border-[#E2ECE8]"
            >
              {/* Verification / Warning Banner */}
              {canAutoFillBoth ? (
                <div
                  data-testid="couple-preview-verified-banner"
                  className="flex items-start gap-2 text-xs text-emerald-900 bg-emerald-50 border border-emerald-300 p-2.5 rounded-xl font-semibold"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
                  <span>दोनों विवरण और जन्मस्थान सत्यापित हैं। <strong>“दोनों फॉर्म में भरें (Auto-Fill)”</strong> दबाएँ।
                  </span>
                </div>
              ) : (
                <div
                  data-testid="couple-preview-warning-banner"
                  className="space-y-1 text-xs text-amber-900 bg-amber-50 border border-amber-300 p-2.5 rounded-xl font-medium"
                >
                  <div className="flex items-center gap-1.5 font-bold text-amber-950">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                    <span>अस्पष्ट या अधूरे विवरण — कृपया Auto-Fill से पहले पुष्टि करें:</span>
                  </div>
                  {groomValidationError && <div role="alert" data-testid="couple-groom-validation-error" className="pl-5 text-[11px] sm:text-xs">वर: {groomValidationError}</div>}
                  {brideValidationError && <div role="alert" data-testid="couple-bride-validation-error" className="pl-5 text-[11px] sm:text-xs">वधू: {brideValidationError}</div>}
                  {parsedResult.warnings.map((w, i) => (
                    <div key={i} className="pl-5 text-[11px] sm:text-xs">• {w}</div>
                  ))}
                </div>
              )}

              {/* Role Confirmation Checkbox when unlabeled input has ambiguous Groom/Bride order */}
              {parsedResult.requiresRoleConfirmation && (
                <label
                  data-testid="couple-role-confirm-box"
                  className="flex items-center gap-2 p-2.5 rounded-xl bg-[#FFFDF7] border border-[#E5D2A6] text-xs font-bold text-[#6E4F0F] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    data-testid="couple-role-confirm-checkbox"
                    checked={roleConfirmedByUser}
                    onChange={e => setRoleConfirmedByUser(e.target.checked)}
                    className="w-4 h-4 accent-[#0F766E] rounded"
                  />
                  <span>
                    मैंने Preview में पुष्टि कर ली है कि वर और वधू का डेटा सही व्यक्ति के कार्ड में है (यदि क्रम उल्टा हो तो ऊपर &ldquo;वर ⇄ वधू आपस में बदलें&rdquo; दबाएँ)।
                  </span>
                </label>
              )}

              {/* Side-by-side Groom & Bride Preview Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* 1. Groom Preview Card */}
                <div
                  data-testid="couple-preview-groom-card"
                  className="p-3 rounded-xl bg-[#F6FBF9] border border-[#B7D2CB] space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between border-b border-[#D5E6E1] pb-1.5">
                    <span className="font-extrabold text-[#0F766E] flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#0F766E]" />
                      वर का प्रीव्यू (Groom Preview)
                    </span>
                    <span
                      data-testid="couple-preview-groom-status"
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                        isGroomReady
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {isGroomReady ? '✓ सत्यापित' : '⚠ पुष्टि आवश्यक'}
                    </span>
                  </div>

                  {!verifiedGroomCity && groomPlaceStatus !== 'exact_city' && groomPlaceMessage && (
                    <div className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 p-1.5 rounded-lg">
                      {groomPlaceMessage}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-[#163B39] mb-0.5">वर का नाम:</label>
                      <input
                        type="text"
                        data-testid="couple-preview-groom-name"
                        value={groomName}
                        onChange={e => {
                          setGroomName(e.target.value);
                          setAutoFillBanner(null);
                        }}
                        placeholder="वर का नाम"
                        className="w-full min-h-11 p-2 rounded-lg border border-[#B7D2CB] bg-white text-[#163B39] font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#163B39] mb-0.5">
                        जन्मतिथि{' '}
                        {groomDate ? `(${formatIsoToDdMm(groomDate)})` : '(DD/MM/YYYY)'}:
                      </label>
                      <input
                        type="date"
                        data-testid="couple-preview-groom-date"
                        value={groomDate}
                        onChange={e => {
                          setGroomDate(e.target.value);
                          setAutoFillBanner(null);
                        }}
                        className="w-full min-h-11 p-2 rounded-lg border border-[#B7D2CB] bg-white text-[#163B39] font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#163B39] mb-0.5">जन्मसमय:</label>
                      <div className="flex items-center gap-1">
                        <input
                          type="time"
                          step="1"
                          data-testid="couple-preview-groom-time"
                          value={groomTime}
                          onChange={e => {
                            setGroomTime(e.target.value);
                            setAutoFillBanner(null);
                          }}
                          className="flex-1 min-w-0 min-h-11 p-2 rounded-lg border border-[#B7D2CB] bg-white text-[#163B39] font-semibold"
                        />
                        <AnalogClockTimePicker
                          value={groomTime}
                          onChange={val => {
                            setGroomTime(val);
                            setAutoFillBanner(null);
                          }}
                          buttonTestId="couple-preview-groom-clock-btn"
                          modalTitle="वर का जन्म समय चुनें"
                          ariaLabel="वर का जन्म समय घड़ी से चुनें"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-bold text-[#163B39] mb-0.5">
                        जन्मस्थान (खोजें):
                      </label>
                      <input
                        type="text"
                        data-testid="couple-preview-groom-place"
                        value={groomPlaceQuery}
                        onChange={e => handleGroomPlaceChange(e.target.value)}
                        placeholder="शहर का नाम"
                        className="w-full min-h-11 p-2 rounded-lg border border-[#B7D2CB] bg-white text-[#163B39] font-semibold"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <button type="button" data-testid="couple-groom-full-birthplace"
                      onClick={() => setGroomPlacePickerOpen(true)}
                      className="w-full min-h-11 rounded-xl bg-[#E5F5F1] border border-[#99D5CB] px-3 py-2 text-xs font-bold text-[#0F766E]">
                      वर का स्थान — पूरी सूची में खोजें
                    </button>
                    <SmartBirthplaceSearch selectedCity={selectedGroomCity || getDefaultLocation()}
                      isOpen={groomPlacePickerOpen} onOpenChange={setGroomPlacePickerOpen}
                      onSelectCity={(city) => {
                        setVerifiedGroomCity(city); setGroomCityIdx(-1);
                        setGroomPlaceQuery(city.hindiName || city.name);
                        setGroomPlaceStatus('exact_city'); setGroomPlaceMessage(undefined); setAutoFillBanner(null);
                      }} hideTrigger testIdPrefix="couple-groom-full-place" pageTitle="वर का जन्मस्थान" />
                    {verifiedGroomCity ? (
                      <p role="status" className="text-xs font-bold text-[#0F766E]">✓ {verifiedGroomCity.hindiName || verifiedGroomCity.name}, {verifiedGroomCity.districtHindi || verifiedGroomCity.district || verifiedGroomCity.stateHindi || verifiedGroomCity.state}, {verifiedGroomCity.stateHindi || verifiedGroomCity.state}</p>
                    ) : (
                    <label className="block font-bold text-[#163B39] mb-0.5">चयनित शहर (Offline Database):</label>
                    )}
                    {!verifiedGroomCity && (groomLocationMatches.length > 0 ? (
                      <select
                        data-testid="couple-preview-groom-city-select"
                        value={groomCityIdx}
                        onChange={e => {
                          setGroomCityIdx(Number(e.target.value));
                          setAutoFillBanner(null);
                        }}
                        className={`w-full min-h-11 p-2.5 rounded-lg border bg-white text-[#163B39] font-semibold ${
                          groomCityIdx === -1 ? 'border-amber-500' : 'border-[#B7D2CB]'
                        }`}
                      >
                        <option value={-1}>-- कृपया ऑफलाइन डेटाबेस से सही शहर चुनें --</option>
                        {groomLocationMatches.map((loc, idx) => (
                          <option key={loc.locationId || idx} value={idx}>
                            {loc.hindiName || loc.name} — {loc.districtHindi || loc.district || loc.stateHindi || loc.state}, {loc.stateHindi || loc.state}, {loc.countryHindi || loc.country}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="text-[11px] text-rose-600 p-1.5 bg-rose-50 rounded-lg border border-rose-200">
                        कोई स्थान नहीं मिला — पूरी जन्मस्थान सूची में खोजें।
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2. Bride Preview Card */}
                <div
                  data-testid="couple-preview-bride-card"
                  className="p-3 rounded-xl bg-[#FFFDF8] border border-[#E5D2A6] space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between border-b border-[#EFE2C2] pb-1.5">
                    <span className="font-extrabold text-[#9A6F18] flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#C69C45]" />
                      वधू का प्रीव्यू (Bride Preview)
                    </span>
                    <span
                      data-testid="couple-preview-bride-status"
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                        isBrideReady
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {isBrideReady ? '✓ सत्यापित' : '⚠ पुष्टि आवश्यक'}
                    </span>
                  </div>

                  {!verifiedBrideCity && bridePlaceStatus !== 'exact_city' && bridePlaceMessage && (
                    <div className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 p-1.5 rounded-lg">
                      {bridePlaceMessage}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold text-[#163B39] mb-0.5">वधू का नाम:</label>
                      <input
                        type="text"
                        data-testid="couple-preview-bride-name"
                        value={brideName}
                        onChange={e => {
                          setBrideName(e.target.value);
                          setAutoFillBanner(null);
                        }}
                        placeholder="वधू का नाम"
                        className="w-full min-h-11 p-2 rounded-lg border border-[#E5D2A6] bg-white text-[#163B39] font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#163B39] mb-0.5">
                        जन्मतिथि{' '}
                        {brideDate ? `(${formatIsoToDdMm(brideDate)})` : '(DD/MM/YYYY)'}:
                      </label>
                      <input
                        type="date"
                        data-testid="couple-preview-bride-date"
                        value={brideDate}
                        onChange={e => {
                          setBrideDate(e.target.value);
                          setAutoFillBanner(null);
                        }}
                        className="w-full min-h-11 p-2 rounded-lg border border-[#E5D2A6] bg-white text-[#163B39] font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#163B39] mb-0.5">जन्मसमय:</label>
                      <div className="flex items-center gap-1">
                        <input
                          type="time"
                          step="1"
                          data-testid="couple-preview-bride-time"
                          value={brideTime}
                          onChange={e => {
                            setBrideTime(e.target.value);
                            setAutoFillBanner(null);
                          }}
                          className="flex-1 min-w-0 min-h-11 p-2 rounded-lg border border-[#E5D2A6] bg-white text-[#163B39] font-semibold"
                        />
                        <AnalogClockTimePicker
                          value={brideTime}
                          onChange={val => {
                            setBrideTime(val);
                            setAutoFillBanner(null);
                          }}
                          buttonTestId="couple-preview-bride-clock-btn"
                          modalTitle="वधू का जन्म समय चुनें"
                          ariaLabel="वधू का जन्म समय घड़ी से चुनें"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-bold text-[#163B39] mb-0.5">
                        जन्मस्थान (खोजें):
                      </label>
                      <input
                        type="text"
                        data-testid="couple-preview-bride-place"
                        value={bridePlaceQuery}
                        onChange={e => handleBridePlaceChange(e.target.value)}
                        placeholder="शहर का नाम"
                        className="w-full min-h-11 p-2 rounded-lg border border-[#E5D2A6] bg-white text-[#163B39] font-semibold"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <button type="button" data-testid="couple-bride-full-birthplace"
                      onClick={() => setBridePlacePickerOpen(true)}
                      className="w-full min-h-11 rounded-xl bg-[#FFF9E8] border border-[#E5D2A6] px-3 py-2 text-xs font-bold text-[#8B6514]">
                      वधू का स्थान — पूरी सूची में खोजें
                    </button>
                    <SmartBirthplaceSearch selectedCity={selectedBrideCity || getDefaultLocation()}
                      isOpen={bridePlacePickerOpen} onOpenChange={setBridePlacePickerOpen}
                      onSelectCity={(city) => {
                        setVerifiedBrideCity(city); setBrideCityIdx(-1);
                        setBridePlaceQuery(city.hindiName || city.name);
                        setBridePlaceStatus('exact_city'); setBridePlaceMessage(undefined); setAutoFillBanner(null);
                      }} hideTrigger testIdPrefix="couple-bride-full-place" pageTitle="वधू का जन्मस्थान" />
                    {verifiedBrideCity ? (
                      <p role="status" className="text-xs font-bold text-[#0F766E]">✓ {verifiedBrideCity.hindiName || verifiedBrideCity.name}, {verifiedBrideCity.districtHindi || verifiedBrideCity.district || verifiedBrideCity.stateHindi || verifiedBrideCity.state}, {verifiedBrideCity.stateHindi || verifiedBrideCity.state}</p>
                    ) : (
                    <label className="block font-bold text-[#163B39] mb-0.5">चयनित शहर (Offline Database):</label>
                    )}
                    {!verifiedBrideCity && (brideLocationMatches.length > 0 ? (
                      <select
                        data-testid="couple-preview-bride-city-select"
                        value={brideCityIdx}
                        onChange={e => {
                          setBrideCityIdx(Number(e.target.value));
                          setAutoFillBanner(null);
                        }}
                        className={`w-full min-h-11 p-2.5 rounded-lg border bg-white text-[#163B39] font-semibold ${
                          brideCityIdx === -1 ? 'border-amber-500' : 'border-[#E5D2A6]'
                        }`}
                      >
                        <option value={-1}>-- कृपया ऑफलाइन डेटाबेस से सही शहर चुनें --</option>
                        {brideLocationMatches.map((loc, idx) => (
                          <option key={loc.locationId || idx} value={idx}>
                            {loc.hindiName || loc.name} — {loc.districtHindi || loc.district || loc.stateHindi || loc.state}, {loc.stateHindi || loc.state}, {loc.countryHindi || loc.country}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="text-[11px] text-rose-600 p-1.5 bg-rose-50 rounded-lg border border-rose-200">
                        कोई स्थान नहीं मिला — पूरी जन्मस्थान सूची में खोजें।
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Primary Auto-Fill Action Button */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  data-testid="couple-birth-autofill-btn"
                  disabled={!canAutoFillBoth}
                  onClick={handleConfirmAutoFill}
                  className="w-full sm:w-auto min-h-12 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0F766E] to-[#115E59] text-white text-xs sm:text-sm font-extrabold disabled:opacity-45 hover:opacity-95 transition-opacity shadow-xs"
                >
                  दोनों फॉर्म में भरें (Auto-Fill)
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
