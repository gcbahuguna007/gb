/**
 * Punjab birthplace extension for all 23 districts — preserves the existing CityLocation format.
 * Administrative names: Punjab Land Records Society (PLRS), district NIC sites and
 * Punjab government portal (see PHASE416_PUNJAB_BIRTHPLACES_HI.md).
 * Settlement coordinates: GeoNames India places distributed under CC BY 4.0,
 * from the app's existing offline India shards, strictly matched inside GeoNames
 * Punjab state and administrative district; never synthesize a tehsil centroid.
 *
 * Coordinates describe a named settlement REFERENCE POINT, not a birth hospital,
 * a home, the polygon centroid of a revenue tehsil or a surveyed property location.
 * Tehsil/sub-tehsil designations change over time; this classification is a
 * searchable administrative directory, not authoritative revenue jurisdiction.
 */
import type { CityLocation } from './citiesData.ts';

export type PunjabPlaceKind = 'tehsil' | 'sub-tehsil' | 'town';
export interface PunjabBirthplaceEntry {
  readonly district: string;
  readonly districtHindi: string;
  readonly name: string;
  readonly hindiName: string;
  readonly kind: PunjabPlaceKind;
  readonly geoNamesId: string;
  readonly latitude?: number;
  readonly longitude?: number;
}
export interface PunjabDistrictEntry { readonly name: string; readonly hindiName: string; readonly count: number; }
// Same 14-column tuple contract as the app's established worldLocationsDataset.
export type PunjabCompactPlace = readonly [string,string,string,string,string,string,string,string,number,number,number,string,string,number];

