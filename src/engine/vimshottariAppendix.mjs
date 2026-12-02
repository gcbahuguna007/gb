/**
 * Print-only, calculation-based Vimshottari appendix (pages 19–46).
 * All entries come from the supplied dasha hierarchy; no dates, missing
 * antardashas, interpretations, remedies, or gems are fabricated.
 *
 * The first mahadasha starts at birth, so only its UNEXPIRED antardashas
 * are present. The remaining eight mahadashas each have nine antardashas.
 */
export const VIMSHOTTARI_APPENDIX_PAGE_COUNT = 27;

const validDateLabel = value => typeof value === 'string' && value.trim().length > 0;

export function buildVimshottariAppendix(mahadashas) {
  const unavailable = reason => ({ ready: false, reason, pages: [], mahadashas: [], antarCount: 0, pratyantarCount: 0 });
  if (!Array.isArray(mahadashas) || mahadashas.length !== 9) {
    return unavailable('नौ महादशाओं का मूल दशा-डेटा उपलब्ध नहीं है।');
  }
  const groups = [];
  const flat = [];
  for (let m = 0; m < 9; m++) {
    const maha = mahadashas[m];
    const antars = maha?.subPeriods;
    const expected = m === 0 ? null : 9;
    if (!validDateLabel(maha?.startFormatted) || !validDateLabel(maha?.endFormatted) ||
        typeof maha?.hindiLord !== 'string' || !Array.isArray(antars) ||
        antars.length < 1 || antars.length > 9 || (expected && antars.length !== expected)) {
      return unavailable(`महादशा ${m + 1} का पूरा गणनात्मक अन्तरदशा विवरण उपलब्ध नहीं है।`);
    }
    let pratyantarCount = 0;
    for (const antar of antars) {
      if (!validDateLabel(antar?.startFormatted) || !validDateLabel(antar?.endFormatted) ||
          typeof antar?.hindiLord !== 'string' || !Array.isArray(antar?.subPeriods) ||
          antar.subPeriods.length < 1 || antar.subPeriods.length > 9 ||
          antar.subPeriods.some(p => !validDateLabel(p?.startFormatted) || !validDateLabel(p?.endFormatted) || typeof p?.hindiLord !== 'string')) {
        return unavailable(`महादशा ${m + 1} की प्रत्यन्तरदशाएँ अधूरी हैं।`);
      }
      pratyantarCount += antar.subPeriods.length;
      flat.push({ maha, antar, sequence: flat.length + 1, mahaIndex: m + 1 });
    }
    groups.push({ maha, antarCount: antars.length, pratyantarCount });
  }
  if (flat.length < VIMSHOTTARI_APPENDIX_PAGE_COUNT) {
    return unavailable('विस्तारित गणनात्मक परिशिष्ट के लिए दशा विवरण अपर्याप्त है।');
  }
  // Exactly 27 populated appendix pages. Every available Antar is included
  // once, even when the birth mahadasha is already partway through its cycle.
  const pages = Array.from({ length: VIMSHOTTARI_APPENDIX_PAGE_COUNT }, (_, index) => ({
    number: index + 19,
    entries: flat.slice(
      Math.floor(index * flat.length / VIMSHOTTARI_APPENDIX_PAGE_COUNT),
      Math.floor((index + 1) * flat.length / VIMSHOTTARI_APPENDIX_PAGE_COUNT)
    )
  }));
  return {
    ready: true,
    reason: '',
    pages,
    mahadashas: groups,
    antarCount: flat.length,
    pratyantarCount: groups.reduce((sum, group) => sum + group.pratyantarCount, 0)
  };
}
