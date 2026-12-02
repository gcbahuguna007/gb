/** Phase458: visibility is editable ONLY in Main Settings. */
import React, { useEffect, useState } from 'react';
import { loadExtraBodyVisibility, updateExtraBodyVisibilityGroupSafely, saveExtraBodyVisibility, inspectActiveExtraBodyVisibility, DEFAULT_EXTRA_BODY_VISIBILITY, subscribeExtraBodyVisibility, hasRecoverableSharedExtraBodyVisibility, recoverSharedExtraBodyVisibilityWithConsent, type ExtraBodyVisibility } from '../engine/extraBodyVisibility.ts';
import { loadLagnaExtras, updateLagnaExtrasCalculationMethodSafely, saveLagnaExtrasCalculationMethods, inspectActiveLagnaMethods, DEFAULT_LAGNA_CALCULATION_METHODS, subscribeToLagnaExtras, hasRecoverableSharedLagnaCalculationMethods, recoverSharedLagnaCalculationMethodsWithConsent, type LagnaExtrasPreferences } from '../engine/lagnaExtrasPreferences.ts';

export const LagnaExtrasSettings: React.FC = () => {
  const [visibility, setVisibility] = useState<ExtraBodyVisibility>(loadExtraBodyVisibility);
  const [error, setError] = useState('');
  const [integrity, setIntegrity] = useState(inspectActiveExtraBodyVisibility);
  const [busy, setBusy] = useState(false);
  const [legacyAvailable, setLegacyAvailable] = useState(hasRecoverableSharedExtraBodyVisibility);
  useEffect(() => subscribeExtraBodyVisibility(() => {
    setVisibility(loadExtraBodyVisibility());
    setIntegrity(inspectActiveExtraBodyVisibility());
    setLegacyAvailable(hasRecoverableSharedExtraBodyVisibility());
  }), []);
  const update = async (key: keyof ExtraBodyVisibility, selected: boolean) => {
    if (integrity === 'corrupt' || integrity === 'unresolved' || integrity === 'unavailable') return;
    setBusy(true);
    try { setVisibility(await updateExtraBodyVisibilityGroupSafely(key, selected)); setError(''); }
    catch { setError('सेटिंग सुरक्षित नहीं हो सकी। पिछली स्थिति बनी हुई है।'); }
    finally { setBusy(false); setIntegrity(inspectActiveExtraBodyVisibility()); }
  };
  return <section data-testid="settings-lagna-extras" aria-label="ग्रह एवं उपग्रह दृश्यता" className="py-3 border-b space-y-3" style={{borderColor:'var(--appearance-border)'}}>
    <h3 className="text-base font-extrabold" style={{color:'var(--appearance-text-primary, #163B39)'}}>ग्रह एवं उपग्रह दृश्यता</h3>
    <p className="text-xs" style={{color:'var(--appearance-text-secondary, #4A6B68)'}}>दो सामूहिक नियंत्रण। मूल नवग्रह, दशा और गणना अपरिवर्तित।</p>
    <label className="flex items-center gap-3 min-h-12 px-3 rounded-xl border" style={{borderColor:'var(--appearance-border)'}}>
      <input type="checkbox" data-testid="settings-show-outer-planets" checked={visibility.extraPlanetsVisible} disabled={busy || integrity === 'corrupt' || integrity === 'unresolved' || integrity === 'unavailable'} onChange={event=>update('extraPlanetsVisible',event.target.checked)}/>
      <span className="text-sm font-bold">ग्रह — अरुण (Uranus), वरुण (Neptune), यम (Pluto)</span>
    </label>
    <label className="flex items-center gap-3 min-h-12 px-3 rounded-xl border" style={{borderColor:'var(--appearance-border)'}}>
      <input type="checkbox" data-testid="settings-show-upagrahas" checked={visibility.upagrahasVisible} disabled={busy || integrity === 'corrupt' || integrity === 'unresolved' || integrity === 'unavailable'} onChange={event=>update('upagrahasVisible',event.target.checked)}/>
      <span className="text-sm font-bold">उपग्रह — गुलिक (Gulika), मांदी (Mandi)</span>
    </label>
    {(integrity === 'corrupt' || integrity === 'unresolved' || integrity === 'unavailable') && <div role="alert" className="rounded-lg border border-red-400 p-3 space-y-2">
      <p className="text-xs text-red-700">{integrity === 'corrupt'
        ? 'इस खाते की ग्रह दृश्यता सेटिंग खराब है। सुरक्षित OFF/OFF दिख रहा है; पुराना डेटा बिना आपकी अनुमति नहीं बदलेगा।'
        : 'अधूरा सेटिंग परिवर्तन सुरक्षित रूप से ठीक नहीं हो सका। बदलाव अभी रोके गए हैं।'}</p>
      {integrity === 'corrupt' && <button type="button" data-testid="reset-corrupt-visibility" className="min-h-11 rounded-lg border px-3 text-sm font-bold" onClick={() => {
        if (!window.confirm('इस खाते की खराब दृश्यता सेटिंग को OFF/OFF से दोबारा सुरक्षित करें? पुराना अमान्य मान बदलेगा।')) return;
        try { setVisibility(saveExtraBodyVisibility({...DEFAULT_EXTRA_BODY_VISIBILITY})); setIntegrity(inspectActiveExtraBodyVisibility()); setError(''); }
        catch { setError('सेटिंग रीसेट नहीं हो सकी।'); }
      }}>दृश्यता को सुरक्षित डिफॉल्ट पर रीसेट करें</button>}
    </div>}
    {legacyAvailable && <div className="rounded-lg border p-3 space-y-2" style={{borderColor:'var(--appearance-border)'}}>
      <p className="text-xs">पुरानी साझा दृश्यता सेटिंग इस फोन के किसी भी पुराने खाते की हो सकती है। यह स्वतः लागू नहीं होगी।</p>
      <button type="button" data-testid="recover-shared-extra-visibility" className="min-h-11 rounded-lg border px-3 text-sm font-bold" onClick={() => {
        if (!window.confirm('क्या आप इस फोन की पुरानी साझा दृश्यता सेटिंग वर्तमान खाते में कॉपी करना चाहते हैं? मूल डेटा नहीं मिटेगा।')) return;
        try { setVisibility(recoverSharedExtraBodyVisibilityWithConsent(true)); setLegacyAvailable(false); setError(''); }
        catch { setError('पुरानी सेटिंग सुरक्षित रूप से अपनाई नहीं जा सकी।'); }
      }}>पुरानी साझा दृश्यता सेटिंग अपनाएँ</button>
    </div>}
    {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
  </section>;
};

/** Calculation methods are not show/hide controls. Preserve existing user choices. */
export const LagnaExtrasCalculationSettings: React.FC = () => {
  const [settings, setSettings] = useState<LagnaExtrasPreferences>(loadLagnaExtras);
  const [error, setError] = useState('');
  const [integrity, setIntegrity] = useState(inspectActiveLagnaMethods);
  const [busy, setBusy] = useState(false);
  const [legacyMethodsAvailable, setLegacyMethodsAvailable] = useState(hasRecoverableSharedLagnaCalculationMethods);
  useEffect(() => subscribeToLagnaExtras(() => { setSettings(loadLagnaExtras()); setIntegrity(inspectActiveLagnaMethods()); setLegacyMethodsAvailable(hasRecoverableSharedLagnaCalculationMethods()); }), []);
  const updateMethod = async (key: 'sunriseMethod' | 'mandiMethod', value: LagnaExtrasPreferences[typeof key]) => {
    if (integrity === 'corrupt' || integrity === 'unresolved' || integrity === 'unavailable') return;
    setBusy(true);
    try { setSettings(await updateLagnaExtrasCalculationMethodSafely(key, value)); setError(''); }
    catch { setError('गणना-विधि सुरक्षित नहीं हो सकी।'); }
    finally { setBusy(false); setIntegrity(inspectActiveLagnaMethods()); }
  };
  return <details className="py-2 border-b" style={{borderColor:'var(--appearance-border)'}}>
    <summary className="min-h-11 cursor-pointer text-sm font-bold">गुलिक-मांदी की गणना-पद्धति (दृश्यता नहीं)</summary>
    <div className="space-y-3 py-2">
      <label className="block text-sm">सूर्योदय मानक
        <select data-testid="settings-lagna-extras-sunrise-method" value={settings.sunriseMethod} disabled={busy || integrity === 'corrupt' || integrity === 'unresolved' || integrity === 'unavailable'} onChange={e=>updateMethod('sunriseMethod', e.target.value as LagnaExtrasPreferences['sunriseMethod'])} className="block w-full min-h-11 rounded-lg border p-2">
          <option value="hinduCenter">हिन्दू सूर्योदय — सूर्यकेंद्र, बिना अपवर्तन</option><option value="apparentUpperLimb">दृश्य सूर्योदय — ऊपरी किनारा, अपवर्तन सहित</option>
        </select>
      </label>
      <label className="block text-sm">मांदी का गणना-बिंदु
        <select data-testid="settings-mandi-method" value={settings.mandiMethod} disabled={busy || integrity === 'corrupt' || integrity === 'unresolved' || integrity === 'unavailable'} onChange={e=>updateMethod('mandiMethod', e.target.value as LagnaExtrasPreferences['mandiMethod'])} className="block w-full min-h-11 rounded-lg border p-2">
          <option value="phaladeepika">फलदीपिका — घटी अनुपात</option><option value="start">पराशरी — शनि खंड आरम्भ</option><option value="middle">शनि खंड मध्य</option><option value="end">शनि खंड अन्त</option>
        </select>
      </label>
      {(integrity === 'corrupt' || integrity === 'unresolved' || integrity === 'unavailable') && <div role="alert" className="border border-red-400 rounded-lg p-3 space-y-2">
        <p className="text-xs text-red-700">{integrity === 'corrupt'
          ? 'इस खाते की सूर्योदय/मांदी गणना-विधि सेटिंग खराब है। सुरक्षित डिफॉल्ट दिखाई दे रहा है, लेकिन स्वतः सेव नहीं होगा।'
          : integrity === 'unavailable' ? 'गणना-विधि स्टोरेज उपलब्ध नहीं है। बदलाव अभी रोके गए हैं।'
          : 'अधूरी सेटिंग रिकवरी के कारण गणना-विधि बदलाव रुके हैं।'}</p>
        {integrity === 'corrupt' && <button type="button" data-testid="reset-corrupt-lagna-methods" className="min-h-11 border rounded-lg px-3 text-sm font-bold" onClick={() => {
          if (!window.confirm('खराब गणना-विधि को डिफॉल्ट से दोबारा सुरक्षित करें? पुराना अमान्य मान बदलेगा।')) return;
          try { setSettings(saveLagnaExtrasCalculationMethods({...DEFAULT_LAGNA_CALCULATION_METHODS})); setIntegrity(inspectActiveLagnaMethods()); setError(''); }
          catch { setError('गणना-विधि रीसेट नहीं हो सकी।'); }
        }}>गणना-विधि सुरक्षित डिफॉल्ट पर रीसेट करें</button>}
      </div>}
      {legacyMethodsAvailable && <div className="border rounded-lg p-3 space-y-2" style={{borderColor:'var(--appearance-border)'}}>
        <p className="text-xs">इस फोन की पुरानी साझा गणना-विधि किसी अन्य खाते की हो सकती है। वर्तमान खाते में इसे बिना आपकी अनुमति लागू नहीं किया जाएगा।</p>
        <button type="button" data-testid="recover-shared-lagna-methods" className="min-h-11 border rounded-lg px-3 text-sm font-bold" onClick={() => {
          if (!window.confirm('पुरानी साझा सूर्योदय और मांदी गणना-विधि वर्तमान खाते में कॉपी करें? पुराना डेटा सुरक्षित रहेगा।')) return;
          try { setSettings(recoverSharedLagnaCalculationMethodsWithConsent(true)); setLegacyMethodsAvailable(false); setError(''); }
          catch { setError('पुरानी गणना-विधि सुरक्षित रूप से अपनाई नहीं जा सकी।'); }
        }}>पुरानी साझा गणना-विधि अपनाएँ</button>
      </div>}
      <p className="text-xs">वर्तमान खाते की चुनी विधियाँ सुरक्षित रहेंगी। अनुपलब्ध गणना दिखाई नहीं जाएगी।</p>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </div>
  </details>;
};
