import type { PlanetPosition } from './astronomy.ts';

/** Sanskrit source transcription (not yet compared against critical editions):
 * BPHS, Sudarshana-cakra-phala, chapter 74, verses 4–7.
 * https://vedicpupil.in/hi/library/books/brihat-parashara-hora-shastra/chapter-74
 * Three concentric twelve-part circles: innermost Lagna, then Chandra, Surya.
 * Positional construction only; the much larger predictive method is pending.
 */
export const SUDARSHANA_POSITION_SOURCE = {
  text:'बृहत्पाराशरहोराशास्त्र — सुदर्शनचक्रफल',
  chapter:'74', verses:'4–7',
  url:'https://vedicpupil.in/hi/library/books/brihat-parashara-hora-shastra/chapter-74',
  validation:'SOURCE_BACKED_POSITION_ONLY',
  limitations:'दृष्टि, भावेश, वार्षिक/मासिक/दैनिक दशा और फलादेश अभी स्वतंत्र प्रमाणित नहीं।'
} as const;

/** Sidereal sign-based Sudarshana reference views. This is a positional display,
 * not a complete classical Sudarshana phalita calculation. */
export function calculateSudarshanaPositions(planets: PlanetPosition[], ascendantSign: number) {
  const moon = planets.find(p => p.id.toLowerCase() === 'moon' || p.name.toLowerCase() === 'moon');
  const sun = planets.find(p => p.id.toLowerCase() === 'sun' || p.name.toLowerCase() === 'sun');
  if (!moon || !sun || !Number.isInteger(ascendantSign) || ascendantSign < 0 || ascendantSign > 11) return null;
  const references = [{ key: 'lagna', label: 'लग्न', sign: ascendantSign }, { key: 'moon', label: 'चन्द्र', sign: moon.signIndex }, { key: 'sun', label: 'सूर्य', sign: sun.signIndex }];
  return references.map(ref => ({
    ...ref,
    houses: Array.from({ length: 12 }, (_, i) => ({
      house: i + 1,
      sign: (ref.sign + i) % 12,
      planets: planets.filter(p => p.signIndex === (ref.sign + i) % 12).map(p => p.hindiName),
    })),
  }));
}

/** One aligned 12-house matrix across Lagna/Chandra/Surya reference rings;
 * no automatic yoga/vedha claims are inferred from planetary occupancy. */
export function calculateSudarshanaHouseMatrix(planets:PlanetPosition[],ascendantSign:number) {
  const circles=calculateSudarshanaPositions(planets,ascendantSign);
  if(!circles)return null;
  return Array.from({length:12},(_,index)=>({
    house:index+1,
    lagna:circles[0].houses[index],
    chandra:circles[1].houses[index],
    surya:circles[2].houses[index],
  }));
}

export const SPECIAL_METHODS = [
  { id: 'kota', label: 'कोट चक्र', status: 'partial', reason: 'जन्म चंद्र से 28 नक्षत्र/अभिजित का क्रम उपलब्ध; दुर्ग, द्वार, प्रवेश-निर्गम और वेध श्लोक-सत्यापन शेष है।' },
  { id: 'sudarshana', label: 'सुदर्शन चक्र', status: 'partial', reason: 'बृहत्पाराशरहोराशास्त्र 74.4–7 के तीन वृत्त/भाव क्रम से ग्रहस्थिति उपलब्ध; दृष्टि, दशा और शेष शास्त्रीय विधि का सत्यापन लंबित है।' },
  { id: 'kalanala', label: 'सूर्य एवं चन्द्र कालानल', status: 'pending', reason: 'सूर्य/चन्द्र कालानल के अलग पारंपरिक क्रम और वेध नियमों का सत्यापन शेष है।' },
  { id: 'shoola', label: 'शूल चक्र', status: 'pending', reason: 'शूल चक्र के नक्षत्र विन्यास और शेष शास्त्रीय नियमों का सत्यापन लंबित है।' },
  { id: 'tripataki', label: 'त्रिपताकी चक्र', status: 'pending', reason: 'त्रिपताकी के ग्रह-विन्यास और वेध नियमों का सत्यापन शेष है।' },
  { id: 'kalachakra', label: 'कालचक्र दशा', status: 'partial', reason: 'BPHS 46.57–81 अनुसार 108 नक्षत्र-पाद संरचनाएँ, सव्य/अपसव्य एवं देह/जीव उपलब्ध; दशा-अवधि, नौ-राशि क्रम, गतिक्रम और पारंपरिक क्रम का स्वतंत्र संस्करण-सत्यापन शेष है।' },
] as const;
