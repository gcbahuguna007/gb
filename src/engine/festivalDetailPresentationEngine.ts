/**
 * Pure presentation adapter for a clicked Panchang festival.
 *
 * A festival's existence does not imply that its worship should take place in
 * Pradosha or Vrishabha Lagna. Only explicitly supported festival archetypes
 * get an astronomical primary Muhurat; other celebrations display their own
 * festival-rule note without inventing a universal Puja window.
 */
import type { CalculatedFestival } from './festivalsEngine.ts';
import type { FestivalMuhuratScreenData } from './festivalMuhuratScreenEngine.ts';

export interface FestivalDetailHero {
  labelHindi: string;
  timeHindi: string | null;
  durationHindi?: string;
  methodHindi: string;
  isCalculatedMuhurat: boolean;
}

export function resolveFestivalDetailHero(
  data: FestivalMuhuratScreenData,
  festival?: CalculatedFestival | null
): FestivalDetailHero {
  if (data.isEkadashi && data.ekadashiSection) {
    return {
      labelHindi: 'एकादशी व्रत पारण मुहूर्त',
      timeHindi: data.ekadashiSection.paranaTimeRangeHindi,
      durationHindi: data.ekadashiSection.paranaDurationHindi,
      methodHindi: `पारण: ${data.ekadashiSection.paranaDateHindi} • स्मार्त/वैष्णव निर्णय नीचे देखें`,
      isCalculatedMuhurat: true
    };
  }
  if (data.isDhanteras && data.dhanterasSection) {
    return {
      labelHindi: 'धन्वन्तरि एवं कुबेर पूजा मुहूर्त',
      timeHindi: data.dhanterasSection.dhanvantariPujaTimeRangeHindi,
      durationHindi: data.dhanterasSection.dhanvantariPujaDurationHindi,
      methodHindi: 'धनत्रयोदशी • प्रदोष काल व स्थिर लग्न का विचार',
      isCalculatedMuhurat: true
    };
  }
  if (data.isDiwali) {
    return {
      labelHindi: 'महालक्ष्मी पूजा मुहूर्त',
      timeHindi: data.pradoshSection.mainPujaTimeRangeHindi,
      durationHindi: data.pradoshSection.mainPujaDurationHindi,
      methodHindi: 'अमावस्या व्याप्ति • प्रदोष काल • वृषभ स्थिर लग्न',
      isCalculatedMuhurat: true
    };
  }
  if (data.isPradosh) {
    return {
      labelHindi: 'प्रदोष व्रत शिवपूजा मुहूर्त',
      timeHindi: data.pradoshSection.mainPujaTimeRangeHindi,
      durationHindi: data.pradoshSection.mainPujaDurationHindi,
      methodHindi: 'त्रयोदशी व्याप्ति • प्रदोष काल',
      isCalculatedMuhurat: true
    };
  }
  if (data.isShivaratri || data.isJanmashtami) {
    return {
      labelHindi: data.isShivaratri ? 'निशीथ शिवपूजा मुहूर्त' : 'जन्माष्टमी निशीथ पूजा मुहूर्त',
      timeHindi: data.nishitaSection.mainPujaTimeRangeHindi,
      durationHindi: data.nishitaSection.mainPujaDurationHindi,
      methodHindi: 'निशीथ काल व संबंधित तिथि की व्याप्ति',
      isCalculatedMuhurat: true
    };
  }
  if ((data.isGaneshChaturthi || data.isRamNavami) && data.madhyahnaSection) {
    return {
      labelHindi: data.madhyahnaSection.mainPujaLabelHindi,
      timeHindi: data.madhyahnaSection.mainPujaTimeRangeHindi,
      durationHindi: data.madhyahnaSection.mainPujaDurationHindi,
      methodHindi: 'मध्याह्न काल में संबंधित तिथि का विचार',
      isCalculatedMuhurat: true
    };
  }
  if (data.isSankashtiOrKarwa && data.chandrodayaSection) {
    return {
      labelHindi: 'चन्द्रदर्शन एवं अर्घ्य समय',
      timeHindi: data.chandrodayaSection.moonriseTimeHindi,
      methodHindi: 'स्थान-विशेष चन्द्रोदय • व्रत-नियम के अनुसार अर्घ्य',
      isCalculatedMuhurat: true
    };
  }
  if (data.isChhath && data.chhathSection) {
    return {
      labelHindi: 'सन्ध्या सूर्य-अर्घ्य मुहूर्त',
      timeHindi: data.chhathSection.sandhyaArghyaTimeHindi,
      methodHindi: 'स्थानीय सूर्यास्त एवं अगले दिन सूर्योदय का विचार',
      isCalculatedMuhurat: true
    };
  }

  const specificTimeNote = festival?.muhuratDescriptionHindi?.trim() ||
    festival?.pujaTimeRangeHindi?.trim();
  if (specificTimeNote) {
    return {
      labelHindi: 'पर्व-विशेष समय एवं विधान',
      timeHindi: specificTimeNote,
      methodHindi: festival?.vyaptiTypeHindi
        ? `पर्व-निर्णय: ${festival.vyaptiTypeHindi}`
        : 'पर्व के स्वयं के पंचांग-नियम से प्राप्त समय-सूचना',
      isCalculatedMuhurat: false
    };
  }

  return {
    labelHindi: 'विशेष पूजा मुहूर्त',
    timeHindi: null,
    methodHindi: 'इस पर्व के लिए अलग प्रमाणित पूजा-काल उपलब्ध नहीं है। प्रदोष या चौघड़िया को अपने-आप मुख्य पूजा मुहूर्त नहीं माना गया है।',
    isCalculatedMuhurat: false
  };
}

/** The generic Pradosha card is not an appropriate ritual recommendation. */
export function shouldShowFestivalPradoshCard(data: FestivalMuhuratScreenData): boolean {
  return data.isPradosh || data.isDiwali;
}
