import React, { useCallback, useEffect, useId, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { planets, cycle, duration } from '../engine/vimshottariReference.mjs';

/** Order and duration come only from the standalone 360-day reference module. */
type PlanetIndex = number | null;
type DashaLevel = 'maha' | 'antar' | 'pratyantar';

const LABELS: Record<DashaLevel, string> = {
  maha: 'महादशा',
  antar: 'अन्तर्दशा',
  pratyantar: 'प्रत्यन्तर्दशा',
};

interface PlanetTabsProps {
  level: DashaLevel;
  order: number[];
  selected: PlanetIndex;
  parent: number[];
  onSelect: (index: number) => void;
  prefix: string;
}

/** Real ARIA tabs: roving focus, arrow/Home/End navigation and matching tabpanel. */
const PlanetTabs: React.FC<PlanetTabsProps> = ({ level, order, selected, parent, onSelect, prefix }) => {
  const panelId = `${prefix}-${level}-panel`;
  const active = selected ?? order[0];
  const tabId = (index: number) => `${prefix}-${level}-tab-${index}`;
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.getAttribute('role') !== 'tab') return;
    const index = Number(target.dataset.planetIndex);
    const position = order.indexOf(index);
    let next = -1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (position + 1) % order.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (position + order.length - 1) % order.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = order.length - 1;
    if (next < 0) return;
    event.preventDefault();
    onSelect(order[next]);
    const nextTab = event.currentTarget.querySelector<HTMLButtonElement>(`[data-planet-index="${order[next]}"]`);
    nextTab?.focus();
  };

  return (
    <section className="vimshottari-section" data-level={level} data-selected={selected !== null}
      data-testid={`dasha-section-${level}`} aria-labelledby={`${prefix}-${level}-heading`}>
      <h2 className="vimshottari-level-heading" id={`${prefix}-${level}-heading`}>{LABELS[level]} <span className="vimshottari-level-label">(अवधि-सारणी)</span></h2>
      <div role="tablist" aria-label={`${LABELS[level]} के नौ ग्रह`} aria-orientation="horizontal"
        className="vimshottari-tab-grid" data-testid={`dasha-tabs-${level}`} onKeyDown={handleKeyDown}>
        {order.map(index => (
          <button key={index} type="button" role="tab" id={tabId(index)}
            aria-selected={selected === index} aria-controls={panelId}
            tabIndex={active === index ? 0 : -1} data-planet-index={index}
            data-testid={`dasha-tab-${level}-${index}`}
            onClick={() => onSelect(index)} className="vimshottari-planet-tab">
            <span className="vimshottari-planet-name">{planets[index].name}</span>
            <span className="vimshottari-planet-duration">{duration([...parent, index])}</span>
          </button>
        ))}
      </div>
      <div id={panelId} role="tabpanel" tabIndex={0}
        aria-labelledby={selected === null ? undefined : tabId(selected)}
        aria-label={selected === null ? `${LABELS[level]} का ग्रह चुनें` : undefined}
        className="vimshottari-level-panel" data-testid={`dasha-panel-${level}`}>
        {selected === null ? (
          <p className="vimshottari-hint">आगे की दशाएँ देखने के लिए ऊपर किसी ग्रह का टैब चुनें।</p>
        ) : (
          <p className="vimshottari-selection">
            <span className="vimshottari-selected-caption">चयनित {LABELS[level]}</span>
            <strong>{planets[selected].name}</strong>
            <span>अवधि: {duration([...parent, selected])}</span>
            {level !== 'pratyantar' && <ChevronRight size={16} aria-hidden="true" />}
          </p>
        )}
      </div>
    </section>
  );
};

