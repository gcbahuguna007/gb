/**
 * Authoritative India All-Districts Compact Columnar Dataset
 * Source: Government of India Local Government Directory (LGD) / Survey of India / Census of India
 * Coverage: All 28 States & 8 Union Territories (36 Administrative Units), 788+ Districts & Key Tirtha/Regional Centers.
 *
 * Format per State/UT group:
 * stateCode: [stateNameEn, stateNameHi, [ [districtEn, districtHi, lat, lon, aliasesPipeSeparated?, importanceRank?], ... ]]
 *
 * This columnar representation avoids instantiating thousands of heavyweight JS objects in React state;
 * records are hydrated on-demand only for matched search results by `locationDatabase.ts`.
 */

export interface CompactDistrictTuple extends Array<string | number | undefined> {
  0: string; // District / Place Name (English)
  1: string; // District / Place Name (Hindi Devanagari)
  2: number; // Latitude (North +)
  3: number; // Longitude (East +)
  4?: string; // Pipe-separated alternate spellings / historical names / headquarters
  5?: number; // Importance rank (1 = National/State Capital/Major Metro, 2 = Major City/Tirtha, 3 = District HQ)
}

export interface StateDistrictGroup {
  stateCode: string;
  stateEn: string;
  stateHi: string;
  isUT?: boolean;
  districts: CompactDistrictTuple[];
}

export const INDIA_LGD_DATASET_METADATA = {
  sourceAuthority: 'Government of India — Local Government Directory (LGD) & Survey of India',
  datasetVersion: 'LGD-2026.1-IN796',
  lastUpdated: '2026-01-15',
  ianaTimezone: 'Asia/Kolkata',
  utcOffsetHours: 5.5
} as const;

