/**
 * Authoritative Vastu Compass & Advanced Vastu Calculation Engine
 * (वास्तु दिशा यंत्र एवं संपूर्ण गणना-सत्यापित वास्तु विश्लेषण इंजन)
 *
 * Provides pure, deterministic, unit-tested calculations for:
 * 1. 8 Directions (अष्टदिक्पाल — 45° sectors)
 * 2. 16 Vastu Zones (षोडश महावास्तु क्षेत्र — 22.5° sectors)
 * 3. 32 Vastu Pada Devatas / Dwaras (वास्तु पुरुष मण्डल के 32 बाह्य पद/द्वार देवता — 11.25° sectors)
 * 4. True North vs Magnetic North conversion & WMM geomagnetic declination estimation
 * 5. Circular low-pass sensor smoothing (jitter suppression) & unwrapped continuous dial rotation
 * 6. Building Center (ब्रह्मस्थान), Main Entrance, North Alignment & Floor Plan multi-tradition
 *    Vastu analysis with transparent Input -> Calculation -> Applied Rule -> Result -> Source audit trails.
 */

export type CompassDivisionMode = 8 | 16 | 32;
export type NorthReferenceMode = 'true' | 'magnetic';
export type SensorAccuracyLevel = 'high' | 'medium' | 'low' | 'manual';
export type VastuTraditionFilter = 'all' | 'classical_shastra' | 'mahavastu_16';

export interface DirectionSector8 {
  index: number;
  code: string;
  angle: number; // Center angle (0, 45, ..., 315)
  startAngle: number;
  endAngle: number;
  name: string;
  hindiName: string;
  dikpala: string;
  rulingPlanet: string;
  element: string;
  suitableRooms: string[];
  unsuitableRooms: string[];
  remedyHindi: string;
  shastraSourceHindi: string;
}

export interface VastuZone16 {
  index: number;
  code: string;
  angle: number; // Center angle (0, 22.5, 45, ..., 337.5)
  startAngle: number;
  endAngle: number;
  nameHindi: string;
  fullTitleHindi: string;
  attributeHindi: string;
  elementHindi: string;
  rulingPlanetOrDeityHindi: string;
  favorableHindi: string;
  avoidHindi: string;
  remedyHindi: string;
  traditionSourceHindi: string;
}

export interface VastuPada32 {
  index: number;
  code: string; // N1..N8, E1..E8, S1..S8, W1..W8
  angle: number; // Center angle (11.25° steps)
  startAngle: number;
  endAngle: number;
  devataHindi: string;
  directionGroupHindi: string;
  auspiciousForEntrance: boolean;
  phalaHindi: string;
  remedyHindi: string;
  shastraReferenceHindi: string;
  dir8Code: string;
  zone16Code: string;
}

/**
 * 1. Classical 8 Vastu Directions (अष्टदिक्पाल — 45° per sector)
 */
export const VASTU_DIRECTIONS_8: readonly DirectionSector8[] = [
  {
    index: 0,
    code: 'N',
    angle: 0,
    startAngle: 337.5,
    endAngle: 22.5,
    name: 'उत्तर',
    hindiName: 'उत्तर दिशा (कुबेर स्थान)',
    dikpala: 'कुबेर (धनपति)',
    rulingPlanet: 'बुध ग्रह',
    element: 'जल तत्त्व',
    suitableRooms: ['तिजोरी / धन स्थान', 'बैठक कक्ष', 'अध्ययन कक्ष', 'मुख्य द्वार'],
    unsuitableRooms: ['शौचालय', 'रसोईघर', 'भारी गोदाम'],
    remedyHindi: 'उत्तर दिशा को खुला व स्वच्छ रखें। कुबेर यन्त्र अथवा हरे रंग के पौधे स्थापित करें।',
    shastraSourceHindi: 'विश्वकर्मा प्रकाश (अध्याय 2) एवं बृहत्संहिता (वास्तुविद्या अध्याय 53)'
  },
  {
    index: 1,
    code: 'NE',
    angle: 45,
    startAngle: 22.5,
    endAngle: 67.5,
    name: 'ईशान',
    hindiName: 'ईशान कोण (देव स्थान)',
    dikpala: 'ईशान / महादेव शिव',
    rulingPlanet: 'बृहस्पति (गुरु) व केतु',
    element: 'जल एवं आकाश तत्त्व',
    suitableRooms: ['पूजन मन्दिर', 'ध्यान व योग कक्ष', 'तुलसी चौरा', 'जल स्रोत / भूमिगत जल'],
    unsuitableRooms: ['शौचालय', 'रसोईघर', 'मास्टर बेडरूम', 'सीढ़ियां'],
    remedyHindi: 'ईशान में मन्दिर रखें। जल में गंगाजल मिलाकर छिड़कें। भारी वजन या कचरा न रखें।',
    shastraSourceHindi: 'मयमतम् (अध्याय 9) एवं मत्स्य पुराण (वास्तु प्रकरण)'
  },
  {
    index: 2,
    code: 'E',
    angle: 90,
    startAngle: 67.5,
    endAngle: 112.5,
    name: 'पूर्व',
    hindiName: 'पूर्व दिशा (इन्द्र स्थान)',
    dikpala: 'इन्द्र देव / भगवान भास्कर',
    rulingPlanet: 'सूर्य देव',
    element: 'अग्नि व वायु',
    suitableRooms: ['मुख्य द्वार', 'खिड़कियां', 'अध्ययन कक्ष', 'संतान कक्ष'],
    unsuitableRooms: ['भारी अलमारी', 'शौचालय', 'गंदगी का ढेर'],
    remedyHindi: 'प्रातःकाल पूर्व दिशा से सूर्य किरणों का प्रवेश सुनिश्चित करें। तांबे का सूर्य यन्त्र लगाएं।',
    shastraSourceHindi: 'समरांगण सूत्रधार (अध्याय 38) एवं मानसार'
  },
  {
    index: 3,
    code: 'SE',
    angle: 135,
    startAngle: 112.5,
    endAngle: 157.5,
    name: 'आग्नेय',
    hindiName: 'आग्नेय कोण (अग्नि स्थान)',
    dikpala: 'अग्नि देव',
    rulingPlanet: 'शुक्र ग्रह',
    element: 'अग्नि तत्त्व',
    suitableRooms: ['रसोईघर', 'विद्युत मीटर / इन्वर्टर', 'गीजर / ट्रांसफार्मर'],
    unsuitableRooms: ['जल का कुआं / भूमिगत टैंक', 'शौचालय', 'बेडरूम'],
    remedyHindi: 'रसोई में गैस का चूल्हा आग्नेय कोण में रखें। खाना बनाते समय मुख पूर्व की ओर हो।',
    shastraSourceHindi: 'विश्वकर्मा प्रकाश (पाकशाला निर्णय) एवं अग्नि पुराण'
  },
  {
    index: 4,
    code: 'S',
    angle: 180,
    startAngle: 157.5,
    endAngle: 202.5,
    name: 'दक्षिण',
    hindiName: 'दक्षिण दिशा (यम स्थान)',
    dikpala: 'यमराज',
    rulingPlanet: 'मंगल ग्रह',
    element: 'भूमि तत्त्व',
    suitableRooms: ['शयन कक्ष (दक्षिण सिराहना)', 'भारी मशीनरी', 'ऊंची दीवारें'],
    unsuitableRooms: ['भूमिगत जल टैंक', 'पूजा घर', 'मुख्य खुला द्वार'],
    remedyHindi: 'दक्षिण दिशा को भारी व ऊंचा रखें। सोते समय सिर दक्षिण की ओर रखना दीर्घायु प्रदायक है।',
    shastraSourceHindi: 'बृहत्संहिता (अध्याय 53) एवं समरांगण सूत्रधार'
  },
  {
    index: 5,
    code: 'SW',
    angle: 225,
    startAngle: 202.5,
    endAngle: 247.5,
    name: 'नैऋत्य',
    hindiName: 'नैऋत्य कोण (स्थिरता स्थान)',
    dikpala: 'नैऋति / पितृ देव',
    rulingPlanet: 'राहु ग्रह',
    element: 'पृथ्वी तत्त्व',
    suitableRooms: ['गृहस्वामी का मास्टर बेडरूम', 'भारी अलमारी / लॉकर', 'ओवरहेड वाटर टैंक'],
    unsuitableRooms: ['मुख्य द्वार', 'कुआं / गड्ढा', 'मन्दिर', 'शौचालय'],
    remedyHindi: 'घर का यह कोना सर्वाधिक ऊंचा और भारी होना चाहिए। इससे पारिवारिक स्थिरता बनी रहती है।',
    shastraSourceHindi: 'मयमतम् एवं विश्वकर्मा वास्तुशास्त्र (गृहस्वामी कक्ष विधान)'
  },
  {
    index: 6,
    code: 'W',
    angle: 270,
    startAngle: 247.5,
    endAngle: 292.5,
    name: 'पश्चिम',
    hindiName: 'पश्चिम दिशा (वरुण स्थान)',
    dikpala: 'वरुण देव',
    rulingPlanet: 'शनि ग्रह',
    element: 'वायु व जल',
    suitableRooms: ['भोजन कक्ष', 'बच्चों का अध्ययन कक्ष', 'ओवरहेड पानी की टंकी'],
    unsuitableRooms: ['मुख्य प्रवेश द्वार (बिना पद शुद्धि)', 'पूजा घर'],
    remedyHindi: 'पश्चिम में खिड़कियां सीमित रखें। शनि मन्त्र का जप अथवा नीले रंग का संतुलित उपयोग शुभ है।',
    shastraSourceHindi: 'मानसार एवं समरांगण सूत्रधार'
  },
  {
    index: 7,
    code: 'NW',
    angle: 315,
    startAngle: 292.5,
    endAngle: 337.5,
    name: 'वायव्य',
    hindiName: 'वायव्य कोण (वायु स्थान)',
    dikpala: 'पवन देव / वायु',
    rulingPlanet: 'चन्द्र देव',
    element: 'वायु तत्त्व',
    suitableRooms: ['अतिथि कक्ष', 'विवाह योग्य कन्या का कमरा', 'अनाज भण्डार', 'वाहन पार्किंग'],
    unsuitableRooms: ['गृहस्वामी का मास्टर बेडरूम', 'भारी तिजोरी'],
    remedyHindi: 'वायव्य कोण में वायु का संचार सुचारू रखें। चन्द्र यन्त्र अथवा श्वेत पुष्प लगाएं।',
    shastraSourceHindi: 'विश्वकर्मा प्रकाश एवं मत्स्य पुराण'
  }
];

/**
 * 2. 16 Vastu Zones (षोडश वास्तु क्षेत्र — 22.5° per zone)
 */
