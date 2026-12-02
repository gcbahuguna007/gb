/**
 * Phase291 shared keyboard and background isolation for full-screen dialogs.
 * Supports portals and contained overlays, including a birthplace picker opened
 * above Settings. Only the top dialog is interactive. No calculated data changes.
 */
import { useEffect, useRef, type RefObject } from 'react';

type DialogEntry = { element: HTMLElement };
const dialogStack: DialogEntry[] = [];
const originallyInert = new Map<HTMLElement, boolean>();
let originalBodyOverflow: string | null = null;

const focusSelector = [
  'a[href]', 'button:not([disabled])', 'input:not([disabled])',
  'select:not([disabled])', 'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])'
].join(',');

function focusableElements(dialog: HTMLElement): HTMLElement[] {
  return Array.from(dialog.querySelectorAll<HTMLElement>(focusSelector)).filter(node =>
    !node.closest('[inert], [aria-hidden="true"]') &&
    node.getClientRects().length > 0 &&
    getComputedStyle(node).visibility !== 'hidden'
  );
}

function applyDialogIsolation(): void {
  // Restore the original values first, then isolate the current top layer.
  for (const [element, wasInert] of originallyInert) {
    if (element.isConnected) element.inert = wasInert;
  }
  originallyInert.clear();
  const top = dialogStack[dialogStack.length - 1]?.element;
  if (!top?.isConnected) {
    if (originalBodyOverflow !== null) {
      document.body.style.overflow = originalBodyOverflow;
      originalBodyOverflow = null;
    }
    return;
  }
  if (originalBodyOverflow === null) originalBodyOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  let descendant: HTMLElement = top;
  while (descendant.parentElement && descendant !== document.body) {
    const parent: HTMLElement = descendant.parentElement;
    for (const sibling of Array.from(parent.children)) {
      if (sibling === descendant || !(sibling instanceof HTMLElement)) continue;
      originallyInert.set(sibling, sibling.inert);
      sibling.inert = true;
    }
    descendant = parent;
  }
}

/** A reusable full-screen focus trap, Escape handler and focus restoration. */
export function useFullscreenDialogFocus(
  isOpen: boolean,
  dialogRef: RefObject<HTMLElement | null>,
  onRequestClose: () => void,
  returnFocusRef?: RefObject<HTMLElement | null>
): void {
  const closeRef = useRef(onRequestClose);
  closeRef.current = onRequestClose;

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const entry: DialogEntry = { element: dialog };
    dialogStack.push(entry);
    applyDialogIsolation();

    const focusFirst = () => {
      const initial = dialog.querySelector<HTMLElement>('[data-dialog-initial-focus]');
      const candidate = initial ?? focusableElements(dialog)[0] ?? dialog;
      if (candidate === dialog && !dialog.hasAttribute('tabindex')) dialog.tabIndex = -1;
      candidate.focus({ preventScroll: true });
    };
    const initialFrame = window.requestAnimationFrame(() => {
      if (dialogStack[dialogStack.length - 1] === entry) focusFirst();
    });
    const onKeyDown = (event: KeyboardEvent) => {
      if (dialogStack[dialogStack.length - 1] !== entry) return;
      if (event.key === 'Escape') {
        // An open ARIA menu must close itself before the enclosing dialog.
        if (event.target instanceof Element) {
          if (event.target.closest('[role="menu"]')) return;
          const exportRoot = event.target.closest('[data-approved-export-menu="true"]');
          // The trigger may still hold focus for one frame while its menu opens.
          // Let that menu handle Escape instead of closing the entire result sheet.
          if (exportRoot?.querySelector('[aria-expanded="true"]')) return;
        }
        event.preventDefault();
        event.stopImmediatePropagation();
        closeRef.current();
      } else if (event.key === 'Tab') {
        const items = focusableElements(dialog);
        if (!items.length) { event.preventDefault(); dialog.focus(); return; }
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;
        if (event.shiftKey && (active === first || !dialog.contains(active))) {
          event.preventDefault(); last.focus();
        } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
          event.preventDefault(); first.focus();
        }
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      if (dialogStack[dialogStack.length - 1] !== entry) return;
      if (!dialog.contains(event.target as Node)) focusFirst();
    };
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('focusin', onFocusIn, true);
    return () => {
      window.cancelAnimationFrame(initialFrame);
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('focusin', onFocusIn, true);
      const index = dialogStack.indexOf(entry);
      if (index !== -1) dialogStack.splice(index, 1);
      applyDialogIsolation();
      window.requestAnimationFrame(() => {
        const destination = returnFocusRef?.current ?? previousFocus;
        if (destination?.isConnected && !destination.closest('[inert]')) {
          destination.focus({ preventScroll: true });
        }
      });
    };
  }, [isOpen, dialogRef, returnFocusRef]);
}
