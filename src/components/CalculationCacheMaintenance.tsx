/** Phase390: explicit RAM + persistent computed-cache cleanup; never deletes saved Kundli records. */
import React, { useEffect, useState } from 'react';
import { clearPersistentCalculationCaches } from '../engine/calculationCache.ts';
import { getIndexedDbCacheStatsSync } from '../engine/indexedDbCacheEngine.ts';

type ClearStatus = 'idle' | 'clearing' | 'cleared' | 'error';

export const CalculationCacheMaintenance: React.FC = () => {
  const [status, setStatus] = useState<ClearStatus>('idle');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const refresh = () => setRevision(r => r + 1);
    window.addEventListener('jyotish_indexeddb_cache_updated', refresh);
    return () => window.removeEventListener('jyotish_indexeddb_cache_updated', refresh);
  }, []);
  void revision;
  const cached = getIndexedDbCacheStatsSync();
  const clear = async () => {
    setStatus('clearing');
    try {
      await clearPersistentCalculationCaches();
      setStatus('cleared');
      setRevision(r => r + 1);
    } catch {
      setStatus('error');
    }
  };
  return (
    <section data-testid="main-settings-cache-maintenance" className="rounded-xl border border-[#DCEBE5] bg-white p-3 space-y-2">
      <h3 className="text-sm font-extrabold text-[#163B39]">स्थायी गणना कैश की सफाई</h3>
      <p className="text-xs text-[#4A6B68]">
        IndexedDB गणना: {cached.calculationL2Count} · पंचांग: {cached.panchangCacheCount} · अस्थायी कुंडली स्नैपशॉट: {cached.kundliSnapshotCount}
      </p>
      <p className="text-[11px] text-[#4A6B68]">
        RAM और स्थायी गणना/पंचांग कैश हटेंगे। सहेजी गई कुंडलियाँ, निजी डेटा एवं अतिरिक्त ग्रह सेटिंग सुरक्षित रहेंगी।
      </p>
      <button type="button" data-testid="main-settings-clear-persistent-cache"
        onClick={() => { void clear(); }} disabled={status === 'clearing'}
        className="min-h-11 px-3 py-2 rounded-lg border border-rose-300 text-rose-800 font-bold text-xs disabled:opacity-60">
        {status === 'clearing' ? 'कैश साफ़ हो रहा है…' : 'गणना एवं पंचांग कैश साफ़ करें'}
      </button>
      {status === 'cleared' && <p role="status" className="text-xs text-green-800">कैश सफलतापूर्वक साफ़ हुआ।</p>}
      {status === 'error' && <p role="alert" className="text-xs text-red-700">IndexedDB सफाई पूरी नहीं हुई। पुनः प्रयास करें।</p>}
    </section>
  );
};
