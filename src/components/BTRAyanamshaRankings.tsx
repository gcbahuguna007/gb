import React, { useEffect, useState } from 'react';
import type { BTRInput, BTRResult } from '../engine/btrEngine.ts';
import { computeBTRAsync } from '../engine/workerClient.ts';

const methods = [
  { mode: 'Lahiri', label: 'लाहिड़ी' },
  { mode: 'Raman', label: 'रमन' },
  { mode: 'KP', label: 'KP (संगतता)' },
] as const;

type Ranking = { label: string; result: BTRResult };

export function BTRAyanamshaRankings({ input, selected }: { input: BTRInput; selected: BTRResult }) {
  const [rankings, setRankings] = useState<Ranking[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    let current = true;
    async function compare() {
      try {
        const rows: Ranking[] = [];
        for (const { mode, label } of methods) {
          const result = mode === (input.ayanamsha ?? 'Lahiri')
            ? selected
            : await computeBTRAsync({ ...input, ayanamsha: mode });
          if (!current) return;
          rows.push({ label, result });
        }
        setRankings(rows);
      } catch (cause) {
        if (current) setError(cause instanceof Error ? cause.message : 'गणना पूरी नहीं हुई।');
      }
    }
    void compare();
    return () => { current = false; };
  }, [input, selected]);
  return (
    <section className="space-y-2 text-xs">
      <h3 className="font-bold">अयनांश के अनुसार जन्मसमय की रैंकिंग</h3>
      {error ? <p role="alert">{error}</p> : rankings.length === 0 ? <p role="status">गणना चल रही है…</p> :
        <div className="overflow-x-auto"><table className="w-full text-left">
          <thead><tr><th>अयनांश</th><th>स्थान</th><th>स्थानीय जन्मसमय</th><th>स्कोर</th></tr></thead>
          <tbody>{rankings.map(({label, result}) => result.candidates.slice(0, 3).map(candidate => (
            <tr key={label + candidate.offsetSeconds}><td>{label}</td><td>{candidate.rank}</td>
              <td>{candidate.time24Formatted}</td><td>{candidate.score}</td></tr>
          )))}</tbody>
        </table></div>}
    </section>
  );
}
