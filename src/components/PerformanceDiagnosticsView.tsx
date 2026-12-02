import React, { useEffect, useState } from 'react';
import { getCalculationCacheStats } from '../engine/calculationCache.ts';
import { getNavigationSamples } from '../engine/navigationMetrics.ts';

/** Read-only runtime diagnostics. No changes to astronomical results or user data. */
export function PerformanceDiagnosticsView({ onBack }: { onBack: () => void }) {
  const [snapshot, setSnapshot] = useState(() => ({ cache: getCalculationCacheStats(), navigation: getNavigationSamples() }));
  useEffect(() => {
    const refresh = () => setSnapshot({ cache: getCalculationCacheStats(), navigation: getNavigationSamples() });
    const timer = window.setInterval(refresh, 1500);
    return () => window.clearInterval(timer);
  }, []);
  const { cache, navigation } = snapshot;
  const hits = cache.planetsHits + cache.panchangHits + cache.derivedHits;
  const misses = cache.planetsMisses + cache.panchangMisses + cache.derivedMisses;
  const mean = navigation.length ? Math.round(navigation.reduce((sum, item) => sum + item.durationMs, 0) / navigation.length) : null;
  return (
    <section className="mx-auto max-w-xl p-4 space-y-4 text-[#163B39]" data-testid="performance-diagnostics-screen">
      <div className="flex items-center gap-3"><h1 className="text-lg font-bold">प्रदर्शन जाँच</h1></div>
      
      <div className="rounded-xl border bg-white p-4 space-y-2">
        <h2 className="font-semibold">गणना कैश</h2>
        <div className="grid grid-cols-2 gap-2 text-sm"><span>कैश हिट: {hits}</span><span>कैश मिस: {misses}</span><span>हिट दर: {hits + misses ? `${Math.round(hits / (hits + misses) * 100)}%` : 'डेटा उपलब्ध नहीं'}</span><span>अमान्यकरण: {cache.invalidations}</span><span>ग्रह: {cache.planetsCacheSize}</span><span>पंचांग: {cache.panchangCacheSize}</span><span>अन्य गणनाएँ: {cache.derivedCacheSize}</span></div>
      </div>
      <div className="rounded-xl border bg-white p-4 space-y-2">
        <h2 className="font-semibold">स्क्रीन नेविगेशन</h2>
        <p className="text-sm">औसत दर्ज समय: {mean === null ? 'डेटा उपलब्ध नहीं' : `${mean} ms`}</p>
        <p className="text-xs text-slate-600">यह पूरी गणना का समय नहीं है।</p>
        <div className="space-y-1 text-sm">{navigation.slice(-8).reverse().map((item, i) => <div key={i} className="flex justify-between border-b py-1"><span>{item.screen}</span><span>{item.durationMs} ms</span></div>)}</div>
      </div>
    </section>
  );
}
