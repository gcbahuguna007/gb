/** Phase 260-D: chart export actions are permitted only in the upper overflow menu. */
export type PrimaryScreen = 'kundli' | 'matching' | string;
export function allowsChartExportMenu(screen: PrimaryScreen): boolean {
  return screen === 'kundli' || screen === 'matching';
}
/** PDF Studio is an internal Kundli preview, never a global destination. */
export function resolveRestrictedScreen(screen: string, valid: Readonly<Record<string, string>>) {
  return screen === 'pdf' ? 'kundli' : Object.hasOwn(valid, screen) ? screen : 'home';
}

/**
 * Existing expert modules may still include legacy inline PDF/AI export actions.
 * Until each of those modules is individually migrated, this UI policy hides
 * interactive export controls outside approved overflow menus. Two verified
 * specialist report workflows (Phase306 evidence and Vastu survey printing)
 * have explicit report-option menus checked by the release AST gate. Textual
 * help, ordinary copy/paste, and non-PDF file exports remain available.
 */
export function isRestrictedInlineExportLabel(text: string): boolean {
  const normalized = text.replace(/\s+/gu, ' ').trim().toLowerCase();
  const hasPdf = /pdf|पी\.?डी\.?एफ/iu.test(normalized);
  const hasAi = /\bai\b|ए\.?आई|एआई/iu.test(normalized);
  const hasCopy = /कॉपी|copy/iu.test(normalized);
  return hasPdf || (hasAi && hasCopy);
}

export function hideInlinePdfAndAiExportActions(root: HTMLElement): () => void {
  const selector = 'button, a, [role="button"]';
  const examine = (element: HTMLElement) => {
    if (element.closest('[data-approved-export-menu]')) return;
    const text = [element.textContent, element.getAttribute('aria-label'), element.getAttribute('title')]
      .filter(Boolean).join(' ');
    const restricted = isRestrictedInlineExportLabel(text);
    const wasRestricted = element.hasAttribute('data-export-restricted');
    if (restricted && !wasRestricted) {
      // Save accessibility attributes so a control whose label changes can
      // return to its original state without leaving an invisible focus trap.
      element.setAttribute('data-export-prev-aria-hidden', element.getAttribute('aria-hidden') ?? '__absent__');
      element.setAttribute('data-export-prev-tabindex', element.getAttribute('tabindex') ?? '__absent__');
      element.setAttribute('data-export-restricted', 'true');
      element.setAttribute('aria-hidden', 'true');
      element.setAttribute('tabindex', '-1');
    } else if (!restricted && wasRestricted) {
      for (const [attribute, stored] of [
        ['aria-hidden', 'data-export-prev-aria-hidden'],
        ['tabindex', 'data-export-prev-tabindex'],
      ] as const) {
        const original = element.getAttribute(stored);
        if (original === null || original === '__absent__') element.removeAttribute(attribute);
        else element.setAttribute(attribute, original);
        element.removeAttribute(stored);
      }
      element.removeAttribute('data-export-restricted');
    }
  };
  const scanSubtree = (element: HTMLElement) => {
    if (element.matches(selector)) examine(element);
    for (const candidate of element.querySelectorAll<HTMLElement>(selector)) examine(candidate);
  };
  scanSubtree(root); // One full scan on route change; subsequent scans only added nodes.
  const observer = new MutationObserver(mutations => {
    const inspected = new Set<HTMLElement>();
    for (const mutation of mutations) {
      const parent = mutation.target instanceof HTMLElement
        ? mutation.target.closest<HTMLElement>(selector)
        : mutation.target.parentElement?.closest<HTMLElement>(selector);
      if (parent && !inspected.has(parent)) { inspected.add(parent); examine(parent); }
      for (const node of mutation.addedNodes) {
        if (!(node instanceof HTMLElement) || inspected.has(node)) continue;
        inspected.add(node);
        scanSubtree(node);
      }
    }
  });
  // In-place updates to text nodes do not emit childList mutations.
  observer.observe(root, { childList: true, characterData: true, subtree: true });
  return () => observer.disconnect();
}
