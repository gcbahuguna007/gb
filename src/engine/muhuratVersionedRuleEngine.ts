/**
 * Edition-aware classical election rules. Confirmed subrules are intentionally
 * separated from the legacy broad ceremony preference/scoring tables.
 * Muhūrta Cintāmaṇi marriage ch.6 v.55 (the cited site's verse text displays
 * colophon 53; verse numbering differs between transcriptions):
 * https://vedicpupil.in/library/books/muhurta-chintamani/chapter-6/verse-55
 * Muhūrta Cintāmaṇi saṃskāra ch.5 v.29, Bombay Venkateshwar 1906:
 * https://acharane.com/sources/mc-5-29-chaula-nakshatra/
 * Independent Sanskrit transcription:
 * https://vedicpupil.in/library/books/muhurta-chintamani/chapter-5/verse-29
 */

export const MUHURAT_VERSIONED_VERIFICATION = {
  Vivah:{
    text:'मुहूर्त चिन्तामणि',chapter:'विवाहप्रकरण 6',verse:'6.55 (कुछ पाठों में मुद्रित क्रमांक 53)',
    edition:'VedicPupil electronic Sanskrit transcription; 1907/अन्य मुद्रित आवृत्तियों के साथ स्वतंत्र पाठ-मिलान शेष',
    source:'https://vedicpupil.in/library/books/muhurta-chintamani/chapter-6/verse-55',
    status:'VERSE_LEVEL_PARTIAL' as const,
    verified:'11 निर्वेध विवाह नक्षत्र और रिक्ता/अमावस्या निषेध (शुभ वार का नाम इस श्लोक में नहीं है)।',
    pending:'नक्षत्र वेध/पंचशलाका, वर-वधू तारा-चंद्रबल, षड्वर्ग-लग्न, देशाचार एवं पाठांतर।'
  },
  Mundan:{
    text:'मुहूर्त चिन्तामणि',chapter:'संस्कारप्रकरण 5',verse:'5.29',
    edition:'1906 Venkateshwar Steam Press, Bombay, p.64; separate transcription checked',
    source:'https://acharane.com/sources/mc-5-29-chaula-nakshatra/',
    status:'VERSE_LEVEL_PARTIAL' as const,
    verified:'सोम/बुध/गुरु/शुक्र वार, मृदु/चर/लघु + ज्येष्ठा − अनुराधा, अष्टमी/द्वादशी/रिक्ता/षष्ठी/पर्व निषेध।',
    pending:'शिशु जन्म से तृतीय/विषम वर्ष, माता की स्थिति, उत्तरायण/चैत्र, नवांश-शुद्धि, चरित्र प्रमाण।'
  },
  Namkaran:{status:'EDITION_UNVERIFIED' as const,pending:'जन्म से बीता समय, तिथि/नक्षत्र, धर्मसिन्धु और मुहूर्त चिन्तामणि 5 के मुद्रित पाठ की पूरी तुलना।'},
  'Griha Pravesh':{status:'EDITION_UNVERIFIED' as const,pending:'सपूर्व/अपूर्व प्रवेश, वास्तु, गृहधर्म, गृहप्रवेश प्रकरण के मूल पाठ का परीक्षण।'},
  Vehicle:{status:'EDITION_UNVERIFIED' as const,pending:'वाहन-क्रय का संस्करण-संगत मूल श्लोक निर्धारित करना।'},
  Property:{status:'EDITION_UNVERIFIED' as const,pending:'भूमि-परीक्षा, क्रय और पंजीयन का अलग संस्कार/व्यावहारिक नियम सत्यापन।'},
  Business:{status:'EDITION_UNVERIFIED' as const,pending:'व्यापार-आरंभ/उद्घाटन के मूल पाठ और व्यवसाय-भेद का संस्करण परीक्षण।'},
} as const;

// Index 0 = Aśvinī; do not silently add other popular wedding lists to this
// verse's 11 stars (e.g. Aśvinī or Citrā do NOT occur in v.6.55).
export const VIVAH_MC_6_55_NAKSHATRAS = [3,4,9,11,12,14,16,18,20,25,26] as const;
export const VIVAH_MC_6_55_TITHIS = Array.from({length:30},(_,i)=>i+1)
  .filter(t=>![4,9,14,19,24,29,30].includes(t));

// Verse 5.29: mṛdu [Mṛgaśirā, Citrā, Revatī; Anurādhā specifically removed],
// cara [Punarvasu, Svātī, Śravaṇa, Dhaniṣṭhā, Śatabhiṣaj], laghu
// [Aśvinī, Puṣya, Hastā], plus Jyeṣṭhā. NOT Rohiṇī or Anurādhā.
export const MUNDAN_MC_5_29_NAKSHATRAS = [0,4,6,7,12,13,14,17,21,22,23,26] as const;
// Exclusions are the literal verse's aṣṭamī, dvādaśī, riktā, ṣaṣṭhī,
// and parva. Do NOT attribute a separate pratipadā veto to this verse.
export const MUNDAN_MC_5_29_EXCLUDED_TITHIS = [4,6,8,9,12,14,15,19,21,23,24,27,29,30] as const;
export const MUNDAN_MC_5_29_TITHIS = Array.from({length:30},(_,i)=>i+1)
  .filter(t=>!(MUNDAN_MC_5_29_EXCLUDED_TITHIS as readonly number[]).includes(t));

export function compareVersionedNakshatraLists(existing:readonly number[],versioned:readonly number[]){
  const a=new Set(existing),b=new Set(versioned);
  return {extra:existing.filter(n=>!b.has(n)),missing:versioned.filter(n=>!a.has(n)),
    agrees:existing.length===versioned.length&&existing.every(n=>b.has(n))};
}

export function getCeremonyVerificationStatus(category:keyof typeof MUHURAT_VERSIONED_VERIFICATION){
  const evidence=MUHURAT_VERSIONED_VERIFICATION[category];
  return {...evidence,complete:false as const,
    note:'संस्कृत पाठ से कुछ नियम समर्थित हैं; समस्त व्यक्तिगत संस्कार-मुहूर्त का स्वतंत्र संस्करणवार प्रमाणन नहीं हुआ।'};
}
