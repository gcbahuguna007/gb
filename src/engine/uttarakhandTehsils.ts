/**
 * Bundled, offline administrative NAMES of Uttarakhand's sub-districts.
 * Primary source (LGD-backed Government of India directory, consulted 2026-11-08):
 * https://igod.gov.in/sg/UK/E042/organizations
 * District lists are at https://igod.gov.in/district/{id}/sub_districts.
 * Some entries are sub-tehsils. The IDs below are LOCAL identifiers, NOT LGD codes.
 * A tehsil name/administrative area does not establish a precise birth coordinate.
 */
import type { TehsilRow } from './indiaTehsilImport.ts';

type Name = readonly [english: string, hindi: string, aliases?: string];
type District = readonly [english: string, hindi: string, lgdDistrictCode: string, names: readonly Name[]];

const DISTRICTS: readonly District[] = [
  ['Almora','अल्मोड़ा','45',[
    ['Almora','अल्मोड़ा'],['Bagwalipokhar','बग्वालीपोखर','बग्वालिपोखर'],['Bhanoli','भनोली'],
    ['Bhikiasain','भिकियासैंण','Bhikia Sain|भिकियासैन'],['Chaukhutiya','चौखुटिया'],
    ['Dhaulchhina','धौलछीना','Dhaulchina|धौलचिना'],['Dhyari','ध्याड़ी','Dhyari'],
    ['Dwarahat','द्वाराहाट'],['Jainti','जैंती','जैती'],['Jalali','जालली'],
    ['Lamgada','लमगड़ा','Lamgara|लमगढ़ा'],['Machhor','मछोड़','मछोर'],
    ['Ranikhet','रानीखेत'],['Someshwar','सोमेश्वर'],['Sult','सल्ट'],['Syalde','स्याल्दे']
  ]],
  ['Bageshwar','बागेश्वर','46',[
    ['Bageshwar','बागेश्वर'],['Dugnakuri','दुगनाकुरी','दुग नकुरी'],['Garud','गरुड़','Garur|गरुड़'],
    ['Kafligair','काफलीगैर'],['Kanda','कांडा'],['Kapkot','कपकोट'],['Shama','शामा']
  ]],
  ['Chamoli','चमोली','47',[
    ['Adibadri','आदिबद्री','Adi Badri'],['Chamoli','चमोली'],['Dewal','देवाल','Deval'],
    ['Gairsain','गैरसैंण'],['Ghaat','घाट','Ghat'],['Jilasu','जिलासू'],['Joshimath','जोशीमठ','Jyotirmath|ज्योतिर्मठ'],
    ['Karnaprayag','कर्णप्रयाग','Karanprayag'],['Nandprayag','नंदप्रयाग'],['Narayanbagar','नारायणबगड़'],
    ['Pokhari','पोखरी','Pokhri'],['Tharali','थराली']
  ]],
  ['Champawat','चम्पावत','48',[
    ['Barakot','बाराकोट'],['Champawat','चम्पावत'],['Lohaghat','लोहाघाट'],
    ['Manch','मंच','Munch'],['Pati','पाटी'],['Poornagiri','पूर्णागिरि','Purnagiri|Shri Poornagiri'],
    ['Pulla Gumdesh','पुल्ला गुमदेश','Pulla']
  ]],
  ['Dehradun','देहरादून','49',[
    ['Chakrata','चकराता','चक्राता'],['Dehradun','देहरादून','Dehradun Sadar|देहरादून सदर'],
    ['Doiwala','डोईवाला'],['Kalsi','कालसी'],['Mussoorie','मसूरी'],
    ['Rishikesh','ऋषिकेश'],['Tyuni','त्यूणी'],['Vikas Nagar','विकासनगर','Vikasnagar']
  ]],
  ['Haridwar','हरिद्वार','50',[
    ['Bhagwanpur','भगवानपुर'],['Hardwar','हरिद्वार','Haridwar'],['Laksar','लक्सर'],
    ['Laldhang','लालढांग'],['Narsan','नारसन'],['Roorkee','रुड़की','रूड़की']
  ]],
  ['Nainital','नैनीताल','51',[
    ['Betalghat','बेतालघाट'],['Dhari','धारी'],['Haldwani','हल्द्वानी'],['Kaladhungi','कालाढूंगी'],
    ['Kosya Kutauli','कोश्याकुटौली','Kosiyakutoli|कोश्याँकुटोली'],['Lalkuan','लालकुआँ','Lalkuwan'],
    ['Nainital','नैनीताल'],['Okhalkanda','ओखलकांडा'],['Ramgarh','रामगढ़'],['Ramnagar','रामनगर']
  ]],
  ['Pauri Garhwal','पौड़ी गढ़वाल','52',[
    ['Bironkhal','बीरोंखाल','Birokhal'],['Chakisain','चाकीसैंण','Chakisain'],
    ['Chaubatta Khal','चौबट्टाखाल','Chaubattakhal|Chobattakhal'],['Dhoomakot','धूमाकोट','Dhumakot'],
    ['Jakhanikhal','जाखणीखाल'],['Kotdwara','कोटद्वार','Kotdwar'],['Lansdowne','लैंसडाउन'],
    ['Pauri','पौड़ी'],['Rikhanikhal','रिखणीखाल','Rikhnikhal'],['Satpuli','सतपुली'],
    ['Srinagar','श्रीनगर','Srinagar Garhwal'],['Thailisain','थलीसैंण','Thalisain'],['Yamkeshwar','यमकेश्वर']
  ]],
  ['Pithoragarh','पिथौरागढ़','53',[
    ['Bangapani','बंगापानी'],['Berinag','बेरीनाग'],['Devalthal','देवलथल','Dewalthal'],
    ['Dharchula','धारचूला'],['Didihat','डीडीहाट'],['Ganai Gangoli','गणाई गंगोली'],
    ['Gangolihat','गंगोलीहाट'],['Kanalichhina','कनालीछीना','Kanalichina'],
    ['Munsiari','मुनस्यारी','Munsyari'],['Pankhu','पांखू'],['Pithoragarh','पिथौरागढ़'],
    ['Tejam','तेजम'],['Thal','थल']
  ]],
  ['Rudraprayag','रुद्रप्रयाग','54',[
    ['Basukedar','बसुकेदार','Basukedaar'],['Jakholi','जखोली'],
    ['Rudraprayag','रुद्रप्रयाग'],['Ukhimath','ऊखीमठ','Okhimath']
  ]],
  ['Tehri Garhwal','टिहरी गढ़वाल','55',[
    ['Balganga','बालगंगा'],['Devprayag','देवप्रयाग'],['Dhanaulti','धनौल्टी','Dhanolti'],
    ['Gaja','गजा'],['Ghansali','घनसाली'],['Jakhani Dhar','जाखणीधार','Jakhanidhar'],
    ['Kandisaur','कंडीसौड़'],['Kirtinagar','कीर्तिनगर'],['Madannegi','मदननेगी','Madan Negi'],
    ['Nainbag','नैनबाग','Nainbagh'],['Narendra Nagar','नरेंद्रनगर','Narendranagar'],
    ['Pawkidevi','पावकी देवी','Pav Ki Devi'],['Pratapnagar','प्रतापनगर'],['Tehri','टिहरी','New Tehri']
  ]],
  ['Udham Singh Nagar','ऊधम सिंह नगर','56',[
    ['Bajpur','बाजपुर','Bazpur'],['Gadarpur','गदरपुर'],['Jaspur','जसपुर'],
    ['Kashipur','काशीपुर'],['Khatima','खटीमा'],['Kichha','किच्छा'],
    ['Nanakmatta','नानकमत्ता'],['Rudrapur','रुद्रपुर'],['Sitarganj','सितारगंज']
  ]],
  ['Uttarkashi','उत्तरकाशी','57',[
    ['Barnigad','बरनीगाड़'],['Bhatwari','भटवाड़ी'],['Chinyali Saur','चिन्यालीसौड़','Chinyalisaur|Chinyalisaud'],
    ['Dhauntari','धौंतरी','Dhauntri'],['Dunda','डुंडा'],['Joshiyara','जोशियाड़ा','Joshiada'],
    ['Mori','मोरी'],['Puraula','पुरोला','Purola'],['Rajgarhi','राजगढ़ी','Barkot|Badkot|बड़कोट'],
    ['Sankari','सांकरी']
  ]]
];

