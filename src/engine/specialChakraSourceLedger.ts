/**
 * Evidence registry, not a claim that the complete classical chakra exists.
 * Each family is distinct: resemblance of chart names is not source proof.
 * Links are bibliographic pointers; secondary discussions are NOT independent
 * transcriptions of a classical Sanskrit procedure.
 */
export const SPECIAL_CHAKRA_SOURCE_LEDGER = {
  kota: {
    stage:'FOUNDATION_ONLY',
    sourceTitle:'28 नक्षत्रों का अभिजित-सहित प्रचलित क्रम',
    sourceUrl:'https://www.vedicsoftware.com/WebHelp/helpindex.html',
    proof:'अभिजित-सहित जन्म-नक्षत्र से सापेक्ष क्रम; पूर्ण कोट-दुर्ग नहीं।',
    missing:'दुर्ग/प्राकार/द्वार/स्तम्भ/मार्ग, ग्रह-वेश/निर्गमन, वेध और फल के मूल ग्रंथ-श्लोक/मुद्रित संस्करण।',
    edition:'मूल कोट ग्रंथ/श्लोक का विश्वसनीय संस्करण अभी चिह्नित नहीं।',
  },
  kalanala: {
    stage:'PRIMARY_TEXT_MISSING',
    sourceTitle:'सूर्य और चन्द्र कालानल — अलग परंपराओं का उल्लेख',
    sourceUrl:'https://www.vedicsoftware.com/WebHelp/helpindex.html',
    proof:'स्वतंत्र चक्र-पद्धतियों के नाम की मौजूदगी; नक्षत्र-विन्यास/वेध का मूल पाठ पुष्ट नहीं।',
    missing:'सूर्य-कालानल और चन्द्र-कालानल के पृथक ग्रंथ, पंक्ति/पृष्ठ, नक्षत्र-क्रम और vedha अर्थ।',
    edition:'प्रमाणित श्लोक/मूल प्रिंट उपलब्ध नहीं — गणना रोक दी गई है।',
  },
  shoola: {
    stage:'MENTION_ONLY',
    sourceTitle:'प्रश्नमार्ग, अध्याय 13 श्लोक 21 (शूल चक्र का उल्लेख)',
    sourceUrl:'https://vedicpupil.in/library/books/prasna-marga/chapter-13',
    proof:'मूल पाठ में शूल चक्र का उल्लेख मिला; इससे इसका पूरा आरेख सिद्ध नहीं होता।',
    missing:'नक्षत्र-स्थापन, मृत्युपद/गणना, प्रश्न बनाम जन्मफल संदर्भ और ग्रंथांतर तुलना।',
    edition:'प्रश्नमार्ग का पूर्ण मुद्रित पाठ स्वतंत्र रूप से नहीं मिलाया गया।',
  },
  tripataki: {
    stage:'MODERN_TEXT_IDENTIFIED',
    sourceTitle:'K. S. Charak, A Textbook of Varshaphala, Tri-Pataki अध्याय',
    sourceUrl:'https://books.google.com/books/about/A_Textbook_of_Varshaphala.html?id=J3AvLZTArgIC',
    proof:'वार्षिक कुंडली और जन्मग्रहों की वर्ष-आधारित प्रगति आवश्यक हैं; केवल जन्मकुंडली पर्याप्त नहीं।',
    missing:'ग्रंथ के निर्दिष्ट संस्करण/पृष्ठ की स्वतंत्र पंक्तिवार जाँच, ग्रहों की अलग प्रगति, वेध-ज्यामिति और वार्षिक परीक्षण।',
    edition:'1990s मुद्रित पुस्तक पहचानी गई; पूर्ण अध्याय का स्वतंत्र पाठांतर-मिलान शेष।',
  },
  kalachakra: {
    stage:'VERSE_STRUCTURE_PARTIAL',
    sourceTitle:'बृहत्पाराशरहोराशास्त्र, दशाध्याय 46.57–81',
    sourceUrl:'https://vedicpupil.in/library/books/brihat-parashara-hora-shastra/chapter-46?page=2',
    proof:'27 नक्षत्र × 4 चरण = 108; चार पाठोद्धृत सव्य/अपसव्य वर्ग और देह/जीव सन्निवेश।',
    missing:'नौ-राशि संचरण, दशा वर्षमान/गतिक्रम, अन्तर्दशा, फल तथा अन्य मुद्रित आवृत्तियों में संख्या-भेद।',
    edition:'VedicPupil संस्कृत पाठ; आलोचनात्मक मुद्रित संस्करण के साथ स्वतंत्र मिलान शेष।',
  }
} as const;

export type SpecialChakraLedgerId=keyof typeof SPECIAL_CHAKRA_SOURCE_LEDGER;
