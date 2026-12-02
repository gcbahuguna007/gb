/** Main settings: safe, reversible live preview of offline app typography and palette. */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, RotateCcw, Save, SlidersHorizontal, X } from 'lucide-react';
import {
  DEFAULT_APPEARANCE,
  applyAppearance,
  getAppearancePaletteTokens,
  loadAppearance,
  saveAppearance,
  type Appearance
} from '../engine/appearancePreferences.ts';

const OPTIONS: ReadonlyArray<{ id: Appearance['palette']; title: string; hint: string }> = [
  { id: 'classic', title: 'क्लासिक', hint: 'हरित वैदिक' },
  { id: 'royal', title: 'रॉयल गोल्ड', hint: 'सुनहरा' },
  { id: 'indigo', title: 'इंडिगो', hint: 'नीलाभ' },
  { id: 'rose', title: 'रोज़', hint: 'गुलाबी' }
];

interface Props { onOpenAdvanced: () => void }

export const MainSettingsAppearance: React.FC<Props> = ({ onOpenAdvanced }) => {
  const [saved, setSaved] = useState<Appearance>(loadAppearance);
  const [draft, setDraft] = useState<Appearance>(loadAppearance);
  const savedRef = useRef(saved);
  const draftRef = useRef(draft);
  const [feedback, setFeedback] = useState('');
  const changed = JSON.stringify(saved) !== JSON.stringify(draft);

  const preview = useCallback((next: Appearance) => {
    draftRef.current = next;
    setDraft(next);
    applyAppearance(next); // preview only: do not alter persistent settings
    setFeedback('थीम का प्रीव्यू सक्रिय है। स्थायी करने के लिए “लागू करके सेव करें” दबाएँ।');
  }, []);

  const restoreSaved = useCallback(() => {
    draftRef.current = savedRef.current;
    setDraft(savedRef.current);
    applyAppearance(savedRef.current);
    setFeedback('पिछली सहेजी गई थीम वापस लागू की गई।');
  }, []);

  const save = useCallback(() => {
    try {
      saveAppearance(draftRef.current);
      savedRef.current = draftRef.current;
      setSaved(draftRef.current);
      setFeedback('थीम लागू हुई और ऑफलाइन सुरक्षित सेव हो गई।');
    } catch {
      applyAppearance(savedRef.current);
      setDraft(savedRef.current);
      draftRef.current = savedRef.current;
      setFeedback('थीम सेव नहीं हो सकी। पहले वाली सुरक्षित थीम वापस कर दी गई।');
    }
  }, []);

  // The settings page can be dismissed with hardware Back. Uncommitted previews
  // must never leak into other screens or override the saved user's choice.
  useEffect(() => () => {
    if (JSON.stringify(draftRef.current) !== JSON.stringify(savedRef.current)) {
      applyAppearance(savedRef.current);
    }
  }, []);

  return (
    <section data-testid="main-settings-theme-center" aria-labelledby="settings-theme-title" className="main-settings-theme space-y-3 py-3 border-b" style={{ borderColor: 'var(--appearance-border)' }}>
      <div className="flex flex-wrap justify-between items-start gap-2">
        <div>
          <h3 id="settings-theme-title" className="text-base font-extrabold">थीम और दिखावट</h3>
          <p className="text-xs mt-1" style={{ color: 'var(--appearance-muted)' }}>रंग चुनकर पूरे ऐप में देखें। सेव करने तक यह केवल प्रीव्यू है।</p>
        </div>
        <button data-testid="settings-advanced-customization" type="button" onClick={onOpenAdvanced}
          className="min-h-11 flex items-center gap-1.5 text-xs font-bold px-3 py-2 border rounded-xl"
          style={{ color: 'var(--appearance-accent)', borderColor: 'var(--appearance-border)' }}>
          <SlidersHorizontal size={16} /> उन्नत कस्टमाइजेशन
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="थीम रंग चुनें">
        {OPTIONS.map((item) => {
          const option = getAppearancePaletteTokens(item.id, draft.contrast);
          return (
            <button type="button" key={item.id} data-testid={`settings-theme-${item.id}`} aria-pressed={draft.palette === item.id}
              onClick={() => preview({ ...draftRef.current, palette: item.id })}
              className="min-h-[76px] text-left rounded-xl border-2 p-2.5 flex flex-col gap-1.5 transition-colors"
              style={{ borderColor: draft.palette === item.id ? option.accent : option.border,
                background: 'transparent', color: option.ink }}>
              <span className="flex items-center gap-1.5 font-bold text-xs"><span className="rounded-full shrink-0 w-4 h-4" style={{ background: option.accent }} />{item.title}{draft.palette === item.id && <Check size={15}/>}</span>
              <span className="text-[11px]" style={{ color: 'var(--appearance-muted)' }}>{item.hint}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="block min-w-0 text-xs font-bold">हिंदी / English फ़ॉन्ट
          <select data-testid="settings-quick-font" className="w-full min-w-0 max-w-full mt-1.5 min-h-11 px-2 rounded-lg border bg-transparent"
            style={{ borderColor: 'var(--appearance-border)' }} value={draft.font}
            onChange={(e) => preview({ ...draftRef.current, font: e.target.value as Appearance['font'] })}>
            <option value="noto">Noto देवनागरी + English (ऑफ़लाइन)</option>
            <option value="vesper">Vesper Libre (देवनागरी + English)</option>
            <option value="sumana">Sumana (देवनागरी + English)</option>
            <option value="serif">परंपरागत सेरिफ़ (डिवाइस आधारित)</option>
            <option value="system">सिस्टम फ़ॉन्ट</option>
          </select>
          <span className="block mt-1 text-[11px] font-normal" style={{ color: 'var(--appearance-muted)' }}>Vesper Libre और Sumana के लिए पहले अपने फ़ॉन्ट ZIP इंस्टॉल करें; उपलब्ध न होने पर Noto दिखेगा।</span>
        </label>
        <label className="block min-w-0 text-xs font-bold">कॉन्ट्रास्ट
          <select data-testid="settings-quick-contrast" className="w-full min-w-0 max-w-full mt-1.5 min-h-11 px-2 rounded-lg border bg-transparent"
            style={{ borderColor: 'var(--appearance-border)' }} value={draft.contrast}
            onChange={(e) => preview({ ...draftRef.current, contrast: e.target.value as Appearance['contrast'] })}>
            <option value="standard">सामान्य</option><option value="high">अधिक</option>
          </select>
        </label>
        <label className="block min-w-0 text-xs font-bold">अक्षरों का आकार — {draft.textScale}%
          <input data-testid="settings-quick-text-scale" className="block w-full mt-3" type="range" min="90" max="150" step="5"
            value={draft.textScale} onChange={e => preview({ ...draftRef.current, textScale: Number(e.target.value) })} />
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" data-testid="settings-theme-save" disabled={!changed} onClick={save}
          className="min-h-11 inline-flex items-center gap-2 rounded-lg px-3 font-bold text-xs text-white disabled:opacity-50"
          style={{ background: 'var(--appearance-accent)' }}><Save size={16}/> लागू करके सेव करें</button>
        <button type="button" data-testid="settings-theme-cancel" disabled={!changed} onClick={restoreSaved}
          className="min-h-11 inline-flex items-center gap-2 rounded-lg border px-3 font-bold text-xs disabled:opacity-50"
          style={{ borderColor: 'var(--appearance-border)' }}><X size={16}/> प्रीव्यू रद्द करें</button>
        <button type="button" data-testid="settings-theme-reset" onClick={() => {
          if (window.confirm('क्या आप केवल थीम और फ़ॉन्ट की डिफॉल्ट सेटिंग्स बहाल करना चाहते हैं? आपकी कुंडलियाँ नहीं बदलेंगी।')) {
            preview({ ...DEFAULT_APPEARANCE });
          }
        }} className="min-h-11 inline-flex items-center gap-2 rounded-lg border px-3 font-bold text-xs" style={{ borderColor: 'var(--appearance-border)' }}>
          <RotateCcw size={16}/> डिफॉल्ट थीम देखें</button>
      </div>
      {feedback && <p role="status" aria-live="polite" className="text-xs" style={{ color: 'var(--appearance-ink)' }}>{feedback}</p>}
    </section>
  );
};