/** Punjab administrative town references (English & Hindi names, with optional GeoNames coordinates). */
export const PUNJAB_BIRTHPLACE_ENTRIES: readonly PunjabBirthplaceEntry[] = ([
  ["Amritsar", "अमृतसर", "Amritsar I", "अमृतसर-1", "tehsil", "1278710", 31.62234, 74.87534],
  ["Amritsar", "अमृतसर", "Amritsar II", "अमृतसर-2", "tehsil", "1278710", 31.62234, 74.87534],
  ["Amritsar", "अमृतसर", "Ajnala", "अजनाला", "tehsil", "1279158", 31.84473, 74.76295],
  ["Amritsar", "अमृतसर", "Baba Bakala", "बाबा बकाला", "tehsil", "1278077", 31.55545, 75.26389],
  ["Amritsar", "अमृतसर", "Majitha", "मजीठा", "tehsil", "1264241", 31.75711, 74.95891],
  ["Amritsar", "अमृतसर", "Lopoke", "लोपोके", "tehsil", "1264763", 31.71868, 74.63304],
  ["Amritsar", "अमृतसर", "Raja Sansi", "राजा सांसी", "tehsil", "1258903", 31.72021, 74.8008],
  ["Amritsar", "अमृतसर", "Attari", "अटारी", "sub-tehsil", "1278229", 31.60238, 74.60735],
  ["Amritsar", "अमृतसर", "Tarsikka", "तरसिक्का", "sub-tehsil", "10697959", 31.63994, 75.13671],
  ["Amritsar", "अमृतसर", "Ramdas", "रामदास", "sub-tehsil", "1258708", 31.96739, 74.9087],
  ["Amritsar", "अमृतसर", "Chogawan", "Chogawan", "sub-tehsil", "1274016", 31.66367, 75.12231],
  ["Amritsar", "अमृतसर", "Jandiala Guru", "Jandiala Guru", "town", "1269267", 31.56198, 75.0277],
  ["Amritsar", "अमृतसर", "Rayya", "Rayya", "town", "10698040", 31.54235, 75.23568],
  ["Amritsar", "अमृतसर", "Verka", "Verka", "town", "1253233", 31.66468, 74.93627],
  ["Amritsar", "अमृतसर", "Nangli", "Nangli", "town", "10926750", 31.68633, 74.88747],
  ["Amritsar", "अमृतसर", "Budha Theh", "Budha Theh", "town", "10700999", 31.51774, 75.30092],
  ["Amritsar", "अमृतसर", "Kathanian", "Kathanian", "town", "10926789", 31.63728, 74.75718],
  ["Amritsar", "अमृतसर", "Nag", "Nag", "town", "10926723", 31.73012, 74.9423],
  ["Amritsar", "अमृतसर", "Chuganwan", "Chuganwan", "town", "1273944", 31.70567, 74.66335],
  ["Amritsar", "अमृतसर", "Khilchian", "Khilchian", "town", "10698045", 31.55211, 75.17236],
  ["Amritsar", "अमृतसर", "Chheharta", "Chheharta", "town", ""],
  ["Amritsar", "अमृतसर", "Chabal Kalan", "Chabal Kalan", "town", ""],
  ["Amritsar", "अमृतसर", "Wagah", "Wagah", "town", ""],
  ["Barnala", "बरनाला", "Barnala", "बरनाला", "tehsil", "1276895", 30.37451, 75.5487],
  ["Barnala", "बरनाला", "Tapa", "तपा", "tehsil", "10255848", 30.29794, 75.36936],
  ["Barnala", "बरनाला", "Dhanaula", "धनौला", "sub-tehsil", "1272985", 30.28216, 75.57341],
  ["Barnala", "बरनाला", "Bhadaur", "भदौड़", "sub-tehsil", "1276353", 30.47651, 75.33049],
  ["Barnala", "बरनाला", "Sehna", "सहना", "sub-tehsil", "1257789", 30.42927, 75.38128],
  ["Barnala", "बरनाला", "Handiaya", "Handiaya", "town", "1270552", 30.32757, 75.50198],
  ["Barnala", "बरनाला", "Sanghera", "Sanghera", "town", "10257593", 30.40083, 75.5624],
  ["Barnala", "बरनाला", "Bhadalwad", "Bhadalwad", "town", "10257591", 30.42496, 75.56905],
  ["Barnala", "बरनाला", "Mehal Kalan", "Mehal Kalan", "tehsil", ""],
  ["Barnala", "बरनाला", "Pakho Kalan", "Pakho Kalan", "town", ""],
  ["Bathinda", "बठिंडा", "Bathinda", "बठिंडा", "tehsil", "1276070", 30.20747, 74.93893],
  ["Bathinda", "बठिंडा", "Rampura Phul", "रामपुरा फूल", "tehsil", "11184474", 30.27563, 75.24253],
  ["Bathinda", "बठिंडा", "Talwandi Sabo", "तलवंडी साबो", "tehsil", "1255078", 29.98379, 75.08203],
  ["Bathinda", "बठिंडा", "Maur", "मौड़", "tehsil", "1263293", 30.08333, 75.25],
  ["Bathinda", "बठिंडा", "Nathana", "नथाना", "sub-tehsil", "1261712", 30.31551, 75.0931],
  ["Bathinda", "बठिंडा", "Sangat", "संगत", "sub-tehsil", "10249493", 30.08344, 74.84126],
  ["Bathinda", "बठिंडा", "Bhagta Bhaika", "भगता भाईका", "sub-tehsil", "7645174", 30.47566, 75.0981],
  ["Bathinda", "बठिंडा", "Raman", "रामां", "sub-tehsil", "10249965", 29.95045, 74.97852],
  ["Bathinda", "बठिंडा", "Goniana Mandi", "गोनियाना मंडी", "town", "10303818", 30.31679, 74.91254],
  ["Bathinda", "बठिंडा", "Rama Mandi", "Rama Mandi", "town", "10249967", 29.96231, 74.96316],
  ["Bathinda", "बठिंडा", "Balluana", "Balluana", "town", "10249479", 30.22304, 74.78547],
  ["Bathinda", "बठिंडा", "Lehra Mohabbat", "Lehra Mohabbat", "town", "10252991", 30.24206, 75.16661],
  ["Bathinda", "बठिंडा", "Rampura", "Rampura", "town", "1258584", 30.256, 75.24116],
  ["Bathinda", "बठिंडा", "Mahna", "Mahna", "town", "10249538", 30.22798, 74.99365],
  ["Bathinda", "बठिंडा", "Bhucho Mandi", "Bhucho Mandi", "town", "10252936", 30.21287, 75.09688],
  ["Bathinda", "बठिंडा", "Kot Fatah", "Kot Fatah", "town", "1266008", 30.11316, 75.0867],
  ["Bathinda", "बठिंडा", "Bhisiyana", "Bhisiyana", "town", "10303836", 30.28089, 74.77208],
  ["Faridkot", "फरीदकोट", "Faridkot", "फरीदकोट", "tehsil", "1271949", 30.67399, 74.75579],
  ["Faridkot", "फरीदकोट", "Kotkapura", "कोटकपूरा", "tehsil", "1265973", 30.58061, 74.82609],
  ["Faridkot", "फरीदकोट", "Jaito", "जैतो", "tehsil", "1269488", 30.45126, 74.89189],
  ["Faridkot", "फरीदकोट", "Sadiq", "सादिक", "sub-tehsil", "1257873", 30.7126, 74.58089],
  ["Faridkot", "फरीदकोट", "Bajakhana", "Bajakhana", "town", "7645183", 30.45529, 74.98078],
  ["Faridkot", "फरीदकोट", "Jaitu", "Jaitu", "town", "1269488", 30.45126, 74.89189],
  ["Faridkot", "फरीदकोट", "Golewala", "Golewala", "town", "1271033", 30.78836, 74.70286],
  ["Fatehgarh Sahib", "फतेहगढ़ साहिब", "Fatehgarh Sahib", "फतेहगढ़ साहिब", "tehsil", "1256087", 30.64321, 76.38421],
  ["Fatehgarh Sahib", "फतेहगढ़ साहिब", "Bassi Pathana", "बस्सी पठाना", "tehsil", "1276764", 30.6885, 76.40111],
  ["Fatehgarh Sahib", "फतेहगढ़ साहिब", "Amloh", "अमलोह", "tehsil", "1278758", 30.60837, 76.23199],
  ["Fatehgarh Sahib", "फतेहगढ़ साहिब", "Khamanon", "खमाणों", "tehsil", "1267105", 30.81725, 76.35478],
  ["Fatehgarh Sahib", "फतेहगढ़ साहिब", "Mandi Gobindgarh", "मंडी गोबिंदगढ़", "sub-tehsil", "10733738", 30.67089, 76.30192],
  ["Fatehgarh Sahib", "फतेहगढ़ साहिब", "Sirhind", "सरहिंद", "sub-tehsil", "1256087", 30.64321, 76.38421],
  ["Fatehgarh Sahib", "फतेहगढ़ साहिब", "Khamanon Kalan", "Khamanon Kalan", "town", "1267105", 30.81725, 76.35478],
  ["Fatehgarh Sahib", "फतेहगढ़ साहिब", "Gobindgarh", "Gobindgarh", "town", "10733738", 30.67089, 76.30192],
  ["Fatehgarh Sahib", "फतेहगढ़ साहिब", "Chunni Kalan", "Chunni Kalan", "town", ""],
  ["Fazilka", "फाज़िल्का", "Fazilka", "फाज़िल्का", "tehsil", "1271891", 30.40207, 74.02836],
  ["Fazilka", "फाज़िल्का", "Abohar", "अबोहर", "tehsil", "1279403", 30.14453, 74.19552],
  ["Fazilka", "फाज़िल्का", "Jalalabad", "जलालाबाद", "tehsil", "1269445", 30.60622, 74.25727],
  ["Fazilka", "फाज़िल्का", "Arniwala", "अरनीवाला", "sub-tehsil", "1278370", 30.3472, 74.25782],
  ["Fazilka", "फाज़िल्का", "Khuian Sarwar", "खुइयाँ सरवर", "sub-tehsil", "10016361", 30.11434, 74.0681],
  ["Fazilka", "फाज़िल्का", "Sito Guno", "सीतो गुन्नो", "sub-tehsil", "1255960", 30.02467, 74.36532],
  ["Fazilka", "फाज़िल्का", "Kandhwala Amarkot", "Kandhwala Amarkot", "town", "10016375", 30.06157, 74.16209],
  ["Fazilka", "फाज़िल्का", "Ladhuka", "Ladhuka", "town", "1265335", 30.50818, 74.0905],
  ["Fazilka", "फाज़िल्का", "Kauranwali", "Kauranwali", "town", "10014879", 30.38445, 74.06397],
  ["Fazilka", "फाज़िल्का", "Khera", "Khera", "town", ""],
  ["Fazilka", "फाज़िल्का", "Sappanwali", "Sappanwali", "town", ""],
  ["Ferozepur", "फ़िरोज़पुर", "Ferozepur", "फ़िरोज़पुर", "tehsil", "1271883", 30.92574, 74.61311],
  ["Ferozepur", "फ़िरोज़पुर", "Zira", "ज़ीरा", "tehsil", "7645176", 30.96853, 74.99106],
  ["Ferozepur", "फ़िरोज़पुर", "Guru Har Sahai", "गुरुहरसहाय", "tehsil", "1270612", 30.70862, 74.40407],
  ["Ferozepur", "फ़िरोज़पुर", "Mamdot", "ममदोट", "sub-tehsil", "1263985", 30.87035, 74.41759],
  ["Ferozepur", "फ़िरोज़पुर", "Talwandi Bhai", "तलवंडी भाई", "sub-tehsil", "1255082", 30.85584, 74.92979],
  ["Ferozepur", "फ़िरोज़पुर", "Makhu", "मक्खू", "sub-tehsil", "1264215", 31.10335, 74.99631],
  ["Ferozepur", "फ़िरोज़पुर", "Mallanwala", "Mallanwala", "sub-tehsil", "1462735", 31.06189, 74.82277],
  ["Ferozepur", "फ़िरोज़पुर", "Mudki", "मुदकी", "sub-tehsil", "1262650", 30.78005, 74.88106],
  ["Ferozepur", "फ़िरोज़पुर", "Firozpur City", "Firozpur City", "town", "1271883", 30.92574, 74.61311],
  ["Ferozepur", "फ़िरोज़पुर", "Satiawala", "Satiawala", "town", "10696949", 30.9273, 74.64562],
  ["Ferozepur", "फ़िरोज़पुर", "Firozpur Cantt", "Firozpur Cantt", "town", ""],
  ["Ferozepur", "फ़िरोज़पुर", "Hussainiwala", "Hussainiwala", "town", ""],
  ["Ferozepur", "फ़िरोज़पुर", "Fatehgarh Panjtoor", "Fatehgarh Panjtoor", "town", ""],
  ["Gurdaspur", "गुरदासपुर", "Gurdaspur", "गुरदासपुर", "tehsil", "1270647", 32.03933, 75.40318],
  ["Gurdaspur", "गुरदासपुर", "Batala", "बटाला", "tehsil", "1276720", 31.80921, 75.20294],
  ["Gurdaspur", "गुरदासपुर", "Dera Baba Nanak", "डेरा बाबा नानक", "tehsil", "1273173", 32.03733, 75.02787],
  ["Gurdaspur", "गुरदासपुर", "Fatehgarh Churian", "फतेहगढ़ चूड़ियाँ", "tehsil", "1271923", 31.86431, 74.95665],
  ["Gurdaspur", "गुरदासपुर", "Kalanaur", "कलानौर", "tehsil", "1268475", 32.01227, 75.15063],
  ["Gurdaspur", "गुरदासपुर", "Dinanagar", "दीनानगर", "tehsil", "1272546", 32.13664, 75.47291],
  ["Gurdaspur", "गुरदासपुर", "Kahnuwan", "काहनूवान", "sub-tehsil", "1268632", 31.90741, 75.45122],
  ["Gurdaspur", "गुरदासपुर", "Dhariwal", "धारीवाल", "sub-tehsil", "1272860", 31.95616, 75.32386],
  ["Gurdaspur", "गुरदासपुर", "Sri Hargobindpur", "श्री हरगोबिंदपुर", "sub-tehsil", "1255652", 31.68945, 75.47751],
  ["Gurdaspur", "गुरदासपुर", "Qadian", "कादियाँ", "sub-tehsil", "1259110", 31.82198, 75.37663],
  ["Gurdaspur", "गुरदासपुर", "Dorangla", "Dorangla", "town", "10681944", 32.1067, 75.31021],
  ["Gurdaspur", "गुरदासपुर", "Tibri", "Tibri", "town", "10682270", 32.00312, 75.45052],
  ["Gurdaspur", "गुरदासपुर", "Ghoman", "Ghoman", "town", "10700954", 31.69055, 75.38142],
  ["Gurdaspur", "गुरदासपुर", "Fateh Nangal", "Fateh Nangal", "town", "10700647", 31.94534, 75.31905],
  ["Gurdaspur", "गुरदासपुर", "Bahrampur", "Bahrampur", "town", "10682086", 32.13146, 75.39559],
  ["Gurdaspur", "गुरदासपुर", "Shakar", "Shakar", "town", "10697324", 31.97204, 75.06382],
  ["Gurdaspur", "गुरदासपुर", "Naushehra Majha Singh", "Naushehra Majha Singh", "sub-tehsil", ""],
  ["Hoshiarpur", "होशियारपुर", "Hoshiarpur", "होशियारपुर", "tehsil", "1269937", 31.53723, 75.91269],
  ["Hoshiarpur", "होशियारपुर", "Dasuya", "दसूहा", "tehsil", "1273410", 31.81679, 75.6531],
  ["Hoshiarpur", "होशियारपुर", "Garhshankar", "गढ़शंकर", "tehsil", "1271538", 31.21537, 76.14149],
  ["Hoshiarpur", "होशियारपुर", "Mukerian", "मुकेरियाँ", "tehsil", "1262596", 31.95394, 75.61716],
  ["Hoshiarpur", "होशियारपुर", "Tanda", "टांडा", "tehsil", "1255018", 31.66549, 75.63129],
  ["Hoshiarpur", "होशियारपुर", "Bhunga", "भुंगा", "sub-tehsil", "1275792", 31.67947, 75.80693],
  ["Hoshiarpur", "होशियारपुर", "Gardhiwala", "गढ़दीवाला", "sub-tehsil", "1271575", 31.74147, 75.75567],
  ["Hoshiarpur", "होशियारपुर", "Mahilpur", "माहिलपुर", "sub-tehsil", "1264456", 31.36185, 76.03774],
  ["Hoshiarpur", "होशियारपुर", "Talwara", "तलवाड़ा", "sub-tehsil", "1255076", 31.9376, 75.88657],
  ["Hoshiarpur", "होशियारपुर", "Hajipur", "हाजीपुर", "sub-tehsil", "1270523", 31.97714, 75.75438],
  ["Hoshiarpur", "होशियारपुर", "Urmar Tanda", "Urmar Tanda", "town", "1253685", 31.68137, 75.63549],
  ["Hoshiarpur", "होशियारपुर", "Hariana", "Hariana", "town", "1270357", 31.63512, 75.83887],
  ["Hoshiarpur", "होशियारपुर", "Sham Chaurasi", "Sham Chaurasi", "town", "1256676", 31.50028, 75.74917],
  ["Hoshiarpur", "होशियारपुर", "Chuhal", "Chuhal", "town", "10304277", 31.59496, 75.96837],
  ["Hoshiarpur", "होशियारपुर", "Behjoga", "Behjoga", "town", "10703579", 31.93849, 75.81493],
  ["Hoshiarpur", "होशियारपुर", "Datarpur", "Datarpur", "town", ""],
  ["Jalandhar", "जालंधर", "Jalandhar I", "जालंधर-1", "tehsil", "1268782", 31.32556, 75.57917],
  ["Jalandhar", "जालंधर", "Jalandhar II", "जालंधर-2", "tehsil", "1268782", 31.32556, 75.57917],
  ["Jalandhar", "जालंधर", "Phillaur", "फिल्लौर", "tehsil", "1259775", 31.01887, 75.79111],
  ["Jalandhar", "जालंधर", "Nakodar", "नकोदर", "tehsil", "1262097", 31.12586, 75.47508],
  ["Jalandhar", "जालंधर", "Shahkot", "शाहकोट", "tehsil", "1256725", 31.08173, 75.33708],
  ["Jalandhar", "जालंधर", "Adampur", "आदमपुर", "tehsil", "1462733", 31.43224, 75.71484],
  ["Jalandhar", "जालंधर", "Kartarpur", "करतारपुर", "sub-tehsil", "1267669", 31.44268, 75.49847],
  ["Jalandhar", "जालंधर", "Bhogpur", "भोगपुर", "sub-tehsil", "1275882", 31.55442, 75.64271],
  ["Jalandhar", "जालंधर", "Nurmahal", "नूरमहल", "sub-tehsil", "1261124", 31.09662, 75.59386],
  ["Jalandhar", "जालंधर", "Goraya", "गोराया", "sub-tehsil", "10713768", 31.12411, 75.7724],
  ["Jalandhar", "जालंधर", "Mehatpur", "मेहतपुर", "sub-tehsil", "1264411", 31.0494, 75.47589],
  ["Jalandhar", "जालंधर", "Lohian Khas", "लोहियाँ खास", "sub-tehsil", "8402790", 31.16185, 75.2097],
  ["Jalandhar", "जालंधर", "Jalandhar Cantt", "Jalandhar Cantt", "town", "8541484", 31.29421, 75.61974],
  ["Jalandhar", "जालंधर", "Jandiala", "Jandiala", "town", "1269269", 31.1593, 75.61755],
  ["Jalandhar", "जालंधर", "Alawalpur", "Alawalpur", "town", "1279050", 31.43161, 75.65614],
  ["Jalandhar", "जालंधर", "Bilga", "Bilga", "town", "1275622", 31.04987, 75.65437],
  ["Jalandhar", "जालंधर", "Malsian", "Malsian", "town", "8410466", 31.12997, 75.35018],
  ["Jalandhar", "जालंधर", "Sufipind", "Sufipind", "town", "13494594", 31.27748, 75.63883],
  ["Jalandhar", "जालंधर", "Rurka Kalan", "Rurka Kalan", "town", "1257938", 31.12277, 75.6996],
  ["Jalandhar", "जालंधर", "Sarai Khas", "Sarai Khas", "town", "13494592", 31.40898, 75.51124],
  ["Jalandhar", "जालंधर", "Apra", "Apra", "town", "10713706", 31.08628, 75.87907],
  ["Jalandhar", "जालंधर", "Dhin", "Dhin", "town", "13494591", 31.2659, 75.60921],
  ["Jalandhar", "जालंधर", "Shankar", "Shankar", "town", "10713165", 31.1481, 75.53234],
  ["Jalandhar", "जालंधर", "Khambra on Nakodar Road", "Khambra on Nakodar Road", "town", "13494590", 31.27368, 75.55749],
  ["Jalandhar", "जालंधर", "Samrai", "Samrai", "town", "10713156", 31.1788, 75.63233],
  ["Jalandhar", "जालंधर", "Sansarpur", "Sansarpur", "town", "13494589", 31.26923, 75.61995],
  ["Jalandhar", "जालंधर", "Uggi", "Uggi", "town", "1253934", 31.21484, 75.43126],
  ["Kapurthala", "कपूरथला", "Kapurthala", "कपूरथला", "tehsil", "1267911", 31.38011, 75.38105],
  ["Kapurthala", "कपूरथला", "Sultanpur Lodhi", "सुल्तानपुर लोधी", "tehsil", "1255488", 31.21468, 75.19602],
  ["Kapurthala", "कपूरथला", "Phagwara", "फगवाड़ा", "tehsil", "1259827", 31.22452, 75.77387],
  ["Kapurthala", "कपूरथला", "Bhulath", "भुलत्थ", "tehsil", "1275859", 31.54279, 75.50755],
  ["Kapurthala", "कपूरथला", "Dhilwan", "ढिलवां", "sub-tehsil", "1272771", 31.51432, 75.34574],
  ["Kapurthala", "कपूरथला", "Begowal", "बेगोवाल", "sub-tehsil", "1276616", 31.61152, 75.52135],
  ["Kapurthala", "कपूरथला", "Hussainpur", "Hussainpur", "town", "10701276", 31.31185, 75.32172],
  ["Kapurthala", "कपूरथला", "Kala Sanghian", "Kala Sanghian", "town", "1268524", 31.26278, 75.44412],
  ["Kapurthala", "कपूरथला", "Bholath", "Bholath", "town", "1275859", 31.54279, 75.50755],
  ["Kapurthala", "कपूरथला", "Sultanpur", "Sultanpur", "town", "1255488", 31.21468, 75.19602],
  ["Kapurthala", "कपूरथला", "Chachoke", "Chachoke", "town", "10713592", 31.19736, 75.77474],
  ["Ludhiana", "लुधियाना", "Ludhiana East", "लुधियाना पूर्वी", "tehsil", "1264728", 30.91204, 75.85379],
  ["Ludhiana", "लुधियाना", "Ludhiana West", "लुधियाना पश्चिमी", "tehsil", "1264728", 30.91204, 75.85379],
  ["Ludhiana", "लुधियाना", "Jagraon", "जगराओं", "tehsil", "1269564", 30.78783, 75.47391],
  ["Ludhiana", "लुधियाना", "Samrala", "समराला", "tehsil", "1257503", 30.83601, 76.19324],
  ["Ludhiana", "लुधियाना", "Khanna", "खन्ना", "tehsil", "1267016", 30.70547, 76.22196],
  ["Ludhiana", "लुधियाना", "Payal", "पायल", "tehsil", "1260845", 30.72131, 76.06046],
  ["Ludhiana", "लुधियाना", "Raikot", "रायकोट", "tehsil", "1258993", 30.65, 75.6],
  ["Ludhiana", "लुधियाना", "Dehlon", "डेहलों", "sub-tehsil", "1273316", 30.74204, 75.84856],
  ["Ludhiana", "लुधियाना", "Mullanpur Dakha", "मुल्लांपुर दाखा", "sub-tehsil", "10256367", 30.85457, 75.66089],
  ["Ludhiana", "लुधियाना", "Sidhwan Bet", "सिधवां बेट", "sub-tehsil", "1256365", 30.92942, 75.47594],
  ["Ludhiana", "लुधियाना", "Machhiwara", "माछीवाड़ा", "sub-tehsil", "1264644", 30.91557, 76.20016],
  ["Ludhiana", "लुधियाना", "Malaud", "मलौद", "sub-tehsil", "1264139", 30.63332, 75.93565],
  ["Ludhiana", "लुधियाना", "Doraha", "दोराहा", "town", "1272375", 30.79953, 76.02355],
  ["Ludhiana", "लुधियाना", "Sahnewal", "साहनेवाल", "town", "10261694", 30.84134, 75.98547],
  ["Ludhiana", "लुधियाना", "Mullanpur", "Mullanpur", "town", "10256367", 30.85457, 75.66089],
  ["Ludhiana", "लुधियाना", "Bija", "Bija", "town", "1436589", 30.75552, 76.11225],
  ["Ludhiana", "लुधियाना", "Hambran", "Hambran", "town", "10256403", 30.94166, 75.67227],
  ["Ludhiana", "लुधियाना", "Sudhar", "Sudhar", "town", "10256353", 30.76872, 75.63471],
  ["Ludhiana", "लुधियाना", "Gil", "Gil", "town", "10261622", 30.84692, 75.86362],
  ["Ludhiana", "लुधियाना", "Bhamian Kalan", "Bhamian Kalan", "town", "10261640", 30.91911, 75.94233],
  ["Ludhiana", "लुधियाना", "Tharike", "Tharike", "town", "10261579", 30.86669, 75.78163],
  ["Ludhiana", "लुधियाना", "Bhattian", "Bhattian", "town", "10261557", 30.961, 75.82886],
  ["Ludhiana", "लुधियाना", "Pratap Singhwala", "Pratap Singhwala", "town", "10261563", 30.92824, 75.7786],
  ["Ludhiana", "लुधियाना", "Chima", "Chima", "town", "1436610", 30.6854, 76.08643],
  ["Ludhiana", "लुधियाना", "Halwara", "Halwara", "town", "1270463", 30.7251, 75.64252],
  ["Ludhiana", "लुधियाना", "Akalgarh", "Akalgarh", "town", "10256352", 30.75951, 75.64565],
  ["Ludhiana", "लुधियाना", "Baddowal", "Baddowal", "town", "10256415", 30.86113, 75.7469],
  ["Ludhiana", "लुधियाना", "Kum Kalan", "Kum Kalan", "sub-tehsil", ""],
  ["Malerkotla", "मलेरकोटला", "Malerkotla", "मलेरकोटला", "tehsil", "1264111", 30.5309, 75.87949],
  ["Malerkotla", "मलेरकोटला", "Ahmedgarh", "अहमदगढ़", "tehsil", "13494596", 30.67731, 75.82633],
  ["Malerkotla", "मलेरकोटला", "Amargarh", "अमरगढ़", "tehsil", "10432960", 30.46207, 76.01438],
  ["Malerkotla", "मलेरकोटला", "Sandaur", "Sandaur", "sub-tehsil", ""],
  ["Malerkotla", "मलेरकोटला", "Khanpur", "Khanpur", "town", ""],
  ["Malerkotla", "मलेरकोटला", "Kup Kalan", "Kup Kalan", "town", ""],
  ["Mansa", "मानसा", "Mansa", "मानसा", "tehsil", "1263622", 29.98844, 75.40167],
  ["Mansa", "मानसा", "Budhlada", "बुढलाडा", "tehsil", "1275147", 29.92799, 75.56205],
  ["Mansa", "मानसा", "Sardulgarh", "सरदूलगढ़", "tehsil", "1257191", 29.69224, 75.23608],
  ["Mansa", "मानसा", "Bhikhi", "भीखी", "sub-tehsil", "1275977", 30.05918, 75.535],
  ["Mansa", "मानसा", "Bareta", "बरेटा", "sub-tehsil", "13494595", 29.86352, 75.69644],
  ["Mansa", "मानसा", "Jhunir", "झुनीर", "sub-tehsil", "1268938", 29.80409, 75.34978],
  ["Mansa", "मानसा", "Boha", "Boha", "town", "1275375", 29.83479, 75.52373],
  ["Mansa", "मानसा", "Ralli", "Ralli", "town", "1258766", 30.12005, 75.43284],
  ["Mansa", "मानसा", "Musa", "Musa", "town", "1262393", 29.97726, 75.32129],
  ["Moga", "मोगा", "Moga", "मोगा", "tehsil", "1262951", 30.81383, 75.16878],
  ["Moga", "मोगा", "Nihal Singh Wala", "निहाल सिंह वाला", "tehsil", "1261416", 30.58509, 75.27719],
  ["Moga", "मोगा", "Bagha Purana", "बाघापुराना", "tehsil", "1277902", 30.68809, 75.09838],
  ["Moga", "मोगा", "Dharamkot", "धर्मकोट", "tehsil", "1272839", 30.94559, 75.23239],
  ["Moga", "मोगा", "Badhni Kalan", "बधनी कलां", "sub-tehsil", "1277992", 30.6813, 75.29087],
  ["Moga", "मोगा", "Kot Ise Khan", "कोट ईसे खां", "sub-tehsil", "1265974", 30.94659, 75.1378],
  ["Moga", "मोगा", "Kot Isa Khan", "Kot Isa Khan", "town", "1265974", 30.94659, 75.1378],
  ["Moga", "मोगा", "Ajitwal", "Ajitwal", "town", "1279162", 30.81565, 75.33827],
  ["Moga", "मोगा", "Buta Singh Wala", "Buta Singh Wala", "town", ""],
  ["Pathankot", "पठानकोट", "Pathankot", "पठानकोट", "tehsil", "1260137", 32.27484, 75.65287],
  ["Pathankot", "पठानकोट", "Dhar Kalan", "धार कलां", "tehsil", "8408320", 32.41394, 75.8038],
  ["Pathankot", "पठानकोट", "Narot Jaimal Singh", "नरोट जैमल सिंह", "sub-tehsil", "1261764", 32.26726, 75.56469],
  ["Pathankot", "पठानकोट", "Bamial", "बमियाल", "sub-tehsil", "8409187", 32.28605, 75.37521],
  ["Pathankot", "पठानकोट", "Sujanpur", "सुजानपुर", "town", "10684789", 32.31625, 75.60741],
  ["Pathankot", "पठानकोट", "Jugial", "जुगियाल", "town", "10684812", 32.36839, 75.67819],
  ["Pathankot", "पठानकोट", "Mamun", "Mamun", "town", "10684916", 32.28241, 75.69831],
  ["Pathankot", "पठानकोट", "Narot Mehra", "Narot Mehra", "town", "1261764", 32.26726, 75.56469],
  ["Pathankot", "पठानकोट", "Daulatpur", "Daulatpur", "town", "10684769", 32.26659, 75.63265],
  ["Pathankot", "पठानकोट", "Ghoh", "Ghoh", "town", "10684803", 32.32989, 75.67484],
  ["Pathankot", "पठानकोट", "Manwal", "Manwal", "town", "10684787", 32.30261, 75.6757],
  ["Pathankot", "पठानकोट", "Sarna", "Sarna", "town", "1257138", 32.26306, 75.58308],
  ["Pathankot", "पठानकोट", "Kot", "Kot", "town", "10684880", 32.40039, 75.72166],
  ["Pathankot", "पठानकोट", "Bungal", "Bungal", "town", "1275096", 32.31388, 75.74908],
  ["Pathankot", "पठानकोट", "Tharial", "Tharial", "town", "10684809", 32.3544, 75.60668],
  ["Pathankot", "पठानकोट", "Malakpur", "Malakpur", "town", "1264168", 32.27504, 75.58775],
  ["Pathankot", "पठानकोट", "Dhaki", "Dhaki", "town", "10684765", 32.25694, 75.62596],
  ["Pathankot", "पठानकोट", "Shahpur Kandi", "Shahpur Kandi", "town", ""],
  ["Patiala", "पटियाला", "Patiala", "पटियाला", "tehsil", "1260107", 30.33625, 76.3922],
  ["Patiala", "पटियाला", "Rajpura", "राजपुरा", "tehsil", "1258803", 30.47856, 76.59284],
  ["Patiala", "पटियाला", "Nabha", "नाभा", "tehsil", "1262319", 30.37577, 76.15292],
  ["Patiala", "पटियाला", "Samana", "समाना", "tehsil", "1257559", 30.15395, 76.19851],
  ["Patiala", "पटियाला", "Patran", "पातड़ां", "tehsil", "7910929", 29.9577, 76.0486],
  ["Patiala", "पटियाला", "Dudhan Sadhan", "दूधन साधां", "tehsil", "6989581", 30.15638, 76.52827],
  ["Patiala", "पटियाला", "Ghanaur", "घनौर", "sub-tehsil", "1271386", 30.33092, 76.61203],
  ["Patiala", "पटियाला", "Bhadson", "भादसों", "sub-tehsil", "1276315", 30.50666, 76.24707],
  ["Patiala", "पटियाला", "Sanaur", "सनौर", "sub-tehsil", "1257482", 30.30182, 76.45786],
  ["Patiala", "पटियाला", "Devigarh", "Devigarh", "town", "6989568", 30.18895, 76.51692],
  ["Patiala", "पटियाला", "Bahadurgarh", "Bahadurgarh", "town", "10433794", 30.19965, 76.23477],
  ["Patiala", "पटियाला", "Ghanour", "Ghanour", "town", "1271386", 30.33092, 76.61203],
  ["Patiala", "पटियाला", "Rurki", "Rurki", "town", "10434734", 30.36953, 76.47415],
  ["Patiala", "पटियाला", "Lahauran Bara", "Lahauran Bara", "town", "10433124", 30.39672, 76.15617],
  ["Patiala", "पटियाला", "Ghagga", "Ghagga", "town", "1271408", 30.01975, 76.10408],
  ["Patiala", "पटियाला", "Nilpur", "Nilpur", "town", "10436050", 30.46889, 76.57972],
  ["Rupnagar", "रूपनगर", "Rupnagar", "रूपनगर", "tehsil", "1257951", 30.96896, 76.52695],
  ["Rupnagar", "रूपनगर", "Chamkaur Sahib", "चमकौर साहिब", "tehsil", "1274840", 30.89748, 76.41539],
  ["Rupnagar", "रूपनगर", "Anandpur Sahib", "आनंदपुर साहिब", "tehsil", "1278676", 31.23926, 76.50253],
  ["Rupnagar", "रूपनगर", "Nangal", "नंगल", "tehsil", "1261922", 31.38966, 76.37574],
  ["Rupnagar", "रूपनगर", "Morinda", "मोरिंडा", "tehsil", "1262426", 30.79014, 76.49883],
  ["Rupnagar", "रूपनगर", "Nurpur Bedi", "नूरपुर बेदी", "sub-tehsil", "1261120", 31.16667, 76.48333],
  ["Rupnagar", "रूपनगर", "Ropar", "रोपड़", "town", "1257951", 30.96896, 76.52695],
  ["Rupnagar", "रूपनगर", "Kiratpur Sahib", "कीरतपुर साहिब", "town", "1266508", 31.18646, 76.56909],
  ["Rupnagar", "रूपनगर", "Bharatgarh", "Bharatgarh", "town", "1276132", 31.09817, 76.60981],
  ["Rupnagar", "रूपनगर", "Nohan", "Nohan", "town", "1261235", 31.03433, 76.57099],
  ["Rupnagar", "रूपनगर", "Ghanaula", "Ghanaula", "town", "1271387", 31.02465, 76.60274],
  ["Rupnagar", "रूपनगर", "Kotla Nihang", "Kotla Nihang", "town", "10435648", 30.9532, 76.53815],
  ["Rupnagar", "रूपनगर", "Bunga Sahib", "Bunga Sahib", "town", ""],
  ["Sahibzada Ajit Singh Nagar", "साहिबज़ादा अजीत सिंह नगर (मोहाली)", "Mohali", "मोहाली", "tehsil", "6992326", 30.67995, 76.72211],
  ["Sahibzada Ajit Singh Nagar", "साहिबज़ादा अजीत सिंह नगर (मोहाली)", "Kharar", "खरड़", "tehsil", "1266960", 30.74632, 76.64689],
  ["Sahibzada Ajit Singh Nagar", "साहिबज़ादा अजीत सिंह नगर (मोहाली)", "Majri", "माजरी", "sub-tehsil", "10435908", 30.92404, 76.72814],
  ["Sahibzada Ajit Singh Nagar", "साहिबज़ादा अजीत सिंह नगर (मोहाली)", "Zirakpur", "जीरकपुर", "sub-tehsil", "6989891", 30.65622, 76.82093],
  ["Sahibzada Ajit Singh Nagar", "साहिबज़ादा अजीत सिंह नगर (मोहाली)", "Banur", "बनूड़", "sub-tehsil", "1277200", 30.55407, 76.71948],
  ["Sahibzada Ajit Singh Nagar", "साहिबज़ादा अजीत सिंह नगर (मोहाली)", "Kurali", "कुराली", "town", "1265545", 30.83424, 76.57677],
  ["Sahibzada Ajit Singh Nagar", "साहिबज़ादा अजीत सिंह नगर (मोहाली)", "Lalru", "लालड़ू", "town", "10436674", 30.4917, 76.79869],
  ["Sahibzada Ajit Singh Nagar", "साहिबज़ादा अजीत सिंह नगर (मोहाली)", "Naya Gaon", "नयागाँव", "town", "13494597", 30.77515, 76.79308],
  ["Sahibzada Ajit Singh Nagar", "साहिबज़ादा अजीत सिंह नगर (मोहाली)", "Mullanpur Garibdas", "Mullanpur Garibdas", "town", "10435845", 30.79997, 76.74358],
  ["Sahibzada Ajit Singh Nagar", "साहिबज़ादा अजीत सिंह नगर (मोहाली)", "Landran", "Landran", "town", "1265105", 30.69455, 76.66513],
  ["Sahibzada Ajit Singh Nagar", "साहिबज़ादा अजीत सिंह नगर (मोहाली)", "Sohana", "Sohana", "town", "1255878", 30.68871, 76.70659],
  ["Sahibzada Ajit Singh Nagar", "साहिबज़ादा अजीत सिंह नगर (मोहाली)", "Basi", "Basi", "town", "1276765", 30.58813, 76.84498],
  ["Sahibzada Ajit Singh Nagar", "साहिबज़ादा अजीत सिंह नगर (मोहाली)", "Balaungi", "Balaungi", "town", "10733995", 30.73058, 76.69368],
  ["Sahibzada Ajit Singh Nagar", "साहिबज़ादा अजीत सिंह नगर (मोहाली)", "Bhankarpur", "Bhankarpur", "town", "6989990", 30.60616, 76.83631],
  ["Sahibzada Ajit Singh Nagar", "साहिबज़ादा अजीत सिंह नगर (मोहाली)", "Mirpur", "Mirpur", "town", "6989988", 30.6119, 76.85331],
  ["Sahibzada Ajit Singh Nagar", "साहिबज़ादा अजीत सिंह नगर (मोहाली)", "Dappar", "Dappar", "town", "6989964", 30.52066, 76.81607],
  ["Sahibzada Ajit Singh Nagar", "साहिबज़ादा अजीत सिंह नगर (मोहाली)", "Mubarikpur", "Mubarikpur", "town", "1262677", 30.61464, 76.85586],
  ["Sahibzada Ajit Singh Nagar", "साहिबज़ादा अजीत सिंह नगर (मोहाली)", "Dera Bassi", "Dera Bassi", "tehsil", ""],
  ["Sangrur", "संगरूर", "Sangrur", "संगरूर", "tehsil", "1257402", 30.24506, 75.84488],
  ["Sangrur", "संगरूर", "Dhuri", "धूरी", "tehsil", "1272670", 30.36846, 75.86791],
  ["Sangrur", "संगरूर", "Sunam", "सुनाम", "tehsil", "1255449", 30.12883, 75.79943],
  ["Sangrur", "संगरूर", "Moonak", "मूनक", "tehsil", "11185885", 29.82529, 75.89055],
  ["Sangrur", "संगरूर", "Lehragaga", "लहरागागा", "tehsil", "12501476", 29.94265, 75.80144],
  ["Sangrur", "संगरूर", "Dirba", "दिड़बा", "tehsil", "1272517", 30.07222, 75.99607],
  ["Sangrur", "संगरूर", "Bhawanigarh", "भवानीगढ़", "tehsil", "1276026", 30.26685, 76.03854],
  ["Sangrur", "संगरूर", "Longowal", "लौंगोवाल", "sub-tehsil", "7645181", 30.19846, 75.6819],
  ["Sangrur", "संगरूर", "Khanauri", "खनौरी", "sub-tehsil", "10316596", 29.84274, 76.11372],
  ["Sangrur", "संगरूर", "Sherpur", "शेरपुर", "sub-tehsil", "1256562", 30.44059, 75.70664],
  ["Sangrur", "संगरूर", "Cheema", "Cheema", "town", "1274184", 30.0936, 75.6875],
  ["Sangrur", "संगरूर", "Jakhal", "Jakhal", "town", "10308135", 30.37967, 75.94031],
  ["Sangrur", "संगरूर", "Mehlan", "Mehlan", "town", "10310506", 30.15564, 75.90076],
  ["Sangrur", "संगरूर", "Laungowal", "Laungowal", "town", "1265007", 30.19393, 75.68089],
  ["Sangrur", "संगरूर", "Akalgarh", "Akalgarh", "town", "1279148", 29.82074, 75.89078],
  ["Sangrur", "संगरूर", "Sular Gharat", "Sular Gharat", "town", ""],
  ["Shahid Bhagat Singh Nagar", "शहीद भगत सिंह नगर (नवांशहर)", "Nawanshahr", "नवांशहर", "tehsil", "1261598", 31.1245, 76.11613],
  ["Shahid Bhagat Singh Nagar", "शहीद भगत सिंह नगर (नवांशहर)", "Balachaur", "बलाचौर", "tehsil", "1277666", 31.06062, 76.30166],
  ["Shahid Bhagat Singh Nagar", "शहीद भगत सिंह नगर (नवांशहर)", "Banga", "बंगा", "tehsil", "1277338", 31.18874, 75.99495],
  ["Shahid Bhagat Singh Nagar", "शहीद भगत सिंह नगर (नवांशहर)", "Rahon", "राहों", "town", "1259022", 31.05275, 76.11907],
  ["Shahid Bhagat Singh Nagar", "शहीद भगत सिंह नगर (नवांशहर)", "Aur", "औड़", "town", "7645180", 31.06839, 76.00245],
  ["Shahid Bhagat Singh Nagar", "शहीद भगत सिंह नगर (नवांशहर)", "Jadla", "Jadla", "town", "1269618", 31.08054, 76.21853],
  ["Shahid Bhagat Singh Nagar", "शहीद भगत सिंह नगर (नवांशहर)", "Rail", "Rail", "town", "13494593", 30.99899, 76.46759],
  ["Shahid Bhagat Singh Nagar", "शहीद भगत सिंह नगर (नवांशहर)", "Khotran", "Khotran", "town", "10713597", 31.20128, 75.80148],
  ["Shahid Bhagat Singh Nagar", "शहीद भगत सिंह नगर (नवांशहर)", "Saloh", "Saloh", "town", "10729228", 31.10576, 76.1318],
  ["Shahid Bhagat Singh Nagar", "शहीद भगत सिंह नगर (नवांशहर)", "Kathgarh", "Kathgarh", "town", ""],
  ["Sri Muktsar Sahib", "श्री मुक्तसर साहिब", "Sri Muktsar Sahib", "श्री मुक्तसर साहिब", "tehsil", "1262578", 30.47426, 74.5166],
  ["Sri Muktsar Sahib", "श्री मुक्तसर साहिब", "Malout", "मलोट", "tehsil", "1264138", 30.21121, 74.4818],
  ["Sri Muktsar Sahib", "श्री मुक्तसर साहिब", "Giddarbaha", "गिद्दड़बाहा", "tehsil", "1271212", 30.19953, 74.66627],
  ["Sri Muktsar Sahib", "श्री मुक्तसर साहिब", "Lakhewali", "लखेवाली", "sub-tehsil", "10016419", 30.44408, 74.34995],
  ["Sri Muktsar Sahib", "श्री मुक्तसर साहिब", "Lambi", "लंबी", "sub-tehsil", "1265130", 30.05824, 74.61234],
  ["Sri Muktsar Sahib", "श्री मुक्तसर साहिब", "Doda", "दोदा", "sub-tehsil", "1272477", 30.38515, 74.64203],
  ["Sri Muktsar Sahib", "श्री मुक्तसर साहिब", "Muktsar", "मुक्तसर", "town", "1262578", 30.47426, 74.5166],
  ["Sri Muktsar Sahib", "श्री मुक्तसर साहिब", "Rupana", "Rupana", "town", "1257968", 30.40699, 74.52764],
  ["Sri Muktsar Sahib", "श्री मुक्तसर साहिब", "Baruwali", "Baruwali", "town", "10017352", 30.53785, 74.65381],
  ["Sri Muktsar Sahib", "श्री मुक्तसर साहिब", "Bariwala", "Bariwala", "sub-tehsil", ""],
  ["Sri Muktsar Sahib", "श्री मुक्तसर साहिब", "Killi Nihal Singh", "Killi Nihal Singh", "town", ""],
  ["Tarn Taran", "तरनतारन", "Tarn Taran", "तरनतारन", "tehsil", "1254868", 31.45191, 74.92777],
  ["Tarn Taran", "तरनतारन", "Patti", "पट्टी", "tehsil", "1260045", 31.28092, 74.85849],
  ["Tarn Taran", "तरनतारन", "Khadur Sahib", "खडूर साहिब", "tehsil", "10698605", 31.42547, 75.09899],
  ["Tarn Taran", "तरनतारन", "Bhikhiwind", "भिखीविंड", "tehsil", "1275974", 31.34943, 74.70271],
  ["Tarn Taran", "तरनतारन", "Chohla Sahib", "चोहला साहिब", "sub-tehsil", "10695970", 31.25736, 74.9957],
  ["Tarn Taran", "तरनतारन", "Khem Karan", "खेमकरण", "sub-tehsil", "1266787", 31.14443, 74.55938],
  ["Tarn Taran", "तरनतारन", "Goindwal Sahib", "गोइंदवाल साहिब", "sub-tehsil", "1270849", 31.36706, 75.14408],
  ["Tarn Taran", "तरनतारन", "Fatehabad", "Fatehabad", "town", "1271933", 31.38106, 75.09959],
  ["Tarn Taran", "तरनतारन", "Valtoha", "Valtoha", "town", "1253465", 31.20739, 74.64233],
  ["Tarn Taran", "तरनतारन", "Harike", "Harike", "town", "1270342", 31.16276, 74.95043],
  ["Tarn Taran", "तरनतारन", "Gandiwind", "Gandiwind", "town", "10696149", 31.22424, 74.96743],
  ["Tarn Taran", "तरनतारन", "Jhabal", "Jhabal", "sub-tehsil", ""],
] as readonly (readonly (string | number)[])[]).map(([district,districtHindi,name,hindiName,kind,geoNamesId,latitude,longitude]) => ({
  district: String(district), districtHindi: String(districtHindi), name: String(name),
  hindiName: String(hindiName), kind: kind as PunjabPlaceKind, geoNamesId: String(geoNamesId),
  ...(typeof latitude==='number' && typeof longitude==='number' ? {latitude,longitude}: {})
}));

