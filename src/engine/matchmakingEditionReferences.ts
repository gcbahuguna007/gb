/**
 * Edition-aware evidence register for the traditional Ashtakoota system.
 * This is an audit of published Sanskrit text / scan-backed transcriptions,
 * NOT an assertion that every modern half-point compatibility table is
 * contained in the cited verse. Never silently promote a convention to a
 * primary-source-verified rule.
 */
export type MatchingSourceStatus =
  | 'text-cross-checked'
  | 'text-supported-score-conventional'
  | 'convention-unverified';

export interface MatchingEditionReference {
  koota: string;
  hindiName: string;
  maxPoints: number;
  originalVerses: string;
  sourceStatus: MatchingSourceStatus;
  confirmedHindi: string;
  unverifiedHindi: string;
}

export const MATCHING_PRIMARY_EDITIONS = [
  {
    id: 'MC-BOMBAY-1906',
    label: 'मुहूर्तचिन्तामणि, राम दैवज्ञ, भाषाटीका, वेंकटेश्वर स्टीम प्रेस, बम्बई, 1906',
    evidence: 'स्कैन-आधारित श्लोक सूची; विवाह प्रकरण 6, मुद्रित पृ. 78–82',
    url: 'https://archive.org/details/MuhurtaChintamaniVenkateshwarPress1906ShriKrishnaMuseumKurukshetra/page/n94'
  },
  {
    id: 'MC-NIRNAYA-1907',
    label: 'मुहूर्तचिन्तामणि, पीयूषधारा टीका, निर्णयसागर प्रेस, 1907',
    evidence: 'पाठ-समीक्षा में मुद्रित पत्रों से पाठभेद की तुलना; श्लोक 6.23/6.32',
    url: 'https://karmasakha.com/texts/muhurta-chintamani'
  },
  {
    id: 'MC-JAIN-DIGITAL',
    label: 'मुहूर्तचिन्तामणि — उपलब्ध टीका का डिजिटाइज्ड मूल-पाठ (संस्करण-वर्ष अलग से अपुष्ट)',
    evidence: 'नाड़ी एवं भकूट परिहार पर टीका-पाठ; वर्ष/पृष्ठ को स्वतंत्र संस्करण न मानें',
    url: 'https://jainqq.org/explore/002342/268'
  }
] as const;