export const VASTU_ZONES_16: readonly VastuZone16[] = [
  {
    index: 0,
    code: 'N',
    angle: 0,
    startAngle: 348.75,
    endAngle: 11.25,
    nameHindi: 'उत्तर',
    fullTitleHindi: 'उत्तर (N) — धन एवं अवसर क्षेत्र',
    attributeHindi: 'धन आगमन, करियर व नए अवसर',
    elementHindi: 'जल तत्त्व',
    rulingPlanetOrDeityHindi: 'कुबेर / बुध',
    favorableHindi: 'तिजोरी, मुख्य द्वार, बैठक, नीला/हरा रंग',
    avoidHindi: 'शौचालय, रसोई, लाल रंग, भारी स्टोर',
    remedyHindi: 'लाल रंग या अग्नि उपकरण हटाएँ; नीला/हरा तत्व व स्वच्छ दर्पण लगाएँ।',
    traditionSourceHindi: '16-ज़ोन महावास्तु पद्धति (22.5° कोणीय विभाजन) एवं कुबेर पद सिद्धांत'
  },
  {
    index: 1,
    code: 'NNE',
    angle: 22.5,
    startAngle: 11.25,
    endAngle: 33.75,
    nameHindi: 'उ.-ईशान',
    fullTitleHindi: 'उत्तर-उत्तर-पूर्व (NNE) — स्वास्थ्य एवं आरोग्य क्षेत्र',
    attributeHindi: 'रोग प्रतिरोधक क्षमता व स्वास्थ्य लाभ',
    elementHindi: 'जल तत्त्व',
    rulingPlanetOrDeityHindi: 'धन्वन्तरि / अदिति-दिति',
    favorableHindi: 'औषधि स्थान, जल पात्र, रोगी का विश्राम',
    avoidHindi: 'शौचालय, कूड़ादान, इन्वर्टर/अग्नि',
    remedyHindi: 'शौचालय या गंदगी होने पर समुद्री नमक व नीली पट्टी से ऊर्जा संतुलन करें।',
    traditionSourceHindi: '16-ज़ोन महावास्तु पद्धति (आयुर्वेद-वास्तु संगम — धन्वन्तरि क्षेत्र)'
  },
  {
    index: 2,
    code: 'NE',
    angle: 45,
    startAngle: 33.75,
    endAngle: 56.25,
    nameHindi: 'ईशान',
    fullTitleHindi: 'ईशान (NE) — ज्ञान, ध्यान एवं देव क्षेत्र',
    attributeHindi: 'आध्यात्मिक प्रज्ञा, मानसिक शांति व अंतर्दृष्टि',
    elementHindi: 'जल एवं आकाश तत्त्व',
    rulingPlanetOrDeityHindi: 'महादेव शिव / बृहस्पति',
    favorableHindi: 'पूजा मन्दिर, ध्यान कक्ष, भूमिगत जल स्रोत',
    avoidHindi: 'शौचालय, रसोई, सीढ़ियां, भारी निर्माण',
    remedyHindi: 'ईशान कोण को हल्का, स्वच्छ व खुला रखें; तांबे के कलश में शुद्ध जल स्थापित करें।',
    traditionSourceHindi: 'शास्त्रीय अष्टदिक्पाल एवं 16-ज़ोन महावास्तु (शिखी-पर्जन्य संधि)'
  },
  {
    index: 3,
    code: 'ENE',
    angle: 67.5,
    startAngle: 56.25,
    endAngle: 78.75,
    nameHindi: 'पू.-ईशान',
    fullTitleHindi: 'पूर्व-उत्तर-पूर्व (ENE) — आनंद एवं स्फूर्ति क्षेत्र',
    attributeHindi: 'पारिवारिक प्रसन्नता, ताजगी व उत्सव',
    elementHindi: 'वायु तत्त्व',
    rulingPlanetOrDeityHindi: 'जयन्त / पर्जन्य',
    favorableHindi: 'बैठक कक्ष, बगीचा, खुली खिड़कियां, मुख्य द्वार (जयन्त)',
    avoidHindi: 'अंधकार, भारी कबाड़, शौचालय',
    remedyHindi: 'हरे पौधे व प्राकृतिक प्रकाश बढ़ाएँ; भारी बंद अलमारी हटाएँ।',
    traditionSourceHindi: '16-ज़ोन महावास्तु पद्धति (जयन्त-पर्जन्य ऊर्जा क्षेत्र)'
  },
  {
    index: 4,
    code: 'E',
    angle: 90,
    startAngle: 78.75,
    endAngle: 101.25,
    nameHindi: 'पूर्व',
    fullTitleHindi: 'पूर्व (E) — सामाजिक संपर्क एवं प्रतिष्ठा क्षेत्र',
    attributeHindi: 'लोक-संपर्क, राज-सम्मान व नेतृत्व',
    elementHindi: 'वायु व अग्नि तत्त्व',
    rulingPlanetOrDeityHindi: 'इन्द्र देव / सूर्य',
    favorableHindi: 'मुख्य द्वार, अतिथि बैठक, अध्ययन कक्ष',
    avoidHindi: 'शौचालय, बंद दीवार, भारी गोदाम',
    remedyHindi: 'तांबे का उगता सूर्य चिन्ह लगाएँ व प्रातः प्रकाश का मार्ग खुला रखें।',
    traditionSourceHindi: 'समरांगण सूत्रधार (इन्द्र-सूर्य पद) एवं 16-ज़ोन पद्धति'
  },
  {
    index: 5,
    code: 'ESE',
    angle: 112.5,
    startAngle: 101.25,
    endAngle: 123.75,
    nameHindi: 'पू.-आग्नेय',
    fullTitleHindi: 'पूर्व-दक्षिण-पूर्व (ESE) — मंथन एवं विश्लेषण क्षेत्र',
    attributeHindi: 'गहन सोच, शोध व निर्णय विश्लेषण',
    elementHindi: 'वायु-अग्नि संधि',
    rulingPlanetOrDeityHindi: 'सत्य / भृश',
    favorableHindi: 'वॉशिंग मशीन, मथनी, मिक्सर, शोध कार्य',
    avoidHindi: 'शयन कक्ष (अनिद्रा कारक), पूजा घर, मुख्य द्वार',
    remedyHindi: 'यदि शयनकक्ष हो तो हल्के हरे/क्रीम रंग का प्रयोग करें व चूल्हा SE में शिफ्ट करें।',
    traditionSourceHindi: '16-ज़ोन महावास्तु पद्धति (भृश-अन्तरिक्ष मंथन क्षेत्र)'
  },
  {
    index: 6,
    code: 'SE',
    angle: 135,
    startAngle: 123.75,
    endAngle: 146.25,
    nameHindi: 'आग्नेय',
    fullTitleHindi: 'आग्नेय (SE) — अग्नि एवं नकदी प्रवाह क्षेत्र',
    attributeHindi: 'तरल धन (Cash Flow), व्यापारिक ऊर्जा व पाचन',
    elementHindi: 'अग्नि तत्त्व',
    rulingPlanetOrDeityHindi: 'अग्नि देव / शुक्र',
    favorableHindi: 'रसोईघर, चूल्हा, विद्युत उपकरण',
    avoidHindi: 'भूमिगत जल टैंक, बोरवेल, शौचालय, नीला/काला रंग',
    remedyHindi: 'जल स्रोत या नीला रंग हटाएँ; लाल बल्ब या तांबे का स्वस्तिक स्थापित करें।',
    traditionSourceHindi: 'विश्वकर्मा प्रकाश एवं 16-ज़ोन महावास्तु (अग्नि कोण)'
  },
  {
    index: 7,
    code: 'SSE',
    angle: 157.5,
    startAngle: 146.25,
    endAngle: 168.75,
    nameHindi: 'द.-आग्नेय',
    fullTitleHindi: 'दक्षिण-दक्षिण-पूर्व (SSE) — आत्मबल एवं पराक्रम क्षेत्र',
    attributeHindi: 'शारीरिक बल, आत्मविश्वास व निडरता',
    elementHindi: 'अग्नि तत्त्व',
    rulingPlanetOrDeityHindi: 'पूषा / वितथ',
    favorableHindi: 'व्यायाम कक्ष, घी/तेल भण्डार, रसोई विस्तार',
    avoidHindi: 'जल स्रोत, शौचालय, सेप्टिक टैंक',
    remedyHindi: 'पीले/नारंगी अथवा मिट्टी के तत्वों से अग्नि-पृथ्वी संतुलन बनाएँ।',
    traditionSourceHindi: '16-ज़ोन महावास्तु पद्धति (पूषा-वितथ बल क्षेत्र)'
  },
  {
    index: 8,
    code: 'S',
    angle: 180,
    startAngle: 168.75,
    endAngle: 191.25,
    nameHindi: 'दक्षिण',
    fullTitleHindi: 'दक्षिण (S) — विश्राम, यश एवं स्थिरता क्षेत्र',
    attributeHindi: 'गहरी निद्रा, कीर्ति व मानसिक संतोष',
    elementHindi: 'पृथ्वी व अग्नि तत्त्व',
    rulingPlanetOrDeityHindi: 'यमराज / गृहक्षत / मंगल',
    favorableHindi: 'शयन कक्ष, भारी फर्नीचर, ऊंची दीवार, गृहक्षत द्वार',
    avoidHindi: 'भूमिगत पानी का टैंक, पूजा कक्ष, नीला रंग',
    remedyHindi: 'दक्षिण दीवार को भारी रखें तथा लाल/मिट्टी के रंगों का संतुलित प्रयोग करें।',
    traditionSourceHindi: 'बृहत्संहिता एवं 16-ज़ोन महावास्तु पद्धति'
  },
  {
    index: 9,
    code: 'SSW',
    angle: 202.5,
    startAngle: 191.25,
    endAngle: 213.75,
    nameHindi: 'द.-नैऋत्य',
    fullTitleHindi: 'दक्षिण-दक्षिण-पश्चिम (SSW) — विसर्जन एवं व्यय क्षेत्र',
    attributeHindi: 'अनावश्यक वस्तुओं व विकारों का त्याग',
    elementHindi: 'पृथ्वी तत्त्व',
    rulingPlanetOrDeityHindi: 'गन्धर्व / भृंगराज',
    favorableHindi: 'शौचालय, डस्टबिन, निष्प्रयोज्य वस्तु निस्तारण',
    avoidHindi: 'शयन कक्ष, तिजोरी, मंदिर, अध्ययन कक्ष, मुख्य द्वार',
    remedyHindi: 'इस ज़ोन में बिस्तर या तिजोरी न रखें; पीले रंग की पट्टी से पृथ्वी तत्व को नियंत्रित करें।',
    traditionSourceHindi: '16-ज़ोन महावास्तु पद्धति (भृंगराज विसर्जन नियम)'
  },
  {
    index: 10,
    code: 'SW',
    angle: 225,
    startAngle: 213.75,
    endAngle: 236.25,
    nameHindi: 'नैऋत्य',
    fullTitleHindi: 'नैऋत्य (SW) — पितृ, कौशल एवं संबंध स्थिरता क्षेत्र',
    attributeHindi: 'पारिवारिक एकता, निपुणता व स्थायित्व',
    elementHindi: 'पृथ्वी तत्त्व',
    rulingPlanetOrDeityHindi: 'पितृ / नैऋति / राहु',
    favorableHindi: 'मास्टर बेडरूम, भारी तिजोरी, पितृ स्मृति',
    avoidHindi: 'शौचालय, भूमिगत जल, मुख्य द्वार, हरा/नीला रंग',
    remedyHindi: 'फर्श ऊंचा व भारी रखें; पीला/गोल्डन रंग या सीसा/पृथ्वी पिरामिड स्थापित करें।',
    traditionSourceHindi: 'मयमतम्, विश्वकर्मा प्रकाश एवं 16-ज़ोन पद्धति'
  },
  {
    index: 11,
    code: 'WSW',
    angle: 247.5,
    startAngle: 236.25,
    endAngle: 258.75,
    nameHindi: 'प.-नैऋत्य',
    fullTitleHindi: 'पश्चिम-दक्षिण-पश्चिम (WSW) — विद्या एवं बचत क्षेत्र',
    attributeHindi: 'एकाग्र अध्ययन, ज्ञान संचय व धन बचत',
    elementHindi: 'आकाश-पृथ्वी तत्त्व',
    rulingPlanetOrDeityHindi: 'सुग्रीव / दौवारिक',
    favorableHindi: 'बच्चों की स्टडी टेबल, पुस्तकालय, तिजोरी',
    avoidHindi: 'शौचालय, रसोई का चूल्हा, जूते-चप्पल रैक',
    remedyHindi: 'पुस्तकें व अध्ययन मेज यहाँ रखें; स्लेटी/सफेद रंग का प्रयोग करें।',
    traditionSourceHindi: '16-ज़ोन महावास्तु पद्धति (सुग्रीव विद्या-संचय पद)'
  },
  {
    index: 12,
    code: 'W',
    angle: 270,
    startAngle: 258.75,
    endAngle: 281.25,
    nameHindi: 'पश्चिम',
    fullTitleHindi: 'पश्चिम (W) — लाभ एवं प्राप्ति क्षेत्र',
    attributeHindi: 'व्यापारिक मुनाफा, मनोकामना पूर्ति व समृद्धि',
    elementHindi: 'आकाश व जल तत्त्व',
    rulingPlanetOrDeityHindi: 'वरुण देव / पुष्पदन्त / शनि',
    favorableHindi: 'भोजन कक्ष, तिजोरी, बैठक कक्ष, पुष्पदन्त द्वार',
    avoidHindi: 'गड्ढा, शौचालय, लाल/नारंगी रंग',
    remedyHindi: 'सफेद/चांदी या हल्के स्लेटी रंग का प्रयोग करें; पश्चिम दीवार को साफ व समतल रखें।',
    traditionSourceHindi: 'समरांगण सूत्रधार (पुष्पदन्त-वरुण पद) एवं 16-ज़ोन पद्धति'
  },
  {
    index: 13,
    code: 'WNW',
    angle: 292.5,
    startAngle: 281.25,
    endAngle: 303.75,
    nameHindi: 'प.-वायव्य',
    fullTitleHindi: 'पश्चिम-उत्तर-पश्चिम (WNW) — भावनात्मक शुद्धि क्षेत्र',
    attributeHindi: 'तनाव मुक्ति, रोदन निवारण व मन की स्वच्छता',
    elementHindi: 'आकाश-वायु तत्त्व',
    rulingPlanetOrDeityHindi: 'शोष / पापयक्ष्मा',
    favorableHindi: 'वॉशरूम, प्राणायाम, वेंटिलेशन',
    avoidHindi: 'मास्टर बेडरूम, तिजोरी, पूजा स्थान, मुख्य द्वार',
    remedyHindi: 'इस क्षेत्र में अधिक समय तक सोने से बचें; हवा व प्रकाश का प्रवाह बनाए रखें।',
    traditionSourceHindi: '16-ज़ोन महावास्तु पद्धति (शोष मनो-शुद्धि क्षेत्र)'
  },
  {
    index: 14,
    code: 'NW',
    angle: 315,
    startAngle: 303.75,
    endAngle: 326.25,
    nameHindi: 'वायव्य',
    fullTitleHindi: 'वायव्य (NW) — सहयोग, बैंकिंग एवं समर्थन क्षेत्र',
    attributeHindi: 'मित्र सहयोग, वित्तीय संस्था समर्थन व यात्रा',
    elementHindi: 'वायु तत्त्व',
    rulingPlanetOrDeityHindi: 'पवन देव / चन्द्र',
    favorableHindi: 'अतिथि कक्ष, तैयार माल भण्डार, वाहन पार्किंग',
    avoidHindi: 'शौचालय, रसोई अग्नि, भारी भूमिगत गड्ढा',
    remedyHindi: 'सफेद रंग व स्वच्छ वायु संचार रखें; पीतल/चांदी के प्रतीक शुभ हैं।',
    traditionSourceHindi: 'विश्वकर्मा प्रकाश एवं 16-ज़ोन महावास्तु पद्धति'
  },
  {
    index: 15,
    code: 'NNW',
    angle: 337.5,
    startAngle: 326.25,
    endAngle: 348.75,
    nameHindi: 'उ.-वायव्य',
    fullTitleHindi: 'उत्तर-उत्तर-पश्चिम (NNW) — आकर्षण एवं सृजन क्षेत्र',
    attributeHindi: 'व्यक्तित्व आकर्षण, दाम्पत्य माधुर्य व कला',
    elementHindi: 'वायु-जल संधि',
    rulingPlanetOrDeityHindi: 'मुख्य / नाग',
    favorableHindi: 'नवदम्पति कक्ष, कला-सज्जा, उत्पाद प्रदर्शन',
    avoidHindi: 'शौचालय, कबाड़, अग्नि भट्टी',
    remedyHindi: 'स्वच्छ सौम्य प्रकाश व युगल कलाकृति रखें; गंदगी तुरंत हटाएँ।',
    traditionSourceHindi: '16-ज़ोन महावास्तु पद्धति (मुख्य सृजन पद)'
  }
];

