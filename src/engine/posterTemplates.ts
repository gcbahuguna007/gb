/**
 * Sanatan Dharma & Jyotish Knowledge Poster Templates & Content Presets
 * Rich Vedic quotes, mantras, daily inspirations, and seasonal festival bulletins.
 */

export interface PosterTemplate {
  id: string;
  category: 'suprabhat' | 'shiva' | 'vishnu' | 'devi' | 'festival' | 'jyotish' | 'panchang' | 'vastu';
  categoryHindi: string;
  title: string;
  subTitle: string;
  sanskritShloka: string;
  hindiMeaning: string;
  tagline: string;
  defaultTheme: {
    bgGradient: string; // Tailwind gradient classes
    textColor: string;
    accentColor: string;
    borderColor: string;
  };
}

export const POSTER_TEMPLATES: PosterTemplate[] = [
  // 1. सुप्रभात एवं प्रेरणा
  {
    id: 'gayatri-mantra',
    category: 'suprabhat',
    categoryHindi: 'सुप्रभात एवं प्रेरणा',
    title: 'शुभ प्रभात • ब्रह्म मुहूर्त वन्दना',
    subTitle: 'सर्वकल्याणकारी गायत्री महामन्त्र',
    sanskritShloka: 'ॐ भूर्भुवः स्वः तत्सवितुर्वरेण्यं भर्गो देवस्य धीमहि धियो यो नः प्रचोदयात्॥',
    hindiMeaning: 'उस प्राणस्वरूप, दुःखनाशक, सुखस्वरूप, श्रेष्ठ, तेजस्वी, पापनाशक, देवस्वरूप परमात्मा को हम अन्तःकरण में धारण करें। वह परमात्मा हमारी बुद्धि को सन्मार्ग पर प्रेरित करे।',
    tagline: 'आपका आज का दिन शुभ, शान्तिमय एवं मंगलमय हो।',
    defaultTheme: {
      bgGradient: 'from-[#0F766E] via-[#115E59] to-[#042f2e]',
      textColor: '#FFFFFF',
      accentColor: '#FEF3C7',
      borderColor: '#C69C45'
    }
  },
  {
    id: 'surya-stuti',
    category: 'suprabhat',
    categoryHindi: 'सुप्रभात एवं प्रेरणा',
    title: 'शुभ प्रभात • सूर्यनारायण वन्दना',
    subTitle: 'तेज, ओज एवं सकारात्मक ऊर्जा का संचार',
    sanskritShloka: 'ॐ आदित्याय विद्महे मार्तण्डाय धीमहि तन्नः सूर्यः प्रचोदयात्॥',
    hindiMeaning: 'समस्त ब्रह्माण्ड को प्राण और प्रकाश देने वाले भगवान भुवन भास्कर आपके जीवन के समस्त अन्धकार और बाधाओं को नष्ट करें।',
    tagline: 'प्रभात की प्रथम किरण आपके जीवन में सुख, स्वास्थ्य एवं सफलता लेकर आए।',
    defaultTheme: {
      bgGradient: 'from-[#b45309] via-[#d97706] to-[#78350f]',
      textColor: '#FFFFFF',
      accentColor: '#FEF3C7',
      borderColor: '#FDE68A'
    }
  },

  // 2. शिव आराधना
  {
    id: 'mahamrityunjaya',
    category: 'shiva',
    categoryHindi: 'शिव आराधना',
    title: 'शुभ प्रभात • शिव आराधना',
    subTitle: 'आरोग्य एवं दीर्घायु प्रदायक महामृत्युंजय मन्त्र',
    sanskritShloka: 'ॐ त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम्। उर्वारुकमिव बन्धनान्मृत्योर्मुक्षीय माऽमृतात्॥',
    hindiMeaning: 'हम त्रिनेत्रधारी भगवान शिव की आराधना करते हैं जो सुगंधित हैं और सभी प्राणियों का पोषण करते हैं। जैसे पका हुआ फल बेल के बंधन से मुक्त होता है, वैसे ही हम मृत्यु के भय से मुक्त होकर अमृतत्व को प्राप्त हों।',
    tagline: 'देवाधिदेव महादेव आप पर सदैव कृपा बनाए रखें।',
    defaultTheme: {
      bgGradient: 'from-[#1e1b4b] via-[#312e81] to-[#0f172a]',
      textColor: '#FFFFFF',
      accentColor: '#93C5FD',
      borderColor: '#C69C45'
    }
  },
  {
    id: 'shiva-panchakshara',
    category: 'shiva',
    categoryHindi: 'शिव आराधना',
    title: 'शिव पञ्चाक्षर स्तोत्र',
    subTitle: 'ॐ नमः शिवाय महामन्त्र महिमा',
    sanskritShloka: 'नागेन्द्रहाराय त्रिलोचनाय भस्माङ्गरागाय महेश्वराय। नित्याय शुद्धाय दिगम्बराय तस्मै नकाराय नमः शिवाय॥',
    hindiMeaning: 'जिनके गले में नागों का हार है, जो तीन नेत्रों वाले हैं, जिनका शरीर भस्म से विभूषित है और जो नित्य एवं शुद्ध हैं, उन महेश्वर शिव को नमस्कार है।',
    tagline: 'हर हर महादेव • जय भोलेनाथ',
    defaultTheme: {
      bgGradient: 'from-[#0f172a] via-[#1e293b] to-[#020617]',
      textColor: '#FFFFFF',
      accentColor: '#FEF3C7',
      borderColor: '#38BDF8'
    }
  },

  // 3. विष्णु आराधना
  {
    id: 'gita-karma',
    category: 'vishnu',
    categoryHindi: 'विष्णु आराधना',
    title: 'श्रीमद्भगवद्गीता ज्ञान संदेश',
    subTitle: 'भगवान श्रीकृष्ण का निष्काम कर्म उपदेश',
    sanskritShloka: 'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन। मा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि॥',
    hindiMeaning: 'तुम्हारा अधिकार केवल कर्म करने में है, उसके फलों में कभी नहीं। इसलिए कर्म के फल के प्रति आसक्त मत हो और अकर्मण्यता में भी तुम्हारी रुचि न हो।',
    tagline: 'सच्चे मन और पुरुषार्थ से किया गया कर्तव्य ही ईश्वर की सच्ची पूजा है।',
    defaultTheme: {
      bgGradient: 'from-[#7c2d12] via-[#9a3412] to-[#451a03]',
      textColor: '#FFFFFF',
      accentColor: '#FEF3C7',
      borderColor: '#F59E0B'
    }
  },
  {
    id: 'vishnu-stuti',
    category: 'vishnu',
    categoryHindi: 'विष्णु आराधना',
    title: 'श्रीविष्णु ध्यान स्तुति',
    subTitle: 'सर्वलोकनायक भगवान लक्ष्मीनारायण वन्दना',
    sanskritShloka: 'शान्ताकारं भुजगशयनं पद्मनाभं सुरेशं विश्वाधारं गगनसदृशं मेघवर्णं शुभाङ्गम्। लक्ष्मीकान्तं कमलनयनं योगिभिर्ध्यानगम्यं वन्दे विष्णुं भवभयहरं सर्वलोकैकनाथम्॥',
    hindiMeaning: 'जो शांत स्वरूप हैं, शेषनाग पर शयन करने वाले हैं, जिनकी नाभि में कमल है, जो देवों के स्वामी और विश्व के आधार हैं, उन भगवान विष्णु की हम वंदना करते हैं।',
    tagline: 'जय श्रीमन नारायण • जय श्री कृष्ण',
    defaultTheme: {
      bgGradient: 'from-[#064e3b] via-[#047857] to-[#022c22]',
      textColor: '#FFFFFF',
      accentColor: '#FDE68A',
      borderColor: '#C69C45'
    }
  },

  // 4. देवी उपासना
  {
    id: 'devi-stuti',
    category: 'devi',
    categoryHindi: 'देवी उपासना',
    title: 'श्री दुर्गा देवी महामन्त्र',
    subTitle: 'सर्वबाधा निवारक जगदम्बा स्तुति',
    sanskritShloka: 'सर्वमङ्गलमङ्गल्ये शिवे सर्वार्थसाधिके। शरण्ये त्र्यम्बके गौरि नारायणि नमोऽस्तु ते॥',
    hindiMeaning: 'हे माता नारायणी! आप सब प्रकार का मंगल प्रदान करने वाली, मंगलमयी, कल्याणदायिनी और सब पुरुषों का कल्याण करने वाली हैं। हम आपको प्रणाम करते हैं।',
    tagline: 'माँ जगदम्बे आपके परिवार की रक्षा करें और सुख-समृद्धि प्रदान करें।',
    defaultTheme: {
      bgGradient: 'from-[#881337] via-[#9f1239] to-[#4c0519]',
      textColor: '#FFFFFF',
      accentColor: '#FDE68A',
      borderColor: '#F43F5E'
    }
  },

  // 5. पर्व एवं व्रत विशेष
  {
    id: 'ekadashi-vrat',
    category: 'festival',
    categoryHindi: 'पर्व एवं व्रत विशेष',
    title: 'पवित्र एकादशी व्रत संदेश',
    subTitle: 'श्री हरि विष्णु की असीम कृपा प्रदायक तिथि',
    sanskritShloka: 'शान्ताकारं भुजगशयनं पद्मनाभं सुरेशं विश्वाधारं गगनसदृशं मेघवर्णं शुभाङ्गम्॥',
    hindiMeaning: 'एकादशी का व्रत समस्त पापों का शमन करने वाला और आध्यात्मिक पवित्रता देने वाला है। आज के दिन सात्विक आहार, भगवन्नाम संकीर्तन एवं ध्यान का विशेष महत्व है।',
    tagline: 'भगवान लक्ष्मीनारायण आपकी सभी मनोकामनाएं पूर्ण करें।',
    defaultTheme: {
      bgGradient: 'from-[#064e3b] via-[#047857] to-[#022c22]',
      textColor: '#FFFFFF',
      accentColor: '#FDE68A',
      borderColor: '#C69C45'
    }
  },

  // 6. ज्योतिष ज्ञान एवं संदेश
  {
    id: 'panchang-bulletin',
    category: 'panchang',
    categoryHindi: 'ज्योतिष संदेश एवं पंचांग',
    title: 'दैनिक वैदिक दृक्-पंचांग बुलेटिन',
    subTitle: 'आज के शुभ काल, राहुकाल एवं पंचांग विवरण',
    sanskritShloka: 'तिथिर्वारश्च नक्षत्रं योगः करणमेव च। पञ्चाङ्गस्य फलं श्रुत्वा गङ्गास्नानफलं लभेत्॥',
    hindiMeaning: 'पंचांग के पाँच अंगों (तिथि, वार, नक्षत्र, योग, करण) का प्रातः स्मरण करने से दिन के समस्त कार्यों में सिद्धि और सकारात्मक ऊर्जा प्राप्त होती है।',
    tagline: 'शुभ मुहूर्त में आरम्भ किया गया कार्य सदैव फलदायी होता है।',
    defaultTheme: {
      bgGradient: 'from-[#0F766E] via-[#134E4A] to-[#115E59]',
      textColor: '#FFFFFF',
      accentColor: '#CCFBF1',
      borderColor: '#C69C45'
    }
  },
  {
    id: 'jyotish-shani',
    category: 'jyotish',
    categoryHindi: 'ज्योतिष संदेश एवं पंचांग',
    title: 'ज्योतिषीय समाधान एवं ग्रह शांति',
    subTitle: 'शनिदेव कृपा एवं न्यायोचित कर्म सिद्धांत',
    sanskritShloka: 'नीलांजन समाभासं रविपुत्रं यमाग्रजम्। छायामार्तण्ड सम्भूतं तं नमामि शनैश्चरम्॥',
    hindiMeaning: 'शनिदेव न्याय के अधिष्ठाता हैं। असहायों की सहायता, ईमानदारी, माता-पिता की सेवा और प्रतिदिन हनुमान चालीसा का पाठ शनि की साढ़े साती और ढैया के दुष्प्रभावों को शांत करता है।',
    tagline: 'सत्कर्म और धर्मपरायणता ही सभी ग्रहों की सर्वश्रेष्ठ शांति है।',
    defaultTheme: {
      bgGradient: 'from-[#18181b] via-[#27272a] to-[#09090b]',
      textColor: '#FFFFFF',
      accentColor: '#FEF3C7',
      borderColor: '#C69C45'
    }
  },

  // 7. वास्तु शास्त्र एवं दिशा विचार
  {
    id: 'vastu-ishan',
    category: 'vastu',
    categoryHindi: 'वास्तु शास्त्र परामर्श',
    title: 'दैनिक वास्तु शास्त्र परामर्श',
    subTitle: 'ईशान कोण (उत्तर-पूर्व) एवं देव स्थान शुद्धि',
    sanskritShloka: 'ईशाने देवता गेहं कारयेच्छुभमिच्छता। सर्वसम्पत्करं प्रोक्तं पुत्रपौत्रप्रवर्धनम्॥',
    hindiMeaning: 'भवन के उत्तर-पूर्व (ईशान) कोण को सदैव स्वच्छ, हल्का एवं जल युक्त रखें। यहाँ पूजा स्थल का निर्माण परिवार में सुख, शान्ति, धन-समृद्धि और आरोग्य का वरदान देता है।',
    tagline: 'शुद्ध वास्तु दिशा से घर में सकारात्मक ऊर्जा का सतत प्रवाह बना रहता है।',
    defaultTheme: {
      bgGradient: 'from-[#0369a1] via-[#075985] to-[#082f49]',
      textColor: '#FFFFFF',
      accentColor: '#BAE6FD',
      borderColor: '#38BDF8'
    }
  }
];
