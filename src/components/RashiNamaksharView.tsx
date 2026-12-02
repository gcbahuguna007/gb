import React from 'react';
import { RASHI_NAMAKSHAR_ROWS } from '../engine/rashiNamAksharData.ts';

/** Tools → राशिनामक्षर: exactly the two columns and 12 rows requested. */
export const RashiNamaksharView: React.FC = () => (
  <section
    data-testid="rashi-namakshar-screen"
    aria-label="राशिनामक्षर"
    className="mx-auto w-full max-w-3xl px-0 sm:px-3 py-2"
  >
    <h1 className="mb-3 px-1 text-2xl font-extrabold leading-relaxed text-[#163B39]">राशिनामक्षर</h1>
    <div className="overflow-hidden rounded-xl border border-[#C9DED6] bg-white/95">
      <table
        data-testid="rashi-namakshar-table"
        aria-label="राशि अनुसार नामाक्षर सारणी"
        className="w-full table-fixed border-collapse text-left text-[#163B39]"
      >
        <colgroup>
          <col style={{ width: '34%' }} />
          <col style={{ width: '66%' }} />
        </colgroup>
        <thead className="bg-[#E6F3EB]">
          <tr>
            <th scope="col" className="border-b border-r border-[#C9DED6] px-2.5 sm:px-4 py-3 text-[17px] font-extrabold">राशि</th>
            <th scope="col" className="border-b border-[#C9DED6] px-2.5 sm:px-4 py-3 text-[17px] font-extrabold">नामाक्षर</th>
          </tr>
        </thead>
        <tbody>
          {RASHI_NAMAKSHAR_ROWS.map((row, index) => (
            <tr key={row.rashi} data-testid={`rashi-namakshar-row-${index + 1}`} className="odd:bg-white even:bg-[#F5FAF7]">
              <th scope="row" className="border-b border-r border-[#E0ECE5] px-2.5 sm:px-4 py-3 align-top text-[16px] sm:text-[17px] font-extrabold leading-relaxed">
                {index + 1}. {row.rashi}
              </th>
              <td className="border-b border-[#E0ECE5] px-2.5 sm:px-4 py-3 align-top text-[16px] sm:text-[17px] font-bold leading-relaxed break-words">
                {row.akshar.join(', ')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </section>
);