export const VimshottariToolView: React.FC = () => {
  const [maha, setMaha] = useState<PlanetIndex>(null);
  const [antar, setAntar] = useState<PlanetIndex>(null);
  const [pratyantar, setPratyantar] = useState<PlanetIndex>(null);
  const prefix = useId().replace(/:/g, '');

  const selectMaha = useCallback((index: number) => {
    setMaha(index);
    setAntar(null);
    setPratyantar(null);
  }, []);
  const selectAntar = useCallback((index: number) => {
    setAntar(index);
    setPratyantar(null);
  }, []);
  const returnToMaha = useCallback(() => {
    setAntar(null);
    setPratyantar(null);
  }, []);
  const returnToAntar = useCallback(() => {
    setPratyantar(null);
  }, []);

  // Android Back calls App.handleHeaderBack -> cancelable event before leaving Tools.
  // Back clears the deepest selected level first, including when a tab was selected
  // using an accessibility keyboard. No visible Back button is added.
  useEffect(() => {
    const onBack = (event: Event) => {
      if (pratyantar !== null) {
        event.preventDefault();
        setPratyantar(null);
      } else if (antar !== null) {
        event.preventDefault();
        setAntar(null);
      } else if (maha !== null) {
        event.preventDefault();
        setMaha(null);
      }
    };
    window.addEventListener('jyotish_vimshottari_back', onBack);
    return () => window.removeEventListener('jyotish_vimshottari_back', onBack);
  }, [maha, antar, pratyantar]);

  return (
    <section className="vimshottari-tool" data-testid="vimshottari-tool-screen" aria-label="विंशोत्तरी दशा">
      <h1 className="vimshottari-title">विंशोत्तरी दशा</h1>
      <p className="vimshottari-reference-notice">यह केवल ग्रहों की दशा-अवधि जानने की स्वतंत्र सारणी है; जन्म-कुंडली या वास्तविक कैलेंडर तिथियों से संबंधित नहीं है।</p>
      <div className="vimshottari-summary" data-testid="dasha-selection-summary" aria-label="चयनित दशाओं की अवधि" aria-live="polite">
        {([['maha', maha, []], ['antar', antar, maha === null ? [] : [maha]], ['pratyantar', pratyantar, maha === null || antar === null ? [] : [maha, antar]]] as const).map(([level, selected, parent]) => (
          <div key={level} data-level={level} data-selected={selected !== null}
            className="vimshottari-summary-card" data-testid={`dasha-summary-${level}`}>
            <span className="vimshottari-summary-heading">{selected === null ? LABELS[level] : `चयनित ${LABELS[level]}`}</span>
            <strong className="vimshottari-summary-name">{selected === null ? 'ग्रह चुनें' : planets[selected].name}</strong>
            {selected !== null && <span className="vimshottari-summary-duration">अवधि: {duration([...parent, selected])}</span>}
          </div>
        ))}
      </div>
      <nav className="vimshottari-path" data-testid="dasha-selected-path" aria-label="चयनित दशा पथ" aria-live="polite">
        {maha === null ? 'महादशा का ग्रह चुनें' : (
          <>
            <button type="button" className="vimshottari-path-step" data-testid="dasha-breadcrumb-maha"
              aria-label={`${planets[maha].name} महादशा के स्तर पर लौटें`} onClick={returnToMaha}>
              {planets[maha].name}
            </button>
            {antar !== null && (
              <> / <button type="button" className="vimshottari-path-step" data-testid="dasha-breadcrumb-antar"
                aria-label={`${planets[antar].name} अन्तर्दशा के स्तर पर लौटें`} onClick={returnToAntar}>
                {planets[antar].name}
              </button></>
            )}
            {pratyantar !== null && <> / <span className="vimshottari-path-current" aria-current="step">{planets[pratyantar].name}</span></>}
          </>
        )}
      </nav>
      <PlanetTabs level="maha" order={cycle(0)} parent={[]} selected={maha} onSelect={selectMaha} prefix={prefix} />
      {maha !== null && <PlanetTabs level="antar" order={cycle(maha)} parent={[maha]} selected={antar} onSelect={selectAntar} prefix={prefix} />}
      {maha !== null && antar !== null && <PlanetTabs level="pratyantar" order={cycle(antar)} parent={[maha, antar]} selected={pratyantar} onSelect={setPratyantar} prefix={prefix} />}
      <p className="vimshottari-footnote">अवधि-मान: 1 वर्ष = 360 दिन; 1 मास = 30 दिन; 1 दिन = 60 घटिका; 1 घटिका = 60 पल (24 मिनट); 1 पल = 24 सेकंड। दशा-क्रम और अवधि केवल संदर्भ हेतु हैं। यहाँ किसी दशा की आरम्भ/समाप्ति तिथि या जन्मानुसार सक्रिय दशा नहीं निकाली जाती। बृहस्पति को गुरु भी कहते हैं।</p>
    </section>
  );
};