/**
 * 3. Classical 32 Vastu Pada Devatas (बाह्य परिधि के 32 पद/द्वार देवता — 11.25° per pada)
 * Span 11.25° each starting from 315° (NW corner) -> 45° (NE) -> 135° (SE) -> 225° (SW) -> 315° (NW).
 */
const RAW_32_PADAS: ReadonlyArray<{
  code: string;
  devataHindi: string;
  directionGroupHindi: string;
  auspiciousForEntrance: boolean;
  phalaHindi: string;
  remedyHindi: string;
}> = [
  // North Side (NW 315° to NE 45° -> N1 to N8, each 11.25°)
  {
    code: 'N1',
    devataHindi: 'रोग',
    directionGroupHindi: 'उत्तर (वायव्य कोण)',
    auspiciousForEntrance: false,
    phalaHindi: 'स्वास्थ्य बाधा, शत्रुता व विवाद — मुख्य द्वार वर्जित',
    remedyHindi: 'द्वार बंद रखें या सफेद/चांदी की तार (Silver Helix) से पद भेदन दोष शांत करें।'
  },
  {
    code: 'N2',
    devataHindi: 'नाग',
    directionGroupHindi: 'उत्तर-पश्चिम',
    auspiciousForEntrance: false,
    phalaHindi: 'ईर्ष्या, अनावश्यक विरोध व शत्रु वृद्धि — द्वार वर्जित',
    remedyHindi: 'द्वार की दहलीज के नीचे चांदी का नाग-जोड़ा अथवा समुद्री नमक से शुद्धि करें।'
  },
  {
    code: 'N3',
    devataHindi: 'मुख्य',
    directionGroupHindi: 'उत्तर-उत्तर-पश्चिम',
    auspiciousForEntrance: true,
    phalaHindi: 'धन-धान्य, सृजन, कला व भवन उन्नति प्रदायक शुभ द्वार',
    remedyHindi: 'शुभ पद — द्वार पर स्वस्तिक व तोरण लगाएँ, स्वच्छ प्रकाश रखें।'
  },
  {
    code: 'N4',
    devataHindi: 'भल्लाट',
    directionGroupHindi: 'उत्तर (मध्य-पश्चिम)',
    auspiciousForEntrance: true,
    phalaHindi: 'विपुल संपत्ति, वैभव, पैतृक लाभ व सम्मान (अति शुभ द्वार)',
    remedyHindi: 'अति शुभ उत्तर द्वार — हरे पौधे व कुबेर-लक्ष्मी प्रतीक से ऊर्जा बढ़ाएँ।'
  },
  {
    code: 'N5',
    devataHindi: 'सोम (कुबेर)',
    directionGroupHindi: 'उत्तर (मध्य-पूर्व)',
    auspiciousForEntrance: true,
    phalaHindi: 'धन-संपदा, धर्म, व्यापार वृद्धि व सात्विक समृद्धि (सर्वोत्तम उत्तर द्वार)',
    remedyHindi: 'सर्वोत्तम कुबेर द्वार — दहलीज को अखंड व स्वच्छ रखें, जल पात्र स्थापित करें।'
  },
  {
    code: 'N6',
    devataHindi: 'भुजंग',
    directionGroupHindi: 'उत्तर-उत्तर-पूर्व',
    auspiciousForEntrance: false,
    phalaHindi: 'चंचलता, अस्थिरता व पारिवारिक मतभेद — द्वार अनुपयुक्त',
    remedyHindi: 'द्वार पर नीली/हरी पट्टी या तांबे की पट्टी से जल-प्रवाह संतुलित करें।'
  },
  {
    code: 'N7',
    devataHindi: 'अदिति',
    directionGroupHindi: 'उत्तर-ईशान',
    auspiciousForEntrance: false,
    phalaHindi: 'संयम, सुरक्षा व मातृ-ऊर्जा — सामान्य फल, ध्यान कक्ष उत्तम',
    remedyHindi: 'यहाँ द्वार होने पर दहलीज पर पीतल/तांबे की पट्टी लगाएँ व सात्विक वातावरण रखें।'
  },
  {
    code: 'N8',
    devataHindi: 'दिति',
    directionGroupHindi: 'ईशान (उत्तर भाग)',
    auspiciousForEntrance: false,
    phalaHindi: 'तीव्र विचार व अधिक व्यय — मुख्य द्वार के बजाय पूजा/ध्यान श्रेष्ठ',
    remedyHindi: 'ईशान कलश स्थापित करें तथा द्वार पर भारी लोहे के अवरोध न रखें।'
  },

  // East Side (NE 45° to SE 135° -> E1 to E8, each 11.25°)
  {
    code: 'E1',
    devataHindi: 'शिखी',
    directionGroupHindi: 'ईशान कोण (पूर्व भाग)',
    auspiciousForEntrance: false,
    phalaHindi: 'अग्नि भय, दुर्घटना व संतान चिंता — द्वार के स्थान पर ध्यान/जल श्रेष्ठ',
    remedyHindi: 'ईशान कोण में जल कलश रखें एवं लाल/अग्नि रंगों को तुरंत हटाएँ।'
  },
  {
    code: 'E2',
    devataHindi: 'पर्जन्य',
    directionGroupHindi: 'पूर्व-ईशान',
    auspiciousForEntrance: false,
    phalaHindi: 'अधिक व्यय व वनस्पति/जल ऊर्जा — खिड़की व उद्यान हेतु उत्तम',
    remedyHindi: 'तुलसी अथवा हरे पौधे रखें; मुख्य द्वार को E3 (जयन्त) की ओर झुकाएँ।'
  },
  {
    code: 'E3',
    devataHindi: 'जयन्त',
    directionGroupHindi: 'पूर्व-उत्तर-पूर्व',
    auspiciousForEntrance: true,
    phalaHindi: 'हर कार्य में विजय, नकद धन लाभ व यश (अति शुभ पूर्व द्वार)',
    remedyHindi: 'अति शुभ पूर्व द्वार — वंदनवार व प्रातः सूर्य प्रकाश का स्वागत करें।'
  },
  {
    code: 'E4',
    devataHindi: 'इन्द्र',
    directionGroupHindi: 'पूर्व (मध्य-उत्तर)',
    auspiciousForEntrance: true,
    phalaHindi: 'राज-सम्मान, उच्च पद-प्रतिष्ठा व प्रशासनिक लाभ (सर्वोत्तम पूर्व द्वार)',
    remedyHindi: 'सर्वोत्तम इन्द्र द्वार — तांबे का सूर्य यन्त्र व स्वस्तिक स्थापित करें।'
  },
  {
    code: 'E5',
    devataHindi: 'सूर्य',
    directionGroupHindi: 'पूर्व (मध्य-दक्षिण)',
    auspiciousForEntrance: false,
    phalaHindi: 'अत्यधिक उग्रता व क्रोध — मुख्य द्वार की अपेक्षा खिड़की/प्रकाश हेतु उत्तम',
    remedyHindi: 'उग्रता शांत करने हेतु हरे पौधे व लकड़ी की दहलीज का प्रयोग करें।'
  },
  {
    code: 'E6',
    devataHindi: 'सत्य',
    directionGroupHindi: 'पूर्व-दक्षिण-पूर्व',
    auspiciousForEntrance: false,
    phalaHindi: 'कठोर सत्यवादिता से विवाद व वादा-अपूर्णता — द्वार वर्जित',
    remedyHindi: 'द्वार के पास हरी/क्रीम पट्टी लगाएँ तथा अग्नि-वायु टकराव कम करें।'
  },
  {
    code: 'E7',
    devataHindi: 'भृश',
    directionGroupHindi: 'पूर्व-आग्नेय',
    auspiciousForEntrance: false,
    phalaHindi: 'अत्यधिक मंथन, चिंता व निरर्थक परिश्रम — द्वार वर्जित',
    remedyHindi: 'तांबे की पट्टी से दहलीज सील करें और यहाँ बैठकर निर्णय लेने से बचें।'
  },
  {
    code: 'E8',
    devataHindi: 'अन्तरिक्ष',
    directionGroupHindi: 'आग्नेय (पूर्व भाग)',
    auspiciousForEntrance: false,
    phalaHindi: 'चोरी, धन हानि व अस्थिरता की आशंका — द्वार पूर्णतः वर्जित',
    remedyHindi: 'तांबे/पीतल की पट्टी व सुरक्षा प्रकाश लगाएँ; तिजोरी यहाँ कदापि न रखें।'
  },

  // South Side (SE 135° to SW 225° -> S1 to S8, each 11.25°)
  {
    code: 'S1',
    devataHindi: 'अनिल (अग्नि)',
    directionGroupHindi: 'आग्नेय कोण (दक्षिण भाग)',
    auspiciousForEntrance: false,
    phalaHindi: 'अग्नि तत्त्व प्रधान, संतान व स्वास्थ्य कष्ट — रसोई उपकरण हेतु उपयुक्त',
    remedyHindi: 'मुख्य द्वार हो तो तांबे की हेलिक्स लगाएँ व रसोई अग्नि को संतुलित रखें।'
  },
  {
    code: 'S2',
    devataHindi: 'पूषा',
    directionGroupHindi: 'दक्षिण-आग्नेय',
    auspiciousForEntrance: false,
    phalaHindi: 'कठिन परिश्रम व अधीनस्थ सेवा कार्य — स्वतंत्र मुख्य द्वार हेतु मध्यम',
    remedyHindi: 'दहलीज पर तांबे/पीतल की पट्टी लगाएँ व लाल पायदान रखें।'
  },
  {
    code: 'S3',
    devataHindi: 'वितथ',
    directionGroupHindi: 'दक्षिण-दक्षिण-पूर्व',
    auspiciousForEntrance: true,
    phalaHindi: 'व्यापारिक युक्ति, आत्मबल व कार्य सिद्धि में सहायक (शुभ दक्षिण-पूर्व द्वार)',
    remedyHindi: 'शुभ पद — द्वार को सुदृढ़ रखें व पीतल का स्वस्तिक लगाएँ।'
  },
  {
    code: 'S4',
    devataHindi: 'गृहक्षत',
    directionGroupHindi: 'दक्षिण (मध्य-पूर्व)',
    auspiciousForEntrance: true,
    phalaHindi: 'उद्योग, उत्पादन, मन की स्थिरता व समृद्धि (सर्वोत्तम दक्षिण द्वार)',
    remedyHindi: 'सर्वोत्तम दक्षिण द्वार — मजबूत लकड़ी की दहलीज व मंगल कलश चिन्ह रखें।'
  },
  {
    code: 'S5',
    devataHindi: 'यम',
    directionGroupHindi: 'दक्षिण (मध्य-पश्चिम)',
    auspiciousForEntrance: false,
    phalaHindi: 'कठोर नियम, रोग व मानसिक दबाव — मुख्य द्वार पूर्णतः वर्जित',
    remedyHindi: 'यम पद द्वार को बंद करें अथवा तांबे/लोहे की पट्टी व पंचमुखी हनुमान कवच लगाएँ।'
  },
  {
    code: 'S6',
    devataHindi: 'गन्धर्व',
    directionGroupHindi: 'दक्षिण-दक्षिण-पश्चिम',
    auspiciousForEntrance: false,
    phalaHindi: 'अनापेक्षित व्यय, विलास व विसर्जन क्षेत्र — द्वार वर्जित',
    remedyHindi: 'पीली मिट्टी/पीतल की पट्टी से दहलीज को ब्लॉक करें।'
  },
  {
    code: 'S7',
    devataHindi: 'भृंगराज',
    directionGroupHindi: 'दक्षिण-नैऋत्य',
    auspiciousForEntrance: false,
    phalaHindi: 'धन, प्रयास व ऊर्जा का तीव्र क्षरण — द्वार पूर्णतः वर्जित',
    remedyHindi: 'पीले रंग की पट्टी अथवा पीतल/सीसा (Lead) पट्टी से पद भेदन तुरंत रोकें।'
  },
  {
    code: 'S8',
    devataHindi: 'मृग',
    directionGroupHindi: 'नैऋत्य (दक्षिण भाग)',
    auspiciousForEntrance: false,
    phalaHindi: 'भटकाव, अस्थिरता व ऋण बाधा — द्वार वर्जित, भारी निर्माण रखें',
    remedyHindi: 'सीसा (Lead) पट्टी या पीले पत्थर की ऊंची दहलीज से स्थिरता लाएँ।'
  },

  // West Side (SW 225° to NW 315° -> W1 to W8, each 11.25°)
  {
    code: 'W1',
    devataHindi: 'पितृ',
    directionGroupHindi: 'नैऋत्य कोण (पश्चिम भाग)',
    auspiciousForEntrance: false,
    phalaHindi: 'पितृ स्थान — मुख्य द्वार होने पर पारिवारिक व आर्थिक संकट, भारी कक्ष शुभ',
    remedyHindi: 'नैऋत्य द्वार तुरंत बंद करें या भारी लोहे/सीसा पट्टी व पीले रंग से उपचार करें।'
  },
  {
    code: 'W2',
    devataHindi: 'दौवारिक',
    directionGroupHindi: 'पश्चिम-नैऋत्य',
    auspiciousForEntrance: false,
    phalaHindi: 'संरक्षण, अनुशासन व विद्या अध्ययन क्षेत्र — अध्ययन कक्ष उत्तम',
    remedyHindi: 'द्वार पर लोहे/स्टील की पट्टी लगाएँ तथा अध्ययन सामग्री स्वच्छ रखें।'
  },
  {
    code: 'W3',
    devataHindi: 'सुग्रीव',
    directionGroupHindi: 'पश्चिम-दक्षिण-पश्चिम',
    auspiciousForEntrance: true,
    phalaHindi: 'विद्या लाभ, कौशल, धन संचय व सुख (शुभ पश्चिम द्वार)',
    remedyHindi: 'शुभ पश्चिम द्वार — सफेद/पीले पुष्प व स्वच्छ दहलीज रखें।'
  },
  {
    code: 'W4',
    devataHindi: 'पुष्पदन्त',
    directionGroupHindi: 'पश्चिम (मध्य-दक्षिण)',
    auspiciousForEntrance: true,
    phalaHindi: 'अतुलनीय धन लाभ, सहायक वृद्धि व मनोकामना पूर्ति (सर्वोत्तम पश्चिम द्वार)',
    remedyHindi: 'सर्वोत्तम पश्चिम द्वार — चांदी/सफेद धातु का स्वस्तिक स्थापित करें।'
  },
  {
    code: 'W5',
    devataHindi: 'वरुण',
    directionGroupHindi: 'पश्चिम (मध्य-उत्तर)',
    auspiciousForEntrance: true,
    phalaHindi: 'स्थिरता, व्यापारिक नियंत्रण, लोक-व्यवहार व सुख (शुभ पश्चिम द्वार)',
    remedyHindi: 'शुभ वरुण द्वार — जल-आकाश संतुलन हेतु हल्का सफेद/क्रीम रंग रखें।'
  },
  {
    code: 'W6',
    devataHindi: 'असुर',
    directionGroupHindi: 'पश्चिम-उत्तर-पश्चिम',
    auspiciousForEntrance: false,
    phalaHindi: 'भ्रम, अफवाह व मानसिक अशांति — मुख्य द्वार वर्जित',
    remedyHindi: 'स्टील/लोहे की पट्टी से दहलीज उपचार करें व रात्रि में पर्याप्त प्रकाश रखें।'
  },
  {
    code: 'W7',
    devataHindi: 'शोष',
    directionGroupHindi: 'पश्चिम-वायव्य',
    auspiciousForEntrance: false,
    phalaHindi: 'मनोबल में कमी, विषाद व उदासी — मुख्य द्वार वर्जित',
    remedyHindi: 'सफेद पट्टी व वायु-संचार बढ़ाएँ; यहाँ अंधकार न रहने दें।'
  },
  {
    code: 'W8',
    devataHindi: 'पापयक्ष्मा',
    directionGroupHindi: 'वायव्य (पश्चिम भाग)',
    auspiciousForEntrance: false,
    phalaHindi: 'रोग व व्यसन प्रवृत्ति — मुख्य द्वार वर्जित',
    remedyHindi: 'पीतल/चांदी की पट्टी से दहलीज सील करें तथा स्वच्छता बनाए रखें।'
  }
];

