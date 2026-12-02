/**
 * Five independent tools; three placeholder pages intentionally remain empty.
 * The राशिनामक्षर and विंशोत्तरी दशा reference tables are independent of natal calculations.
 */
import React from 'react';
import { ChevronRight } from 'lucide-react';

export const TOOL_PAGE_ITEMS = [
  { id: 'tools-nakshatra-sarani', title: 'नक्षत्र सारणी' },
  { id: 'tools-gandmool-nakshatra', title: 'गंडमूल नक्षत्र' },
  { id: 'tools-rashi-namakshar', title: 'राशिनामक्षर' },
  { id: 'tools-griha-kalash-vastu-nakshatra', title: 'गृह कलश वास्तु नक्षत्र' },
  { id: 'tools-vimshottar-dasha', title: 'विंशोत्तरी दशा' },
] as const;

export type ToolPageId = typeof TOOL_PAGE_ITEMS[number]['id'];

interface ToolsViewProps {
  onOpenTool: (id: ToolPageId) => void;
}

/** Tools landing: five tappable rows; no fabricated calculations. */
export const ToolsView: React.FC<ToolsViewProps> = ({ onOpenTool }) => (
  <section
    data-testid="tools-screen"
    aria-label="टूल"
    className="tools-landing mx-auto w-full max-w-3xl px-1 sm:px-3 py-2"
  >
    <h1 className="tools-page-heading">टूल</h1>
    <div role="list" className="tools-list-grid">
      {TOOL_PAGE_ITEMS.map((item) => (
        <div role="listitem" key={item.id}>
          <button
            type="button"
            data-testid={`tool-tab-${item.id}`}
            onClick={() => onOpenTool(item.id)}
            className="tools-list-entry"
          >
            <span className="tools-entry-text">{item.title}</span>
            <ChevronRight aria-hidden="true" className="tools-entry-arrow" />
          </button>
        </div>
      ))}
    </div>
  </section>
);

interface ToolEmptyScreenProps {
  title: string;
}

/** The destination is a separate navigable screen, blank except its title. */
export const ToolEmptyScreen: React.FC<ToolEmptyScreenProps> = ({ title }) => (
  <section
    data-testid="tool-empty-screen"
    aria-label={title}
    className="tools-empty-page mx-auto w-full max-w-3xl px-1 sm:px-3 py-2"
  >
    <h1 className="tools-page-heading">{title}</h1>
  </section>
);