export const INDIA_STATES_DISTRICTS_COLUMNAR: StateDistrictGroup[] = [
  // 1. ANDHRA PRADESH (26 Districts — Post-2022 Reorganization)
  {
    stateCode: 'AP',
    stateEn: 'Andhra Pradesh',
    stateHi: 'आंध्र प्रदेश',
    districts: [
      ['Alluri Sitharama Raju', 'अल्लूरी सीताराम राजू', 18.069, 82.668, 'Paderu|पाडेरु', 3],
      ['Anakapalli', 'अनकापल्ली', 17.6896, 83.0024, 'Anakapalle', 3],
      ['Anantapur', 'अनंतपुर', 14.6819, 77.6006, 'Anantapuramu|अनंतपुरमु', 2],
      ['Annamayya', 'अन्नमय्या', 14.0554, 78.7517, 'Rayachoti|रायचोटी', 3],
      ['Bapatla', 'बापटला', 15.9044, 80.4675, 'Bapatla District', 3],
      ['Chittoor', 'चित्तूर', 13.2172, 79.1003, 'Chittur', 2],
      ['Dr. B.R. Ambedkar Konaseema', 'डॉ. बी.आर. अम्बेडकर कोनसीमा', 16.5787, 82.0061, 'Amalapuram|अमलापुरम|Konaseema', 3],
      ['East Godavari', 'पूर्वी गोदावरी', 17.0005, 81.804, 'Rajahmundry|राजमहेंद्रवरम|Rajamahendravaram', 2],
      ['Eluru', 'एलुरु', 16.7107, 81.0952, 'Helapuri', 2],
      ['Guntur', 'गुंटूर', 16.3067, 80.4365, 'Amaravati|अमरावती', 1],
      ['Kakinada', 'काकीनाडा', 16.9891, 82.2475, 'Cocanada', 2],
      ['Krishna', 'कृष्णा', 16.1875, 81.1389, 'Machilipatnam|मछलीपट्टनम|Masulipatnam', 2],
      ['Kurnool', 'कुरनूल', 15.8281, 78.0373, 'Kandanavolu', 2],
      ['Nandyal', 'नंद्याल', 15.4786, 78.4836, 'Nandyala|Srisailam|श्रीशैलम', 2],
      ['NTR', 'एनटीआर (विजयवाड़ा)', 16.5062, 80.648, 'Vijayawada|विजयवाड़ा|Bezawada', 1],
      ['Palnadu', 'पलनाडु', 16.2359, 80.049, 'Narasaraopet|नरसरावपेट', 3],
      ['Parvathipuram Manyam', 'पार्वतीपुरम मन्यम', 18.7782, 83.427, 'Parvathipuram|Manyam', 3],
      ['Prakasam', 'प्रकासम', 15.5057, 80.0499, 'Ongole|ओंगोल', 2],
      ['Sri Potti Sriramulu Nellore', 'श्री पोट्टी श्रीरामुलु नेल्लोर', 14.4426, 79.9865, 'Nellore|नेल्लोर|Simhapuri', 2],
      ['Sri Sathya Sai', 'श्री सत्य साई', 14.1652, 77.8117, 'Puttaparthi|पुट्टपर्थी|Penukonda', 2],
      ['Srikakulam', 'श्रीकाकुलम', 18.2949, 83.8938, 'Chicacole', 3],
      ['Tirupati', 'तिरुपति', 13.6288, 79.4192, 'Tirumala|तिरुमला|Srikalahasti', 1],
      ['Visakhapatnam', 'विशाखापत्तनम', 17.6868, 83.2185, 'Vizag|वाइजैग|Waltair', 1],
      ['Vizianagaram', 'विजयनगरम', 18.1067, 83.3956, 'Vijayanagaram', 2],
      ['West Godavari', 'पश्चिमी गोदावरी', 16.5449, 81.5212, 'Bhimavaram|भीमवरम', 2],
      ['YSR Kadapa', 'वाईएसआर कडपा', 14.4673, 78.8242, 'Kadapa|कडपा|Cuddapah', 2]
    ]
  },

  // 2. ARUNACHAL PRADESH (28 Districts — Including 2024 Keyi Panyor & Bichom)
  {
    stateCode: 'AR',
    stateEn: 'Arunachal Pradesh',
    stateHi: 'अरुणाचल प्रदेश',
    districts: [
      ['Anjaw', 'अंजाव', 28.0719, 96.8286, 'Hawai|हवाई', 3],
      ['Bichom', 'बिचोम', 27.32, 92.68, 'Napangphung|नापांगफुंग', 3],
      ['Changlang', 'चांगलांग', 27.1167, 95.7333, 'Changlang HQ', 3],
      ['Dibang Valley', 'दिबांग घाटी', 28.7967, 95.9038, 'Anini|अनिनी', 3],
      ['East Kameng', 'पूर्वी कामेंग', 27.3595, 93.0408, 'Seppa|सेप्पा', 3],
      ['East Siang', 'पूर्वी सियांग', 28.0667, 95.3333, 'Pasighat|पासीघाट', 2],
      ['Itanagar Capital Complex', 'ईटानगर राजधानी परिसर', 27.0844, 93.6053, 'Itanagar|ईटानगर|Naharlagun', 1],
      ['Kamle', 'कामले', 27.62, 94.05, 'Raga|रागा', 3],
      ['Keyi Panyor', 'केई पन्योर', 27.49, 93.77, 'Yachuli|याचुली', 3],
      ['Kra Daadi', 'क्रा दादी', 27.79, 93.64, 'Jamin|जामिन', 3],
      ['Kurung Kumey', 'कुरुंग कुमे', 27.9, 93.35, 'Koloriang|कोलोरियांग', 3],
      ['Lepa Rada', 'लेपा रादा', 27.99, 94.68, 'Basar|बसर', 3],
      ['Lohit', 'लोहित', 27.9167, 96.1667, 'Tezu|तेजू|Parshuram Kund', 2],
      ['Longding', 'लोंगडिंग', 26.866, 95.324, 'Longding HQ', 3],
      ['Lower Dibang Valley', 'निचली दिबांग घाटी', 28.144, 95.842, 'Roing|रोइंग', 3],
      ['Lower Siang', 'निचली सियांग', 27.69, 94.72, 'Likabali|लिकाबाली', 3],
      ['Lower Subansiri', 'निचली सुबनसिरी', 27.545, 93.819, 'Ziro|जीरो', 2],
      ['Namsai', 'नामसाई', 27.6744, 95.8696, 'Golden Pagoda', 3],
      ['Pakke Kessang', 'पक्के केसांग', 27.15, 93.22, 'Lemmi|लेम्मी', 3],
      ['Papum Pare', 'पापुम पारे', 27.149, 93.711, 'Yupia|यूपिया', 2],
      ['Shi Yomi', 'शी योमी', 28.56, 94.13, 'Tato|तातो', 3],
      ['Siang', 'सियांग', 28.31, 94.95, 'Boleng|बोलेंग', 3],
      ['Tawang', 'तवांग', 27.5861, 91.8594, 'Tawang Monastery', 2],
      ['Tirap', 'तिराप', 27.0, 95.5, 'Khonsa|खोन्सा', 3],
      ['Upper Siang', 'ऊपरी सियांग', 28.61, 95.01, 'Yingkiong|यिंगकियोंग', 3],
      ['Upper Subansiri', 'ऊपरी सुबनसिरी', 27.986, 94.22, 'Daporijo|दापोरिजो', 3],
      ['West Kameng', 'पश्चिमी कामेंग', 27.264, 92.416, 'Bomdila|बोमडिला', 3],
      ['West Siang', 'पश्चिमी सियांग', 28.17, 94.8, 'Aalo|आलो|Along', 3]
    ]
  },

  // 3. ASSAM (35 Districts)
  {
    stateCode: 'AS',
    stateEn: 'Assam',
    stateHi: 'असम',
    districts: [
      ['Bajali', 'बजाली', 26.516, 91.182, 'Pathsala|पाठशाला', 3],
      ['Baksa', 'बक्सा', 26.647, 91.432, 'Mushalpur|मुशलपुर', 3],
      ['Barpeta', 'बरपेटा', 26.3229, 91.0063, 'Satra Nagari', 2],
      ['Biswanath', 'विश्वनाथ', 26.7267, 93.1479, 'Biswanath Chariali|विश्वनाथ चारिआली', 3],
      ['Bongaigaon', 'बोंगाईगांव', 26.477, 90.558, 'Bongaigaon HQ', 3],
      ['Cachar', 'कछार', 24.8333, 92.7789, 'Silchar|सिलचर', 2],
      ['Charaideo', 'चराईदेव', 27.066, 95.018, 'Sonari|सोनारी', 3],
      ['Chirang', 'चिरांग', 26.519, 90.464, 'Kajalgaon|काजलगांव', 3],
      ['Darrang', 'दरांग', 26.442, 92.03, 'Mangaldai|मंगलदई', 3],
      ['Dhemaji', 'धेमाजी', 27.482, 94.561, 'Dhemaji HQ', 3],
      ['Dhubri', 'धुबरी', 26.0207, 89.9743, 'Dhuburi', 3],
      ['Dibrugarh', 'डिब्रूगढ़', 27.4728, 94.912, 'Tea City of India', 2],
      ['Dima Hasao', 'दीमा हसाओ', 25.165, 93.016, 'Haflong|हाफलोंग|North Cachar Hills', 3],
      ['Goalpara', 'गोवालपारा', 26.166, 90.625, 'Goalpara HQ', 3],
      ['Golaghat', 'गोलाघाट', 26.5239, 93.962, 'Kaziranga|काजीरंगा', 2],
      ['Hailakandi', 'हैलाकांडी', 24.685, 92.564, 'Hailakandi HQ', 3],
      ['Hojai', 'होजाई', 26.002, 92.857, 'Sankardev Nagar', 3],
      ['Jorhat', 'जोरहाट', 26.7509, 94.2037, 'Jorhat City', 2],
      ['Kamrup', 'कामरूप', 26.183, 91.616, 'Amingaon|अमीनगांव|Hajo', 2],
      ['Kamrup Metropolitan', 'कामरूप महानगर (गुवाहाटी)', 26.1445, 91.7362, 'Guwahati|गुवाहाटी|Dispur|दिसपुर|Pragjyotishpur|Kamakhya', 1],
      ['Karbi Anglong', 'कार्बी आंगलोंग', 25.84, 93.43, 'Diphu|दीफू', 3],
      ['Karimganj', 'करीमगंज', 24.869, 92.355, 'Sribhumi|श्रीभूमि', 3],
      ['Kokrajhar', 'कोकराझार', 26.401, 90.266, 'Kokrajhar HQ', 3],
      ['Lakhimpur', 'लखीमपुर', 27.236, 94.103, 'North Lakhimpur|उत्तरी लखीमपुर', 3],
      ['Majuli', 'माजुली', 26.95, 94.166, 'Garamur|गड़मूर|River Island', 2],
      ['Morigaon', 'मोरीगांव', 26.252, 92.342, 'Marigaon', 3],
      ['Nagaon', 'नगांव', 26.3464, 92.684, 'Nowgong|बरदोवा', 2],
      ['Nalbari', 'नलबाड़ी', 26.444, 91.441, 'Nalbari HQ', 3],
      ['Sivasagar', 'शिवसागर', 26.9826, 94.6425, 'Sibsagar|रंगपुर', 2],
      ['Sonitpur', 'शोणितपुर', 26.6528, 92.7926, 'Tezpur|तेजपुर', 2],
      ['South Salmara-Mankachar', 'दक्षिण शालमारा-मानकाचर', 25.69, 89.87, 'Hatsingimari|हाटसिंगीमारी', 3],
      ['Tamulpur', 'तामुलपुर', 26.633, 91.572, 'Tamulpur HQ', 3],
      ['Tinsukia', 'तिनसुकिया', 27.4922, 95.3468, 'Sadiya|सदिया', 2],
      ['Udalguri', 'उदालगुड़ी', 26.753, 92.102, 'Odalguri', 3],
      ['West Karbi Anglong', 'पश्चिमी कार्बी आंगलोंग', 25.96, 92.6, 'Hamren|हामरेन', 3]
    ]
  },

  // 4. BIHAR (38 Districts)
  {
    stateCode: 'BR',
    stateEn: 'Bihar',
    stateHi: 'बिहार',
    districts: [
      ['Araria', 'अररिया', 26.1485, 87.4609, 'Forbesganj', 3],
      ['Arwal', 'अरवल', 25.249, 84.681, 'Arwal HQ', 3],
      ['Aurangabad', 'औरंगाबाद (बिहार)', 24.752, 84.3742, 'Deo Surya Mandir|देव', 3],
      ['Banka', 'बांका', 24.887, 86.922, 'Mandar Hill|मंदार पर्वत', 3],
      ['Begusarai', 'बेगूसराय', 25.4182, 86.1272, 'Simaria|सिमरिया', 2],
      ['Bhagalpur', 'भागलपुर', 25.2425, 86.9842, 'Anga Pradesh|अंग प्रदेश|Vikramshila', 2],
      ['Bhojpur', 'भोजपुर (आरा)', 25.556, 84.6603, 'Arrah|आरा|Ara', 2],
      ['Buxar', 'बक्सर', 25.5647, 83.9777, 'Siddhashram|सिद्धाश्रम', 2],
      ['Darbhanga', 'दरभंगा', 26.1542, 85.8918, 'Mithila|मिथिला|Laheriasarai', 1],
      ['East Champaran', 'पूर्वी चंपारण (मोतिहारी)', 26.647, 84.918, 'Motihari|मोतिहारी|Raxaul', 2],
      ['Gaya', 'गया', 24.7914, 85.0002, 'Bodh Gaya|बोधगया|Vishnupad|गयाजी', 1],
      ['Gopalganj', 'गोपालगंज', 26.468, 84.44, 'Thawe|थावे', 3],
      ['Jamui', 'जमुई', 24.922, 86.224, 'Jamui HQ', 3],
      ['Jehanabad', 'जहानाबाद', 25.212, 84.987, 'Barabar Caves', 3],
      ['Kaimur', 'कैमूर (भभुआ)', 25.041, 83.608, 'Bhabua|भभुआ|Mundeshwari', 3],
      ['Katihar', 'कटिहार', 25.543, 87.567, 'Manihari', 2],
      ['Khagaria', 'खगड़िया', 25.503, 86.47, 'Khagaria HQ', 3],
      ['Kishanganj', 'किशनगंज', 26.102, 87.95, 'Kishanganj HQ', 3],
      ['Lakhisarai', 'लखीसराय', 25.174, 86.094, 'Ashokdham', 3],
      ['Madhepura', 'मधेपुरा', 25.922, 86.792, 'Singheshwar Sthan|सिंहेश्वर स्थान', 3],
      ['Madhubani', 'मधुबनी', 26.3483, 86.0712, 'Mithilanchal|मिथिलांचल|Jhanjharpur', 2],
      ['Munger', 'मुंगेर', 25.3748, 86.4735, 'Monghyr|मुद्गलपुरी', 2],
      ['Muzaffarpur', 'मुजफ्फरपुर', 26.1197, 85.391, 'Garibnath Dham|वैशाली क्षेत्र', 1],
      ['Nalanda', 'नालंदा (बिहारशरीफ)', 25.2, 85.518, 'Bihar Sharif|बिहारशरीफ|Rajgir|राजगीर|Pawapuri', 2],
      ['Nawada', 'नवादा', 24.886, 85.543, 'Kakolat', 3],
      ['Patna', 'पटना', 25.5941, 85.1376, 'Pataliputra|पाटलिपुत्र|Kusumpur|Danapur|दानापुर', 1],
      ['Purnia', 'पूर्णिया', 25.7771, 87.4753, 'Purnea', 2],
      ['Rohtas', 'रोहतास (सासाराम)', 24.953, 84.015, 'Sasaram|सासाराम|Dehri-on-Sone', 2],
      ['Saharsa', 'सहरसा', 25.877, 86.595, 'Mahishi|महिषी (उग्रतारा)', 2],
      ['Samastipur', 'समस्तीपुर', 25.8629, 85.781, 'Vidyapati Nagar', 2],
      ['Saran', 'सारण (छपरा)', 25.781, 84.747, 'Chhapra|छपरा|Sonepur|सोनपुर (हरिहर क्षेत्र)', 2],
      ['Sheikhpura', 'शेखपुरा', 25.141, 85.847, 'Sheikhpura HQ', 3],
      ['Sheohar', 'शिवहर', 26.516, 85.296, 'Sheohar HQ', 3],
      ['Sitamarhi', 'सीतामढ़ी', 26.5936, 85.4906, 'Janaki Sthan|जानकी स्थान|Punaura Dham|पुनौरा धाम', 1],
      ['Siwan', 'सीवान', 26.224, 84.36, 'Ziradei', 2],
      ['Supaul', 'सुपौल', 26.123, 86.604, 'Kosi', 3],
      ['Vaishali', 'वैशाली (हाजीपुर)', 25.685, 85.214, 'Hajipur|हाजीपुर', 2],
      ['West Champaran', 'पश्चिमी चंपारण (बेतिया)', 26.802, 84.504, 'Bettiah|बेतिया|Valmiki Nagar|वाल्मीकि नगर', 2]
    ]
  },

  // 5. CHHATTISGARH (33 Districts)
  {
    stateCode: 'CG',
    stateEn: 'Chhattisgarh',
    stateHi: 'छत्तीसगढ़',
    districts: [
      ['Balod', 'बालोद', 20.731, 81.206, 'Balod HQ', 3],
      ['Baloda Bazar-Bhatapara', 'बलौदा बाजार-भाटापारा', 21.656, 82.161, 'Baloda Bazar|बलौदा बाजार', 3],
      ['Balrampur-Ramanujganj', 'बलरामपुर-रामानुजगंज', 23.611, 83.612, 'Balrampur (CG)', 3],
      ['Bastar', 'बस्तर (जगदलपुर)', 19.0748, 82.0085, 'Jagdalpur|जगदलपुर|Danteshwari', 2],
      ['Bemetara', 'बेमेतरा', 21.716, 81.536, 'Bemetara HQ', 3],
      ['Bijapur', 'बीजापुर (छत्तीसगढ़)', 18.795, 80.816, 'Bijapur CG', 3],
      ['Bilaspur', 'बिलासपुर (छत्तीसगढ़)', 22.0797, 82.1409, 'Ratanpur|रतनपुर (महामाया)', 1],
      ['Dakshin Bastar Dantewada', 'दंतेवाड़ा', 18.895, 81.347, 'Dantewada|दंतेवाड़ा', 2],
      ['Dhamtari', 'धमतरी', 20.707, 81.548, 'Sihawa|सिहावा (महानदी उद्गम)', 2],
      ['Durg', 'दुर्ग', 21.1904, 81.2849, 'Bhilai|भिलाई', 1],
      ['Gariaband', 'गरियाबंद', 20.635, 82.061, 'Rajim|राजिम (कुंभ)', 2],
      ['Gaurela-Pendra-Marwahi', 'गौरेला-पेंड्रा-मरवाही', 22.773, 81.956, 'Pendra Road|पेंड्रा', 3],
      ['Janjgir-Champa', 'जांजगीर-चांपा', 22.009, 82.578, 'Shivrinarayan|शिवरीनारायण', 2],
      ['Jashpur', 'जशपुर', 22.888, 84.139, 'Jashpur Nagar', 3],
      ['Kabirdham', 'कबीरधाम (कवर्धा)', 22.012, 81.233, 'Kawardha|कवर्धा|Bhoramdeo', 3],
      ['Khairagarh-Chhuikhadan-Gandai', 'खैरागढ़-छुईखदान-गंडई', 21.419, 80.979, 'Khairagarh|खैरागढ़', 3],
      ['Kondagaon', 'कोंडागांव', 19.591, 81.662, 'Kondagaon HQ', 3],
      ['Korba', 'कोरबा', 22.3595, 82.7501, 'Power Capital', 2],
      ['Korea', 'कोरिया (बैकुंठपुर)', 23.257, 82.559, 'Baikunthpur|बैकुंठपुर|Koriya', 3],
      ['Mahasamund', 'महासमुंद', 21.109, 82.099, 'Sirpur|सिरपुर', 3],
      ['Manendragarh-Chirmiri-Bharatpur', 'मनेंद्रगढ़-चिरमिरी-भरतपुर', 23.208, 82.2, 'Manendragarh|मनेंद्रगढ़', 3],
      ['Mohla-Manpur-Ambagarh Chowki', 'मोहला-मानपुर-अंबागढ़ चौकी', 20.584, 80.742, 'Mohla|मोहला', 3],
      ['Mungeli', 'मुंगेली', 22.067, 81.685, 'Mungeli HQ', 3],
      ['Narayanpur', 'नारायणपुर', 19.719, 81.252, 'Abujhmad', 3],
      ['Raigarh', 'रायगढ़', 21.8974, 83.395, 'Chakradhar Nagar', 2],
      ['Raipur', 'रायपुर', 21.2514, 81.6296, 'Nava Raipur|नवा रायपुर|Arang', 1],
      ['Rajnandgaon', 'राजनंदगांव', 21.097, 81.036, 'Dongargarh|डोंगरगढ़ (बम्लेश्वरी)', 2],
      ['Sakti', 'सक्ती', 22.026, 82.961, 'Sakti HQ', 3],
      ['Sarangarh-Bilaigarh', 'सारंगढ़-बिलाईगढ़', 21.588, 83.076, 'Sarangarh|सारंगढ़', 3],
      ['Sukma', 'सुकमा', 18.394, 81.668, 'Sukma HQ', 3],
      ['Surajpur', 'सूरजपुर', 23.221, 82.866, 'Surajpur HQ', 3],
      ['Surguja', 'सरगुजा (अंबिकापुर)', 23.1186, 83.1986, 'Ambikapur|अंबिकापुर|Mainpat', 2],
      ['Uttar Bastar Kanker', 'कांकेर', 20.272, 81.491, 'Kanker|कांकेर', 3]
    ]
  },

  // 6. GOA (2 Districts)
  {
    stateCode: 'GA',
    stateEn: 'Goa',
    stateHi: 'गोवा',
    districts: [
      ['North Goa', 'उत्तरी गोवा (पणजी)', 15.4909, 73.8278, 'Panaji|पणजी|Mapusa|मापुसा|Ponda|पोंडा', 1],
      ['South Goa', 'दक्षिणी गोवा (मडगांव)', 15.2832, 73.9862, 'Margao|मडगांव|Vasco da Gama|वास्को', 2]
    ]
  },

  // 7. GUJARAT (33 Districts)
  {
    stateCode: 'GJ',
    stateEn: 'Gujarat',
    stateHi: 'गुजरात',
    districts: [
      ['Ahmedabad', 'अहमदाबाद', 23.0225, 72.5714, 'Karnavati|कर्णावती|Amdavad', 1],
      ['Amreli', 'अमरेली', 21.6032, 71.2221, 'Amreli HQ', 3],
      ['Anand', 'आणंद', 22.5645, 72.9289, 'Vallabh Vidyanagar|खंभात', 2],
      ['Aravalli', 'अरावली (मोडासा)', 23.464, 73.298, 'Modasa|मोडासा|Shamlaji|शामलाजी', 3],
      ['Banaskantha', 'बनासकांठा (पालनपुर)', 24.1724, 72.4346, 'Palanpur|पालनपुर|Ambaji|अंबाजी', 2],
      ['Bharuch', 'भरूच', 21.7051, 72.9959, 'Bhrigukachchha|भृगुकच्छ|Broach|Ankleshwar', 2],
      ['Bhavnagar', 'भावनगर', 21.7645, 72.1519, 'Palitana|पालीताना', 2],
      ['Botad', 'बोटाद', 22.171, 71.666, 'Salangpur|सालंगपुर (हनुमान)', 2],
      ['Chhota Udepur', 'छोटा उदेपुर', 22.304, 74.012, 'Chhota Udaipur', 3],
      ['Dahod', 'दाहोद', 22.835, 74.256, 'Dadhipadra', 3],
      ['Dang', 'डांग (आहवा)', 20.753, 73.686, 'Ahwa|आहवा|Saputara', 3],
      ['Devbhumi Dwarka', 'देवभूमि द्वारका', 22.2442, 68.9685, 'Dwarka|द्वारका|Khambhalia|खंभालिया|Nageshwar|Bet Dwarka', 1],
      ['Gandhinagar', 'गांधीनगर', 23.2156, 72.6369, 'Akshardham|कलोल', 1],
      ['Gir Somnath', 'गिर सोमनाथ (वेरावल)', 20.888, 70.401, 'Somnath|सोमनाथ|Veraval|वेरावल|Prabhas Patan', 1],
      ['Jamnagar', 'जामनगर', 22.4707, 70.0577, 'Nawanagar|नवानगर', 2],
      ['Junagadh', 'जूनागढ़', 21.5222, 70.4579, 'Girnar|गिरनार', 2],
      ['Kachchh', 'कच्छ (भुज)', 23.242, 69.6669, 'Bhuj|भुज|Kutch|Gandhidham|गांधीधाम|Mandvi', 2],
      ['Kheda', 'खेड़ा (नडियाद)', 22.6916, 72.8634, 'Nadiad|नडियाद|Dakor|डाकोर', 2],
      ['Mahisagar', 'महीसागर (लुनावाड़ा)', 23.13, 73.61, 'Lunawada|लुनावाड़ा', 3],
      ['Mehsana', 'मेहसाणा', 23.588, 72.3693, 'Mahesana|Unjha|ऊंझा|Modhera|मोढेरा|Vadnagar', 2],
      ['Morbi', 'मोरबी', 22.8173, 70.8377, 'Morvi', 2],
      ['Narmada', 'नर्मदा (राजपीपला)', 21.871, 73.503, 'Rajpipla|राजपीपला|Kevadia|Statue of Unity', 2],
      ['Navsari', 'नवसारी', 20.9467, 72.952, 'Dandi|दांडी', 2],
      ['Panchmahal', 'पंचमहल (गोधरा)', 22.7788, 73.6143, 'Godhra|गोधरा|Pavagadh|पावागढ़', 2],
      ['Patan', 'पाटण', 23.8493, 72.1266, 'Anhilwad Patan|सिद्धपुर|Siddhpur', 2],
      ['Porbandar', 'पोरबंदर', 21.6417, 69.6293, 'Sudamapuri|सुदामापुरी', 2],
      ['Rajkot', 'राजकोट', 22.3039, 70.8022, 'Saurashtra|सौराष्ट्र|Gondal', 1],
      ['Sabarkantha', 'साबरकांठा (हिम्मतनगर)', 23.596, 72.966, 'Himatnagar|हिम्मतनगर|Idar', 3],
      ['Surat', 'सूरत', 21.1702, 72.8311, 'Suryapur|सूर्यपुर|Bardoli', 1],
      ['Surendranagar', 'सुरेंद्रनगर', 22.728, 71.637, 'Wadhwan|वढवाण|Chotila', 2],
      ['Tapi', 'तापी (व्यारा)', 21.11, 73.394, 'Vyara|व्यारा', 3],
      ['Vadodara', 'वडोदरा', 22.3072, 73.1812, 'Baroda|बड़ौदा|संस्कार नगरी', 1],
      ['Valsad', 'वलसाड', 20.5992, 72.9342, 'Bulsar|Vapi|वापी|Udvada', 2],
      ['Vav-Tharad', 'वाव-थराद', 24.391, 71.625, 'Tharad|थराद|Vav|वाव', 3]
    ]
  },

  // 8. HARYANA (22 Districts)
  {
    stateCode: 'HR',
    stateEn: 'Haryana',
    stateHi: 'हरियाणा',
    districts: [
      ['Ambala', 'अंबाला', 30.3782, 76.7767, 'Ambala Cantt|अंबाला छावनी', 2],
      ['Bhiwani', 'भिवानी', 28.7975, 76.1322, 'Loharu', 2],
      ['Charkhi Dadri', 'चरखी दादरी', 28.5921, 76.2653, 'Dadri', 3],
      ['Faridabad', 'फरीदाबाद', 28.4089, 77.3178, 'Ballabgarh|बल्लभगढ़', 1],
      ['Fatehabad', 'फतेहाबाद', 29.5132, 75.451, 'Tohana', 3],
      ['Gurugram', 'गुरुग्राम', 28.4595, 77.0266, 'Gurgaon|गुड़गांव|Manesar', 1],
      ['Hisar', 'हिसार', 29.1492, 75.7217, 'Hissar|Hansi|हांसी|Agroha', 2],
      ['Jhajjar', 'झज्जर', 28.6055, 76.6565, 'Bahadurgarh|बहादुरगढ़|Beri', 2],
      ['Jind', 'जींद', 29.316, 76.314, 'Jayantapuri|जयंतपुरी', 2],
      ['Kaithal', 'कैथल', 29.8015, 76.3996, 'Kapilsthala|कपिलस्थल|Pehowa', 2],
      ['Karnal', 'करनाल', 29.6857, 76.9905, 'Karna Tal', 2],
      ['Kurukshetra', 'कुरुक्षेत्र', 29.9695, 76.8783, 'Dharmakshetra|धर्मक्षेत्र|Thanesar|थानेसर|Jyotisar', 1],
      ['Mahendragarh', 'महेंद्रगढ़ (नारनौल)', 28.044, 76.108, 'Narnaul|नारनौल', 3],
      ['Nuh', 'नूंह (मेवात)', 28.102, 76.993, 'Mewat|मेवात', 3],
      ['Palwal', 'पलवल', 28.1487, 77.332, 'Hodal|होडल', 3],
      ['Panchkula', 'पंचकूला', 30.6942, 76.8606, 'Mansa Devi|मनसा देवी|Pinjore|कालका', 2],
      ['Panipat', 'पानीपत', 29.3909, 76.9635, 'Panduprastha|पांडुप्रस्थ', 2],
      ['Rewari', 'रेवाड़ी', 28.192, 76.619, 'Dharuhera', 2],
      ['Rohtak', 'रोहतक', 28.8955, 76.6066, 'Rohtika', 2],
      ['Sirsa', 'सिरसा', 29.5321, 75.0318, 'Saraswati Nagar', 2],
      ['Sonipat', 'सोनीपत', 28.9931, 77.0151, 'Swarnaprastha|स्वर्णप्रस्थ|Ganaur', 2],
      ['Yamunanagar', 'यमुनानगर', 30.129, 77.2674, 'Jagadhri|जगाधरी|Adi Badri|कपाल मोचन', 2]
    ]
  },

  // 9. HIMACHAL PRADESH (12 Districts)
  {
    stateCode: 'HP',
    stateEn: 'Himachal Pradesh',
    stateHi: 'हिमाचल प्रदेश',
    districts: [
      ['Bilaspur (HP)', 'बिलासपुर (हिमाचल)', 31.326, 76.756, 'Bilaspur|बिलासपुर|Naina Devi|नैना देवी|Kahlur', 2],
      ['Chamba', 'चंबा', 32.5534, 76.1258, 'Dalhousie|डलहौजी|Bharmour|भरमौर (मणिमहेश)', 2],
      ['Hamirpur (HP)', 'हमीरपुर (हिमाचल)', 31.6862, 76.5213, 'Hamirpur|हमीरपुर|Baba Balak Nath|दियोटसिद्ध', 2],
      ['Kangra', 'कांगड़ा (धर्मशाला)', 32.219, 76.3234, 'Dharamshala|धर्मशाला|Jawalamukhi|ज्वालामुखी|Baijnath|बैजनाथ|Palampur|चामुंडा', 1],
      ['Kinnaur', 'किन्नौर (रेकांग पियो)', 31.539, 78.275, 'Reckong Peo|रेकांग पियो|Kalpa|कल्पा', 3],
      ['Kullu', 'कुल्लू', 31.9579, 77.1095, 'Manali|मनाली|Manikaran|मणिकर्ण|Kuluta', 1],
      ['Lahaul and Spiti', 'लाहौल और स्पीति (केलांग)', 32.571, 77.032, 'Keylong|केलांग|Kaza|काजा|Trilokinath', 3],
      ['Mandi', 'मंडी', 31.7087, 76.932, 'Chhoti Kashi|छोटी काशी|Rewalsar|पराशर ऋषि', 2],
      ['Shimla', 'शिमला', 31.1048, 77.1734, 'Simla|Jakhoo|रामपुर बुशहर|सराहन (भीमाकाली)', 1],
      ['Sirmaur', 'सिरमौर (नाहन)', 30.56, 77.294, 'Nahan|नाहन|Paonta Sahib|रेणुकाजी', 2],
      ['Solan', 'सोलन', 30.9045, 77.0967, 'Shoolini|शूलिनी|Baddi|कसौली', 2],
      ['Una', 'ऊना', 31.4685, 76.2708, 'Chintpurni|चिंतपूर्णी', 2]
    ]
  },

  // 10. JHARKHAND (24 Districts)
  {
    stateCode: 'JH',
    stateEn: 'Jharkhand',
    stateHi: 'झारखंड',
    districts: [
      ['Bokaro', 'बोकारो', 23.6693, 86.1511, 'Bokaro Steel City|चास', 2],
      ['Chatra', 'चतरा', 24.206, 84.872, 'Itkhori|भद्रकाली', 3],
      ['Deoghar', 'देवघर', 24.4852, 86.6948, 'Baidyanath Dham|बैद्यनाथ धाम|बाबाधाम|Jasidih', 1],
      ['Dhanbad', 'धनबाद', 23.7957, 86.4304, 'Jharia|झरिया|Coal Capital', 1],
      ['Dumka', 'दुमका', 24.268, 87.249, 'Basukinath|बासुकीनाथ|Santal Pargana', 2],
      ['East Singhbhum', 'पूर्वी सिंहभूम (जमशेदपुर)', 22.8046, 86.2029, 'Jamshedpur|जमशेदपुर|Tatanagar|टाटानगर', 1],
      ['Garhwa', 'गढ़वा', 24.159, 83.809, 'Banshidhar Nagar|बंशीधर नगर', 3],
      ['Giridih', 'गिरिडीह', 24.185, 86.3, 'Parasnath|पारसनाथ (सम्मेद शिखर)', 2],
      ['Godda', 'गोड्डा', 24.826, 87.214, 'Yogini Sthan', 3],
      ['Gumla', 'गुमला', 23.044, 84.542, 'Anjan Dham|अंजन धाम', 3],
      ['Hazaribagh', 'हजारीबाग', 23.9929, 85.3637, 'Hazaribag', 2],
      ['Jamtara', 'जामताड़ा', 23.962, 86.802, 'Mihijam', 3],
      ['Khunti', 'खूंटी', 23.072, 85.278, 'Amreshwar Dham', 3],
      ['Koderma', 'कोडरमा', 24.468, 85.594, 'Jhumri Telaiya|झुमरी तिलैया', 3],
      ['Latehar', 'लातेहार', 23.744, 84.502, 'Netarhat|नेतरहाट', 3],
      ['Lohardaga', 'लोहरदगा', 23.434, 84.682, 'Lohardaga HQ', 3],
      ['Pakur', 'पाकुड़', 24.634, 87.849, 'Pakaur', 3],
      ['Palamu', 'पलामू (मेदिनीनगर)', 24.037, 84.072, 'Medininagar|मेदिनीनगर|Daltonganj|डालटनगंज', 2],
      ['Ramgarh', 'रामगढ़', 23.633, 85.514, 'Rajrappa|रजरप्पा (छिन्नमस्तिका)', 2],
      ['Ranchi', 'रांची', 23.3441, 85.3096, 'Pahari Mandir|हटिया|देवड़ी मंदिर', 1],
      ['Sahebganj', 'साहिबगंज', 25.242, 87.646, 'Rajmahal|राजमहल', 3],
      ['Seraikela Kharsawan', 'सरायकेला खरसावां', 22.701, 85.928, 'Adityapur|आदित्यपुर|Seraikela', 3],
      ['Simdega', 'सिमडेगा', 22.616, 84.502, 'Ramrekha Dham', 3],
      ['West Singhbhum', 'पश्चिमी सिंहभूम (चाईबासा)', 22.552, 85.804, 'Chaibasa|चाईबासा|Chakradharpur', 2]
    ]
  },

  // 11. KARNATAKA (31 Districts)
  {
    stateCode: 'KA',
    stateEn: 'Karnataka',
    stateHi: 'कर्नाटक',
    districts: [
      ['Bagalkot', 'बागलकोट', 16.1691, 75.6615, 'Badami|बादामी|Aihole|Pattadakal', 2],
      ['Ballari', 'बल्लारी', 15.1394, 76.9214, 'Bellary|बेल्लारी', 2],
      ['Belagavi', 'बेलगावी', 15.8497, 74.4977, 'Belgaum|बेलगाम|Savadatti', 1],
      ['Bengaluru Rural', 'बेंगलुरु ग्रामीण', 13.246, 77.712, 'Devanahalli|देवनहल्ली|Doddaballapura', 2],
      ['Bengaluru Urban', 'बेंगलुरु शहरी', 12.9716, 77.5946, 'Bangalore|बेंगलुरु|बंगलौर', 1],
      ['Bidar', 'बीदर', 17.9104, 77.5199, 'Basavakalyan|बसवकल्याण', 2],
      ['Chamarajanagar', 'चामराजनगर', 11.9261, 76.9437, 'Male Mahadeshwara Hills', 3],
      ['Chikkaballapur', 'चिक्कबल्लापुर', 13.4355, 77.7315, 'Nandi Hills|नंदी हिल्स', 3],
      ['Chikkamagaluru', 'चिक्कमगलुरु', 13.3161, 75.772, 'Sringeri|शृंगेरी (शारदा पीठ)|Horanadu', 1],
      ['Chitradurga', 'चित्रदुर्ग', 14.2251, 76.398, 'Chitradurga Fort', 3],
      ['Dakshina Kannada', 'दक्षिण कन्नड़ (मंगलुरु)', 12.9141, 74.856, 'Mangaluru|मंगलुरु|Mangalore|Dharmasthala|धर्मस्थल|Kukke Subramanya', 1],
      ['Davanagere', 'दावणगेरे', 14.4644, 75.9218, 'Davangere', 2],
      ['Dharwad', 'धारवाड़ (हुबली)', 15.4589, 75.0078, 'Hubballi|हुबली|Hubli', 1],
      ['Gadag', 'गदग', 15.4315, 75.6355, 'Gadag-Betageri', 3],
      ['Hassan', 'हासन', 13.0068, 76.0996, 'Belur|बेलूर|Halebidu|Shravanabelagola', 2],
      ['Haveri', 'हावेरी', 14.7951, 75.3991, 'Ranebennur', 3],
      ['Kalaburagi', 'कलबुर्गी', 17.3297, 76.8343, 'Gulbarga|गुलबर्गा|Ganagapur|गाणगापुर', 2],
      ['Kodagu', 'कोडागु (मडिकेरी)', 12.4244, 75.7382, 'Madikeri|मडिकेरी|Coorg|कूर्ग|Talakaveri', 2],
      ['Kolar', 'कोलार', 13.1362, 78.1291, 'KGF|Avani', 3],
      ['Koppal', 'कोप्पल', 15.3505, 76.1553, 'Anegundi|अंजनाद्रि (किष्किंधा)', 2],
      ['Mandya', 'मांड्या', 12.5218, 76.8951, 'Srirangapatna|श्रीरंगपट्टनम|Melukote|मेलुकोटे', 2],
      ['Mysuru', 'मैसूरु', 12.2958, 76.6394, 'Mysore|मैसूर|Chamundi Hills|नंजनगुड', 1],
      ['Raichur', 'रायचूर', 16.212, 77.3439, 'Mantralayam region', 2],
      ['Ramanagara', 'रामनगर', 12.715, 77.281, 'Channapatna', 3],
      ['Shivamogga', 'शिवमोग्गा', 13.9299, 75.5681, 'Shimoga|शिमोगा|Jog Falls', 2],
      ['Tumakuru', 'तुमकुरु', 13.3379, 77.1173, 'Tumkur|तुमकुर|Siddaganga', 2],
      ['Udupi', 'उडुपी', 13.3409, 74.7421, 'Sri Krishna Matha|कोल्लूर (मूकाम्बिका)|Kollur', 1],
      ['Uttara Kannada', 'उत्तर कन्नड़ (कारवार)', 14.8185, 74.1416, 'Karwar|कारवार|Gokarna|गोकर्ण|Murudeshwar|मुरुदेश्वर|Sirsi', 1],
      ['Vijayanagara', 'विजयनगर (होसपेट)', 15.2689, 76.3909, 'Hospet|होसपेट|Hampi|हम्पी (पम्पा क्षेत्र)', 1],
      ['Vijayapura', 'विजयपुरा', 16.8302, 75.71, 'Bijapur|बीजापुर (कर्नाटक)', 2],
      ['Yadgir', 'यादगीर', 16.77, 77.1376, 'Yadagiri', 3]
    ]
  },

  // 12. KERALA (14 Districts)
  {
    stateCode: 'KL',
    stateEn: 'Kerala',
    stateHi: 'केरल',
    districts: [
      ['Alappuzha', 'अलप्पुझा', 9.4981, 76.3388, 'Alleppey|अल्लेप्पी|Ambalappuzha', 2],
      ['Ernakulam', 'एर्नाकुलम (कोच्चि)', 9.9312, 76.2673, 'Kochi|कोच्चि|Cochin|Kalady|कालडी (आदि शंकराचार्य जन्मस्थली)', 1],
      ['Idukki', 'इडुक्की', 9.8494, 76.9809, 'Munnar|मुन्नार|Thodupuzha', 2],
      ['Kannur', 'कन्नूर', 11.8745, 75.3704, 'Cannanore|तलिपरम्बा', 2],
      ['Kasaragod', 'कासरगोड', 12.4996, 74.9869, 'Ananthapura', 3],
      ['Kollam', 'कोल्लम', 8.8932, 76.6141, 'Quilon|क्विलोन', 2],
      ['Kottayam', 'कोट्टायम', 9.5916, 76.5222, 'Ettumanoor|वैक्कम', 2],
      ['Kozhikode', 'कोझिकोड', 11.2588, 75.7804, 'Calicut|कालीकट', 1],
      ['Malappuram', 'मलप्पुरम', 11.051, 76.0711, 'Thirunavaya|तिरुनावया', 2],
      ['Palakkad', 'पलक्कड़', 10.7867, 76.6548, 'Palghat|पालघाट', 2],
      ['Pathanamthitta', 'पथनमथिट्टा', 9.2648, 76.787, 'Sabarimala|सबरीमाला|Aranmula', 1],
      ['Thiruvananthapuram', 'तिरुवनंतपुरम', 8.5241, 76.9366, 'Trivandrum|त्रिवेंद्रम|Padmanabhaswamy|पद्मनाभस्वामी|Attukal', 1],
      ['Thrissur', 'त्रिशूर', 10.5276, 76.2144, 'Guruvayur|गुरुवायूर|Trichur|त्रिचूर', 1],
      ['Wayanad', 'वायनाड (कलपेट्टा)', 11.6103, 76.0827, 'Kalpetta|कलपेट्टा|Thirunelli', 2]
    ]
  },

  // 13. MADHYA PRADESH (55 Districts — Including 2023-2024 New Districts)
  {
    stateCode: 'MP',
    stateEn: 'Madhya Pradesh',
    stateHi: 'मध्य प्रदेश',
    districts: [
      ['Agar Malwa', 'आगर मालवा', 23.712, 76.015, 'Nalkheda|नलखेड़ा (बगलामुखी)', 2],
      ['Alirajpur', 'अलीराजपुर', 22.303, 74.359, 'Alirajpur HQ', 3],
      ['Anuppur', 'अनूपपुर', 23.103, 81.69, 'Amarkantak|अमरकंटक (नर्मदा उद्गम)', 1],
      ['Ashoknagar', 'अशोकनगर', 24.577, 77.728, 'Chanderi|चंदेरी', 3],
      ['Balaghat', 'बालाघाट', 21.8129, 80.1838, 'Malanjkhand', 3],
      ['Barwani', 'बड़वानी', 22.035, 74.903, 'Bawangaja', 3],
      ['Betul', 'बैतूल', 21.901, 77.9, 'Multai|मुलताई (ताप्ती उद्गम)', 2],
      ['Bhind', 'भिंड', 26.564, 78.787, 'Chambal', 3],
      ['Bhopal', 'भोपाल', 23.2599, 77.4126, 'Bhojpal|भोजपाल|Bairagarh', 1],
      ['Burhanpur', 'बुरहानपुर', 21.3104, 76.2294, 'Asirgarh', 3],
      ['Chhatarpur', 'छतरपुर', 24.916, 79.587, 'Khajuraho|खजुराहो|Bageshwar Dham|बागेश्वर धाम (गढा)', 1],
      ['Chhindwara', 'छिंदवाड़ा', 22.0574, 78.9382, 'Jam Sawali', 2],
      ['Damoh', 'दमोह', 23.834, 79.442, 'Kundalpur|बांदकपुर (जागेश्वरनाथ)', 2],
      ['Datia', 'दतिया', 25.666, 78.459, 'Pitambara Peeth|पीताम्बरा पीठ|Sonagiri', 1],
      ['Dewas', 'देवास', 22.9676, 76.0534, 'Chamunda Tekri|चामुंडा टेकरी', 2],
      ['Dhar', 'धार', 22.597, 75.304, 'Bhojshala|भोजशाला|Mandu|मांडू', 2],
      ['Dindori', 'डिंडौरी', 22.942, 81.077, 'Dindori HQ', 3],
      ['Guna', 'गुना', 24.647, 77.311, 'Raghogarh', 2],
      ['Gwalior', 'ग्वालियर', 26.2183, 78.1828, 'Gopachal|गोपाचल|Dabra', 1],
      ['Harda', 'हरदा', 22.34, 77.09, 'Handia|हंडिया (नर्मदा नाभि)', 3],
      ['Indore', 'इंदौर', 22.7196, 75.8577, 'Ahilya Nagari|अहिल्या नगरी|Khajrana|Mhow|महू (जानापाव)', 1],
      ['Jabalpur', 'जबलपुर', 23.1815, 79.9864, 'Sanskardhani|संस्कारधानी|Bhedaghat|भेड़ाघाट|Tripuri', 1],
      ['Jhabua', 'झाबुआ', 22.768, 74.591, 'Jhabua HQ', 3],
      ['Katni', 'कटनी', 23.8343, 80.3894, 'Murwara|मुड़वारा', 2],
      ['Khandwa', 'खंडवा (पूर्वी निमाड़)', 21.8257, 76.3526, 'Omkareshwar|ओंकारेश्वर (ज्योतिर्लिंग)|East Nimar', 1],
      ['Khargone', 'खरगोन (पश्चिमी निमाड़)', 21.823, 75.61, 'Maheshwar|महेश्वर|Mandleshwar|West Nimar', 2],
      ['Maihar', 'मैहर', 24.263, 80.758, 'Maa Sharda Devi|माँ शारदा देवी धाम', 1],
      ['Mandla', 'मंडला', 22.598, 80.371, 'Mahishmati|माहिष्मती', 2],
      ['Mandsaur', 'मंदसौर', 24.0768, 75.0693, 'Dashpur|दशपुर|Pashupatinath|पशुपतिनाथ', 2],
      ['Mauganj', 'मऊगंज', 24.668, 81.878, 'Mauganj District', 3],
      ['Morena', 'मुरैना', 26.4947, 77.994, 'Bateshwar|शनिचरा', 2],
      ['Narmadapuram', 'नर्मदापुरम (होशंगाबाद)', 22.7481, 77.7289, 'Hoshangabad|होशंगाबाद|Sethani Ghat|Pachmarhi|पचमढ़ी', 2],
      ['Narsinghpur', 'नरसिंहपुर', 22.946, 79.193, 'Gadarwara|बरमान घाट', 3],
      ['Neemuch', 'नीमच', 24.476, 74.872, 'Bhadwa Mata', 3],
      ['Niwari', 'निवाड़ी', 25.352, 78.798, 'Orchha|ओरछा (रामराजा सरकार)', 1],
      ['Pandhurna', 'पांढुर्णा', 21.594, 78.525, 'Pandhurna District', 3],
      ['Panna', 'पन्ना', 24.721, 80.188, 'Jugal Kishore|जुगल किशोर', 2],
      ['Raisen', 'रायसेन', 23.331, 77.789, 'Sanchi|सांची|Bhojpur|भोजपुर (भोजेश्वर महादेव)', 2],
      ['Rajgarh', 'राजगढ़', 24.006, 76.727, 'Biaora|ब्यावरा', 3],
      ['Ratlam', 'रतलाम', 23.3315, 75.0367, 'Ratnapuri|रत्नपुरी|Jaora', 2],
      ['Rewa', 'रीवा', 24.5362, 81.3037, 'Vindhya Pradesh|विंध्य प्रदेश', 1],
      ['Sagar', 'सागर', 23.8388, 78.7378, 'Saugor|बीना', 2],
      ['Satna', 'सतना', 24.6005, 80.8322, 'Chitrakoot (MP)|चित्रकूट (म.प्र.)', 1],
      ['Sehore', 'सीहोर', 23.2, 77.08, 'Kubereshwar Dham|कुबेरेश्वर धाम|Salkanpur|सलकनपुर (बिजासन माता)', 2],
      ['Seoni', 'सिवनी', 22.086, 79.543, 'Pench', 3],
      ['Shahdol', 'शहडोल', 23.298, 81.359, 'Virateshwar', 2],
      ['Shajapur', 'शाजापुर', 23.427, 76.273, 'Shujalpur|शुजालपुर', 3],
      ['Sheopur', 'श्योपुर', 25.668, 76.696, 'Kuno', 3],
      ['Shivpuri', 'शिवपुरी', 25.423, 77.661, 'Sipri|नरवर', 2],
      ['Sidhi', 'सीधी', 24.407, 81.881, 'Sanjay Dubri', 3],
      ['Singrauli', 'सिंगरौली (बैढ़न)', 24.199, 82.675, 'Waidhan|बैढ़न', 2],
      ['Tikamgarh', 'टीकमगढ़', 24.745, 78.831, 'Kundeshwar', 3],
      ['Ujjain', 'उज्जैन', 23.1765, 75.7885, 'Avantika|अवन्तिका|Mahakaleshwar|महाकालेश्वर|उज्जयिनी|Nagda', 1],
      ['Umaria', 'उमरिया', 23.524, 80.837, 'Bandhavgarh|बांधवगढ़', 3],
      ['Vidisha', 'विदिशा', 23.5251, 77.8081, 'Besnagar|बेसनगर|भेलसा|Udayagiri', 2]
    ]
  },

  // 14. MAHARASHTRA (36 Districts)
  {
    stateCode: 'MH',
    stateEn: 'Maharashtra',
    stateHi: 'महाराष्ट्र',
    districts: [
      ['Ahilyanagar', 'अहिल्यानगर (अहमदनगर)', 19.0948, 74.748, 'Ahmednagar|अहमदनगर|Shirdi|शिर्डी|Shani Shingnapur|शनि शिंगणापुर', 1],
      ['Akola', 'अकोला', 20.7002, 77.0082, 'Akola HQ', 2],
      ['Amravati', 'अमरावती', 20.932, 77.7523, 'Ambadevi|अम्बादेवी|Chikhaldara', 2],
      ['Beed', 'बीड', 18.9891, 75.7601, 'Parli Vaijnath|परली वैजनाथ (ज्योतिर्लिंग)|Ambejogai', 2],
      ['Bhandara', 'भंडारा', 21.1702, 79.6489, 'Bhandara HQ', 3],
      ['Buldhana', 'बुलढाणा', 20.5292, 76.1842, 'Shegaon|शेगांव (गजानन महाराज)|Lonar', 2],
      ['Chandrapur', 'चंद्रपुर', 19.9615, 79.2961, 'Mahakali|ताडोबा', 2],
      ['Chhatrapati Sambhajinagar', 'छत्रपति संभाजीनगर (औरंगाबाद)', 19.8762, 75.3433, 'Aurangabad|औरंगाबाद|Grishneshwar|घृष्णेश्वर (ज्योतिर्लिंग)|Paithan|पैठण (प्रतिष्ठान)', 1],
      ['Dharashiv', 'धाराशिव (उस्मानाबाद)', 18.186, 76.0419, 'Osmanabad|उस्मानाबाद|Tuljapur|तुलजापुर (तुलजा भवानी)', 1],
      ['Dhule', 'धुले', 20.9042, 74.7749, 'Dhulia|खानदेश', 2],
      ['Gadchiroli', 'गढ़चिरौली', 20.1849, 80.003, 'Markanda', 3],
      ['Gondia', 'गोंदिया', 21.4624, 80.1961, 'Gondiya|गोंदिया', 3],
      ['Hingoli', 'हिंगोली', 19.717, 77.148, 'Aundha Nagnath|औंढा नागनाथ (ज्योतिर्लिंग)', 2],
      ['Jalgaon', 'जलगांव', 21.0077, 75.5626, 'Bhusawal|भुसावल', 2],
      ['Jalna', 'जालना', 19.8347, 75.8816, 'Rajur', 3],
      ['Kolhapur', 'कोल्हापुर', 16.705, 74.2433, 'Karvir|करवीर (महालक्ष्मी अंबाबाई)|Jyotiba', 1],
      ['Latur', 'लातूर', 18.4088, 76.5604, 'Udgir', 2],
      ['Mumbai City', 'मुंबई शहर', 18.9388, 72.8354, 'Mumbai|मुंबई|Bombay|बम्बई|Mumbadevi|सिद्धिविनायक', 1],
      ['Mumbai Suburban', 'मुंबई उपनगर (बांद्रा/अंधेरी)', 19.1136, 72.8697, 'Bandra|बांद्रा|Andheri|अंधेरी|Borivali|बोरीवली|Kurla', 1],
      ['Nagpur', 'नागपुर', 21.1458, 79.0882, 'Ramtek|रामटेक|Orange City', 1],
      ['Nanded', 'नांदेड', 19.1383, 77.321, 'Hazur Sahib|माहूर (रेणुका देवी)', 2],
      ['Nandurbar', 'नंदुरबार', 21.3702, 74.2409, 'Prakash (Dakshin Kashi)', 3],
      ['Nashik', 'नाशिक', 19.9975, 73.7898, 'Nasik|नासिक|Trimbakeshwar|त्र्यम्बकेश्वर (ज्योतिर्लिंग)|Panchavati|पंचवटी|Saptashrungi', 1],
      ['Palghar', 'पालघर', 19.6967, 72.7699, 'Vasai-Virar|वसई-विरार|Dahanu|महालक्ष्मी', 2],
      ['Parbhani', 'परभणी', 19.2608, 76.7748, 'Prabhavatinagar', 3],
      ['Pune', 'पुणे', 18.5204, 73.8567, 'Poona|पूना|Bhimashankar|भीमाशंकर (ज्योतिर्लिंग)|Alandi|आलंदी|Dehu|जेजुरी|अष्टविनायक', 1],
      ['Raigad', 'रायगढ़ (अलीबाग)', 18.6414, 72.8722, 'Alibag|अलीबाग|Panvel|पनवेल|Mahad|पाली (बल्लालेश्वर)', 2],
      ['Ratnagiri', 'रत्नागिरी', 16.9902, 73.312, 'Ganpatipule|गणपतिपुले|Chiplun|राजापुर', 2],
      ['Sangli', 'सांगली', 16.8524, 74.5815, 'Miraj|मिरज|Audumbar', 2],
      ['Satara', 'सतारा', 17.6805, 74.0183, 'Wai|वाई|Mahabaleshwar|महाबलेश्वर|Karad', 2],
      ['Sindhudurg', 'सिंधुदुर्ग (ओरोस)', 16.118, 73.694, 'Sawantwadi|सावंतवाड़ी|Kudal|मालवण', 3],
      ['Solapur', 'सोलापुर', 17.6599, 75.9064, 'Pandharpur|पंढरपुर (विठोबा)|Akkalkot|अक्कलकोट', 1],
      ['Thane', 'ठाणे', 19.2183, 72.9781, 'Kalyan-Dombivli|कल्याण|Navi Mumbai|नवी मुंबई|Ulhasnagar|Bhiwandi|अंबरनाथ', 1],
      ['Wardha', 'वर्धा', 20.7453, 78.6022, 'Sevagram|सेवाग्राम|Hinganghat', 2],
      ['Washim', 'वाशिम', 20.111, 77.133, 'Vatsagulma', 3],
      ['Yavatmal', 'यवतमाल', 20.3888, 78.1204, 'Kalamb', 2]
    ]
  },

  // 15. MANIPUR (16 Districts)
  {
    stateCode: 'MN',
    stateEn: 'Manipur',
    stateHi: 'मणिपुर',
    districts: [
      ['Bishnupur', 'बिष्णुपुर', 24.633, 93.766, 'Moirang|मोइरांग|Loktak', 2],
      ['Chandel', 'चंदेल', 24.316, 94.0, 'Moreh', 3],
      ['Churachandpur', 'चुराचांदपुर', 24.333, 93.683, 'Lamka', 3],
      ['Imphal East', 'इंफाल पूर्व (पोरमपट)', 24.808, 93.963, 'Porompat|Shree Govindajee', 1],
      ['Imphal West', 'इंफाल पश्चिम', 24.817, 93.9368, 'Imphal|इंफाल|Kangla', 1],
      ['Jiribam', 'जिरीबाम', 24.802, 93.122, 'Jiribam HQ', 3],
      ['Kakching', 'ककचिंग', 24.496, 93.982, 'Kakching HQ', 3],
      ['Kamjong', 'कामजोंग', 24.855, 94.513, 'Kamjong HQ', 3],
      ['Kangpokpi', 'कांगपोकपी', 25.151, 93.972, 'Kangpokpi HQ', 3],
      ['Noney', 'नोनी', 24.859, 93.611, 'Longmai', 3],
      ['Pherzawl', 'फेरजॉल', 24.256, 93.266, 'Pherzawl HQ', 3],
      ['Senapati', 'सेनापति', 25.267, 94.017, 'Mao', 3],
      ['Tamenglong', 'तामेंगलोंग', 24.983, 93.5, 'Tamenglong HQ', 3],
      ['Tengnoupal', 'तेंगनौपाल', 24.383, 94.15, 'Tengnoupal HQ', 3],
      ['Thoubal', 'थौबल', 24.633, 94.0, 'Thoubal HQ', 2],
      ['Ukhrul', 'उखरुल', 25.117, 94.367, 'Shirui', 3]
    ]
  },

  // 16. MEGHALAYA (12 Districts)
  {
    stateCode: 'ML',
    stateEn: 'Meghalaya',
    stateHi: 'मेघालय',
    districts: [
      ['East Garo Hills', 'पूर्वी गारो हिल्स (विलियमनगर)', 25.498, 90.618, 'Williamnagar|विलियमनगर', 3],
      ['East Jaintia Hills', 'पूर्वी जयंतिया हिल्स (खलीहरियात)', 25.357, 92.368, 'Khliehriat|खलीहरियात|Nartiang (Durga Shakti Peeth)', 2],
      ['East Khasi Hills', 'पूर्वी खासी हिल्स (शिलांग)', 25.5788, 91.8933, 'Shillong|शिलांग|Cherrapunji|चेरापूंजी (सोहरा)', 1],
      ['Eastern West Khasi Hills', 'पूर्वी-पश्चिमी खासी हिल्स (मैरांग)', 25.565, 91.637, 'Mairang|मैरांग', 3],
      ['North Garo Hills', 'उत्तरी गारो हिल्स (रेसुबेलपारा)', 25.91, 90.6, 'Resubelpara|रेसुबेलपारा', 3],
      ['Ri Bhoi', 'री भोई (नोंगपोह)', 25.9, 91.88, 'Nongpoh|नोंगपोह', 3],
      ['South Garo Hills', 'दक्षिणी गारो हिल्स (बाघमारा)', 25.195, 90.642, 'Baghmara|बाघमारा', 3],
      ['South West Garo Hills', 'दक्षिण-पश्चिमी गारो हिल्स (अम्पति)', 25.457, 89.936, 'Ampati|अम्पति', 3],
      ['South West Khasi Hills', 'दक्षिण-पश्चिमी खासी हिल्स (मावकिरवात)', 25.367, 91.458, 'Mawkyrwat|मावकिरवात', 3],
      ['West Garo Hills', 'पश्चिमी गारो हिल्स (तुरा)', 25.514, 90.203, 'Tura|तुरा', 2],
      ['West Jaintia Hills', 'पश्चिमी जयंतिया हिल्स (जोवाई)', 25.451, 92.196, 'Jowai|जोवाई', 2],
      ['West Khasi Hills', 'पश्चिमी खासी हिल्स (नोंगस्टोइन)', 25.517, 91.267, 'Nongstoin|नोंगस्टोइन', 3]
    ]
  },

  // 17. MIZORAM (11 Districts)
  {
    stateCode: 'MZ',
    stateEn: 'Mizoram',
    stateHi: 'मिजोरम',
    districts: [
      ['Aizawl', 'आइजोल', 23.7271, 92.7176, 'Aizawl City', 1],
      ['Champhai', 'चम्फाई', 23.456, 93.328, 'Champhai HQ', 3],
      ['Hnahthial', 'हनाहथियाल', 22.97, 92.93, 'Hnahthial HQ', 3],
      ['Khawzawl', 'ख्वाजावल', 23.53, 93.18, 'Khawzawl HQ', 3],
      ['Kolasib', 'कोलासिब', 24.224, 92.678, 'Kolasib HQ', 3],
      ['Lawngtlai', 'लॉन्गतलाई', 22.528, 92.894, 'Lawngtlai HQ', 3],
      ['Lunglei', 'लुंगलेई', 22.886, 92.734, 'Lunglei HQ', 2],
      ['Mamit', 'ममित', 23.927, 92.49, 'Mamit HQ', 3],
      ['Saiha', 'सैहा', 22.489, 92.978, 'Siaha', 3],
      ['Saitual', 'सैतुअल', 23.69, 92.96, 'Saitual HQ', 3],
      ['Serchhip', 'सेरछिप', 23.308, 92.842, 'Serchhip HQ', 3]
    ]
  },

  // 18. NAGALAND (16 Districts)
  {
    stateCode: 'NL',
    stateEn: 'Nagaland',
    stateHi: 'नागालैंड',
    districts: [
      ['Chumoukedima', 'चुमौकेदिमा', 25.795, 93.784, 'Chumukedima', 3],
      ['Dimapur', 'दीमापुर', 25.9091, 93.7266, 'Kachari Ruins', 1],
      ['Kiphire', 'किफिरे', 25.894, 94.784, 'Kiphire HQ', 3],
      ['Kohima', 'कोहिमा', 25.6751, 94.1086, 'Kohima Capital', 1],
      ['Longleng', 'लोंगलेंग', 26.469, 94.812, 'Longleng HQ', 3],
      ['Mokokchung', 'मोकोकचुंग', 26.322, 94.518, 'Mokokchung HQ', 2],
      ['Mon', 'मोन', 26.722, 95.03, 'Mon HQ', 3],
      ['Niuland', 'निउलैंड', 25.908, 93.881, 'Niuland HQ', 3],
      ['Noklak', 'नोकलाक', 26.195, 95.008, 'Noklak HQ', 3],
      ['Peren', 'पेरेन', 25.512, 93.739, 'Peren HQ', 3],
      ['Phek', 'फेक', 25.663, 94.479, 'Phek HQ', 3],
      ['Shamator', 'शमातोर', 26.05, 94.75, 'Shamator HQ', 3],
      ['Tseminyu', 'त्सेमिन्यू', 25.92, 94.22, 'Tseminyu HQ', 3],
      ['Tuensang', 'त्युएनसांग', 26.237, 94.814, 'Tuensang HQ', 3],
      ['Wokha', 'वोखा', 26.096, 94.259, 'Wokha HQ', 3],
      ['Zunheboto', 'जुन्हेबोटो', 26.008, 94.524, 'Zunheboto HQ', 3]
    ]
  },

  // 19. ODISHA (30 Districts)
  {
    stateCode: 'OD',
    stateEn: 'Odisha',
    stateHi: 'ओडिशा',
    districts: [
      ['Angul', 'अनुगुल', 20.8409, 85.1016, 'Talcher|तालचेर', 2],
      ['Balangir', 'बलांगीर', 20.7011, 83.4846, 'Bolangir|हरिशंकर', 2],
      ['Balasore', 'बालेश्वर (बालासोर)', 21.4934, 86.9135, 'Baleshwar|चांदीपुर|Remuna', 2],
      ['Bargarh', 'बरगढ़', 21.3344, 83.619, 'Nrusinghanath', 2],
      ['Bhadrak', 'भद्रक', 21.0574, 86.4963, 'Akhandalamani|आरडी', 2],
      ['Boudh', 'बौध', 20.836, 84.327, 'Baudhgarh', 3],
      ['Cuttack', 'कटक', 20.4625, 85.883, 'Kataka|चंडी मंदिर', 1],
      ['Deogarh', 'देवगढ़ (ओडिशा)', 21.538, 84.73, 'Debagarh', 3],
      ['Dhenkanal', 'ढेंकानाल', 20.659, 85.596, 'Kapilash|कपिलाश', 2],
      ['Gajapati', 'गजपति (पारलाखेमुंडी)', 18.778, 84.094, 'Paralakhemundi|पारलाखेमुंडी|Mahendragiri', 3],
      ['Ganjam', 'गंजाम (छत्रपुर/ब्रह्मपुर)', 19.315, 84.7941, 'Berhampur|ब्रह्मपुर|Brahmapur|Tara Tarini|तारा तारिणी|Chhatrapur', 2],
      ['Jagatsinghpur', 'जगतसिंहपुर', 20.254, 86.171, 'Paradeep|पारादीप|Sarala', 2],
      ['Jajpur', 'जाजपुर', 20.848, 86.337, 'Biraja Kshetra|बिरजा क्षेत्र (नाभि गया)', 1],
      ['Jharsuguda', 'झारसुगुड़ा', 21.8554, 84.0062, 'Jharsuguda HQ', 2],
      ['Kalahandi', 'कालाहांडी (भवानीपटना)', 19.907, 83.164, 'Bhawanipatna|भवानीपटना|Manikeswari', 2],
      ['Kandhamal', 'कंधमाल (फुलबनी)', 20.478, 84.234, 'Phulbani|फुलबनी|Daringbadi', 3],
      ['Kendrapara', 'केंद्रपाड़ा', 20.501, 86.416, 'Tulasi Kshetra|बलदेवज्यू', 2],
      ['Kendujhar', 'केंदुझर (क्योंझर)', 21.6289, 85.5817, 'Keonjhar|क्योंझर|Ghatagaon Tarini', 2],
      ['Khordha', 'खोर्धा (भुवनेश्वर)', 20.2961, 85.8245, 'Bhubaneswar|भुवनेश्वर|Ekamra Kshetra|लिंगराज|Khurda', 1],
      ['Koraput', 'कोरापुट', 18.8135, 82.7123, 'Jeypore|जयपुर (ओडिशा)|Gupteswar', 2],
      ['Malkangiri', 'मलकानगिरी', 18.352, 81.892, 'Malkangiri HQ', 3],
      ['Mayurbhanj', 'मयूरभंज (बारीपदा)', 21.932, 86.735, 'Baripada|बारीपदा|Similipal', 2],
      ['Nabarangpur', 'नबरंगपुर', 19.231, 82.548, 'Nowrangpur', 3],
      ['Nayagarh', 'नयागढ़', 20.128, 85.096, 'Kantilo Nilamadhab|कांटिलो नीलमाधव|Odagaon', 2],
      ['Nuapada', 'नुआपाड़ा', 20.809, 82.536, 'Khariar', 3],
      ['Puri', 'पुरी', 19.8135, 85.8312, 'Jagannath Puri|जगन्नाथ पुरी|श्रीक्षेत्र|Konark|कोणार्क|Sakshigopal', 1],
      ['Rayagada', 'रायगड़ा', 19.171, 83.416, 'Majhighariani', 3],
      ['Sambalpur', 'संबलपुर', 21.4669, 83.9812, 'Samaleswari|समलेश्वरी|Hirakud', 1],
      ['Subarnapur', 'सुबर्णपुर (सोनपुर)', 20.833, 83.917, 'Sonepur (Odisha)|सोनपुर', 3],
      ['Sundargarh', 'सुंदरगढ़ (राउरकेला)', 22.2604, 84.8536, 'Rourkela|राउरकेला|Vedvyas', 1]
    ]
  },

  // 20. PUNJAB (23 Districts)
  {
    stateCode: 'PB',
    stateEn: 'Punjab',
    stateHi: 'पंजाब',
    districts: [
      ['Amritsar', 'अमृतसर', 31.634, 74.8723, 'Harmandir Sahib|दुर्गियाना तीर्थ|रामतीर्थ', 1],
      ['Barnala', 'बरनाला', 30.381, 75.547, 'Barnala HQ', 3],
      ['Bathinda', 'बठिंडा', 30.211, 74.9455, 'Bhatinda|दमदमा साहिब', 2],
      ['Faridkot', 'फरीदकोट', 30.676, 74.758, 'Kotkapura', 3],
      ['Fatehgarh Sahib', 'फतेहगढ़ साहिब', 30.643, 76.394, 'Sirhind|सरहिंद|Mandi Gobindgarh', 2],
      ['Fazilka', 'फाजिल्का', 30.4036, 74.028, 'Abohar|अबोहर', 2],
      ['Ferozepur', 'फिरोजपुर', 30.9331, 74.6225, 'Firozpur', 2],
      ['Gurdaspur', 'गुरदासपुर', 32.0419, 75.4053, 'Batala|बटाला|अचलेश्वर धाम|Kalanaur', 2],
      ['Hoshiarpur', 'होशियारपुर', 31.5143, 75.9115, 'Dasuya|दसूहा|चिंतपूर्णी मार्ग', 2],
      ['Jalandhar', 'जालंधर', 31.326, 75.5762, 'Devi Talab|देवी तालाब (शक्तिपीठ)|Jullundur|Phillaur', 1],
      ['Kapurthala', 'कपूरथला', 31.3808, 75.38, 'Phagwara|फगवाड़ा|Sultanpur Lodhi', 2],
      ['Ludhiana', 'लुधियाना', 30.901, 75.8573, 'Khanna|खन्ना|Jagraon', 1],
      ['Malerkotla', 'मलेरकोटला', 30.525, 75.879, 'Malerkotla District', 3],
      ['Mansa', 'मानसा', 29.988, 75.393, 'Mansa (Punjab)', 3],
      ['Moga', 'मोगा', 30.8165, 75.1717, 'Moga HQ', 2],
      ['Pathankot', 'पठानकोट', 32.2643, 75.6421, 'Mukteshwar|चक्की बैंक', 2],
      ['Patiala', 'पटियाला', 30.3398, 76.3869, 'Kali Mata Mandir|राजपुरा|नाभा', 1],
      ['Rupnagar', 'रूपनगर (रोपड़)', 30.9664, 76.5331, 'Ropar|रोपड़|Anandpur Sahib|आनंदपुर साहिब|Nangal', 2],
      ['Sahibzada Ajit Singh Nagar', 'एस.ए.एस. नगर (मोहाली)', 30.7046, 76.7179, 'Mohali|मोहाली|Zirakpur|खरड़', 1],
      ['Sangrur', 'संगरूर', 30.2458, 75.8421, 'Sunam|सुनाम|Dhuri', 2],
      ['Shahid Bhagat Singh Nagar', 'शहीद भगत सिंह नगर (नवांशहर)', 31.125, 76.118, 'Nawanshahr|नवांशहर|Banga', 3],
      ['Sri Muktsar Sahib', 'श्री मुक्तसर साहिब', 30.4762, 74.5122, 'Muktsar|मुक्तसर|Malout', 2],
      ['Tarn Taran', 'तरनतारन', 31.4519, 74.9278, 'Goindwal Sahib|खडूर साहिब', 2]
    ]
  },

  // 21. RAJASTHAN (50 Districts — Including 2023 Reorganization)
  {
    stateCode: 'RJ',
    stateEn: 'Rajasthan',
    stateHi: 'राजस्थान',
    districts: [
      ['Ajmer', 'अजमेर', 26.4499, 74.6399, 'Pushkar|पुष्कर (ब्रह्मा मंदिर)|Kishangarh|किशनगढ़', 1],
      ['Alwar', 'अलवर', 27.553, 76.6346, 'Matsya Nagar|मत्स्य नगर|पांडुपोल|भर्तहरी', 2],
      ['Anupgarh', 'अनूपगढ़', 29.191, 73.208, 'Anupgarh District', 3],
      ['Balotra', 'बालोतरा', 25.833, 72.24, 'Jasol|जसोल (राणी भटियाणी)|Nakoda|नाकोड़ा', 2],
      ['Banswara', 'बांसवाड़ा', 23.5461, 74.4349, 'Tripura Sundari|त्रिपुरा सुंदरी', 2],
      ['Baran', 'बारां', 25.1011, 76.5132, 'Sitabari', 3],
      ['Barmer', 'बाड़मेर', 25.7521, 71.3967, 'Kiradu|किराडू', 2],
      ['Beawar', 'ब्यावर', 26.101, 74.319, 'Beawar District', 2],
      ['Bharatpur', 'भरतपुर', 27.2152, 77.503, 'Lohagarh|लोहागढ़|Brij|बृज क्षेत्र', 2],
      ['Bhilwara', 'भीलवाड़ा', 25.3407, 74.6313, 'Mandalgarh|आसींद (सवाई भोज)', 2],
      ['Bikaner', 'बीकानेर', 28.0229, 73.3119, 'Deshnok|देशनोक (करणी माता)|Kolayat|कोलायत (कपिल मुनि)', 1],
      ['Bundi', 'बूंदी', 25.4385, 75.6374, 'Chhoti Kashi|छोटी काशी (हाड़ौती)', 2],
      ['Chittorgarh', 'चित्तौड़गढ़', 24.8887, 74.6269, 'Sanwaliya Seth|सांवलिया सेठ (मंडफिया)|मेवाड़', 1],
      ['Churu', 'चूरू', 28.292, 74.9672, 'Salasar Balaji|सालासर बालाजी|Sujangarh', 1],
      ['Dausa', 'दौसा', 26.8917, 76.3358, 'Mehandipur Balaji|मेहंदीपुर बालाजी|Abhaneri', 1],
      ['Deeg', 'डीग', 27.472, 77.327, 'Kaman|कामां (कामवन)', 2],
      ['Dholpur', 'धौलपुर', 26.7025, 77.8934, 'Machkund|मचकुंड', 3],
      ['Didwana-Kuchaman', 'डीडवाना-कुचामन', 27.4, 74.57, 'Didwana|डीडवाना|Kuchaman City|कुचामन', 2],
      ['Dudu', 'दूदू', 26.682, 75.232, 'Dudu District', 3],
      ['Dungarpur', 'डूंगरपुर', 23.8417, 73.7147, 'Beneshwar Dham|बेणेश्वर धाम', 2],
      ['Gangapur City', 'गंगापुर सिटी', 26.472, 76.728, 'Gangapur', 3],
      ['Hanumangarh', 'हनुमानगढ़', 29.5815, 74.3294, 'Gogamedi|गोगामेड़ी|Bhatner|भटनेर', 2],
      ['Jaipur', 'जयपुर', 26.9124, 75.7873, 'Pink City|गुलाबी नगरी|Govind Dev Ji|आमेर|गल्ताजी', 1],
      ['Jaipur Rural', 'जयपुर ग्रामीण', 27.16, 75.72, 'Chomu|चोमू|Shakambhari|शाकम्भरी (सांभर)', 2],
      ['Jaisalmer', 'जैसलमेर', 26.9157, 70.9083, 'Ramdevra|रामदेवरा (रुणिचा)|Tanot Mata|तनोट माता', 1],
      ['Jalore', 'जालोर', 25.3459, 72.6155, 'Sunda Mata|सुंधा माता|Bhinmal|भीनमाल', 2],
      ['Jhalawar', 'झालावाड़', 24.5973, 76.161, 'Jhalrapatan|झालरापाटन', 2],
      ['Jhunjhunu', 'झुंझुनू', 28.1289, 75.3995, 'Rani Sati|रानी सती|Lohargal|लोहार्गल|Pilani|पिलानी', 1],
      ['Jodhpur', 'जोधपुर', 26.2389, 73.0243, 'Marwar|मारवाड़|सूर्यनगरी|Osian|ओसियां', 1],
      ['Jodhpur Rural', 'जोधपुर ग्रामीण', 26.45, 72.95, 'Bilara|बिलाड़ा', 3],
      ['Karauli', 'करौली', 26.498, 77.027, 'Kaila Devi|कैला देवी|मदन मोहन जी', 1],
      ['Kekri', 'केकड़ी', 25.973, 75.152, 'Kekri District', 3],
      ['Khairthal-Tijara', 'खैरथल-तिजारा', 27.802, 76.636, 'Bhiwadi|भिवाड़ी|Tijara|तिजारा', 2],
      ['Kota', 'कोटा', 25.2138, 75.8648, 'Hadoti|हाड़ौती|मथुराधीश', 1],
      ['Kotputli-Behror', 'कोटपूतली-बहरोड़', 27.705, 76.199, 'Kotputli|कोटपूतली|Behror|बहरोड़', 2],
      ['Nagaur', 'नागौर', 27.2038, 73.7339, 'Merta City|मेड़ता (मीराबाई)|Kharnal', 2],
      ['Neem Ka Thana', 'नीम का थाना', 27.738, 75.783, 'Ganeshwar|गणेश्वर', 3],
      ['Pali', 'पाली', 25.7711, 73.3234, 'Ranakpur|रणकपुर|Sojat|सोजत|फालना', 2],
      ['Phalodi', 'फलौदी', 27.131, 72.368, 'Latiyal Mata|रामदेवरा मार्ग', 2],
      ['Pratapgarh (RJ)', 'प्रतापगढ़ (राजस्थान)', 24.032, 74.781, 'Pratapgarh|प्रतापगढ़|Gautameshwar', 3],
      ['Rajsamand', 'राजसमंद', 25.0717, 73.8834, 'Nathdwara|नाथद्वारा (श्रीनाथजी)|Kankroli|द्वारकाधीश|Charbhuja', 1],
      ['Salumbar', 'सलूम्बर', 24.134, 74.044, 'Jaisamand|जयसमंद', 3],
      ['Sanchore', 'सांचौर', 24.755, 71.773, 'Satyapur|सत्यपुर', 3],
      ['Sawai Madhopur', 'सवाई माधोपुर', 26.0173, 76.3426, 'Ranthambore|रणथंभौर (त्रिनेत्र गणेश)|Chauth Ka Barwara', 1],
      ['Shahpura', 'शाहपुरा (भीलवाड़ा)', 25.629, 74.922, 'Ramdwara|रामद्वारा', 3],
      ['Sikar', 'सीकर', 27.6094, 75.1399, 'Khatu Shyam Ji|खाटू श्याम जी|Jeenmata|जीणमाता|Fatehpur|फतेहपुर शेखावाटी', 1],
      ['Sirohi', 'सिरोही', 24.8826, 72.8589, 'Mount Abu|माउंट आबू (अर्बुदा देवी)|Abu Road', 2],
      ['Sri Ganganagar', 'श्रीगंगानगर', 29.9038, 73.8772, 'Ganganagar|गंगानगर', 2],
      ['Tonk', 'टोंक', 26.162, 75.7895, 'Diggi Kalyan Ji|डिग्गी कल्याण जी|Banasthali|वनस्थली', 2],
      ['Udaipur', 'उदयपुर', 24.5854, 73.7125, 'Mewar|मेवाड़|Eklingji|एकलिंगजी|जगदीश मंदिर|City of Lakes', 1]
    ]
  },

  // 22. SIKKIM (6 Districts)
  {
    stateCode: 'SK',
    stateEn: 'Sikkim',
    stateHi: 'सिक्किम',
    districts: [
      ['Gangtok', 'गंगटोक (पूर्वी सिक्किम)', 27.3389, 88.6065, 'East Sikkim|रूमटेक|नाथुला', 1],
      ['Gyalshing', 'ग्यालशिंग (पश्चिमी सिक्किम)', 27.289, 88.257, 'West Sikkim|Pelling|पेलिंग', 2],
      ['Mangan', 'मंगन (उत्तरी सिक्किम)', 27.509, 88.532, 'North Sikkim|Lachen|Lachung|गुरुडोंगमर', 3],
      ['Namchi', 'नामची (दक्षिणी सिक्किम)', 27.167, 88.363, 'South Sikkim|Char Dham Siddhesvara|चारधाम सिद्धेश्वर', 2],
      ['Pakyong', 'पाकयोंग', 27.234, 88.596, 'Pakyong Airport', 3],
      ['Soreng', 'सोरेंग', 27.171, 88.2, 'Soreng District', 3]
    ]
  },

  // 23. TAMIL NADU (38 Districts)
  {
    stateCode: 'TN',
    stateEn: 'Tamil Nadu',
    stateHi: 'तमिलनाडु',
    districts: [
      ['Ariyalur', 'अरियालुर', 11.1401, 79.0786, 'Gangaikonda Cholapuram', 3],
      ['Chengalpattu', 'चेंगलपट्टू', 12.6819, 79.9888, 'Mahabalipuram|महाबलीपुरम (मामल्लपुरम)|Tambaram', 2],
      ['Chennai', 'चेन्नई', 13.0827, 80.2707, 'Madras|मद्रास|Mylapore|कपालेश्वारर|पार्थसारथी', 1],
      ['Coimbatore', 'कोयंबटूर', 11.0168, 76.9558, 'Kovai|कोवई|Marudamalai|Isha Adiyogi|पेरूर', 1],
      ['Cuddalore', 'कुड्डालोर', 11.748, 79.7714, 'Chidambaram|चिदम्बरम (नटराज - आकाश लिंगम)', 1],
      ['Dharmapuri', 'धर्मपुरी', 12.1211, 78.1582, 'Hogenakkal', 3],
      ['Dindigul', 'डिंडीगुल', 10.3673, 77.9803, 'Palani|पलनी (मुरुगन)|Kodaikanal|कोडाइकनाल', 2],
      ['Erode', 'इरोड', 11.341, 77.7172, 'Bhavani Sangameshwarar', 2],
      ['Kallakurichi', 'कल्लाकुरिची', 11.738, 78.963, 'Ulundurpet', 3],
      ['Kanchipuram', 'कांचीपुरम', 12.8342, 79.7036, 'Kanchi|कांची (कामाक्षी अम्मन, एकम्बरनाथ, वरदराज पेरुमल)|सप्तपुरी', 1],
      ['Kanniyakumari', 'कन्याकुमारी (नागरकोइल)', 8.0883, 77.5385, 'Kanyakumari|Nagercoil|नागरकोइल|Suchindram|सुचीन्द्रम', 1],
      ['Karur', 'करूर', 10.9601, 78.0766, 'Pasupatheeswarar', 2],
      ['Krishnagiri', 'कृष्णागिरी', 12.5186, 78.2137, 'Hosur|होसुर', 2],
      ['Madurai', 'मदुरै', 9.9252, 78.1198, 'Meenakshi Amman|मीनाक्षी सुन्दरेश्वर|मदुरई|Tiruparankundram', 1],
      ['Mayiladuthurai', 'मयिलादुथुराई', 11.1018, 79.6522, 'Mayavaram|मायावरम|Vaitheeswaran Koil|वैथीश्वरन कोइल', 2],
      ['Nagapattinam', 'नागपट्टिनम', 10.7672, 79.8449, 'Sikkal|सिक्कल|Thirukkuvalai|नीलायदाक्षी', 2],
      ['Namakkal', 'नमक्कल', 11.2189, 78.1674, 'Anjaneyar|तिरुचेंगोडे', 2],
      ['Nilgiris', 'नीलगिरी (ऊटी)', 11.4102, 76.695, 'Udhagamandalam|उदगमंडलम|Ooty|ऊटी|Coonoor', 2],
      ['Perambalur', 'पेरम्बलुर', 11.2342, 78.8807, 'Perambalur HQ', 3],
      ['Pudukkottai', 'पुदुक्कोट्टई', 10.3797, 78.8208, 'Avudaiyarkoil', 3],
      ['Ramanathapuram', 'रामनाथपुरम', 9.3639, 78.8395, 'Rameswaram|रामेश्वरम (ज्योतिर्लिंग - चारधाम)|Dhanushkodi|धनुषकोटि', 1],
      ['Ranipet', 'रानीपेट', 12.927, 79.333, 'Sholinghur|शोलिंगुर (नरसिंह)|Arakkonam', 2],
      ['Salem', 'सेलम', 11.6643, 78.146, 'Yercaud|कोट्टई मरिअम्मन', 2],
      ['Sivaganga', 'शिवगंगा', 9.8433, 78.4809, 'Karaikudi|कारैकुडी|Pillayarpatti|पिल्लयारपट्टी', 2],
      ['Tenkasi', 'तेनकासी', 8.9594, 77.3161, 'Courtallam|कुट्रालम|काशी विश्वनाथर', 2],
      ['Thanjavur', 'तंजावुर', 10.787, 79.1378, 'Tanjore|तंजौर (बृहदीश्वर मंदिर)|Kumbakonam|कुंभकोणम (नवग्रह स्थल)', 1],
      ['Theni', 'थेनी', 10.0104, 77.4768, 'Suruli Falls', 3],
      ['Thoothukudi', 'थूथुकुडी (तूतीकोरिन)', 8.7642, 78.1348, 'Tuticorin|तूतीकोरिन|Tiruchendur|तिरुचेंदूर (मुरुगन)', 1],
      ['Tiruchirappalli', 'तिरुचिरापल्ली', 10.7905, 78.7047, 'Trichy|त्रिची|Srirangam|श्रीरंगम (रंगनाथस्वामी)|Jambukeswarar|जम्बुकेश्वर', 1],
      ['Tirunelveli', 'तिरुनेलवेली', 8.7139, 77.7567, 'Nellaiappar|नेल्लईअप्पर', 2],
      ['Tirupathur', 'तिरुपत्तूर', 12.495, 78.567, 'Vaniyambadi|Ambur', 3],
      ['Tiruppur', 'तिरुपुर', 11.1085, 77.3411, 'Avinashi|अविनाशी', 2],
      ['Tiruvallur', 'तिरुवल्लूर', 13.143, 79.908, 'Tiruttani|तिरुत्तनी (मुरुगन)|वीरराघव', 2],
      ['Tiruvannamalai', 'तिरुवन्नामलाई', 12.2253, 79.0747, 'Arunachaleswarar|अरुणाचलेश्वर (अग्नि लिंगम)|गिरिवलम', 1],
      ['Tiruvarur', 'तिरुवारूर', 10.7725, 79.6368, 'Thyagaraja Temple|त्यागराज स्वामी|मन्नारगुडी', 2],
      ['Vellore', 'वेल्लोर', 12.9165, 79.1325, 'Sripuram Golden Temple|श्रीपुरम स्वर्ण मंदिर|जगन्नाथ', 1],
      ['Viluppuram', 'विलुप्पुरम', 11.9401, 79.4861, 'Gingee|तिंडीवनम', 3],
      ['Virudhunagar', 'विरुधुनगर', 9.568, 77.9624, 'Srivilliputhur|श्रीविल्लीपुथुर (आंडाल)|Sivakasi|शिवाकाशी', 2]
    ]
  },

  // 24. TELANGANA (33 Districts)
  {
    stateCode: 'TG',
    stateEn: 'Telangana',
    stateHi: 'तेलंगाना',
    districts: [
      ['Adilabad', 'आदिलाबाद', 19.6641, 78.532, 'Adilabad HQ', 3],
      ['Bhadradri Kothagudem', 'भद्राद्री कोठागुडेम', 17.556, 80.619, 'Bhadrachalam|भद्राचलम (सीतारामचंद्र स्वामी)|Kothagudem', 1],
      ['Hanumakonda', 'हनुमकोंडा (वारंगल शहर)', 18.0005, 79.5882, 'Thousand Pillar Temple|भद्रकाली', 2],
      ['Hyderabad', 'हैदराबाद', 17.385, 78.4867, 'Bhagyanagar|भाग्यनगर|Secunderabad|सिकंदराबाद|बिड़ला मंदिर', 1],
      ['Jagtial', 'जगतियाल', 18.7909, 78.912, 'Dharmapuri (TG)|धर्मपुरी (लक्ष्मी नरसिंह)|कोंडागट्टू', 2],
      ['Jangaon', 'जनगांव', 17.725, 79.152, 'Palakurthi', 3],
      ['Jayashankar Bhupalpally', 'जयशंकर भूपालपल्ली', 18.435, 79.865, 'Kaleshwaram|कालेश्वरम (मुक्तेश्वर स्वामी)', 2],
      ['Jogulamba Gadwal', 'जोगुलाम्बा गदवाल', 16.234, 77.806, 'Alampur|आलमपुर (जोगुलाम्बा शक्तिपीठ)', 2],
      ['Kamareddy', 'कामारेड्डी', 18.321, 78.34, 'Biknoor', 3],
      ['Karimnagar', 'करीमनगर', 18.4386, 79.1288, 'Elgandal', 2],
      ['Khammam', 'खम्मम', 17.2473, 80.1514, 'Stambhadri', 2],
      ['Kumuram Bheem Asifabad', 'कुमुरम भीम आसिफाबाद', 19.36, 79.288, 'Asifabad|आसिफाबाद', 3],
      ['Mahabubabad', 'महबूबाबाद', 17.598, 80.003, 'Kuravi Veerabhadra', 3],
      ['Mahabubnagar', 'महबूबनगर', 16.7488, 78.0035, 'Palamuru|पालमुरु|Manyamkonda', 2],
      ['Mancherial', 'मंचेरियल', 18.871, 79.444, 'Mancherial HQ', 3],
      ['Medak', 'मेदक', 18.046, 78.261, 'Edupayala', 3],
      ['Medchal-Malkajgiri', 'मेडचल-मल्काजगिरी', 17.63, 78.484, 'Keesaragutta|कीसरगुट्टा|Alwal|Uppal', 2],
      ['Mulugu', 'मुलुगु', 18.191, 79.943, 'Ramappa Temple|रामप्पा मंदिर|Medaram', 2],
      ['Nagarkurnool', 'नागरकुरनूल', 16.484, 78.322, 'Srisailam Highway', 3],
      ['Nalgonda', 'नलगोंडा', 17.0575, 79.2684, 'Nilagiri', 2],
      ['Narayanpet', 'नारायणपेट', 16.744, 77.496, 'Maktal', 3],
      ['Nirmal', 'निर्मल', 19.096, 78.344, 'Basar|बासर (ज्ञान सरस्वती मंदिर)', 1],
      ['Nizamabad', 'निजामाबाद', 18.6725, 78.0941, 'Indur|इंदूर', 2],
      ['Peddapalli', 'पेद्दापल्ली', 18.615, 79.376, 'Ramagundam|रामागुंडम', 2],
      ['Rajanna Sircilla', 'राजन्ना सिरसिला', 18.388, 78.81, 'Vemulawada|वेमुलावाड़ा (राजराजेश्वर स्वामी)', 1],
      ['Ranga Reddy', 'रंगारेड्डी (शमशाबाद)', 17.24, 78.429, 'Shamshabad|शमशाबाद|Chilkur Balaji|चिलकुर बालाजी|Muchintal (Statue of Equality)', 1],
      ['Sangareddy', 'संगारेड्डी', 17.619, 78.082, 'Jharasangam (Ketaki Sangameshwara)', 2],
      ['Siddipet', 'सिद्दीपेट', 18.1018, 78.852, 'Komuravelli', 2],
      ['Suryapet', 'सूर्यापेट', 17.1415, 79.6236, 'Mattapalli (Narasimha)', 3],
      ['Vikarabad', 'विकाराबाद', 17.336, 77.904, 'Ananthagiri Hills', 3],
      ['Wanaparthy', 'वनपर्थी', 16.362, 78.063, 'Srirangapur', 3],
      ['Warangal', 'वारंगल', 17.9689, 79.5941, 'Orugallu|ओरुगल्लु|एकशिला नगर', 1],
      ['Yadadri Bhuvanagiri', 'यादाद्री भुवनगिरी', 17.588, 78.948, 'Yadagirigutta|यादगिरिगुट्टा (लक्ष्मी नरसिंह स्वामी)|Bhongir', 1]
    ]
  },

  // 25. TRIPURA (8 Districts)
  {
    stateCode: 'TR',
    stateEn: 'Tripura',
    stateHi: 'त्रिपुरा',
    districts: [
      ['Dhalai', 'धलाई (अम्बासा)', 23.922, 91.854, 'Ambassa|अम्बासा', 3],
      ['Gomati', 'गोमती (उदयपुर)', 23.533, 91.483, 'Udaipur (Tripura)|त्रिपुर सुंदरी शक्तिपीठ (माताबारी)', 1],
      ['Khowai', 'खोवाई', 24.066, 91.605, 'Khowai HQ', 3],
      ['North Tripura', 'उत्तरी त्रिपुरा (धर्मनगर)', 24.367, 92.167, 'Dharmanagar|धर्मनगर', 2],
      ['Sepahijala', 'सिपाहीजाला (बिश्रामगंज)', 23.6, 91.35, 'Bishramganj', 3],
      ['South Tripura', 'दक्षिणी त्रिपुरा (बेलोनिया)', 23.25, 91.45, 'Belonia|बेलोनिया|Sabroom', 3],
      ['Unakoti', 'उनाकोटी (कैलाशहर)', 24.316, 92.016, 'Kailashahar|कैलाशहर|Unakoti Shaiva Tirtha', 2],
      ['West Tripura', 'पश्चिमी त्रिपुरा (अगरतला)', 23.8315, 91.2868, 'Agartala|अगरतला|चतुरदश देवता मंदिर', 1]
    ]
  },

  // 26. UTTAR PRADESH (75 Districts — All 75 Official Districts)
  {
    stateCode: 'UP',
    stateEn: 'Uttar Pradesh',
    stateHi: 'उत्तर प्रदेश',
    districts: [
      ['Agra', 'आगरा', 27.1767, 78.0081, 'Bateshwar|बटेश्वर (महादेव)|Fatehpur Sikri|आगरावन', 1],
      ['Aligarh', 'अलीगढ़', 27.8974, 78.088, 'Koil|कोइल|हरिगढ़|Khereshwar', 1],
      ['Ambedkar Nagar', 'अंबेडकर नगर (अकबरपुर)', 26.428, 82.535, 'Akbarpur|अकबरपुर|Tanda', 3],
      ['Amethi', 'अमेठी (गौरीगंज)', 26.159, 81.808, 'Gauriganj|गौरीगंज|जायस', 2],
      ['Amroha', 'अमरोहा', 28.9044, 78.4673, 'Jyotiba Phule Nagar|गजरौला|तिगरी धाम', 2],
      ['Auraiya', 'औरैया', 26.465, 79.509, 'Dibiyapur', 3],
      ['Ayodhya', 'अयोध्या', 26.7922, 82.1998, 'Shri Ram Janmabhoomi|श्रीराम जन्मभूमि|Faizabad|फैजाबाद|Saket|साकेत|सप्तपुरी', 1],
      ['Azamgarh', 'आजमगढ़', 26.0739, 83.1859, 'Durvasa Ashram|दुर्वासा आश्रम', 2],
      ['Baghpat', 'बागपत', 28.945, 77.222, 'Vyaghraprastha|व्याघ्रप्रस्थ|बरनावा (लाक्षागृह)|Baraut', 2],
      ['Bahraich', 'बहराइच', 27.5742, 81.5947, 'Balark Rishi|बहराइच', 2],
      ['Ballia', 'बलिया', 25.758, 84.149, 'Bhrigu Kshetra|भृगु क्षेत्र (ददरी)', 2],
      ['Balrampur', 'बलरामपुर', 27.429, 82.18, 'Tulsipur|तुलसीपुर (देवीपाटन शक्तिपीठ)', 1],
      ['Banda', 'बांदा', 25.4763, 80.3395, 'Kalinjar|कालिंजर (नीलकंठ महादेव)', 2],
      ['Barabanki', 'बाराबंकी', 26.9268, 81.1834, 'Lodheshwar Mahadev|लोधेश्वर महादेव|देवा', 2],
      ['Bareilly', 'बरेली', 28.367, 79.4304, 'Nath Nagari|नाथ नगरी|Ahichchhatra|अहिच्छत्र|आंवला', 1],
      ['Basti', 'बस्ती', 26.798, 82.735, 'Makhauda Dham|मखौड़ा धाम (पुत्रेष्टि यज्ञ स्थली)', 2],
      ['Bhadohi', 'भदोही (ज्ञानपुर)', 25.394, 82.57, 'Sant Ravidas Nagar|ज्ञानपुर|सीता समाहित स्थल (सीतामढ़ी उ.प्र.)', 2],
      ['Bijnor', 'बिजनौर', 29.3732, 78.1351, 'Vidur Kuti|विदुर कुटी|नजीबाबाद|धामपुर', 2],
      ['Budaun', 'बदायूँ', 28.0362, 79.1263, 'Badayun|कछला गंगा घाट', 2],
      ['Bulandshahr', 'बुलंदशहर', 28.407, 77.8498, 'Anupshahr|अनूपशहर|Narora|नरौरा|Khurja|खुर्जा|आहार', 2],
      ['Chandauli', 'चंदौली', 25.263, 83.268, 'Pt. Deen Dayal Upadhyaya Nagar|मुगलसराय|चकिया', 2],
      ['Chitrakoot', 'चित्रकूट (कर्वी)', 25.201, 80.859, 'Karwi|कर्वी|कामतानाथ|रामघाट|गुप्त गोदावरी', 1],
      ['Deoria', 'देवरिया', 26.5024, 83.7791, 'Devaranya|देवारण्य (देवरहा बाबा)', 2],
      ['Etah', 'एटा', 27.558, 78.662, 'Jalesar|पटना पक्षी विहार', 3],
      ['Etawah', 'इटावा', 26.7769, 79.0214, 'Pachnada|पचनदा (पंचनद संगम)|इष्टिकापुरी', 2],
      ['Farrukhabad', 'फर्रुखाबाद (फतेहगढ़)', 27.3882, 79.5803, 'Panchal|पांचाल|Sankisa|संकिसा|कम्पिल (द्रौपदी जन्मस्थली)|शृंगीरामपुर', 2],
      ['Fatehpur', 'फतेहपुर', 25.9277, 80.8128, 'Bhitargaon|भृगु आश्रम (भिटौरा)', 2],
      ['Firozabad', 'फिरोजाबाद', 27.1592, 78.3957, 'Suhag Nagari|सुहाग नगरी|Shikohabad|टूंडला', 2],
      ['Gautam Buddha Nagar', 'गौतम बुद्ध नगर (नोएडा)', 28.5355, 77.391, 'Noida|नोएडा|Greater Noida|ग्रेटर नोएडा|Dadri|जेवर', 1],
      ['Ghaziabad', 'गाजियाबाद', 28.6692, 77.4538, 'Dudhambaleshwar|दुधेश्वर नाथ|Modinagar|लोनी|इंदिरापुरम', 1],
      ['Ghazipur', 'गाजीपुर', 25.584, 83.577, 'Gadhi Puri|गाधिपुरी (जमदग्नि आश्रम)|सैदपुर', 2],
      ['Gonda', 'गोंडा', 27.134, 81.9619, 'Paska (Sukarkhet)|छपिया (स्वामीनारायण जन्मस्थली)', 2],
      ['Gorakhpur', 'गोरखपुर', 26.7606, 83.3732, 'Gorakhnath Mandir|गोरखनाथ मंदिर|Geeta Press|गीता प्रेस', 1],
      ['Hamirpur (UP)', 'हमीरपुर (उत्तर प्रदेश)', 25.955, 80.148, 'Hamirpur|हमीरपुर|Rath|राठ|यमुना-बेतवा संगम', 3],
      ['Hapur', 'हापुड़', 28.7306, 77.7759, 'Garhmukteshwar|गढ़मुक्तेश्वर (ब्रजघाट गंगा)|पिलखुवा', 1],
      ['Hardoi', 'हरदोई', 27.3964, 80.125, 'Haridrohi|प्रह्लाद नगरी|हत्था हरण (नेमिश क्षेत्र)', 2],
      ['Hathras', 'हाथरस', 27.598, 78.052, 'Mahamaya Nagar|दाऊजी महाराज', 2],
      ['Jalaun', 'जालौन (उरई)', 25.989, 79.45, 'Orai|उरई|कालपी (वेदव्यास जन्मस्थली)|Kalpi', 2],
      ['Jaunpur', 'जौनपुर', 25.7464, 82.6837, 'Yavanpur|शीतला चौकियां धाम|जमदग्नि तपोभूमि', 2],
      ['Jhansi', 'झांसी', 25.4484, 78.5685, 'Bundelkhand|बुंदेलखंड|मऊरानीपुर', 1],
      ['Kannauj', 'कन्नौज', 27.0514, 79.9137, 'Kanyakubja|कान्यकुब्ज|इत्र नगरी|गौरीशंकर मंदिर', 1],
      ['Kanpur Dehat', 'कानपुर देहात (अकबरपुर माती)', 26.38, 79.95, 'Akbarpur-Mati|माती|बिठूर क्षेत्र', 3],
      ['Kanpur Nagar', 'कानपुर नगर', 26.4499, 80.3319, 'Kanpur|कानपुर|Bithoor|बिठूर (वाल्मीकि आश्रम, ब्रह्मावर्त घाट)|आनंदेश्वर', 1],
      ['Kasganj', 'कासगंज', 27.808, 78.646, 'Soron Shukar Kshetra|सोरों शूकर क्षेत्र (वराह तीर्थ)', 1],
      ['Kaushambi', 'कौशाम्बी (मंझनपुर)', 25.532, 81.378, 'Manjhanpur|मंझनपुर|कड़ा धाम (शीतला माता शक्तिपीठ)', 2],
      ['Kushinagar', 'कुशीनगर (पडरौना)', 26.7405, 83.8888, 'Padrauna|पडरौना|कुशीनारा', 2],
      ['Lakhimpur Kheri', 'लखीमपुर खीरी', 27.9462, 80.7787, 'Lakhimpur|लखीमपुर|Gola Gokarannath|गोला गोकर्णनाथ (छोटी काशी)|दुधवा', 2],
      ['Lalitpur', 'ललितपुर', 24.691, 78.413, 'Deogarh (UP)|देवगढ़ (दशावतार विष्णु मंदिर)', 2],
      ['Lucknow', 'लखनऊ', 26.8467, 80.9462, 'Lakshmanpuri|लक्ष्मणपुरी|अवध|चंद्रिका देवी', 1],
      ['Maharajganj', 'महराजगंज', 27.144, 83.562, 'Lehra Devi|लेहरा देवी|सोनौली', 3],
      ['Mahoba', 'महोबा', 25.292, 79.872, 'Mahotsav Nagar|गोरखगिरि|सूर्य मंदिर', 3],
      ['Mainpuri', 'मैनपुरी', 27.228, 79.025, 'Mayan Rishi Tapobhumi|मय ऋषि तपोभूमि|शीतला देवी', 2],
      ['Mathura', 'मथुरा', 27.4924, 77.6737, 'Vrindavan|वृन्दावन|श्रीकृष्ण जन्मभूमि|Govardhan|गोवर्धन|Barsana|बरसाना|गोकुल|नंदगांव|सप्तपुरी', 1],
      ['Mau', 'मऊ', 25.9417, 83.5611, 'Maunath Bhanjan|मऊनाथ भंजन', 2],
      ['Meerut', 'मेरठ', 28.9845, 77.7064, 'Mayarashtra|मयराष्ट्र|हस्तिनापुर|Hastinapur|औघड़नाथ', 1],
      ['Mirzapur', 'मिर्जापुर', 25.1337, 82.5644, 'Vindhyachal|विंध्याचल (माँ विंध्यवासिनी धाम)|अष्टभुजा|कालीखोह|चुनार', 1],
      ['Moradabad', 'मुरादाबाद', 28.8386, 78.7733, 'Pital Nagari|पीतल नगरी', 1],
      ['Muzaffarnagar', 'मुजफ्फरनगर', 29.4727, 77.7085, 'Shukratal|शुक्रताल (शुकतीर्थ - भागवत कथा स्थली)|खतौली', 1],
      ['Pilibhit', 'पीलीभीत', 28.63, 79.804, 'Gomti Udgam|गोमती उद्गम (माधोटांडा)', 2],
      ['Pratapgarh (UP)', 'प्रतापगढ़ (बेल्हा)', 25.897, 81.945, 'Pratapgarh|प्रतापगढ़|Belha Devi|बेल्हा देवी|मंगढ़ (भक्तिधाम)|शृंगवेरपुर सीमा', 2],
      ['Prayagraj', 'प्रयागराज (इलाहाबाद)', 25.4358, 81.8463, 'Allahabad|इलाहाबाद|त्रिवेणी संगम|Triveni Sangam|प्रयाग|तीर्थराज|शृंगवेरपुर|झूंसी (प्रतिष्ठानपुर)', 1],
      ['Raebareli', 'रायबरेली', 26.2345, 81.2409, 'Dalalmau|डलमऊ गंगा घाट', 2],
      ['Rampur', 'रामपुर', 28.7983, 79.022, 'Raza Library|भमरौआ शिव मंदिर', 2],
      ['Saharanpur', 'सहारनपुर', 29.968, 77.5552, 'Shakambhari Devi|शाकम्भरी देवी शक्तिपीठ|Deoband|देवबंद', 1],
      ['Sambhal', 'संभल (बहजोई)', 28.585, 78.57, 'Kalki Avatar Tirtha|कल्कि तीर्थ|चन्दौसी|बहजोई', 2],
      ['Sant Kabir Nagar', 'संत कबीर नगर (खलीलाबाद)', 26.773, 83.072, 'Khalilabad|खलीलाबाद|Maghar|मगहर', 3],
      ['Shahjahanpur', 'शाहजहाँपुर', 27.8815, 79.9109, 'Parashuramapuri (Jalalabad)|जलालाबाद (परशुराम जन्मस्थली)', 2],
      ['Shamli', 'शामली', 29.449, 77.313, 'Prabuddha Nagar|कैराना|हनुमान टीला', 3],
      ['Shravasti', 'श्रावस्ती (भिनगा)', 27.508, 82.032, 'Bhinga|भिनगा|जेतवन|देवीपाटन मंडल', 2],
      ['Siddharthnagar', 'सिद्धार्थनगर (नौगढ़)', 27.258, 83.095, 'Naugarh|नौगढ़|कपिलवस्तु|बांसी', 2],
      ['Sitapur', 'सीतापुर', 27.568, 80.679, 'Naimisharanya|नैमिषारण्य (नीमसार - 88 हजार ऋषि तपोभूमि)|मिश्रिख (दधीचि कुंड)', 1],
      ['Sonbhadra', 'सोनभद्र (रॉबर्ट्सगंज)', 24.688, 83.068, 'Robertsganj|रॉबर्ट्सगंज|रेणुकूट|शिवद्वार|गोठानी', 2],
      ['Sultanpur', 'सुल्तानपुर', 26.2648, 82.0727, 'Kushbhawanpur|कुशभवनपुर|धोपाप धाम', 2],
      ['Unnao', 'उन्नाव', 26.5393, 80.4878, 'Bithoor Ghat|चन्द्रशेखर आजाद जन्मस्थली|बक्सर (माँ चंद्रिका देवी उन्नाव)', 2],
      ['Varanasi', 'वाराणसी (काशी)', 25.3176, 82.9739, 'Kashi|काशी|Banaras|बनारस|Benares|काशी विश्वनाथ|अविमुक्त क्षेत्र|सारनाथ|सप्तपुरी', 1]
    ]
  },

  // 27. UTTARAKHAND (13 Districts)
  {
    stateCode: 'UK',
    stateEn: 'Uttarakhand',
    stateHi: 'उत्तराखण्ड',
    districts: [
      ['Almora', 'अल्मोड़ा', 29.5892, 79.6467, 'Jageshwar Dham|जागेश्वर धाम|Chitai Golu Devta|कसार देवी|रानीखेत|द्वाराहाट', 1],
      ['Bageshwar', 'बागेश्वर', 29.8362, 79.7713, 'Bagnath|बागनाथ (सरयू-गोमती संगम)|Baijnath|कौसानी', 1],
      ['Chamoli', 'चमोली (गोपेश्वर)', 30.4091, 79.3215, 'Badrinath|बद्रीनाथ धाम|Joshimath|जोशीमठ (ज्योतिर्मठ)|Gopeshwar|गोपेश्वर|Karnaprayag|कर्णप्रयाग|Nandaprayag|नंदप्रयाग|विष्णुप्रयाग|हेमकुंड साहिब', 1],
      ['Champawat', 'चंपावत', 29.336, 80.091, 'Purnagiri|पूर्णागिरि शक्तिपीठ|Lohaghat|लोहाघाट (मायावती आश्रम)|टनकपुर|रीठा साहिब', 1],
      ['Dehradun', 'देहरादून', 30.3165, 78.0322, 'Rishikesh|ऋषिकेश|Chakrata|मसूरी|Mussoorie|हनुमान चौक|टपकेश्वर|लाखामंडल', 1],
      ['Haridwar', 'हरिद्वार', 29.9457, 78.1642, 'Har Ki Pauri|हर की पौड़ी|Roorkee|रुड़की|Kankhal|कनखल (दक्षेश्वर महादेव)|मायापुरी', 1],
      ['Nainital', 'नैनीताल', 29.3919, 79.4542, 'Haldwani|हल्द्वानी|Kainchi Dham|कैंची धाम (नीम करौली बाबा)|Naina Devi|भीमताल|रामनगर (गर्जिया देवी)', 1],
      ['Pauri Garhwal', 'पौड़ी गढ़वाल', 30.1471, 78.7745, 'Srinagar Garhwal|श्रीनगर गढ़वाल (कमलेश्वर, धारी देवी)|Kotdwar|कोटद्वार (सिद्धबली)|नीलकंठ महादेव|लैंसडाउन', 1],
      ['Pithoragarh', 'पिथौरागढ़', 29.5829, 80.2182, 'Adi Kailash|आदि कैलाश|Om Parvat|पाताल भुवनेश्वर|हाट कालिका (गंगोलीहाट)|धारचूला|मुनस्यारी', 1],
      ['Rudraprayag', 'रुद्रप्रयाग', 30.2844, 78.9811, 'Kedarnath|केदारनाथ धाम (ज्योतिर्लिंग)|Triyuginarayan|त्रियुगीनारायण|Guptkashi|गुप्तकाशी|Ukhimath|ऊखीमठ|तुंगनाथ|मदमहेश्वर|अगस्त्यमुनि', 1],
      ['Tehri Garhwal', 'टिहरी गढ़वाल (नई टिहरी)', 30.378, 78.432, 'Devprayag|देवप्रयाग (भागीरथी-अलकनंदा संगम)|Chandrabadni|चंद्रबदनी|Surkanda Devi|सुरकंडा देवी|नरेंद्रनगर', 1],
      ['Udham Singh Nagar', 'ऊधम सिंह नगर (रुद्रपुर)', 28.977, 79.401, 'Rudrapur|रुद्रपुर|Kashipur|काशीपुर (चैती बाल सुंदरी)|खटीमा|किच्छा|नानकमत्ता', 1],
      ['Uttarkashi', 'उत्तरकाशी', 30.7268, 78.4354, 'Gangotri|गंगोत्री धाम|Yamunotri|यमुनोत्री धाम|काशी विश्वनाथ (उत्तरकाशी)|बड़कोट|हर्षिल', 1]
    ]
  },

  // 28. WEST BENGAL (23 Districts)
  {
    stateCode: 'WB',
    stateEn: 'West Bengal',
    stateHi: 'पश्चिम बंगाल',
    districts: [
      ['Alipurduar', 'अलीपुरद्वार', 26.489, 89.527, 'Buxa|जयगांव', 3],
      ['Bankura', 'बांकुड़ा', 23.2324, 87.0716, 'Bishnupur (WB)|बिष्णुपुर', 2],
      ['Birbhum', 'बीरभूम (सूड़ी)', 23.9102, 87.5272, 'Tarapith|तारापीठ|Bakreshwar|बक्रेश्वर|Santiniketan|शांतिनिकेतन (बोलपुर)|Suri', 1],
      ['Cooch Behar', 'कूचबिहार', 26.3242, 89.451, 'Koch Bihar|मदन मोहन बारी', 2],
      ['Dakshin Dinajpur', 'दक्षिण दिनाजपुर (बालुरघाट)', 25.221, 88.777, 'Balurghat|बालुरघाट', 3],
      ['Darjeeling', 'दार्जिलिंग', 27.041, 88.2663, 'Siliguri|सिलीगुड़ी|Kurseong|महाकाल धाम', 1],
      ['Hooghly', 'हुगली (चिनसुराह)', 22.9012, 88.3899, 'Tarakeswar|तारकेश्वर|Chinsurah|चंदननगर|श्रीरामपुर|कमरपुकुर', 2],
      ['Howrah', 'हावड़ा', 22.5958, 88.2636, 'Belur Math|बेलूर मठ', 1],
      ['Jalpaiguri', 'जलपाईगुड़ी', 26.5215, 88.7196, 'Jalpesh Mandir|जल्पेश', 2],
      ['Jhargram', 'झाड़ग्राम', 22.455, 86.997, 'Kanak Durga', 3],
      ['Kalimpong', 'कालिम्पोंग', 27.066, 88.469, 'Kalimpong HQ', 3],
      ['Kolkata', 'कोलकाता', 22.5726, 88.3639, 'Calcutta|कलकत्ता|Kalighat|कालीघाट शक्तिपीठ', 1],
      ['Malda', 'मालदा (इंग्लिश बाजार)', 25.0108, 88.1411, 'Gaur|गौड़|पांडुआ', 2],
      ['Murshidabad', 'मुर्शिदाबाद (बहरामपुर)', 24.1759, 88.2802, 'Berhampore|बहरामपुर|किरणेश्वरी (किरीटेश्वरी शक्तिपीठ)', 2],
      ['Nadia', 'नदिया (कृष्णानगर)', 23.4012, 88.5021, 'Mayapur|मायापुर (इस्कॉन)|Nabadwip|नवद्वीप (चैतन्य महाप्रभु जन्मस्थली)|Krishnanagar', 1],
      ['North 24 Parganas', 'उत्तर 24 परगना (बारासात)', 22.722, 88.481, 'Dakshineswar|दक्षिणेश्वर काली|Barasat|बारासात|Barrackpore|विधाननगर', 1],
      ['Paschim Bardhaman', 'पश्चिम बर्धमान (आसनसोल)', 23.6889, 86.9661, 'Asansol|आसनसोल|Durgapur|दुर्गापुर|कल्याणेश्वरी', 1],
      ['Paschim Medinipur', 'पश्चिम मेदिनीपुर', 22.4257, 87.3199, 'Midnapore|मेदिनीपुर|Kharagpur|खड़गपुर', 2],
      ['Purba Bardhaman', 'पूर्व बर्धमान', 23.2324, 87.8615, 'Bardhaman|बर्धमान|Burdwan|सर्वमंगला|अट्टहास शक्तिपीठ', 2],
      ['Purba Medinipur', 'पूर्व मेदिनीपुर (तमलुक)', 22.296, 87.921, 'Tamluk|तमलुक (बर्गीभीमा शक्तिपीठ)|Haldia|हल्दिया|Digha|दीघा', 2],
      ['Purulia', 'पुरुलिया', 23.3322, 86.3616, 'Ayodhya Hills', 3],
      ['South 24 Parganas', 'दक्षिण 24 परगना (अलीपुर)', 22.1352, 88.4016, 'Gangasagar|गंगासागर (कपिल मुनि आश्रम)|सुंदरबन|डायमंड हार्बर', 1],
      ['Uttar Dinajpur', 'उत्तर दिनाजपुर (रायगंज)', 25.618, 88.125, 'Raiganj|रायगंज|इस्लामपुर', 3]
    ]
  },

  // =========================================================================
  // 8 UNION TERRITORIES OF INDIA (All Districts)
  // =========================================================================

  // 29. ANDAMAN AND NICOBAR ISLANDS (3 Districts)
  {
    stateCode: 'AN',
    stateEn: 'Andaman and Nicobar Islands',
    stateHi: 'अंडमान और निकोबार द्वीपसमूह',
    isUT: true,
    districts: [
      ['Nicobar', 'निकोबार (कार निकोबार)', 9.157, 92.758, 'Car Nicobar|कार निकोबार', 3],
      ['North and Middle Andaman', 'उत्तरी और मध्य अंडमान (मायाबंदर)', 12.916, 92.9, 'Mayabunder|मायाबंदर|Diglipur', 3],
      ['South Andaman', 'दक्षिणी अंडमान (श्री विजय पुरम / पोर्ट ब्लेयर)', 11.6234, 92.7265, 'Sri Vijaya Puram|श्री विजय पुरम|Port Blair|पोर्ट ब्लेयर', 1]
    ]
  },

  // 30. CHANDIGARH (1 District)
  {
    stateCode: 'CH',
    stateEn: 'Chandigarh',
    stateHi: 'चंडीगढ़',
    isUT: true,
    districts: [
      ['Chandigarh', 'चंडीगढ़', 30.7333, 76.7794, 'Chandi Mandir|City Beautiful', 1]
    ]
  },

  // 31. DADRA AND NAGAR HAVELI AND DAMAN AND DIU (3 Districts)
  {
    stateCode: 'DD',
    stateEn: 'Dadra and Nagar Haveli and Daman and Diu',
    stateHi: 'दादरा और नगर हवेली तथा दमन और दीव',
    isUT: true,
    districts: [
      ['Dadra and Nagar Haveli', 'दादरा और नगर हवेली (सिलवासा)', 20.2763, 73.0083, 'Silvassa|सिलवासा', 2],
      ['Daman', 'दमन', 20.3974, 72.8328, 'Daman Ganga', 2],
      ['Diu', 'दीव', 20.7144, 70.9874, 'Gangeshwar Mahadev (Diu)', 3]
    ]
  },

  // 32. DELHI NCT (All 11 Revenue Districts)
  {
    stateCode: 'DL',
    stateEn: 'Delhi',
    stateHi: 'दिल्ली',
    isUT: true,
    districts: [
      ['Central Delhi', 'मध्य दिल्ली (दरियागंज)', 28.6448, 77.2167, 'Daryaganj|करोल बाग|पहाड़गंज|झंडेवालान', 1],
      ['East Delhi', 'पूर्वी दिल्ली (प्रीत विहार)', 28.6369, 77.2914, 'Preet Vihar|प्रीत विहार|लक्ष्मी नगर|मयूर विहार|अक्षरधाम', 1],
      ['New Delhi', 'नई दिल्ली', 28.6139, 77.209, 'Indraprastha|इन्द्रप्रस्थ|Connaught Place|चाणक्यपुरी|बिड़ला मंदिर', 1],
      ['North Delhi', 'उत्तरी दिल्ली (अलीपुर/सिविल लाइंस)', 28.7041, 77.1025, 'Civil Lines|कश्मीरी गेट|नरेला|निगमबोध घाट', 1],
      ['North East Delhi', 'उत्तर-पूर्वी दिल्ली (सीलमपुर)', 28.6869, 77.275, 'Seelampur|यमुना विहार|करावल नगर', 2],
      ['North West Delhi', 'उत्तर-पश्चिमी दिल्ली (कंझावला/रोहिणी)', 28.7383, 77.0822, 'Rohini|रोहिणी|पीतमपुरा|शालीमार बाग|कंझावला', 1],
      ['Shahdara', 'शाहदरा', 28.6733, 77.2892, 'Dilshad Garden|विवेक विहार', 2],
      ['South Delhi', 'दक्षिणी दिल्ली (साकेत)', 28.5245, 77.2066, 'Saket|साकेत|छतरपुर (कात्यायनी मंदिर)|कालकाजी|हौज खास|महरौली (योगमाया)', 1],
      ['South East Delhi', 'दक्षिण-पूर्वी दिल्ली (डिफेंस कॉलोनी)', 28.5672, 77.2433, 'Kalkaji|कालकाजी मंदिर|लाजपत नगर|बदरपुर|सरिता विहार', 1],
      ['South West Delhi', 'दक्षिण-पश्चिमी दिल्ली (द्वारका)', 28.5823, 77.05, 'Dwarka (Delhi)|द्वारका (दिल्ली)|वसंत कुंज|नजफगढ़|पालम', 1],
      ['West Delhi', 'पश्चिमी दिल्ली (राजौरी गार्डन)', 28.6517, 77.1015, 'Rajouri Garden|जनकपुरी|पंजाबी बाग|उत्तम नगर|तिलक नगर', 1]
    ]
  },

  // 33. JAMMU AND KASHMIR (20 Districts)
  {
    stateCode: 'JK',
    stateEn: 'Jammu and Kashmir',
    stateHi: 'जम्मू और कश्मीर',
    isUT: true,
    districts: [
      ['Anantnag', 'अनंतनाग', 33.7311, 75.1487, 'Amarnath|अमरनाथ गुफा|पहलगाम|Pahalgam|मार्तंड सूर्य मंदिर|मट्टन', 1],
      ['Bandipora', 'बांदीपोरा', 34.417, 74.645, 'Wular Lake|गुरेज', 3],
      ['Baramulla', 'बारामूला', 34.198, 74.3636, 'Varahamula|वराहमूल|गुलमर्ग|उरी', 2],
      ['Budgam', 'बडगाम', 34.018, 74.719, 'Charar-i-Sharief', 3],
      ['Doda', 'डोडा', 33.146, 75.547, 'Bhaderwah|भद्रवाह (कैलाश कुंड)', 2],
      ['Ganderbal', 'गांदरबल', 34.226, 74.774, 'Kheer Bhawani|खीर भवानी (तुलमुला)|सोनमर्ग', 1],
      ['Jammu', 'जम्मू', 32.7266, 74.857, 'Raghunath Mandir|रघुनाथ मंदिर|बावे वाली माता|अखनूर', 1],
      ['Kathua', 'कठुआ', 32.3865, 75.5182, 'Lakhanpur|सुकचेनपुर|बसोहली', 2],
      ['Kishtwar', 'किश्तवाड़', 33.311, 75.766, 'Machail Mata|मचैल माता (चंडी धाम)', 2],
      ['Kulgam', 'कुलगाम', 33.645, 75.019, 'Manzigam', 3],
      ['Kupwara', 'कुपवाड़ा', 34.526, 74.258, 'Bhadrakali (Handwara)|शारदा पीठ सीमा क्षेत्र', 3],
      ['Poonch', 'पुंछ', 33.771, 74.092, 'Budha Amarnath|बूढ़ा अमरनाथ', 2],
      ['Pulwama', 'पुलवामा', 33.874, 74.899, 'Avantipora|अवंतीपोरा|पंपोर (केसर नगरी)', 3],
      ['Rajouri', 'राजौरी', 33.376, 74.313, 'Rajapuri|राजापुरी', 3],
      ['Ramban', 'रामबन', 33.246, 75.238, 'Banihal|पटनीटॉप', 3],
      ['Reasi', 'रियासी', 33.081, 74.835, 'Mata Vaishno Devi Katra|माता वैष्णो देवी (कटरा)|शिव खोड़ी|Shiv Khori', 1],
      ['Samba', 'सांबा', 32.564, 75.119, 'Purmandal (Chhota Kashi)|पुरमंडल', 2],
      ['Shopian', 'शोपियां', 33.718, 74.834, 'Kapran', 3],
      ['Srinagar', 'श्रीनगर', 34.0837, 74.7973, 'Shankaracharya Hill|शंकराचार्य पर्वत (ज्येष्ठेश्वर)|शारिका देवी (हरि पर्वत)', 1],
      ['Udhampur', 'उधमपुर', 32.916, 75.1416, 'Sudhmahadev|सुद्धमहादेव|मानतलाई', 2]
    ]
  },

  // 34. LADAKH (7 Districts — Leh, Kargil + 5 MHA Notified Districts)
  {
    stateCode: 'LA',
    stateEn: 'Ladakh',
    stateHi: 'लद्दाख',
    isUT: true,
    districts: [
      ['Changthang', 'चांगथांग', 33.36, 78.62, 'Nyoma|न्योमा|Durbuk|Pangong', 3],
      ['Drass', 'द्रास', 34.428, 75.751, 'Dras|Bhimbet (Draupadi Kund)', 3],
      ['Kargil', 'कारगिल', 34.5539, 76.1349, 'Suru Valley|सुरु घाटी', 2],
      ['Leh', 'लेह', 34.1526, 77.5771, 'Sindhu Darshan|सिंधु दर्शन|पैंगोंग', 1],
      ['Nubra', 'नुब्रा', 34.595, 77.562, 'Diskit|दिस्कित|Hunder|Turtuk|Siachen Base', 3],
      ['Sham', 'शाम (खालत्से)', 34.28, 76.95, 'Khalatse|खालत्से|Alchi|Likir', 3],
      ['Zanskar', 'जांस्कर (पदुम)', 33.483, 76.883, 'Padum|पदुम|Phugtal', 3]
    ]
  },

  // 35. LAKSHADWEEP (1 District)
  {
    stateCode: 'LD',
    stateEn: 'Lakshadweep',
    stateHi: 'लक्षद्वीप',
    isUT: true,
    districts: [
      ['Lakshadweep', 'लक्षद्वीप (कवरत्ती)', 10.5667, 72.6417, 'Kavaratti|कवरत्ती|अगाती|मिनिकॉय', 2]
    ]
  },

  // 36. PUDUCHERRY (4 Districts)
  {
    stateCode: 'PY',
    stateEn: 'Puducherry',
    stateHi: 'पुदुच्चेरी',
    isUT: true,
    districts: [
      ['Karaikal', 'कराईकल', 10.9254, 79.838, 'Thirunallar|तिरुल्लार (शनि भगवान मंदिर)', 1],
      ['Mahe', 'माहे', 11.7006, 75.5364, 'Mayyazhi', 3],
      ['Puducherry', 'पुदुच्चेरी (पांडिचेरी)', 11.9416, 79.8083, 'Pondicherry|पांडिचेरी|वेदपुरी (अगस्त्य आश्रम)|ऑरोविल', 1],
      ['Yanam', 'यानम', 16.7333, 82.2167, 'Yanam UT', 3]
    ]
  }
];
