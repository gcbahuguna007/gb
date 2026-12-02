/**
 * Phase 260-D: the sole user-facing entry point for Kundli / Milan PDF and AI copy.
 * The buttons never export directly: the mounted screen owns its current,
 * verified data and handles the request. No fallback to sample or stale data.
 */
import React, { useEffect, useRef, useState } from 'react';
import { MoreVertical, FileDown, Copy } from 'lucide-react';

export type ExportScreen = 'kundli' | 'matching';
export type ExportAction = 'pdf-18' | 'pdf-46' | 'pdf' | 'ai-copy';
export const SCREEN_EXPORT_EVENT = 'jyotish:screen-export';
/** The result overlay owns export actions while it is open. */
export const MATCHING_RESULT_VISIBILITY_EVENT = 'jyotish:matching-result-visibility';

export function requestScreenExport(screen: ExportScreen, action: ExportAction) {
  window.dispatchEvent(new CustomEvent(SCREEN_EXPORT_EVENT, { detail: { screen, action } }));
}

export function ScreenExportMenu({ screen }: { screen: ExportScreen }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const initialMenuIndexRef = useRef(0);

  useEffect(() => {
    setOpen(false);
  }, [screen]);

  useEffect(() => {
    if (!open) return;
    const initialFocus = window.requestAnimationFrame(() => {
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')[initialMenuIndexRef.current]?.focus({ preventScroll: true });
    });
    const closeOutside = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
        return;
      }
      if (event.key === 'Tab') { setOpen(false); return; }
      const entries = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
      if (!entries.length || !['ArrowDown','ArrowUp','Home','End'].includes(event.key)) return;
      event.preventDefault();
      const focusedIndex = entries.indexOf(document.activeElement as HTMLButtonElement);
      const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? entries.length - 1
        : event.key === 'ArrowDown' ? (focusedIndex + 1 + entries.length) % entries.length
        : (focusedIndex - 1 + entries.length) % entries.length;
      entries[nextIndex]?.focus({ preventScroll: true });
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(initialFocus);
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const options: { action: ExportAction; label: string; icon: typeof FileDown }[] =
    screen === 'kundli'
      ? [
          { action: 'pdf-18', label: '18 पृष्ठ PDF डाउनलोड', icon: FileDown },
          { action: 'pdf-46', label: '46 पृष्ठ PDF डाउनलोड', icon: FileDown },
          { action: 'ai-copy', label: 'AI कॉपी', icon: Copy }
        ]
      : [
          { action: 'pdf', label: 'मिलान PDF डाउनलोड', icon: FileDown },
          { action: 'ai-copy', label: 'मिलान AI कॉपी', icon: Copy }
        ];

  return (
    <div className="relative shrink-0 jgb-export-menu" ref={rootRef} data-approved-export-menu="true" data-testid={`${screen}-export-overflow`}>
      <button type="button" ref={triggerRef}
        onClick={() => { initialMenuIndexRef.current = 0; setOpen(o => !o); }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            initialMenuIndexRef.current = event.key === 'ArrowUp' ? (screen === 'kundli' ? 2 : 1) : 0;
            setOpen(true);
          }
        }}
        aria-label={`${screen === 'kundli' ? 'कुंडली' : 'कुंडली मिलान'} विकल्प`}
        title="PDF डाउनलोड एवं AI कॉपी"
        aria-haspopup="menu" aria-expanded={open}
        data-testid={`${screen}-three-dot-menu`}
        className="jgb-export-trigger w-11 h-11 flex items-center justify-center rounded-xl border focus-visible:outline-2 focus-visible:outline-offset-2">
        <MoreVertical className="w-5 h-5" aria-hidden="true" />
      </button>
      {open && (
        <div ref={menuRef} role="menu" aria-label="रिपोर्ट विकल्प"
          className="jgb-export-popover absolute right-0 top-full mt-1 z-[150] w-[230px] max-w-[calc(100vw-24px)] rounded-xl border p-1.5 shadow-xl">
          {options.map(({ action, label, icon: Icon }) => (
            <button key={action} type="button" role="menuitem"
              data-testid={`${screen}-menu-${action}`}
              onClick={() => { setOpen(false); triggerRef.current?.focus({ preventScroll: true }); requestScreenExport(screen, action); }}
              className="jgb-export-item w-full min-h-11 flex items-center gap-2.5 text-left px-3 py-2.5 rounded-lg text-xs sm:text-sm font-bold">
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />{label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