export const PUNJAB_DISTRICTS: readonly PunjabDistrictEntry[] = [
  {
    "name": "Amritsar",
    "hindiName": "अमृतसर",
    "count": 23
  },
  {
    "name": "Barnala",
    "hindiName": "बरनाला",
    "count": 10
  },
  {
    "name": "Bathinda",
    "hindiName": "बठिंडा",
    "count": 17
  },
  {
    "name": "Faridkot",
    "hindiName": "फरीदकोट",
    "count": 7
  },
  {
    "name": "Fatehgarh Sahib",
    "hindiName": "फतेहगढ़ साहिब",
    "count": 9
  },
  {
    "name": "Fazilka",
    "hindiName": "फाज़िल्का",
    "count": 11
  },
  {
    "name": "Ferozepur",
    "hindiName": "फ़िरोज़पुर",
    "count": 13
  },
  {
    "name": "Gurdaspur",
    "hindiName": "गुरदासपुर",
    "count": 17
  },
  {
    "name": "Hoshiarpur",
    "hindiName": "होशियारपुर",
    "count": 16
  },
  {
    "name": "Jalandhar",
    "hindiName": "जालंधर",
    "count": 27
  },
  {
    "name": "Kapurthala",
    "hindiName": "कपूरथला",
    "count": 11
  },
  {
    "name": "Ludhiana",
    "hindiName": "लुधियाना",
    "count": 28
  },
  {
    "name": "Malerkotla",
    "hindiName": "मलेरकोटला",
    "count": 6
  },
  {
    "name": "Mansa",
    "hindiName": "मानसा",
    "count": 9
  },
  {
    "name": "Moga",
    "hindiName": "मोगा",
    "count": 9
  },
  {
    "name": "Pathankot",
    "hindiName": "पठानकोट",
    "count": 18
  },
  {
    "name": "Patiala",
    "hindiName": "पटियाला",
    "count": 16
  },
  {
    "name": "Rupnagar",
    "hindiName": "रूपनगर",
    "count": 13
  },
  {
    "name": "Sahibzada Ajit Singh Nagar",
    "hindiName": "साहिबज़ादा अजीत सिंह नगर (मोहाली)",
    "count": 18
  },
  {
    "name": "Sangrur",
    "hindiName": "संगरूर",
    "count": 16
  },
  {
    "name": "Shahid Bhagat Singh Nagar",
    "hindiName": "शहीद भगत सिंह नगर (नवांशहर)",
    "count": 10
  },
  {
    "name": "Sri Muktsar Sahib",
    "hindiName": "श्री मुक्तसर साहिब",
    "count": 11
  },
  {
    "name": "Tarn Taran",
    "hindiName": "तरनतारन",
    "count": 12
  }
];