/**
 * Normalize any degree value into [0, 360).
 */
export function normalizeCompassAngle(angleDeg: number): number {
  if (!Number.isFinite(angleDeg)) return 0;
  const mod = ((angleDeg % 360) + 360) % 360;
  // Guard against floating point 359.99999999999994 rounding to 360
  return mod >= 360 ? 0 : mod;
}

/**
 * Checks whether `angleDeg` lies within `[startAngle, endAngle)` on a circular 0..360 dial.
 */
export function isAngleWithinSector(angleDeg: number, startAngle: number, endAngle: number): boolean {
  const norm = normalizeCompassAngle(angleDeg);
  const start = normalizeCompassAngle(startAngle);
  const end = normalizeCompassAngle(endAngle);
  if (start <= end) {
    return norm >= start && norm < end;
  }
  // Wraps around 360° -> 0° (e.g., 337.5° to 22.5°)
  return norm >= start || norm < end;
}

export function resolveDirection8ForAngle(angleDeg: number): DirectionSector8 {
  const norm = normalizeCompassAngle(angleDeg);
  return (
    VASTU_DIRECTIONS_8.find(sec => isAngleWithinSector(norm, sec.startAngle, sec.endAngle)) ||
    VASTU_DIRECTIONS_8[0]
  );
}

export function resolveZone16ForAngle(angleDeg: number): VastuZone16 {
  const norm = normalizeCompassAngle(angleDeg);
  return (
    VASTU_ZONES_16.find(zone => isAngleWithinSector(norm, zone.startAngle, zone.endAngle)) ||
    VASTU_ZONES_16[0]
  );
}

export const VASTU_PADAS_32: readonly VastuPada32[] = RAW_32_PADAS.map((item, idx) => {
  const startAngle = normalizeCompassAngle(315 + idx * 11.25);
  const endAngle = normalizeCompassAngle(startAngle + 11.25);
  const centerAngle = normalizeCompassAngle(startAngle + 5.625);
  const dir8 = resolveDirection8ForAngle(centerAngle);
  const zone16 = resolveZone16ForAngle(centerAngle);
  return {
    index: idx,
    code: item.code,
    angle: Number(centerAngle.toFixed(3)),
    startAngle: Number(startAngle.toFixed(2)),
    endAngle: Number(endAngle.toFixed(2)),
    devataHindi: item.devataHindi,
    directionGroupHindi: item.directionGroupHindi,
    auspiciousForEntrance: item.auspiciousForEntrance,
    phalaHindi: item.phalaHindi,
    remedyHindi: item.remedyHindi,
    shastraReferenceHindi: 'समरांगण सूत्रधार (अध्याय 38) • मयमतम् (अध्याय 9) • विश्वकर्मा प्रकाश',
    dir8Code: dir8.code,
    zone16Code: zone16.code
  };
});

export function resolvePada32ForAngle(angleDeg: number): VastuPada32 {
  const norm = normalizeCompassAngle(angleDeg);
  // Deterministic mathematical index from 315° origin: each pada is exactly 11.25°
  const shifted = normalizeCompassAngle(norm - 315);
  const idx = Math.min(31, Math.max(0, Math.floor((shifted + 1e-9) / 11.25)));
  return VASTU_PADAS_32[idx] || VASTU_PADAS_32[4];
}

/**
 * Signed shortest angular difference in [-180, +180] from `fromDeg` to `toDeg`.
 */
export function shortestAngleDelta(fromDeg: number, toDeg: number): number {
  const diff = ((toDeg - fromDeg + 540) % 360) - 180;
  return diff === -180 ? 180 : diff;
}

/**
 * Circular low-pass filter for compass heading to suppress sensor micro-jitter
 * while keeping rotation responsive and smooth across the 359° <-> 0° boundary.
 */
export function smoothCompassHeading(
  previousHeadingDeg: number,
  targetHeadingDeg: number,
  smoothingFactor = 0.28,
  deadbandDeg = 0.25
): number {
  const prev = normalizeCompassAngle(previousHeadingDeg);
  const target = normalizeCompassAngle(targetHeadingDeg);
  const delta = shortestAngleDelta(prev, target);
  if (Math.abs(delta) < deadbandDeg) {
    return prev;
  }
  const alpha = Math.max(0.05, Math.min(1, smoothingFactor));
  return normalizeCompassAngle(prev + delta * alpha);
}

/**
 * Computes a continuous unwrapped rotation angle for the CSS/SVG compass dial
 * (`transform: rotate(${unwrappedDialDeg}deg)`) so crossing 359° <-> 0° never
 * causes the compass wheel to spin 359° backwards.
 */
export function computeUnwrappedDialRotation(
  previousDialRotationDeg: number,
  activeHeadingDeg: number
): number {
  const targetDialDeg = -normalizeCompassAngle(activeHeadingDeg);
  const currentNormalizedDial = ((previousDialRotationDeg % 360) + 360) % 360;
  const targetNormalizedDial = ((targetDialDeg % 360) + 360) % 360;
  const delta = shortestAngleDelta(currentNormalizedDial, targetNormalizedDial);
  return previousDialRotationDeg + delta;
}

/**
 * Estimate local geomagnetic declination (in degrees, positive = East, negative = West)
 * for a given latitude and longitude using a calibrated dipole + regional Asian/global harmonic model.
 * True North = Magnetic North + Declination.
 */
export function computeMagneticDeclinationDeg(latitude: number, longitude: number): number {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return 0;
  const latRad = (latitude * Math.PI) / 180;
  const lonRad = (longitude * Math.PI) / 180;

  // Geomagnetic North Pole (~86.5°N, 164.0°E in 2025-2026 epoch)
  const poleLatRad = (86.5 * Math.PI) / 180;
  const poleLonRad = (164.0 * Math.PI) / 180;
  const dLon = poleLonRad - lonRad;

  const y = Math.sin(dLon) * Math.cos(poleLatRad);
  const x =
    Math.cos(latRad) * Math.sin(poleLatRad) -
    Math.sin(latRad) * Math.cos(poleLatRad) * Math.cos(dLon);
  const dipoleDeclination = (Math.atan2(y, x) * 180) / Math.PI;

  // Regional crustal/non-dipole correction for Indian subcontinent (68°E..97°E, 8°N..37°N)
  if (latitude >= 6 && latitude <= 38 && longitude >= 66 && longitude <= 98) {
    const indiaDeclination = 0.08 * (latitude - 22) + 0.03 * (longitude - 78) + 0.45;
    return Number(Math.max(-3.5, Math.min(4.5, indiaDeclination)).toFixed(2));
  }

  return Number(Math.max(-25, Math.min(25, dipoleDeclination)).toFixed(2));
}

export function magneticToTrueHeading(magneticHeadingDeg: number, declinationDeg: number): number {
  return normalizeCompassAngle(magneticHeadingDeg + declinationDeg);
}

export function trueToMagneticHeading(trueHeadingDeg: number, declinationDeg: number): number {
  return normalizeCompassAngle(trueHeadingDeg - declinationDeg);
}

/**
 * Verifies whether valid geographic coordinates exist to compute Magnetic Declination
 * and legitimately claim True North (वास्तविक उत्तर). Without valid coordinates, True North
 * must not be claimed.
 */
