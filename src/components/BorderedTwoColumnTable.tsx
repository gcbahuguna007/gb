/**
 * Reusable Compact Two-Column Bordered Table Component (विवरण | मान)
 * Designed for Birth Details (जन्म विवरण), Panchang Vivaran, and Daily Panchang sections.
 * - Column 1: विवरण (Compact Label)
 * - Column 2: मान (Bold 700 Value with auto-wrapping and display-only word deduplication)
 * - Ultra-compact padding, auto-adjustable row height, zero text clipping or nested scroll
 */

import React from 'react';

export interface TwoColumnTableRow {
  key: string;
  label: React.ReactNode;
  value: React.ReactNode;
  subValue?: React.ReactNode;
  testId?: string;
  valueTestId?: string;
}

interface BorderedTwoColumnTableProps {
  rows: TwoColumnTableRow[];
  col1Header?: string;
  col2Header?: string;
  testIdPrefix?: string;
  tableTestId?: string;
  className?: string;
}

/**
 * Pure display-only helper to clean repeated words or duplicate comma-separated segments
 * without altering any underlying raw or saved data.
 * Examples:
 * - "उत्तरकाशी, उत्तरकाशी, उत्तराखण्ड" -> "उत्तरकाशी, उत्तराखण्ड"
 * - "Thursday + गुरुवार (गुरुवार)" -> "Thursday + गुरुवार"
 * - "मेष राशि राशि" -> "मेष राशि"
 */
export function cleanRepeatedDisplayText(input: string): string {
  if (!input || typeof input !== 'string') return input;

  // 1. Remove parenthetical that repeats the immediately preceding word: "गुरुवार (गुरुवार)" -> "गुरुवार"
  let cleaned = input.replace(/([^\s(),]+)\s*\(\1\)/gu, '$1');

  // 2. Deduplicate consecutive identical comma-separated segments: "उत्तरकाशी, उत्तरकाशी, उत्तराखण्ड" -> "उत्तरकाशी, उत्तराखण्ड"
  if (cleaned.includes(',')) {
    const parts = cleaned
      .split(',')
      .map(p => p.trim())
      .filter(Boolean);
    const dedupedParts: string[] = [];
    for (const part of parts) {
      if (dedupedParts.length === 0 || dedupedParts[dedupedParts.length - 1] !== part) {
        dedupedParts.push(part);
      }
    }
    cleaned = dedupedParts.join(', ');
  }

  // 3. Collapse consecutive duplicate words separated by spaces: "राशि राशि" -> "राशि"
  const tokens = cleaned.split(/\s+/);
  const dedupedTokens: string[] = [];
  for (const token of tokens) {
    const prev = dedupedTokens[dedupedTokens.length - 1];
    // Preserve punctuation dividers like "•", "|", "—", "+"
    if (prev && prev === token && !/^[•|—\-+:]+$/.test(token)) {
      continue;
    }
    dedupedTokens.push(token);
  }

  return dedupedTokens.join(' ').trim();
}

function renderCleanedNode(node: React.ReactNode): React.ReactNode {
  if (typeof node === 'string') {
    return cleanRepeatedDisplayText(node);
  }
  return node;
}

export const BorderedTwoColumnTable: React.FC<BorderedTwoColumnTableProps> = ({
  rows,
  col1Header = 'विवरण',
  col2Header = 'मान',
  testIdPrefix,
  tableTestId,
  className = ''
}) => {
  return (
    <div
      data-testid={tableTestId}
      className={`w-full overflow-hidden rounded-xl border border-[#DCE7E3] border-vedic-subtle bg-white bg-vedic-card ${className}`}
    >
      <table className="w-full table-fixed border-collapse text-left font-devanagari">
        <thead>
          <tr className="bg-[#0F766E] text-white border-b border-[#0F766E]">
            <th
              scope="col"
              className="w-[36%] sm:w-[32%] py-1 px-2 sm:px-2.5 text-[11.5px] sm:text-xs font-bold tracking-wide border-r border-white/20 align-middle leading-tight"
              style={{ fontWeight: 700 }}
            >
              {col1Header}
            </th>
            <th
              scope="col"
              className="w-[64%] sm:w-[68%] py-1 px-2 sm:px-2.5 text-[11.5px] sm:text-xs font-bold tracking-wide align-middle leading-tight"
              style={{ fontWeight: 700 }}
            >
              {col2Header}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E2ECE8]">
          {rows.map((row) => {
            const resolvedTestId =
              row.testId || (testIdPrefix ? `${testIdPrefix}-${row.key}` : undefined);
            return (
              <tr
                key={row.key}
                data-testid={resolvedTestId}
                className="hover:bg-[#F0FAF7]/70 transition-colors h-auto"
              >
                <td
                  className="py-1 px-2 sm:py-1.5 sm:px-2.5 text-[11.5px] sm:text-xs font-bold text-[#0F766E] bg-[#F6FBF9] bg-vedic-surface border-r border-[#E2ECE8] align-middle break-words whitespace-normal leading-snug"
                  style={{ fontWeight: 700 }}
                >
                  {renderCleanedNode(row.label)}
                </td>
                <td
                  data-testid={row.valueTestId}
                  className="py-1 px-2 sm:py-1.5 sm:px-2.5 text-[11.5px] sm:text-xs font-bold text-[#163B39] text-vedic-primary bg-white bg-vedic-card align-middle break-words whitespace-normal leading-snug tabular-nums"
                  style={{ fontWeight: 700 }}
                >
                  <div className="min-w-0 break-words whitespace-normal font-bold" style={{ fontWeight: 700 }}>
                    {renderCleanedNode(row.value)}
                  </div>
                  {row.subValue && (
                    <div
                      className="text-[10.5px] sm:text-[11px] font-bold text-[#4A6B68] mt-0.5 break-words whitespace-normal leading-snug"
                      style={{ fontWeight: 700 }}
                    >
                      {renderCleanedNode(row.subValue)}
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