export const PUNJAB_BIRTHPLACE_LOCATIONS: readonly PunjabCompactPlace[] = PUNJAB_BIRTHPLACE_ENTRIES
  .filter((entry): entry is PunjabBirthplaceEntry & {latitude:number;longitude:number} =>
    typeof entry.latitude==='number' && Number.isFinite(entry.latitude) && typeof entry.longitude==='number' && Number.isFinite(entry.longitude))
  .map(entry => [
    `GEONAMES-PB-${entry.geoNamesId}-${entry.district.replace(/[^a-z0-9]/gi,'-').toUpperCase()}-${entry.name.replace(/[^a-z0-9]/gi,'-').toUpperCase()}`,
    entry.name, entry.hindiName, entry.district,
    'Punjab', 'पंजाब', 'India', 'भारत',
    entry.latitude, entry.longitude, 5.5, 'Asia/Kolkata',
    // English aliases include district to disambiguate common names.
    `${entry.name}|${entry.district}|${entry.kind==='tehsil'?'तहसील':entry.kind==='sub-tehsil'?'उप-तहसील':'कस्बा'}`,
    entry.kind==='tehsil' ? 2 : entry.kind==='sub-tehsil' ? 3 : 4
  ] as PunjabCompactPlace);

export function getPunjabDistrictPlaces(district: string): PunjabBirthplaceEntry[] {
  return PUNJAB_BIRTHPLACE_ENTRIES.filter(p=>p.district===district).sort((a,b)=>
    ({tehsil:0,'sub-tehsil':1,town:2}[a.kind]-{tehsil:0,'sub-tehsil':1,town:2}[b.kind]) || a.name.localeCompare(b.name));
}

/** Strict conversion: no geographic fabrication for unverified administrative names. */
export function convertPunjabBirthplace(entry: PunjabBirthplaceEntry): CityLocation {
  if (entry.latitude===undefined || entry.longitude===undefined || !entry.geoNamesId)
    throw new Error('इस स्थान के वास्तविक निर्देशांक प्रमाणित नहीं हैं। कृपया सही अक्षांश-देशांतर भरें।');
  return {
    locationId:`GEONAMES-PB-${entry.geoNamesId}-${entry.district}-${entry.name}`,
    name: entry.name, hindiName: entry.hindiName,
    district: entry.district, districtHindi: entry.districtHindi,
    state:'Punjab',stateHindi:'पंजाब',country:'India',countryHindi:'भारत',
    latitude:entry.latitude,longitude:entry.longitude,timezone:5.5,timezoneId:'Asia/Kolkata',
    adminHierarchy:`India > Punjab > ${entry.district} > ${entry.name}`,
    dataSource:`GeoNames CC BY 4.0 (settlement reference point ${entry.geoNamesId})`,datasetVersion:'PB-2026-11-19'
  };
}
