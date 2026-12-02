/** UI-only harness; served by Vite in tests, not imported by the application. */
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { VimshottariToolView } from '../../components/VimshottariToolView.tsx';
import { ToolsView } from '../../components/ToolsView.tsx';
import { applyAppearance, DEFAULT_APPEARANCE, type Appearance } from '../../engine/appearancePreferences.ts';
import { handleAndroidBackButtonAction } from '../../engine/capacitorBridge.ts';
import '../../index.css';

function Harness() {
  const [screen, setScreen] = useState<'tools-vimshottar-dasha' | 'tools'>('tools-vimshottar-dasha');
  const [palette, setPalette] = useState<Appearance['palette']>('classic');
  const [contrast, setContrast] = useState<Appearance['contrast']>('standard');
  const [borders, setBorders] = useState<Appearance['borders']>('normal');
  useEffect(() => { applyAppearance({ ...DEFAULT_APPEARANCE, palette, contrast, borders }); }, [palette, contrast, borders]);
  const navigateBack = () => {
    const notCancelled = window.dispatchEvent(new Event('jyotish_vimshottari_back', { cancelable: true }));
    if (notCancelled) setScreen('tools');
  };
  const simulateNativeBack = () => handleAndroidBackButtonAction({
    currentScreen: screen,
    isModalOpen: false,
    closeModal: () => {},
    navigateTo: () => setScreen('tools'),
    navigateBack,
  }, false);
  return <>
    <div className="app-readable-shell" style={{ minHeight: '100vh' }}>
      <div id="main-content">
        {screen === 'tools' ? <section data-testid="tools-returned"><ToolsView onOpenTool={(id) => { if (id === 'tools-vimshottar-dasha') setScreen(id); }} /></section> : <VimshottariToolView />}
      </div>
    </div>
    <div aria-label="परीक्षण नियंत्रण" data-testid="test-only-controls">
      <button type="button" data-testid="simulate-android-back" onClick={simulateNativeBack}>Android Back test</button>
      <button type="button" data-testid="show-tools" onClick={() => setScreen('tools')}>Tools list test</button>
      <button type="button" data-testid="test-high-contrast" onClick={() => setContrast('high')}>High contrast</button>
      <button type="button" data-testid="test-strong-borders" onClick={() => setBorders('strong')}>Strong borders</button>
      {(['classic', 'royal', 'indigo', 'rose'] as const).map(name =>
        <button type="button" data-testid={`test-palette-${name}`} key={name} onClick={() => setPalette(name)}>{name}</button>
      )}
    </div>
  </>;
}

createRoot(document.getElementById('root')!).render(<Harness />);