export const UTTARAKHAND_TEHSIL_DISTRICTS = DISTRICTS.map(([name, hindiName, districtCode, tehsils]) => ({
  name, hindiName, districtCode, count: tehsils.length
}));

export const UTTARAKHAND_TEHSILS: readonly TehsilRow[] = DISTRICTS.flatMap(([district, , districtCode, names]) =>
  names.map(([name,nameHindi,aliases],index) => ({
    code:`UK-${districtCode}-${index+1}`,name,nameHindi,district,state:'Uttarakhand',
    districtCode,stateCode:'5',aliases:aliases?.split('|')||[],source:'IGOD' as const
  }))
);

function normalizeName(value:string):string {
  return value.toLocaleLowerCase().replace(/[^a-z0-9\u0900-\u097f]/g,'');
}

/** Keep imported genuine LGD identifiers and their coordinates while omitting exact-name duplicates. */
export function mergeWithUttarakhandTehsils(imported:readonly TehsilRow[]):TehsilRow[] {
  const merged:TehsilRow[]=[...imported];
  const existing=new Set(imported.map(row=>`${normalizeName(row.state)}:${normalizeName(row.district)}:${normalizeName(row.name)}`));
  for(const row of UTTARAKHAND_TEHSILS){
    const prefix=`${normalizeName(row.state)}:${normalizeName(row.district)}:`;
    if([row.name,...(row.aliases||[])].some(name=>existing.has(prefix+normalizeName(name))))continue;
    merged.push(row);
  }
  return merged;
}