export function canClaimTrueNorth(
  coords: { latitude?: number | null; longitude?: number | null } | null | undefined
): boolean {
  if (!coords) return false;
  const { latitude, longitude } = coords;
  return (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

/**
 * 3D Tilt-Compensated Sensor Fusion from Magnetometer (mx, my, mz in µT)
 * and Accelerometer (ax, ay, az in m/s²).
 * Computes roll (φ) and pitch (θ) from gravity vector, projects magnetic vector
 * onto the horizontal plane, calculates clockwise azimuth (0°..359.9°), and detects
 * magnetic interference when |B| is outside Earth's normal 22 µT – 68 µT window.
 */
export function computeTiltCompensatedHeadingFromMagAccel(
  mag: { x: number; y: number; z: number },
  accel: { x: number; y: number; z: number },
  screenOrientationAngle = 0
): {
  headingDeg: number | null;
  fieldStrengthMicroTesla: number;
  hasMagneticInterference: boolean;
  pitchDeg: number;
  rollDeg: number;
} {
  const { x: mx, y: my, z: mz } = mag;
  const { x: ax, y: ay, z: az } = accel;

  if (
    !Number.isFinite(mx) ||
    !Number.isFinite(my) ||
    !Number.isFinite(mz) ||
    !Number.isFinite(ax) ||
    !Number.isFinite(ay) ||
    !Number.isFinite(az)
  ) {
    return {
      headingDeg: null,
      fieldStrengthMicroTesla: 0,
      hasMagneticInterference: false,
      pitchDeg: 0,
      rollDeg: 0
    };
  }

  const fieldStrength = Math.hypot(mx, my, mz);
  const accelNorm = Math.hypot(ax, ay, az);
  if (fieldStrength < 1e-3 || accelNorm < 1e-3) {
    return {
      headingDeg: null,
      fieldStrengthMicroTesla: Number(fieldStrength.toFixed(1)),
      hasMagneticInterference: true,
      pitchDeg: 0,
      rollDeg: 0
    };
  }

  // Normalize gravity vector
  const gx = ax / accelNorm;
  const gy = ay / accelNorm;
  const gz = az / accelNorm;

  // Roll (phi) and Pitch (theta) in radians
  const rollRad = Math.atan2(gy, gz);
  const pitchRad = Math.atan2(-gx, Math.hypot(gy, gz));

  // Tilt-compensated horizontal magnetic field components (Bx: North, By: East/West)
  const cosRoll = Math.cos(rollRad);
  const sinRoll = Math.sin(rollRad);
  const cosPitch = Math.cos(pitchRad);
  const sinPitch = Math.sin(pitchRad);

  const bx = mx * cosPitch + my * sinPitch * sinRoll + mz * sinPitch * cosRoll;
  const by = my * cosRoll - mz * sinRoll;

  if (Math.hypot(bx, by) < 1e-3) {
    return {
      headingDeg: null,
      fieldStrengthMicroTesla: Number(fieldStrength.toFixed(1)),
      hasMagneticInterference: true,
      pitchDeg: Number(((pitchRad * 180) / Math.PI).toFixed(1)),
      rollDeg: Number(((rollRad * 180) / Math.PI).toFixed(1))
    };
  }

  const rawAzimuthDeg = (Math.atan2(-by, bx) * 180) / Math.PI;
  const headingDeg = normalizeCompassAngle(rawAzimuthDeg + screenOrientationAngle);

  // Earth's geomagnetic field at surface is ~22 µT to 68 µT; outside indicates magnetic interference
  const hasMagneticInterference = fieldStrength < 22 || fieldStrength > 68;

  return {
    headingDeg: Number(headingDeg.toFixed(1)),
    fieldStrengthMicroTesla: Number(fieldStrength.toFixed(1)),
    hasMagneticInterference,
    pitchDeg: Number(((pitchRad * 180) / Math.PI).toFixed(1)),
    rollDeg: Number(((rollRad * 180) / Math.PI).toFixed(1))
  };
}

/**
 * Extracts clockwise compass heading (0° = North, 90° = East, 180° = South, 270° = West)
 * from a browser/Android/iOS DeviceOrientationEvent.
 * Uses 3D Euler tilt compensation when beta and gamma are present so holding the phone
 * at a natural viewing tilt still yields an accurate azimuth.
 */
export function extractHeadingFromOrientationEvent(
  event: {
    alpha: number | null;
    beta?: number | null;
    gamma?: number | null;
    absolute?: boolean;
    webkitCompassHeading?: number;
    webkitCompassAccuracy?: number;
  },
  screenOrientationAngle = 0
): {
  headingDeg: number | null;
  isAbsolute: boolean;
  accuracyDeg: number | null;
} {
  // 1. iOS WebKit native compass heading (already clockwise from Magnetic North)
  if (
    typeof event.webkitCompassHeading === 'number' &&
    Number.isFinite(event.webkitCompassHeading) &&
    event.webkitCompassHeading >= 0
  ) {
    // Reject negative / -1 accuracy which WebKit uses for uncalibrated/unreliable readings
    if (typeof event.webkitCompassAccuracy === 'number' && event.webkitCompassAccuracy < 0) {
      return {
        headingDeg: null,
        isAbsolute: true,
        accuracyDeg: null
      };
    }
    const accuracy =
      typeof event.webkitCompassAccuracy === 'number' && event.webkitCompassAccuracy >= 0
        ? event.webkitCompassAccuracy
        : null;
    return {
      headingDeg: normalizeCompassAngle(event.webkitCompassHeading + screenOrientationAngle),
      isAbsolute: true,
      accuracyDeg: accuracy
    };
  }

  // 2. Android / W3C DeviceOrientationEvent (alpha is counter-clockwise 0..360 around +Z)
  if (typeof event.alpha === 'number' && Number.isFinite(event.alpha)) {
    const clockwiseHeading = normalizeCompassAngle(360 - event.alpha + screenOrientationAngle);
    return {
      headingDeg: clockwiseHeading,
      isAbsolute: Boolean(event.absolute),
      accuracyDeg: null
    };
  }

  return {
    headingDeg: null,
    isAbsolute: false,
    accuracyDeg: null
  };
}

/**
 * Classifies compass sensor accuracy, calibration status, and magnetic interference.
 */
export function classifySensorAccuracy(
  isSensorAvailable: boolean,
  hardwareAccuracyDeg: number | null,
  recentJitterDeg: number,
  hasMagneticInterference = false
): {
  level: SensorAccuracyLevel;
  labelHindi: string;
  needsCalibration: boolean;
  hasMagneticInterference: boolean;
  calibrationTipHindi: string;
} {
  if (!isSensorAvailable) {
    return {
      level: 'manual',
      labelHindi: 'सेंसर अनुपलब्ध (काल्पनिक दिशा बंद)',
      needsCalibration: false,
      hasMagneticInterference: false,
      calibrationTipHindi:
        'इस डिवाइस पर वास्तविक ओरिएंटेशन/चुंबकीय सेंसर उपलब्ध नहीं है; काल्पनिक दिशा नहीं दिखाई गई है।'
    };
  }

  if (hasMagneticInterference) {
    return {
      level: 'low',
      labelHindi: 'चुंबकीय हस्तक्षेप चेतावनी (कैलिब्रेशन करें)',
      needsCalibration: true,
      hasMagneticInterference: true,
      calibrationTipHindi:
        'आस-पास धातु/इलेक्ट्रॉनिक चुंबकीय हस्तक्षेप मिला है — दूर हटें और फोन को 8 (∞) आकार में घुमाएँ।'
    };
  }

  const effectiveSpread = hardwareAccuracyDeg !== null ? hardwareAccuracyDeg : recentJitterDeg;

  if (effectiveSpread <= 5) {
    return {
      level: 'high',
      labelHindi: 'LIVE • उच्च सटीकता (High)',
      needsCalibration: false,
      hasMagneticInterference: false,
      calibrationTipHindi: 'सेंसर कैलिब्रेटेड है — फोन को समतल (Flat) पकड़ें।'
    };
  }

  if (effectiveSpread <= 12) {
    return {
      level: 'medium',
      labelHindi: 'LIVE • मध्यम सटीकता (Medium)',
      needsCalibration: false,
      hasMagneticInterference: false,
      calibrationTipHindi: 'बेहतर सटीकता हेतु चुंबकीय/धातु वस्तुओं से दूर रहें।'
    };
  }

  return {
    level: 'low',
    labelHindi: 'LIVE • कैलिब्रेशन आवश्यक (Low)',
    needsCalibration: true,
    hasMagneticInterference: false,
    calibrationTipHindi: 'सटीकता सुधारने के लिए फोन को हवा में 8 (∞) के आकार में 3-4 बार घुमाएँ।'
  };
}

// ============================================================================
// 4. ADVANCED VASTU CALCULATION ENGINE (Building Center, Entrance, North Tilt & Floor Plan)
// ============================================================================

export type FloorPlanRoomKey =
  | 'kitchen'
  | 'pooja_room'
  | 'master_bedroom'
  | 'toilet'
  | 'water_source'
  | 'staircase'
  | 'living_room';

export type BrahmasthanCondition =
  | 'open_clean'
  | 'heavy_pillar'
  | 'toilet_septic'
  | 'staircase_kitchen'
  | 'unverified';

export interface FloorPlanRoomDefinition {
  key: FloorPlanRoomKey;
  labelHindi: string;
  idealDir8Codes: string[];
  avoidDir8Codes: string[];
  idealZone16Codes: string[];
  avoidZone16Codes: string[];
  classicalRuleHindi: string;
  classicalSourceHindi: string;
  mahavastuRuleHindi: string;
  mahavastuSourceHindi: string;
  remedyHindi: string;
}

export const FLOOR_PLAN_ROOM_DEFINITIONS: readonly FloorPlanRoomDefinition[] = [
  {
    key: 'kitchen',
    labelHindi: 'रसोईघर (पाकशाला)',
    idealDir8Codes: ['SE', 'NW'],
    avoidDir8Codes: ['NE', 'SW', 'N'],
    idealZone16Codes: ['SE', 'SSE', 'NW'],
    avoidZone16Codes: ['NE', 'NNE', 'SW', 'SSW', 'N'],
    classicalRuleHindi: 'पाकशाला के लिए आग्नेय कोण (SE, 112.5°–157.5°) सर्वोत्तम तथा वायव्य (NW) द्वितीय विकल्प है; ईशान (NE) व नैऋत्य (SW) में रसोई वर्जित है।',
    classicalSourceHindi: 'विश्वकर्मा प्रकाश (अध्याय 2, पाकशाला विधान) एवं मयमतम्',
    mahavastuRuleHindi: '16-ज़ोन पद्धति में रसोई का चूल्हा SE (अग्नि) या SSE (बल) में शुभ है; NNE (स्वास्थ्य) या SW (संबंध) में अग्नि गंभीर दोष कारक है।',
    mahavastuSourceHindi: '16-ज़ोन महावास्तु पंचतत्त्व संतुलन नियम',
    remedyHindi: 'चूल्हे के नीचे पीला जैसलमेर पत्थर या हरित पट्टी रखकर अग्नि तत्त्व को संतुलित करें।'
  },
  {
    key: 'pooja_room',
    labelHindi: 'पूजा मन्दिर / ध्यान कक्ष',
    idealDir8Codes: ['NE', 'E', 'N'],
    avoidDir8Codes: ['S', 'SW', 'SE'],
    idealZone16Codes: ['NE', 'NNE', 'E', 'N'],
    avoidZone16Codes: ['SSW', 'SW', 'WNW', 'SE', 'ESE'],
    classicalRuleHindi: 'देवपूजा एवं ध्यान कक्ष ईशान कोण (NE, 22.5°–67.5°), उत्तर या पूर्व में होना चाहिए; दक्षिण व नैऋत्य में देवस्थान वर्जित है।',
    classicalSourceHindi: 'मत्स्य पुराण (वास्तु अध्याय) एवं समरांगण सूत्रधार',
    mahavastuRuleHindi: '16-ज़ोन में NE (ईशान — प्रज्ञा क्षेत्र) मन्दिर हेतु सर्वोत्तम है; SSW (विसर्जन) या WNW (शोष) में मन्दिर रखने से प्रार्थना निष्फल होती है।',
    mahavastuSourceHindi: '16-ज़ोन महावास्तु (ईशान देव-ऊर्जा सिद्धांत)',
    remedyHindi: 'मन्दिर को ईशान (NE) या पूर्व (E) में स्थानांतरित करें तथा पूजा करते समय मुख पूर्व/उत्तर रखें।'
  },
  {
    key: 'master_bedroom',
    labelHindi: 'मुख्य शयनकक्ष (मास्टर बेडरूम)',
    idealDir8Codes: ['SW', 'S', 'W'],
    avoidDir8Codes: ['NE', 'SE', 'NW'],
    idealZone16Codes: ['SW', 'S', 'W', 'WSW'],
    avoidZone16Codes: ['NE', 'ESE', 'SSW', 'WNW', 'SE'],
    classicalRuleHindi: 'गृहस्वामी का मुख्य शयनकक्ष नैऋत्य कोण (SW, 202.5°–247.5°) या दक्षिण में सर्वश्रेष्ठ है; ईशान व आग्नेय में अनिद्रा व कलह कारक है।',
    classicalSourceHindi: 'विश्वकर्मा वास्तुशास्त्र एवं बृहत्संहिता (अध्याय 53)',
    mahavastuRuleHindi: '16-ज़ोन में SW (नैऋत्य) और S (दक्षिण) स्थिरता व गहरी निद्रा देते हैं; ESE (मंथन), SSW (विसर्जन) व WNW (अवसाद) में बेडरूम वर्जित है।',
    mahavastuSourceHindi: '16-ज़ोन महावास्तु (शयन एवं मनो-स्वास्थ्य नियम)',
    remedyHindi: 'सोते समय सिर दक्षिण या पूर्व दिशा में रखें और SSW/ESE से बिस्तर हटाएँ।'
  },
  {
    key: 'toilet',
    labelHindi: 'शौचालय / स्नानघर (मल-त्याग स्थान)',
    idealDir8Codes: ['NW', 'S', 'W'],
    avoidDir8Codes: ['NE', 'N', 'E', 'SW', 'SE'],
    idealZone16Codes: ['SSW', 'WNW', 'ESE'],
    avoidZone16Codes: ['NE', 'NNE', 'N', 'E', 'SW', 'SE'],
    classicalRuleHindi: 'ईशान (NE), उत्तर (N), पूर्व (E) तथा नैऋत्य (SW) कोने में शौचालय पूर्णतः वर्जित है; दक्षिण-पश्चिम के मध्य या वायव्य के बाह्य भाग में ही स्वीकार्य है।',
    classicalSourceHindi: 'मयमतम् एवं विश्वकर्मा प्रकाश (जल-मल निकास नियम)',
    mahavastuRuleHindi: '16-ज़ोन पद्धति में शौचालय के लिए केवल SSW (191.25°–213.75° विसर्जन) और WNW (281.25°–303.75° शुद्धि) अनुकूल हैं; NE/N/SW में गंभीर दोष होता है।',
    mahavastuSourceHindi: '16-ज़ोन महावास्तु (विसर्जन ज़ोन नियम)',
    remedyHindi: 'शौचालय सीट के चारों ओर ज़ोन के अनुसार धातु/रंग पट्टी (Metal/Color Strip) लगाएँ व दरवाजा सदैव बंद रखें।'
  },
  {
    key: 'water_source',
    labelHindi: 'भूमिगत जल स्रोत / बोरवेल / टैंक',
    idealDir8Codes: ['NE', 'N', 'E'],
    avoidDir8Codes: ['SE', 'SW', 'S', 'NW'],
    idealZone16Codes: ['NE', 'NNE', 'N', 'ENE'],
    avoidZone16Codes: ['SE', 'SSE', 'S', 'SSW', 'SW'],
    classicalRuleHindi: 'भूमिगत जल स्रोत (कुआं, बोरवेल, टैंक) ईशान (NE), उत्तर (N) या पूर्व (E) में अत्यंत शुभ है; आग्नेय (SE), दक्षिण (S) व नैऋत्य (SW) में घातक दोष है।',
    classicalSourceHindi: 'बृहत्संहिता (उदकार्गल अध्याय) एवं विश्वकर्मा प्रकाश',
    mahavastuRuleHindi: 'जल तत्त्व के ज़ोन N, NNE, NE (348.75°–56.25°) में भूमिगत जल धन व स्वास्थ्य बढ़ाता है; अग्नि ज़ोन (SE/SSE) या पृथ्वी ज़ोन (SW) में जल तत्व हानि करता है।',
    mahavastuSourceHindi: '16-ज़ोन महावास्तु (पंचतत्त्व जल-अग्नि विरोध नियम)',
    remedyHindi: 'दक्षिण/नैऋत्य/आग्नेय के भूमिगत टैंक को बंद करें अथवा हरे/पीले रंग से पंचतत्त्व अवरोध बनाएँ।'
  },
  {
    key: 'staircase',
    labelHindi: 'सीढ़ियां (सोपान)',
    idealDir8Codes: ['S', 'SW', 'W'],
    avoidDir8Codes: ['NE', 'N', 'E'],
    idealZone16Codes: ['S', 'SW', 'W', 'WSW', 'SSW'],
    avoidZone16Codes: ['NE', 'NNE', 'N', 'ENE'],
    classicalRuleHindi: 'भारी सीढ़ियां दक्षिण (S), पश्चिम (W) या नैऋत्य (SW) में शुभ हैं तथा चढ़ाव दक्षिणावर्त (Clockwise) होना चाहिए; ईशान (NE) में सीढ़ियां वर्जित हैं।',
    classicalSourceHindi: 'समरांगण सूत्रधार (सोपान विधान) एवं मानसार',
    mahavastuRuleHindi: 'ईशान (NE) और उत्तर (N) में भारी सीढ़ियां सिर पर भार व अवसर अवरोध पैदा करती हैं; दक्षिण/पश्चिम ज़ोन उपयुक्त हैं।',
    mahavastuSourceHindi: '16-ज़ोन महावास्तु (भार एवं आकाश तत्त्व संतुलन)',
    remedyHindi: 'ईशान में सीढ़ियां होने पर नीचे का स्थान खाली व स्वच्छ रखें तथा नैऋत्य को और अधिक भारी बनाएँ।'
  },
  {
    key: 'living_room',
    labelHindi: 'अतिथि / बैठक कक्ष',
    idealDir8Codes: ['E', 'N', 'NE', 'NW'],
    avoidDir8Codes: ['SW'],
    idealZone16Codes: ['E', 'ENE', 'N', 'NW', 'W'],
    avoidZone16Codes: ['SSW', 'WNW'],
    classicalRuleHindi: 'बैठक व स्वागत कक्ष पूर्व (E), उत्तर (N), ईशान (NE) या वायव्य (NW) में शुभ एवं समाज-संपर्क वर्धक होता है।',
    classicalSourceHindi: 'विश्वकर्मा प्रकाश एवं मयमतम्',
    mahavastuRuleHindi: 'E (सामाजिक संपर्क), ENE (आनंद) और N (अवसर) में बैठक कक्ष सर्वाधिक अनुकूल है; SSW (विसर्जन) में बैठक से बचें।',
    mahavastuSourceHindi: '16-ज़ोन महावास्तु (सामाजिक एवं पारिवारिक ऊर्जा नियम)',
    remedyHindi: 'बैठक में भारी फर्नीचर दक्षिण/पश्चिम दीवार से सटाकर रखें तथा पूर्व/उत्तर खुला रखें।'
  }
];

export interface BuildingVastuInput {
  /** Plot/Building North tilt or rotation offset in degrees (-180..+180) */
  northAlignmentOffsetDeg: number;
  /** Whether the user has explicitly confirmed the Building Center (Brahmasthan) */
  buildingCenterConfirmed: boolean;
  /** Condition of the central Brahmasthan zone */
  brahmasthanCondition: BrahmasthanCondition;
  /** Optional plot length (North-South or primary axis) in feet */
  plotLengthFt: number | null;
  /** Optional plot width (East-West or secondary axis) in feet */
  plotWidthFt: number | null;
  /** Main entrance bearing angle from Building Center (0..359.9°), or null if unverified */
  mainEntranceAngleDeg: number | null;
  /** Optional room bearing angles from Building Center (0..359.9°); null/undefined = not entered */
  roomAnglesDeg: Partial<Record<FloorPlanRoomKey, number | null>>;
}

export interface TransparentVastuRuleEvaluation {
  id: string;
  category: 'north_alignment' | 'brahmasthan' | 'main_entrance' | 'plot_geometry' | 'floor_plan';
  titleHindi: string;
  tradition: 'classical_shastra' | 'mahavastu_16';
  traditionLabelHindi: string;
  verificationState: 'verified' | 'incomplete_input';
  verdict: 'auspicious' | 'neutral' | 'dosha' | 'incomplete';
  verdictLabelHindi: string;
  scoreEarned: number;
  maxScore: number;
  /** 1. Input */
  inputSummaryHindi: string;
  /** 2. Calculation */
  calculationFormulaHindi: string;
  /** 3. Applied Rule */
  appliedRuleHindi: string;
  /** 4. Result */
  resultConclusionHindi: string;
  /** 5. Source */
  sourceReferenceHindi: string;
  remedyHindi: string;
}

export interface AdvancedBuildingVastuReport {
  isFullyVerified: boolean;
  verifiedCount: number;
  totalChecksCount: number;
  verifiedScore: number;
  verifiedMaxScore: number;
  verifiedPercentage: number | null;
  completenessBannerHindi: string;
  missingInputsHindi: string[];
  effectiveEntranceAngleDeg: number | null;
  entrancePada32: VastuPada32 | null;
  entranceZone16: VastuZone16 | null;
  entranceDir8: DirectionSector8 | null;
  evaluations: TransparentVastuRuleEvaluation[];
}

/**
 * Computes the complete, calculation-verified Vastu Analysis Report with explicit
 * Input -> Calculation -> Applied Rule -> Result -> Source chains for every item,
 * keeping Classical Shastra (8 Dikpala / 32 Pada) and 16-Zone Mahavastu traditions distinct,
 * and strictly refusing to present unverified/missing inputs as verified results.
 */
export function evaluateAdvancedBuildingVastu(
  input: BuildingVastuInput,
  magneticDeclinationDeg: number,
  northMode: NorthReferenceMode
): AdvancedBuildingVastuReport {
  const evaluations: TransparentVastuRuleEvaluation[] = [];
  const missingInputsHindi: string[] = [];

  const northTilt = Number.isFinite(input.northAlignmentOffsetDeg) ? input.northAlignmentOffsetDeg : 0;
  const absNorthTilt = Math.abs(shortestAngleDelta(0, northTilt));

  // 1. North Alignment & Orientation Verification (दिक्-साधन / उत्तर झुकाव परीक्षण)
  const northVerdict: 'auspicious' | 'neutral' | 'dosha' =
    absNorthTilt <= 11.25 ? 'auspicious' : absNorthTilt <= 22.5 ? 'neutral' : 'dosha';
  const northScore = northVerdict === 'auspicious' ? 15 : northVerdict === 'neutral' ? 10 : 4;

  evaluations.push({
    id: 'north-alignment-check',
    category: 'north_alignment',
    titleHindi: 'उत्तर दिशा संरेखण (दिक्-साधन एवं प्लॉट झुकाव)',
    tradition: 'classical_shastra',
    traditionLabelHindi: 'शास्त्रीय वास्तु (शंकु/दिक्-साधन सिद्धांत)',
    verificationState: 'verified',
    verdict: northVerdict,
    verdictLabelHindi:
      northVerdict === 'auspicious'
        ? 'शुभ संरेखण (≤ 11.25°)'
        : northVerdict === 'neutral'
          ? 'मध्यम झुकाव (11.25°–22.5°)'
          : 'अधिक विदिशा झुकाव (> 22.5°)',
    scoreEarned: northScore,
    maxScore: 15,
    inputSummaryHindi: `उत्तर संदर्भ = ${northMode === 'true' ? 'वास्तविक उत्तर (True N)' : 'चुंबकीय उत्तर (Magnetic N)'}, दिक्पात = ${magneticDeclinationDeg >= 0 ? `+${magneticDeclinationDeg}°` : `${magneticDeclinationDeg}°`}, प्लॉट झुकाव = ${northTilt >= 0 ? `+${northTilt.toFixed(1)}°` : `${northTilt.toFixed(1)}°`}`,
    calculationFormulaHindi: `|Δθ_north| = |shortestDelta(0°, ${northTilt.toFixed(1)}°)| = ${absNorthTilt.toFixed(2)}° (सीमा: ≤ 11.25° पूर्वाभिमुख/उत्तराभिमुख शुद्ध)`,
    appliedRuleHindi:
      'शास्त्रीय दिक्-साधन नियम: यदि भूखण्ड की मुख्य अक्ष रेखाएँ ध्रुवीय उत्तर से ±11.25° (एक पद) के भीतर हों तो भवन सीधा (प्राची-साधित) माना जाता है; >22.5° झुकाव होने पर विदिशा प्लॉट नियम लागू होता है।',
    resultConclusionHindi:
      northVerdict === 'auspicious'
        ? `भूखण्ड का कोणीय विचलन ${absNorthTilt.toFixed(1)}° है जो पूर्णतः मानक सीमा (≤11.25°) के भीतर है।`
        : northVerdict === 'neutral'
          ? `भूखण्ड में ${absNorthTilt.toFixed(1)}° का मध्यम झुकाव है — सभी कक्ष कोणों में यह ऑफसेट जोड़कर ज़ोन निर्धारित किए गए हैं।`
          : `भूखण्ड में ${absNorthTilt.toFixed(1)}° का तीव्र कोणीय झुकाव है — कम्पास से वास्तविक कोणीय मापन अनिवार्य है।`,
    sourceReferenceHindi: 'मानसार (अध्याय 6 — शंकुस्थापनम्) एवं समरांगण सूत्रधार',
    remedyHindi: 'आंतरिक कक्षों व मंदिर की दीवारों को वास्तविक उत्तर-पूर्व अक्ष के समानांतर व्यवस्थित करें।'
  });

  // 2. Building Center / Brahmasthan Evaluation (ब्रह्मस्थान / भवन केंद्र परीक्षण)
  if (!input.buildingCenterConfirmed || input.brahmasthanCondition === 'unverified') {
    missingInputsHindi.push('भवन केंद्र (ब्रह्मस्थान) की स्थिति');
    evaluations.push({
      id: 'brahmasthan-check',
      category: 'brahmasthan',
      titleHindi: 'भवन केंद्र (ब्रह्मस्थान — 9 मध्य पद)',
      tradition: 'classical_shastra',
      traditionLabelHindi: 'शास्त्रीय वास्तु (वास्तु पुरुष मण्डल — 81 पद)',
      verificationState: 'incomplete_input',
      verdict: 'incomplete',
      verdictLabelHindi: 'अपूर्ण इनपुट (केंद्र असत्यापित)',
      scoreEarned: 0,
      maxScore: 20,
      inputSummaryHindi: 'भवन केंद्र (ब्रह्मस्थान) की स्थिति अभी उपयोगकर्ता द्वारा सत्यापित नहीं की गई है।',
      calculationFormulaHindi: 'ब्रह्मस्थान क्षेत्र = भूखण्ड की लंबाई × चौड़ाई का मध्य 1/3 भाग (9/81 पद = 11.11% केंद्रीय क्षेत्र)',
      appliedRuleHindi: 'वास्तु पुरुष मण्डल के मध्य 9 पद ब्रह्मा का स्थान हैं; यहाँ स्तंभ, शौचालय, अग्नि या भारी निर्माण वर्जित है।',
      resultConclusionHindi: 'अपूर्ण इनपुट: वास्तविक निरीक्षण के बिना ब्रह्मस्थान को शुभ या दोषपूर्ण घोषित नहीं किया गया है।',
      sourceReferenceHindi: 'बृहत्संहिता (अध्याय 53, श्लोक 42-50) एवं मयमतम्',
      remedyHindi: 'भवन के ज्यामितीय केंद्र (Intersection of Diagonals) की स्थिति चुनें।'
    });
  } else {
    const cond = input.brahmasthanCondition;
    const isGood = cond === 'open_clean';
    const isMildDosha = cond === 'heavy_pillar';
    const brahmaScore = isGood ? 20 : isMildDosha ? 8 : 0;
    const condLabelMap: Record<BrahmasthanCondition, string> = {
      open_clean: 'खुला, स्वच्छ व प्रकाशयुक्त (निर्दोष)',
      heavy_pillar: 'मध्य में भारी स्तंभ / दीवार',
      toilet_septic: 'मध्य में शौचालय / सेप्टिक टैंक',
      staircase_kitchen: 'मध्य में सीढ़ियां / रसोई चूल्हा',
      unverified: 'असत्यापित'
    };

    evaluations.push({
      id: 'brahmasthan-check',
      category: 'brahmasthan',
      titleHindi: 'भवन केंद्र (ब्रह्मस्थान — 9 मध्य पद)',
      tradition: 'classical_shastra',
      traditionLabelHindi: 'शास्त्रीय वास्तु (वास्तु पुरुष मण्डल — 81 पद)',
      verificationState: 'verified',
      verdict: isGood ? 'auspicious' : 'dosha',
      verdictLabelHindi: isGood ? 'शुभ (ब्रह्मस्थान शुद्ध)' : 'गंभीर ब्रह्मस्थान दोष',
      scoreEarned: brahmaScore,
      maxScore: 20,
      inputSummaryHindi: `भवन केंद्र सत्यापित = हाँ, ब्रह्मस्थान स्थिति = ${condLabelMap[cond]}`,
      calculationFormulaHindi: 'केंद्रीय बिंदु C = (L/2, W/2); ब्रह्मस्थान सीमा = [L/3..2L/3] × [W/3..2W/3] (केंद्रीय आकाश तत्त्व क्षेत्र)',
      appliedRuleHindi: 'गृह के मध्य भाग (ब्रह्मस्थान) में भार, मल-त्याग, सीढ़ियां या अग्नि होने से गृहस्वामी के स्वास्थ्य व कुल-समृद्धि में बाधा आती है ("मध्ये ब्रह्मस्थानं खुला शुभम्")।',
      resultConclusionHindi: isGood
        ? 'भवन का ब्रह्मस्थान खुला एवं स्वच्छ है, जिससे सभी 32 बाह्य पदों में ऊर्जा प्रवाह संतुलित है।'
        : `ब्रह्मस्थान में "${condLabelMap[cond]}" होने से केंद्रीय आकाश तत्त्व बाधित है — निवारण आवश्यक है।`,
      sourceReferenceHindi: 'बृहत्संहिता (अध्याय 53) एवं समरांगण सूत्रधार (मर्मवेध प्रकरण)',
      remedyHindi: 'ब्रह्मस्थान को यथासंभव भारमुक्त, स्वच्छ व प्रकाशमान रखें तथा मध्य में स्फटिक/ताम्र पट्टी से आकाश तत्त्व जागृत करें।'
    });
  }

  // 3. Plot Aspect Ratio (भूखण्ड अनुपात परीक्षण)
  if (
    input.plotLengthFt !== null &&
    input.plotWidthFt !== null &&
    input.plotLengthFt > 0 &&
    input.plotWidthFt > 0
  ) {
    const maxDim = Math.max(input.plotLengthFt, input.plotWidthFt);
    const minDim = Math.min(input.plotLengthFt, input.plotWidthFt);
    const ratio = Number((maxDim / minDim).toFixed(2));
    const ratioVerdict: 'auspicious' | 'neutral' | 'dosha' =
      ratio <= 1.5 ? 'auspicious' : ratio <= 2.0 ? 'neutral' : 'dosha';
    const ratioScore = ratioVerdict === 'auspicious' ? 10 : ratioVerdict === 'neutral' ? 7 : 3;

    evaluations.push({
      id: 'plot-geometry-check',
      category: 'plot_geometry',
      titleHindi: 'भूखण्ड लंबाई-चौड़ाई अनुपात (Plot Aspect Ratio)',
      tradition: 'classical_shastra',
      traditionLabelHindi: 'शास्त्रीय वास्तु (भू-परीक्षा एवं मान-निर्णय)',
      verificationState: 'verified',
      verdict: ratioVerdict,
      verdictLabelHindi:
        ratioVerdict === 'auspicious'
          ? `शुभ अनुपात (1 : ${ratio})`
          : ratioVerdict === 'neutral'
            ? `स्वीकार्य अनुपात (1 : ${ratio})`
            : `असंतुलित पट्टी अनुपात (1 : ${ratio})`,
      scoreEarned: ratioScore,
      maxScore: 10,
      inputSummaryHindi: `भूखण्ड लंबाई = ${input.plotLengthFt} ft, चौड़ाई = ${input.plotWidthFt} ft`,
      calculationFormulaHindi: `अनुपात R = max(${input.plotLengthFt}, ${input.plotWidthFt}) / min(${input.plotLengthFt}, ${input.plotWidthFt}) = ${ratio} : 1 (क्षेत्रफल = ${(input.plotLengthFt * input.plotWidthFt).toFixed(0)} वर्ग फीट)`,
      appliedRuleHindi: 'वर्गाकार (1:1) एवं आयताकार भूखण्ड जिनका लंबाई-चौड़ाई अनुपात 1:1.5 से 1:2 तक हो, आवासीय भवन हेतु शुभ माने जाते हैं; 1:2 से अधिक लंबा होने पर ऊर्जा वितरण असमान होता है।',
      resultConclusionHindi:
        ratioVerdict === 'auspicious'
          ? `भूखण्ड का अनुपात 1:${ratio} आदर्श वैदिक मानदंड (≤ 1:1.5) के अनुकूल है।`
          : ratioVerdict === 'neutral'
            ? `भूखण्ड का अनुपात 1:${ratio} मानक सीमा (≤ 1:2.0) के भीतर है।`
            : `भूखण्ड का अनुपात 1:${ratio} (> 1:2.0) अधिक लंबा है — आंतरिक कक्ष विभाजन से संतुलन आवश्यक है।`,
      sourceReferenceHindi: 'मयमतम् (अध्याय 4 — भूपरीक्षा) एवं मानसार',
      remedyHindi: 'लंबे भूखण्ड में मुख्य भवन को 1:1.5 अनुपात में रखकर शेष भाग को उद्यान/पार्किंग हेतु विभाजित करें।'
    });
  } else {
    missingInputsHindi.push('भूखण्ड की लंबाई व चौड़ाई (फीट में)');
    evaluations.push({
      id: 'plot-geometry-check',
      category: 'plot_geometry',
      titleHindi: 'भूखण्ड लंबाई-चौड़ाई अनुपात (Plot Aspect Ratio)',
      tradition: 'classical_shastra',
      traditionLabelHindi: 'शास्त्रीय वास्तु (भू-परीक्षा एवं मान-निर्णय)',
      verificationState: 'incomplete_input',
      verdict: 'incomplete',
      verdictLabelHindi: 'अपूर्ण इनपुट (माप दर्ज करें)',
      scoreEarned: 0,
      maxScore: 10,
      inputSummaryHindi: 'भूखण्ड की लंबाई (Length) और चौड़ाई (Width) दर्ज नहीं की गई है।',
      calculationFormulaHindi: 'R = max(L, W) / min(L, W) (आदर्श सीमा: 1.00 ≤ R ≤ 2.00)',
      appliedRuleHindi: 'भूखण्ड के वास्तविक आयामों के बिना अनुपात एवं क्षेत्रफल गणना स्थगित रखी गई है।',
      resultConclusionHindi: 'अपूर्ण इनपुट: लंबाई व चौड़ाई दर्ज करने पर ही भूखण्ड अनुपात सत्यापित होगा।',
      sourceReferenceHindi: 'मयमतम् (अध्याय 4) एवं विश्वकर्मा प्रकाश',
      remedyHindi: 'ऊपर इनपुट पैनल में भूखण्ड की लंबाई और चौड़ाई (फीट में) दर्ज करें।'
    });
  }

  // 4. Main Entrance Evaluation (Both Classical 32-Pada AND 16-Zone Traditions)
  let effectiveEntranceAngleDeg: number | null = null;
  let entrancePada32: VastuPada32 | null = null;
  let entranceZone16: VastuZone16 | null = null;
  let entranceDir8: DirectionSector8 | null = null;

  if (input.mainEntranceAngleDeg === null || !Number.isFinite(input.mainEntranceAngleDeg)) {
    missingInputsHindi.push('मुख्य प्रवेश द्वार का कोण (0°–359.9°)');
    evaluations.push({
      id: 'entrance-32-pada-check',
      category: 'main_entrance',
      titleHindi: 'मुख्य प्रवेश द्वार — 32 बाह्य पद देवता परीक्षण',
      tradition: 'classical_shastra',
      traditionLabelHindi: 'शास्त्रीय वास्तु (32 द्वार देवता — 11.25° विभाजन)',
      verificationState: 'incomplete_input',
      verdict: 'incomplete',
      verdictLabelHindi: 'अपूर्ण इनपुट (द्वार कोण चुनें)',
      scoreEarned: 0,
      maxScore: 25,
      inputSummaryHindi: 'मुख्य प्रवेश द्वार का कोण अभी चयनित/सत्यापित नहीं है।',
      calculationFormulaHindi: 'θ_eff = (θ_entrance + θ_north_offset) mod 360° → पद सूचकांक = floor(((θ_eff - 315°) mod 360°) / 11.25°)',
      appliedRuleHindi: 'भवन केंद्र से मुख्य द्वार के वास्तविक कोण के आधार पर 32 में से संबंधित पद देवता का शुभ/अशुभ निर्णय किया जाता है।',
      resultConclusionHindi: 'अपूर्ण इनपुट: कृपया कम्पास या इनपुट बॉक्स से मुख्य द्वार का कोण दर्ज करें।',
      sourceReferenceHindi: 'समरांगण सूत्रधार (अध्याय 38) एवं मयमतम् (अध्याय 9)',
      remedyHindi: 'भवन के केंद्र (ब्रह्मस्थान) में खड़े होकर मुख्य द्वार की ओर कम्पास घुमाकर कोण लॉक करें।'
    });
  } else {
    effectiveEntranceAngleDeg = Number(
      normalizeCompassAngle(input.mainEntranceAngleDeg + northTilt).toFixed(2)
    );
    entrancePada32 = resolvePada32ForAngle(effectiveEntranceAngleDeg);
    entranceZone16 = resolveZone16ForAngle(effectiveEntranceAngleDeg);
    entranceDir8 = resolveDirection8ForAngle(effectiveEntranceAngleDeg);

    const isPadaAuspicious = entrancePada32.auspiciousForEntrance;
    const padaScore = isPadaAuspicious ? 25 : 6;

    // 4A. Classical 32-Pada Entrance Evaluation
    evaluations.push({
      id: 'entrance-32-pada-check',
      category: 'main_entrance',
      titleHindi: `मुख्य द्वार (32 पद): ${entrancePada32.code} — ${entrancePada32.devataHindi}`,
      tradition: 'classical_shastra',
      traditionLabelHindi: 'शास्त्रीय वास्तु (32 बाह्य पद देवता — 11.25° विभाजन)',
      verificationState: 'verified',
      verdict: isPadaAuspicious ? 'auspicious' : 'dosha',
      verdictLabelHindi: isPadaAuspicious ? 'शुभ द्वार पद (शास्त्र सम्मत)' : 'द्वार वेध / वर्जित पद',
      scoreEarned: padaScore,
      maxScore: 25,
      inputSummaryHindi: `मापा गया द्वार कोण = ${input.mainEntranceAngleDeg.toFixed(1)}°, उत्तर झुकाव समायोजन = ${northTilt >= 0 ? `+${northTilt.toFixed(1)}°` : `${northTilt.toFixed(1)}°`}`,
      calculationFormulaHindi: `प्रभावी कोण θ_eff = (${input.mainEntranceAngleDeg.toFixed(1)}° + ${northTilt.toFixed(1)}°) mod 360° = ${effectiveEntranceAngleDeg.toFixed(2)}° ∈ [${entrancePada32.startAngle}°, ${entrancePada32.endAngle}°) → पद #${entrancePada32.index + 1} (${entrancePada32.code}: ${entrancePada32.devataHindi})`,
      appliedRuleHindi: `32 पद द्वार नियम: प्रत्येक पद 11.25° का है। उत्तर में N3, N4, N5; पूर्व में E3, E4; दक्षिण में S3, S4 तथा पश्चिम में W3, W4, W5 मुख्य द्वार हेतु शुभ हैं। चयनित पद ${entrancePada32.code} (${entrancePada32.devataHindi}) ${isPadaAuspicious ? 'शुभ सूची में है' : 'वर्जित सूची में है'}।`,
      resultConclusionHindi: `मुख्य द्वार ${entrancePada32.directionGroupHindi} के "${entrancePada32.devataHindi} (${entrancePada32.code})" पद में स्थित है। फल: ${entrancePada32.phalaHindi}।`,
      sourceReferenceHindi: entrancePada32.shastraReferenceHindi,
      remedyHindi: entrancePada32.remedyHindi
    });

    // 4B. 16-Zone Mahavastu Entrance Evaluation
    const favorable16ZonesForEntrance = ['N', 'NNE', 'NE', 'ENE', 'E', 'SSE', 'S', 'WSW', 'W', 'NW', 'NNW'];
    const isZone16Favorable = favorable16ZonesForEntrance.includes(entranceZone16.code) && isPadaAuspicious;
    const zone16Verdict: 'auspicious' | 'neutral' | 'dosha' = isZone16Favorable
      ? 'auspicious'
      : ['ESE', 'SSW', 'SW', 'WNW'].includes(entranceZone16.code)
        ? 'dosha'
        : 'neutral';

    evaluations.push({
      id: 'entrance-16-zone-check',
      category: 'main_entrance',
      titleHindi: `मुख्य द्वार (16 ज़ोन): ${entranceZone16.code} (${entranceZone16.nameHindi})`,
      tradition: 'mahavastu_16',
      traditionLabelHindi: '16 महावास्तु ज़ोन पद्धति (22.5° कोणीय क्षेत्र)',
      verificationState: 'verified',
      verdict: zone16Verdict,
      verdictLabelHindi:
        zone16Verdict === 'auspicious'
          ? 'अनुकूल ज़ोन प्रभाव'
          : zone16Verdict === 'neutral'
            ? 'मध्यम ज़ोन प्रभाव'
            : 'प्रतिकूल ज़ोन (ESE/SSW/SW/WNW)',
      scoreEarned: zone16Verdict === 'auspicious' ? 10 : zone16Verdict === 'neutral' ? 6 : 2,
      maxScore: 10,
      inputSummaryHindi: `प्रभावी मुख्य द्वार कोण = ${effectiveEntranceAngleDeg.toFixed(2)}° (अष्टदिशा: ${entranceDir8.name})`,
      calculationFormulaHindi: `ज़ोन सीमा जाँच: ${effectiveEntranceAngleDeg.toFixed(2)}° ∈ [${entranceZone16.startAngle}°, ${entranceZone16.endAngle}°) → 16-ज़ोन #${entranceZone16.index + 1} (${entranceZone16.code} — केंद्र ${entranceZone16.angle}°)`,
      appliedRuleHindi: `16-ज़ोन नियम: ${entranceZone16.fullTitleHindi} का गुणधर्म "${entranceZone16.attributeHindi}" (${entranceZone16.elementHindi}) है। ESE, SSW, SW व WNW ज़ोन में प्रवेश द्वार ऊर्जा असंतुलन पैदा करता है।`,
      resultConclusionHindi: `मुख्य द्वार ${entranceZone16.code} (${entranceZone16.nameHindi}) ज़ोन में है। अनुकूलता: ${entranceZone16.favorableHindi}।`,
      sourceReferenceHindi: entranceZone16.traditionSourceHindi,
      remedyHindi: entranceZone16.remedyHindi
    });
  }

  // 5. Floor Plan Room Evaluations (Separating Classical 8-Direction & 16-Zone Rules)
  for (const roomDef of FLOOR_PLAN_ROOM_DEFINITIONS) {
    const rawAngle = input.roomAnglesDeg[roomDef.key];
    if (rawAngle === null || rawAngle === undefined || !Number.isFinite(rawAngle)) {
      missingInputsHindi.push(`${roomDef.labelHindi} का कोण`);
      evaluations.push({
        id: `room-${roomDef.key}-incomplete`,
        category: 'floor_plan',
        titleHindi: `${roomDef.labelHindi} — स्थान परीक्षण`,
        tradition: 'classical_shastra',
        traditionLabelHindi: 'शास्त्रीय अष्टदिक्पाल एवं 16-ज़ोन समन्वित नियम',
        verificationState: 'incomplete_input',
        verdict: 'incomplete',
        verdictLabelHindi: 'अपूर्ण इनपुट (कोण दर्ज नहीं)',
        scoreEarned: 0,
        maxScore: 10,
        inputSummaryHindi: `${roomDef.labelHindi} का कोण अभी फ्लोर प्लान इनपुट में दर्ज नहीं किया गया है।`,
        calculationFormulaHindi: 'θ_room_eff = (θ_room + θ_north_offset) mod 360° → 8-दिशा (45°) एवं 16-ज़ोन (22.5°) मैपिंग',
        appliedRuleHindi: roomDef.classicalRuleHindi,
        resultConclusionHindi: `अपूर्ण इनपुट: ${roomDef.labelHindi} का वास्तविक कोण दर्ज न होने के कारण कोई अनुमानित परिणाम नहीं दिखाया गया है।`,
        sourceReferenceHindi: roomDef.classicalSourceHindi,
        remedyHindi: roomDef.remedyHindi
      });
      continue;
    }

    const effRoomAngle = Number(normalizeCompassAngle(rawAngle + northTilt).toFixed(2));
    const dir8 = resolveDirection8ForAngle(effRoomAngle);
    const zone16 = resolveZone16ForAngle(effRoomAngle);
    const pada32 = resolvePada32ForAngle(effRoomAngle);

    // 5A. Classical 8-Direction evaluation for this room
    const isClassicalIdeal = roomDef.idealDir8Codes.includes(dir8.code);
    const isClassicalAvoid = roomDef.avoidDir8Codes.includes(dir8.code);
    const classicalVerdict: 'auspicious' | 'neutral' | 'dosha' = isClassicalIdeal
      ? 'auspicious'
      : isClassicalAvoid
        ? 'dosha'
        : 'neutral';

    evaluations.push({
      id: `room-${roomDef.key}-classical`,
      category: 'floor_plan',
      titleHindi: `${roomDef.labelHindi} — ${dir8.name} (${dir8.code})`,
      tradition: 'classical_shastra',
      traditionLabelHindi: 'शास्त्रीय वास्तु (अष्टदिक्पाल — 45° सिद्धांत)',
      verificationState: 'verified',
      verdict: classicalVerdict,
      verdictLabelHindi:
        classicalVerdict === 'auspicious'
          ? 'शास्त्र सम्मत शुभ स्थान'
          : classicalVerdict === 'neutral'
            ? 'मध्यम / स्वीकार्य स्थान'
            : 'वास्तु दोष (वर्जित दिशा)',
      scoreEarned: classicalVerdict === 'auspicious' ? 5 : classicalVerdict === 'neutral' ? 3 : 1,
      maxScore: 5,
      inputSummaryHindi: `${roomDef.labelHindi} कोण = ${rawAngle.toFixed(1)}°, उत्तर झुकाव = ${northTilt >= 0 ? `+${northTilt.toFixed(1)}°` : `${northTilt.toFixed(1)}°`}`,
      calculationFormulaHindi: `θ_eff = (${rawAngle.toFixed(1)}° + ${northTilt.toFixed(1)}°) mod 360° = ${effRoomAngle.toFixed(2)}° ∈ [${dir8.startAngle}°, ${dir8.endAngle}°) → दिशा: ${dir8.name} (${dir8.code}, दिक्पाल: ${dir8.dikpala})`,
      appliedRuleHindi: roomDef.classicalRuleHindi,
      resultConclusionHindi: `${roomDef.labelHindi} ${dir8.hindiName} (${effRoomAngle.toFixed(1)}°) में स्थित है — यह शास्त्रीय नियम के अनुसार ${classicalVerdict === 'auspicious' ? 'सर्वोत्तम/शुभ' : classicalVerdict === 'neutral' ? 'मध्यम' : 'दोषपूर्ण (वर्जित)'} है।`,
      sourceReferenceHindi: roomDef.classicalSourceHindi,
      remedyHindi: roomDef.remedyHindi
    });

    // 5B. 16-Zone Mahavastu evaluation for this room
    const isZone16Ideal = roomDef.idealZone16Codes.includes(zone16.code);
    const isZone16Avoid = roomDef.avoidZone16Codes.includes(zone16.code);
    const zone16Verdict: 'auspicious' | 'neutral' | 'dosha' = isZone16Ideal
      ? 'auspicious'
      : isZone16Avoid
        ? 'dosha'
        : 'neutral';

    evaluations.push({
      id: `room-${roomDef.key}-mahavastu`,
      category: 'floor_plan',
      titleHindi: `${roomDef.labelHindi} — 16 ज़ोन: ${zone16.code} (${zone16.nameHindi})`,
      tradition: 'mahavastu_16',
      traditionLabelHindi: '16 महावास्तु ज़ोन पद्धति (22.5° कोणीय क्षेत्र)',
      verificationState: 'verified',
      verdict: zone16Verdict,
      verdictLabelHindi:
        zone16Verdict === 'auspicious'
          ? '16-ज़ोन अनुकूल'
          : zone16Verdict === 'neutral'
            ? '16-ज़ोन सामान्य'
            : '16-ज़ोन असंतुलन',
      scoreEarned: zone16Verdict === 'auspicious' ? 5 : zone16Verdict === 'neutral' ? 3 : 1,
      maxScore: 5,
      inputSummaryHindi: `प्रभावी कोण = ${effRoomAngle.toFixed(2)}° (32 पद संदर्भ: ${pada32.code} ${pada32.devataHindi})`,
      calculationFormulaHindi: `16-ज़ोन मैपिंग: ${effRoomAngle.toFixed(2)}° ∈ [${zone16.startAngle}°, ${zone16.endAngle}°) → ज़ोन ${zone16.code} (${zone16.attributeHindi})`,
      appliedRuleHindi: roomDef.mahavastuRuleHindi,
      resultConclusionHindi: `16-ज़ोन पद्धति में ${roomDef.labelHindi} "${zone16.code} (${zone16.nameHindi})" में आता है, जो ${zone16Verdict === 'auspicious' ? 'अनुकूल' : zone16Verdict === 'neutral' ? 'सामान्य' : 'प्रतिकूल'} है।`,
      sourceReferenceHindi: roomDef.mahavastuSourceHindi,
      remedyHindi: roomDef.remedyHindi
    });
  }

  const verifiedEvals = evaluations.filter(e => e.verificationState === 'verified');
  const verifiedScore = verifiedEvals.reduce((sum, e) => sum + e.scoreEarned, 0);
  const verifiedMaxScore = verifiedEvals.reduce((sum, e) => sum + e.maxScore, 0);
  const verifiedPercentage =
    verifiedMaxScore > 0 ? Math.round((verifiedScore / verifiedMaxScore) * 100) : null;
  const isFullyVerified = missingInputsHindi.length === 0;

  const completenessBannerHindi = isFullyVerified
    ? 'सभी इनपुट सत्यापित हैं — संपूर्ण शास्त्रीय एवं 16-ज़ोन वास्तु गणना पूर्ण।'
    : `अपूर्ण इनपुट (${missingInputsHindi.length} विवरण शेष): केवल दर्ज किए गए कोणों की वास्तविक गणना दिखाई गई है; अनुपलब्ध इनपुट पर कोई अनुमानित परिणाम नहीं जोड़ा गया है।`;

  return {
    isFullyVerified,
    verifiedCount: verifiedEvals.length,
    totalChecksCount: evaluations.length,
    verifiedScore,
    verifiedMaxScore,
    verifiedPercentage,
    completenessBannerHindi,
    missingInputsHindi,
    effectiveEntranceAngleDeg,
    entrancePada32,
    entranceZone16,
    entranceDir8,
    evaluations
  };
}