export const MATCHING_EDITION_REFERENCE_MATRIX: readonly MatchingEditionReference[] = [
  {
    koota: 'Varna', hindiName: 'वर्ण', maxPoints: 1,
    originalVerses: '6.21–22', sourceStatus: 'text-supported-score-conventional',
    confirmedHindi: 'वर्ण एवं चन्द्रराशियों के वर्ग; कन्या का वर्ण वर से ऊँचा न रखने का उल्लेख।',
    unverifiedHindi: '0/1 की हर व्यवहारगत परिस्थिति के लिए आधुनिक अंकतालिका का स्वतंत्र संस्करणवार प्रमाण शेष।'
  },
  {
    koota: 'Vashya', hindiName: 'वश्य', maxPoints: 2,
    originalVerses: '6.21, 6.23', sourceStatus: 'convention-unverified',
    confirmedHindi: 'राशियों में वश्य संबंध का गुणात्मक कथन; 1907 संस्करण में श्लोक 6.23 की क्रमसंख्या मिलती है।',
    unverifiedHindi: 'दो संस्करणों के प्रकाशित लिप्यंतरण से 24 अर्ध-राशि × 24 अर्ध-राशि तुलना दर्ज है। ऐप की 5×5 अर्धांक-तालिका की वर्ग-व्यवस्था दोनों से अलग; हर मूल मुद्रित कोशिका का स्वतंत्र चित्र-पठन शेष।'
  },
  {
    koota: 'Tara', hindiName: 'तारा', maxPoints: 3,
    originalVerses: '6.21, 6.24', sourceStatus: 'text-supported-score-conventional',
    confirmedHindi: 'दोनों दिशाओं से 9-आधारित नक्षत्र गणना; 3, 5, 7 प्रतिकूल।',
    unverifiedHindi: '3/1.5/0 की आधुनिक अंकीय सारणी की अलग मूल-सारणी तुलना शेष।'
  },
  {
    koota: 'Yoni', hindiName: 'योनि', maxPoints: 4,
    originalVerses: '6.21, 6.25–26', sourceStatus: 'convention-unverified',
    confirmedHindi: 'नक्षत्रों की योनि-पशु वर्गीकरण एवं महावैर का उल्लेख।',
    unverifiedHindi: '14×14 की सभी 196 कोशिकाओं की दो प्रकाशित संस्करण-लिप्यंतरणों से अलग-अलग तुलना हो चुकी है; अनेक अंकों में मतभेद हैं। मूल चित्र की पूर्ण स्वतंत्र पुष्टि अभी शेष।'
  },
  {
    koota: 'Graha Maitri', hindiName: 'ग्रहमैत्री', maxPoints: 5,
    originalVerses: '6.21, 6.27–28', sourceStatus: 'convention-unverified',
    confirmedHindi: 'चन्द्रराशि स्वामियों की मित्रता/समता/शत्रुता पर विचार।',
    unverifiedHindi: '7×7 की सभी 49 कोशिकाएँ दो प्रकाशित संस्करण-लिप्यंतरणों से संगत हैं; मूल छवि की हर कोशिका का प्रत्यक्ष स्वतंत्र पाठ अभी अप्रमाणित है।'
  },
  {
    koota: 'Gana', hindiName: 'गण', maxPoints: 6,
    originalVerses: '6.21, 6.29–30, 6.33, 6.36', sourceStatus: 'text-supported-score-conventional',
    confirmedHindi: 'देव/मनुष्य/राक्षस नक्षत्र-वर्ग एवं गण-दोष के सशर्त अपवाद।',
    unverifiedHindi: 'दिशात्मक 3×3 अंक-सारणी के सभी अंक प्रकाशित मूल श्लोकों से सीधे प्रमाणित नहीं।'
  },
  {
    koota: 'Bhakoot', hindiName: 'भकूट', maxPoints: 7,
    originalVerses: '6.21, 6.31–33', sourceStatus: 'text-supported-score-conventional',
    confirmedHindi: '6/8, 5/9, 2/12 की प्रतिकूलता; राशि-स्वामी एकता अथवा मित्रता में नाड़ी-नक्षत्र शुद्धि की शर्त।',
    unverifiedHindi: 'परिहार से मूल 0/7 अंक नहीं बढ़ते; कुछ अन्य परिहार मार्गों का चरणवार परीक्षण शेष है।'
  },
  {
    koota: 'Nadi', hindiName: 'नाड़ी', maxPoints: 8,
    originalVerses: '6.21, 6.34, 6.36', sourceStatus: 'text-supported-score-conventional',
    confirmedHindi: 'आदि/मध्य/अन्त्य नाड़ी और समान नाड़ी का दोष; 6.36 में समान राशि/भिन्न नक्षत्र आदि परिहार।',
    unverifiedHindi: 'श्लोक 6.35 नाड़ी-परिहार नहीं बल्कि अक्षर-वर्ग विचार है; परिहार से मूल 0/8 अंक नहीं बढ़ते।'
  }
] as const;

/** Present both the textual evidence and the limits of numerical validation. */
export function explainMatchingEditionSource(koota: string): string {
  const item = MATCHING_EDITION_REFERENCE_MATRIX.find(x => x.koota === koota);
  if (!item) return 'इस कूट का संस्करण-संदर्भ उपलब्ध नहीं।';
  return `${item.hindiName}: ${item.originalVerses} — ${item.confirmedHindi} सीमा: ${item.unverifiedHindi}`;
}
