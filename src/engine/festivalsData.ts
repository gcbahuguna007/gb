/**
 * Complete Hindu Festival and Vrat Knowledge Base & Decision Rules
 * Extensive, searchable, offline-capable database of major Vrats and Festivals
 * with precise Hindu calendar dates, Tithi rules, Puja Muhurat, Parana, Vidhi, and Mantras.
 */

export interface HinduFestival {
  id: string;
  name: string;
  hindiName: string;
  sanskritName: string;
  category: 'Major Festival' | 'Ekadashi' | 'Vrat' | 'Jayanti' | 'Purnima' | 'Amavasya' | 'Special';
  categoryHindi: string;
  hinduMonth: string;
  hinduMonthHindi: string;
  paksha: 'Shukla' | 'Krishna';
  pakshaHindi: string;
  tithi: string;
  tithiHindi: string;
  approxGregorianSeason: string;
  pujaMuhuratDescription: string;
  fastingRulesHindi: string;
  paranaTimingHindi: string;
  significanceHindi: string;
  pujaVidhiHindi: string[];
  mantras: {
    sanskrit: string;
    meaningHindi: string;
  }[];
  decisionRuleKey: string;
  decisionRuleDescriptionHindi: string;
}

export const HINDU_FESTIVALS_DATABASE: HinduFestival[] = [
  {
    id: 'diwali',
    name: 'Diwali (Deepavali & Lakshmi Puja)',
    hindiName: 'दीपावली (महालक्ष्मी पूजन)',
    sanskritName: 'दीपावली / सुखरात्रिः',
    category: 'Major Festival',
    categoryHindi: 'प्रमुख महापर्व',
    hinduMonth: 'Kartika',
    hinduMonthHindi: 'कार्तिक',
    paksha: 'Krishna',
    pakshaHindi: 'कृष्ण पक्ष',
    tithi: 'Amavasya',
    tithiHindi: 'अमावस्या',
    approxGregorianSeason: 'अक्टूबर - नवम्बर',
    pujaMuhuratDescription: 'प्रदोष काल एवं निशीथ काल में स्थिर लग्न (वृषभ लग्न / सिंह लग्न)',
    fastingRulesHindi: 'दीपावली के दिन प्रातः काल से संध्या तक उपवास अथवा फलाहार रखें। प्रदोष वेला में महालक्ष्मी-गणेश-कुबेर पूजन के उपरांत अन्न-प्रसाद ग्रहण करें।',
    paranaTimingHindi: 'दीपावली रात्रि पूजन और दीपदान के पश्चात् अथवा अगले दिन प्रातः।',
    significanceHindi: 'भगवान श्री राम के 14 वर्ष के वनवास से लंका विजय के उपरांत अयोध्या आगमन का आनंदोत्सव तथा समुद्र मंथन से महालक्ष्मी का प्राकट्य दिवस।',
    pujaVidhiHindi: [
      'प्रातःकाल तैलमर्दन पूर्वक स्नान करके नवीन वस्त्राभूषण धारण करें।',
      'चौकी पर लाल या पीला वस्त्र बिछाकर नवग्रह व अष्टदल कमल पर लक्ष्मी-गणेश-कुबेर की स्थापना करें।',
      'षोडशोपचार विधि से पंचामृत स्नान, रोली, अक्षत, कमलगट्टा, खीर, बताशे और मिठाई अर्पित करें।',
      'स्थिर वृषभ या सिंह लग्न में श्रीसूक्त, कनकधारा स्तोत्र अथवा महालक्ष्मी मन्त्र का जप करें।',
      'घर के मुख्य द्वार, देवालय, जलस्थान एवं तुलसी चौरा पर घी व तिल के तेल के अखंड दीप प्रज्वलित करें।'
    ],
    mantras: [
      {
        sanskrit: 'ॐ श्रीं ह्रीं श्रीं कमले कमलालये प्रसीद प्रसीद श्रीं ह्रीं श्रीं ॐ महालक्ष्म्यै नमः॥',
        meaningHindi: 'हे कमलालया माँ भगवती महालक्ष्मी, मुझ पर प्रसन्न होइए और सर्वविध श्री व ऐश्वर्य प्रदान कीजिए।'
      },
      {
        sanskrit: 'नमस्ते सर्वगेवेभ्यः वरदासि हरेः प्रिया। या गतिस्त्वत्प्रपन्नानां सा मे भूयात् त्वदर्चनात्॥',
        meaningHindi: 'हे श्रीहरि की प्रियतमा माँ लक्ष्मी, आप सभी देवताओं को वरदान देने वाली हैं, आपकी अर्चना से मेरा मंगल हो।'
      }
    ],
    decisionRuleKey: 'amavasya_pradosha_vyapini',
    decisionRuleDescriptionHindi: 'निर्णय-सिन्धु एवं धर्म-सिन्धु के अनुसार जिस दिन प्रदोष व्यापिनी अमावस्या हो, उसी दिन दीपावली का मुख्य लक्ष्मी पूजन मान्य होता है।'
  },
  {
    id: 'maha_shivaratri',
    name: 'Maha Shivaratri',
    hindiName: 'महाशिवरात्रि',
    sanskritName: 'महाशिवरात्रिः',
    category: 'Major Festival',
    categoryHindi: 'महापर्व एवं महाव्रत',
    hinduMonth: 'Phalguna',
    hinduMonthHindi: 'फाल्गुन',
    paksha: 'Krishna',
    pakshaHindi: 'कृष्ण पक्ष',
    tithi: 'Chaturdashi',
    tithiHindi: 'चतुर्दशी',
    approxGregorianSeason: 'फरवरी - मार्च',
    pujaMuhuratDescription: 'निशीथ काल (मध्यरात्रि का अष्टम मुहूर्त) एवं चार प्रहर की रात्रि पूजा',
    fastingRulesHindi: 'त्रयोदशी को एकभुक्त, चतुर्दशी को पूर्ण निराहार अथवा फलाहारी उपवास। रात्रि जागरण और चार प्रहर में शिवलिंग का अभिषेक।',
    paranaTimingHindi: 'अमावस्या तिथि के पूर्व चतुर्दशी के सूर्योदय पश्चात् पारण शास्त्रसम्मत है।',
    significanceHindi: 'ज्योतिर्लिंग के रूप में परमब्रह्म शिव का प्राकट्य दिवस तथा देवाधिदेव महादेव एवं माँ पार्वती का पावन परिणयोत्सव।',
    pujaVidhiHindi: [
      'प्रातः संकल्प लेकर भगवान शिव का स्मरण करें।',
      'दूध, दही, घी, शहद और शर्करा (पंचामृत) से तथा गंगाजल से ओंकार मन्त्रपूर्वक अभिषेक करें।',
      'त्रिदल विल्बपत्र (अखण्डित), शमीपत्र, धतूरा, भांग, श्वेत चन्दन और भस्म अर्पित करें।',
      'रात्रि के चारों प्रहर में क्रमशः दूध, दही, घी और मधु से अभिषेक का शास्त्रीय विधान है।'
    ],
    mantras: [
      {
        sanskrit: 'ॐ त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम्। उर्वारुकमिव बन्धनान्मृत्योर्मुक्षीय मामृतात्॥',
        meaningHindi: 'हम त्रिनेत्रधारी शिव का यजन करते हैं जो सुगन्धित और पुष्टिदाता हैं। वे हमें मृत्यु के बन्धन से मोक्ष प्रदान करें।'
      },
      {
        sanskrit: 'ध्यायेन्नित्यं महेशं रजतगिरिनिभं चारुचन्द्रावतंसं रत्नाकल्पोज्ज्वलाङ्गं परशुमृगवराभीतिहस्तं प्रसन्नम्॥',
        meaningHindi: 'चाँदी के पर्वत के समान कांतिमान, मस्तक पर मनोहर चन्द्रकला धारण किए देवाधिदेव शिव का नित्य ध्यान करें।'
      }
    ],
    decisionRuleKey: 'nishitha_vyapini_chaturdashi',
    decisionRuleDescriptionHindi: 'जिस दिन फाल्गुन कृष्ण चतुर्दशी मध्यरात्रि (निशीथ काल) में विद्यमान हो, उसी दिन महाशिवरात्रि का व्रत और पूजन संपन्न होता है।'
  },
  {
    id: 'krishna_janmashtami',
    name: 'Krishna Janmashtami',
    hindiName: 'श्रीकृष्ण जन्माष्टमी',
    sanskritName: 'श्रीकृष्णजन्माष्टमी / गोकुलाष्टमी',
    category: 'Major Festival',
    categoryHindi: 'प्रमुख जन्मोत्सव',
    hinduMonth: 'Bhadrapada',
    hinduMonthHindi: 'भाद्रपद',
    paksha: 'Krishna',
    pakshaHindi: 'कृष्ण पक्ष',
    tithi: 'Ashtami',
    tithiHindi: 'अष्टमी',
    approxGregorianSeason: 'अगस्त - सितम्बर',
    pujaMuhuratDescription: 'निशीथ काल (मध्यरात्रि 12:00 से 12:45) में रोहिणी नक्षत्र युक्त अष्टमी',
    fastingRulesHindi: 'दिनभर निर्जला अथवा फलाहारी व्रत। मध्यरात्रि 12 बजे लड्डू गोपाल के जन्मोत्सव, अभिषेक और आरती के बाद पंचामृत व धनिया की पंजीरी का प्रसाद लें।',
    paranaTimingHindi: 'रोहिणी नक्षत्र अथवा अष्टमी तिथि समाप्त होने के बाद सूर्योदय पर पारण किया जाता है।',
    significanceHindi: 'द्वापर युग में धर्म की संस्थापना और अधर्म के नाश हेतु भगवान श्रीहरि विष्णु के पूर्ण सोलह कला अवतार श्रीकृष्ण का प्राकट्य।',
    pujaVidhiHindi: [
      'घर के मन्दिर को पुष्पों, कदली पत्रों और मोरपंख से सुसज्जित करें।',
      'खीरे के भीतर लड्डू गोपाल को रखकर मध्यरात्रि में जन्म (नाल-च्छेदन) का प्रतीक रूप में उत्सव मनाएं।',
      'शंख में दूध-गंगाजल भरकर ठाकुर जी का अभिषेक करें, तुलसीदल, पीताम्बर और माखन-मिश्री अर्पित करें।'
    ],
    mantras: [
      {
        sanskrit: 'ॐ नमो भगवते वासुदेवाय॥ हरे कृष्ण हरे कृष्ण कृष्ण कृष्ण हरे हरे। हरे राम हरे राम राम राम हरे हरे॥',
        meaningHindi: 'सर्वव्यापी सर्वेश्वर वासुदेवनन्दन श्रीकृष्ण को हमारा कोटिशः नमन।'
      }
    ],
    decisionRuleKey: 'rohani_nishitha_ashtami',
    decisionRuleDescriptionHindi: 'स्मार्त और वैष्णव सम्प्रदायों के अनुसार निर्णय: स्मार्त जन निशीथ काल में अष्टमी मिलने पर, जबकि वैष्णव उदयकाल में रोहिणी नक्षत्र युक्त नवमी वेध स्वीकार करते हैं।'
  },
  {
    id: 'nirjala_ekadashi',
    name: 'Nirjala Ekadashi (Bhima Ekadashi)',
    hindiName: 'निर्जला एकादशी (भीमसेनी एकादशी)',
    sanskritName: 'निर्जला एकादशी',
    category: 'Ekadashi',
    categoryHindi: 'सर्वश्रेष्ठ एकादशी महाव्रत',
    hinduMonth: 'Jyeshtha',
    hinduMonthHindi: 'ज्येष्ठ',
    paksha: 'Shukla',
    pakshaHindi: 'शुक्ल पक्ष',
    tithi: 'Ekadashi',
    tithiHindi: 'एकादशी',
    approxGregorianSeason: 'मई - जून',
    pujaMuhuratDescription: 'प्रातःकाल सूर्योदय वेला तथा सर्वार्थ सिद्धि मुहूर्त',
    fastingRulesHindi: 'सूर्योदय से द्वादशी के सूर्योदय तक जल और अन्न का सर्वथा त्याग (निर्जला उपवास)। केवल आचमन हेतु एक बूँद जल ग्राह्य है।',
    paranaTimingHindi: 'द्वादशी तिथि के प्रथम प्रहर में हरिवासर समाप्त होने के पश्चात् ब्राह्मण को जलपात्र व पंखा दान कर पारण।',
    significanceHindi: 'वर्ष भर की सभी 24 एकादशियों का पूर्ण पुण्य केवल इस एक निर्जला एकादशी के व्रत से प्राप्त हो जाता है।',
    pujaVidhiHindi: [
      'भगवान विष्णु को पीले पुष्प, तुलसीदल, पीला चन्दन और ऋतुफल (खरबूजा, आम) अर्पित करें।',
      'मिट्टी के घड़े को जल से भरकर उस पर वस्त्र, फल और दक्षिणा रखकर सत्पात्र विप्र को दान करें।'
    ],
    mantras: [
      {
        sanskrit: 'ॐ नमो नारायणाय॥ शान्ताकारं भुजगशयनं पद्मनाभं सुरेशं विश्वाधारं गगनसदृशं मेघवर्णं शुभाङ्गम्॥',
        meaningHindi: 'शांतस्वरूप, शेषनाग की शय्या पर शयन करने वाले, कमलनयन देवाधिदेव नारायण की हम वंदना करते हैं।'
      }
    ],
    decisionRuleKey: 'shuddha_ekadashi_harivasara',
    decisionRuleDescriptionHindi: 'दशमी-वेध रहित शुद्ध सूर्योदय व्यापिनी एकादशी मान्य है। द्वादशी के दिन हरिवासर (द्वादशी का प्रथम चतुर्थांश) बीतने पर ही पारण विधि सम्मत है।'
  },
  {
    id: 'shardiya_navratri',
    name: 'Shardiya Navratri & Ghatasthapana',
    hindiName: 'शारदीय नवरात्रि (घटस्थापना व विजयादशमी)',
    sanskritName: 'शारदीय नवरात्रोत्सवः',
    category: 'Major Festival',
    categoryHindi: 'शक्ति महापर्व',
    hinduMonth: 'Ashvina',
    hinduMonthHindi: 'आश्विन',
    paksha: 'Shukla',
    pakshaHindi: 'शुक्ल पक्ष',
    tithi: 'Pratipada to Navami',
    tithiHindi: 'प्रतिपदा से नवमी',
    approxGregorianSeason: 'सितम्बर - अक्टूबर',
    pujaMuhuratDescription: 'प्रतिपदा के दिन द्विस्वभाव लग्न (कन्या) अथवा अभिजित मुहूर्त में घटस्थापना',
    fastingRulesHindi: 'नौ दिन का सात्विक उपवास, भूमि शयन, ब्रह्मचर्य और अखण्ड ज्योति साधना। अष्टमी या नवमी को कन्या पूजन।',
    paranaTimingHindi: 'दशमी तिथि को विसर्जन एवं पारण।',
    significanceHindi: 'महिषासुरमर्दिनी माँ दुर्गा की असुरों पर विजय तथा मर्यादा पुरुषोत्तम श्री राम द्वारा रावण वध हेतु शक्ति साधना का पर्व।',
    pujaVidhiHindi: [
      'मिट्टी के पात्र में सप्तधान्य (जौ) बोएं और उस पर जलपूर्ण कलश (अमृत कुम्भ) की स्थापना करें।',
      'प्रतिदिन शैलपुत्री से सिद्धिदात्री तक नवदुर्गा के नौ स्वरूपों का ध्यान व दुर्गा सप्तशती का पाठ करें।',
      'अष्टमी/नवमी को 9 कन्याओं और 1 बटुक (भैरव) का पाद प्रक्षालन कर पूड़ी, हलवा, चना का भोग लगाएं।'
    ],
    mantras: [
      {
        sanskrit: 'सर्वमङ्गलमाङ्गल्ये शिवे सर्वार्थसाधिके। शरण्ये त्र्यम्बके गौरि नारायणि नमोऽस्तु ते॥',
        meaningHindi: 'हे नारायणी! हे सर्वकल्याणमयी, समस्त कामनाओं को सिद्ध करने वाली, शरणदायिनी त्र्यम्बका गौरी, आपको हमारा नमन।'
      }
    ],
    decisionRuleKey: 'pratipada_abhijit_ghatasthapana',
    decisionRuleDescriptionHindi: 'चित्रा नक्षत्र और वैधृति योग का त्याग करके प्रतिपदा के प्रथम एक-तिहाई भाग में या अभिजित मुहूर्त में घटस्थापना की जाती है।'
  },
  {
    id: 'holi_holika',
    name: 'Holi & Holika Dahan',
    hindiName: 'होलिका दहन व होली (धुलेंडी)',
    sanskritName: 'होलिकादहनम् / वसन्तोत्सवः',
    category: 'Major Festival',
    categoryHindi: 'प्रमुख वसन्तोत्सव',
    hinduMonth: 'Phalguna',
    hinduMonthHindi: 'फाल्गुन',
    paksha: 'Shukla',
    pakshaHindi: 'शुक्ल पक्ष',
    tithi: 'Purnima',
    tithiHindi: 'पूर्णिमा',
    approxGregorianSeason: 'मार्च',
    pujaMuhuratDescription: 'पूर्णिमा प्रदोष काल में भद्रा-रहित काल (अथवा भद्रा पुच्छ में)',
    fastingRulesHindi: 'होलिका दहन के दिन पूर्णिमा का व्रत रखें। दहन और दर्शन के उपरांत अन्न-प्रसाद ग्रहण करें।',
    paranaTimingHindi: 'दहन दर्शन के उपरांत रात्रि में अथवा अगले दिन प्रातः काल।',
    significanceHindi: 'भक्त प्रह्लाद की भगवान नृसिंह द्वारा रक्षा, होलिका रूपी आसुरी शक्ति का दहन तथा प्रेम और सौहार्द का वसन्तोत्सव।',
    pujaVidhiHindi: [
      'होलिका स्थल पर रोली, अक्षत, पुष्प, कच्चा सूत, बताशे और नई फसल की गेहूं की बालियां अर्पित करें।',
      'होलिका की सात परिक्रमा कर रक्षासूत्र बांधें और अग्नि प्रज्वलित करें।',
      'अगले दिन प्रातः भस्म का तिलक लगाएं और प्राकृतिक अबीर-गुलाल से परस्पर प्रेम प्रकट करें।'
    ],
    mantras: [
      {
        sanskrit: 'अहकूटा भयत्रस्तैः कृता त्वं होलि बालिशैः। अतस्त्वां पूजयिष्यामि भूते भूतिप्रदा भव॥',
        meaningHindi: 'हे होलिका! दुष्टों के भय को दूर करने वाली और प्राणियों को ऐश्वर्य देने वाली, हम आपकी पूजा करते हैं, हमारा कल्याण करें।'
      }
    ],
    decisionRuleKey: 'bhadra_mukha_varjita_purnima',
    decisionRuleDescriptionHindi: 'भद्रा के मुख का सर्वथा त्याग करना चाहिए। भद्रा पुच्छ में दहन स्वीकार्य है, अन्यथा भद्रा समाप्ति के उपरांत प्रदोष वेला में दहन शास्त्रसम्मत है।'
  },
  {
    id: 'karwa_chauth',
    name: 'Karwa Chauth (Karak Chaturthi)',
    hindiName: 'करवा चौथ (करक चतुर्थी)',
    sanskritName: 'करक चतुर्थी',
    category: 'Vrat',
    categoryHindi: 'सुहाग महाव्रत',
    hinduMonth: 'Kartika',
    hinduMonthHindi: 'कार्तिक',
    paksha: 'Krishna',
    pakshaHindi: 'कृष्ण पक्ष',
    tithi: 'Chaturthi',
    tithiHindi: 'चतुर्थी',
    approxGregorianSeason: 'अक्टूबर - नवम्बर',
    pujaMuhuratDescription: 'संध्याकाल 05:45 से 07:05 (प्रदोष वेला) तथा चन्द्रोदय समय',
    fastingRulesHindi: 'सूर्योदय से पूर्व सरगी ग्रहण कर दिनभर पूर्ण निर्जला व्रत। रात्रि में चन्द्रमा के दर्शन व अर्घ्य के बाद पति द्वारा जल ग्रहण कर व्रत खोलें।',
    paranaTimingHindi: 'चन्द्रोदय के उपरांत छलनी से चन्द्र दर्शन और अर्घ्य के तुरंत पश्चात्।',
    significanceHindi: 'अखण्ड सौभाग्य, पति की दीर्घायु और सुखद वैवाहिक जीवन की कामना हेतु शिव-पार्वती-कार्तिकेय व करवा माता का व्रत।',
    pujaVidhiHindi: [
      'दीवार पर करवा माता का चित्र बनाकर अथवा चौकी पर प्रतिमा स्थापित करें।',
      'मिट्टी के करवे में गेहूं और चीनी भरकर रोली-मौली से पूजन करें।',
      'करवा चौथ की कथा श्रवण कर वयोवृद्ध सासू माँ के चरण स्पर्श कर बायना भेंट करें।'
    ],
    mantras: [
      {
        sanskrit: 'ॐ शिवायै नमः। ॐ नमः शिवाय। ॐ षण्मुखाय नमः। ॐ सोमाय नमः॥',
        meaningHindi: 'माँ पार्वती, महादेव शिव, कार्तिकेय और चन्द्रदेव को हमारा कोटिशः नमन।'
      }
    ],
    decisionRuleKey: 'chandrodaya_vyapini_chaturthi',
    decisionRuleDescriptionHindi: 'जिस दिन चन्द्रोदय के समय चतुर्थी तिथि उपस्थित हो, उसी दिन करवा चौथ का व्रत मान्य होता है।'
  },
  {
    id: 'ram_navami',
    name: 'Ram Navami',
    hindiName: 'श्री राम नवमी',
    sanskritName: 'रामनवमी',
    category: 'Major Festival',
    categoryHindi: 'प्रमुख अवतारी पर्व',
    hinduMonth: 'Chaitra',
    hinduMonthHindi: 'चैत्र',
    paksha: 'Shukla',
    pakshaHindi: 'शुक्ल पक्ष',
    tithi: 'Navami',
    tithiHindi: 'नवमी',
    approxGregorianSeason: 'मार्च - अप्रैल',
    pujaMuhuratDescription: 'मध्याह्न काल (दोपहर 11:00 से 01:25) कर्क लग्न व पुनर्वसु नक्षत्र',
    fastingRulesHindi: 'सूर्योदय से मध्याह्न तक उपवास। दोपहर 12 बजे श्रीराम के प्राकट्योत्सव के बाद फलाहार अथवा सात्विक अन्न ग्रहण करें।',
    paranaTimingHindi: 'मध्याह्न जन्मोत्सव आरती के उपरांत अथवा अगले दिन दशमी के सूर्योदय पर।',
    significanceHindi: 'मर्यादा पुरुषोत्तम प्रभु श्रीराम का अयोध्या धाम में चैत्र शुक्ल नवमी के दिन मध्याह्न में आविर्भाव।',
    pujaVidhiHindi: [
      'मध्याह्न 12:00 बजे शंख, घंटा और पुष्पवृष्टि के साथ "भए प्रगट कृपाला दीनदयाला" स्तुति का गान करें।',
      'भगवान राम का पंचामृत से अभिषेक कर पीले वस्त्र, तुलसीदल और केसरिया पेड़ा अर्पित करें।'
    ],
    mantras: [
      {
        sanskrit: 'रामाय रामभद्राय रामचन्द्राय वेधसे। रघुनाथाय नाथाय सीतायाः पतये नमः॥',
        meaningHindi: 'कल्याणकारी, सुखदाता, सीतापति प्रभु श्रीरामचन्द्र जी को हमारा बारम्बार नमन है।'
      }
    ],
    decisionRuleKey: 'madhyahna_vyapini_navami',
    decisionRuleDescriptionHindi: 'जिस दिन मध्याह्न काल (दोपहर 11 से 1 बजे) में नवमी तिथि विद्यमान हो, वही मुख्य रामनवमी मानी जाती है।'
  },
  {
    id: 'hanuman_jayanti',
    name: 'Hanuman Jayanti',
    hindiName: 'श्री हनुमान जन्मोत्सव',
    sanskritName: 'हनुमज्जयन्ती',
    category: 'Jayanti',
    categoryHindi: 'जन्मोत्सव',
    hinduMonth: 'Chaitra',
    hinduMonthHindi: 'चैत्र',
    paksha: 'Shukla',
    pakshaHindi: 'शुक्ल पक्ष',
    tithi: 'Purnima',
    tithiHindi: 'पूर्णिमा',
    approxGregorianSeason: 'अप्रैल',
    pujaMuhuratDescription: 'प्रातःकाल सूर्योदय वेला तथा संध्या प्रदोष वेला',
    fastingRulesHindi: 'पवित्र सात्विक उपवास, चमेली के तेल में सिन्दूर मिलाकर चोला चढ़ाना और सुन्दरकाण्ड का पाठ।',
    paranaTimingHindi: 'पूर्णिमा पूजा एवं महाआरती के उपरांत।',
    significanceHindi: 'रुद्रावतार, संकटमोचन, श्रीरामभक्त पवनपुत्र श्री हनुमान जी का प्राकट्य दिवस।',
    pujaVidhiHindi: [
      'हनुमान जी को लाल लंगोट, चमेली का तेल, शुद्ध सिन्दूर और पान का बीड़ा अर्पित करें।',
      'बूंदी या बेसन के लड्डू का भोग लगाकर हनुमान चालीसा अथवा सुन्दरकाण्ड का 7 या 11 बार पाठ करें।'
    ],
    mantras: [
      {
        sanskrit: 'मनोजवं मारुततुल्यवेगं जितेन्द्रियं बुद्धिमतां वरिष्ठम्। वातात्मजं वानरयूथमुख्यं श्रीरामदूतं शरणं प्रपद्ये॥',
        meaningHindi: 'मन के समान शीघ्रगामी, पवन के सदृश वेगवान, जितेन्द्रिय, बुद्धिमानों में श्रेष्ठ पवनपुत्र श्रीरामदूत की शरण में मैं जाता हूँ।'
      }
    ],
    decisionRuleKey: 'chaitra_purnima_sunrise',
    decisionRuleDescriptionHindi: 'चैत्र पूर्णिमा के सूर्योदय व्यापिनी समय में जन्मोत्सव मनाना उत्तर भारत में सर्वसम्मत है।'
  },
  {
    id: 'raksha_bandhan',
    name: 'Raksha Bandhan & Shravani Upakarma',
    hindiName: 'रक्षाबन्धन व श्रावणी उपाकर्म',
    sanskritName: 'रक्षाबन्धनम् / श्रावणी',
    category: 'Major Festival',
    categoryHindi: 'प्रमुख पर्व',
    hinduMonth: 'Shravana',
    hinduMonthHindi: 'श्रावण',
    paksha: 'Shukla',
    pakshaHindi: 'शुक्ल पक्ष',
    tithi: 'Purnima',
    tithiHindi: 'पूर्णिमा',
    approxGregorianSeason: 'अगस्त',
    pujaMuhuratDescription: 'भद्रा रहित अपराह्ण काल अथवा प्रदोष काल',
    fastingRulesHindi: 'बहनें भाई को रक्षासूत्र बांधने तक निर्जल अथवा निराहार उपवास रखती हैं।',
    paranaTimingHindi: 'रक्षासूत्र बन्धन और मिष्ठान्न भोग के उपरांत।',
    significanceHindi: 'भाई-बहन के पवित्र प्रेम और रक्षा के पावन संकल्प का पर्व तथा वैदिक उपाकर्म (यज्ञोपवीत परिवर्तन)।',
    pujaVidhiHindi: [
      'थाली में कुमकुम, अक्षत, दीपक, रक्षासूत्र और मिष्ठान्न सजाएं।',
      'भाई के मस्तक पर तिलक कर, अक्षत लगाएं और दाहिनी कलाई पर मन्त्रोच्चार के साथ राखी बांधें।'
    ],
    mantras: [
      {
        sanskrit: 'येन बद्धो बली राजा दानवेन्द्रो महाबलः। तेन त्वामनुबध्नामि रक्षे मा चल मा चल॥',
        meaningHindi: 'जिस रक्षासूत्र से महाबली दानवेन्द्र राजा बलि को बांधा गया था, उसी से मैं तुम्हें बांधता हूँ, हे रक्षासूत्र तुम अपने संकल्प पर अडिग रहना।'
      }
    ],
    decisionRuleKey: 'bhadra_rahita_aparahna_purnima',
    decisionRuleDescriptionHindi: 'शास्त्रों में स्पष्ट निषेध है कि भद्रा काल में रक्षाबन्धन नहीं करना चाहिए। अपराह्ण काल (दोपहर बाद) में भद्रा रहित पूर्णिमा ही ग्राह्य है।'
  },
  {
    id: 'ganesh_chaturthi',
    name: 'Ganesh Chaturthi (Vinayaka Chaturthi)',
    hindiName: 'गणेश चतुर्थी (विनायक चतुर्थी)',
    sanskritName: 'विनायकचतुर्थी / गणेशोत्सवः',
    category: 'Major Festival',
    categoryHindi: 'प्रमुख देवोत्सव',
    hinduMonth: 'Bhadrapada',
    hinduMonthHindi: 'भाद्रपद',
    paksha: 'Shukla',
    pakshaHindi: 'शुक्ल पक्ष',
    tithi: 'Chaturthi',
    tithiHindi: 'चतुर्थी',
    approxGregorianSeason: 'अगस्त - सितम्बर',
    pujaMuhuratDescription: 'मध्याह्न काल (दोपहर 11:15 से 01:40)',
    fastingRulesHindi: 'मध्याह्न काल में भगवान गणेश की स्थापना तक व्रत रखें। रात्रि में कलंक चतुर्थी होने के कारण चन्द्रदर्शन का निषेध है।',
    paranaTimingHindi: 'मध्याह्न गणेश स्थापना व मोदक अर्पण के पश्चात्।',
    significanceHindi: 'विघ्नहर्ता, ऋद्धि-सिद्धि प्रदाता प्रथम पूज्य भगवान श्री गणेश जी का प्राकट्य महोत्सव।',
    pujaVidhiHindi: [
      'मध्याह्न काल में मिट्टी से निर्मित श्री गणेश प्रतिमा की प्राण-प्रतिष्ठा करें।',
      'लाल सिन्दूर, दूर्वा के 21 अंकुर, मोदक (लड्डू), लाल जनेऊ और शमीपत्र अर्पित करें।'
    ],
    mantras: [
      {
        sanskrit: 'वक्रतुण्ड महाकाय सूर्यकोटि समप्रभ। निर्विघ्नं कुरु मे देव सर्वकार्येषु सर्वदा॥',
        meaningHindi: 'घुमावदार सूंड वाले, विशाल शरीर वाले, करोड़ों सूर्यों के समान तेजस्वी देव! मेरे समस्त कार्यों को सदा निर्विघ्न संपन्न कीजिए।'
      }
    ],
    decisionRuleKey: 'madhyahna_chaturthi_no_moon',
    decisionRuleDescriptionHindi: 'भाद्रपद शुक्ल चतुर्थी मध्याह्न व्यापिनी होनी चाहिए। इसी दिन सायं चन्द्रमा का दर्शन वर्जित होता है (मिथ्या कलंक योग)।'
  },
  {
    id: 'makar_sankranti',
    name: 'Makar Sankranti & Uttarayana',
    hindiName: 'मकर संक्रांति व उत्तरायण',
    sanskritName: 'मकरसंक्रान्तिः',
    category: 'Special',
    categoryHindi: 'खगोलीय महापर्व',
    hinduMonth: 'Pausha / Magha',
    hinduMonthHindi: 'पौष - माघ',
    paksha: 'Shukla',
    pakshaHindi: 'शुक्ल पक्ष',
    tithi: 'Solar Ingress (Makara Rashi)',
    tithiHindi: 'मकर संक्रांति पुण्यकाल',
    approxGregorianSeason: '14 / 15 जनवरी',
    pujaMuhuratDescription: 'संक्रांति प्रवेश काल से 16 घटी (लगभग 6 घंटे 24 मिनट) तक महापुण्यकाल',
    fastingRulesHindi: 'प्रातः पवित्र नदी (गंगा, यमुना, नर्मदा) में तिल मिश्रित जल से स्नान, सूर्य को तांबे के लोटे से अर्घ्य और खिचड़ी-तिल-गुड़ का दान।',
    paranaTimingHindi: 'पुण्यकाल स्नान-दान के पश्चात् खिचड़ी और तिलकुट का प्रसाद ग्रहण करें।',
    significanceHindi: 'सूर्यदेव का धनु राशि से मकर राशि में प्रवेश, देवताओं के दिन (उत्तरायण) का शुभारंभ तथा भीष्म पितामह की इच्छामृत्यु का पावन काल।',
    pujaVidhiHindi: [
      'तांबे के पात्र में जल, रोली, अक्षत, लाल पुष्प और काले तिल डालकर भगवान सूर्यनारायण को अर्घ्य दें।',
      'ब्राह्मण को अथवा सुपात्र को कम्बल, तिल, गुड़, वस्त्र, और खिचड़ी का दान करें।'
    ],
    mantras: [
      {
        sanskrit: 'ॐ घृणिः सूर्याय नमः॥ ॐ आदित्याय विद्महे प्रभाकराय धीमहि तन्नः सूर्यः प्रचोदयात्॥',
        meaningHindi: 'प्रभाकर, जीवनदाता, भुवनभास्कर भगवान सूर्यनारायण को हमारा सादर नमन।'
      }
    ],
    decisionRuleKey: 'makara_sankranti_punyakala',
    decisionRuleDescriptionHindi: 'यदि संक्रांति सूर्यास्त के बाद हो, तो पुण्यकाल अगले दिन के प्रथमार्ध में मान्य होता है।'
  }
];

/**
 * Filter festivals by keyword, category, or month
 */
export function searchFestivals(query: string, categoryFilter: string = 'All'): HinduFestival[] {
  const cleanQ = query.trim().toLowerCase();
  return HINDU_FESTIVALS_DATABASE.filter(f => {
    const matchesCat = categoryFilter === 'All' || f.category === categoryFilter || f.categoryHindi === categoryFilter;
    if (!matchesCat) return false;
    if (!cleanQ) return true;
    return (
      f.name.toLowerCase().includes(cleanQ) ||
      f.hindiName.toLowerCase().includes(cleanQ) ||
      f.sanskritName.toLowerCase().includes(cleanQ) ||
      f.hinduMonthHindi.toLowerCase().includes(cleanQ) ||
      f.tithiHindi.toLowerCase().includes(cleanQ) ||
      f.significanceHindi.toLowerCase().includes(cleanQ)
    );
  });
}

export * from './festivalsEngine.ts';
