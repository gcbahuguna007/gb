# Phase390 — स्थायी कैश, लग्न के अतिरिक्त ग्रह और शास्त्रीय प्रमाणन स्थिति

**आधार:** Phase389 (1.46.69) → Phase390 (1.46.70)  
**दिनांक:** 17 नवंबर 2026

## 1. स्थायी कैश की सफाई

- पुराने 'गणना कैश साफ़ करें' में IndexedDB का `calculations` भाग साफ होता था, RAM (L1) नहीं। पृष्ठभूमि L2 writes की पुनः लिखाई संभव थी।
- `clearPersistentCalculationCaches` अब L1 ग्रह/पंचांग/derived caches और IndexedDB के `calculation_l2_cache`, `panchang_cache` तथा अस्थायी `kundli_snapshots` साफ करता है। सहेजे गए `kundli_history` रिकॉर्ड सुरक्षित रहते हैं।
- `flushPendingCalculationL2Writes()` के दौरान/बाद purge पीढ़ी/इन-फ्लाइट काम के साथ समन्वित होता है। पुराने queued writes को discard किया जाता है; स्पष्ट purge के बाद पुनर्जीवित नहीं किया जाता।
- L2 LRU में RAM से हटने वाली entries की IndexedDB से भी deletion जोड़ी गई।
- पुरानी IndexedDB hydration यदि सफाई के दौरान शुरू हो तो उसे पुराना snapshot RAM में वापस रखने से रोका जाता है।
- IndexedDB clear transaction विफल होने पर पुरानी तरह चुपचाप सफल नहीं मानेंगे: UI में त्रुटि दिखती है।
- मुख्य सेटिंग्स और कुंडली ऑफ़लाइन-कैश कार्ड दोनों में सफाई क्रिया है; सहेजी कुंडली हटे बिना cache साफ होना स्पष्ट बताया है।

## 2. अरुण, वरुण, यम एवं उपग्रह

- ये Phase386 से स्रोत में पहले से थे; इसलिए इन्हें नया खगोलीय गणना-इंजन बताना असत्य होगा। मुख्य सेटिंग्स के `LagnaExtrasSettings` और D1 Lagna/KundliManager के calculation overlay पहले से मौजूद रहे।
- नई सुविधा: D1/परंपरिक लग्न चक्र के ठीक नीचे सीधा ON/OFF checkbox, जिसकी state मुख्य सेटिंग्स के उसी स्थानीय storage preference से संचालित है।
- अरुण/वरुण/यम तथा 11 उपग्रहों के अलग समूह और मांदी विधि पहले से मुख्य सेटिंग्स में हैं; वही बना रहा। 
- डिफ़ॉल्ट OFF है; अन्य वर्ग और दशा में extra positions नहीं जोड़ी जातीं।
- वास्तविक UI/Android रेंडरिंग और Astronomy Engine dependency सहित end-to-end test अभी शेष है।

## 3. शास्त्रीय प्रमाणन - स्पष्ट सीमा, झूठा अनुमोदन नहीं

- पूर्व Phase385 स्रोत/गणित के **10/10** लक्ष्य परीक्षण पुनः पास।
- **अष्टकवर्ग:** 4 BAV contributor rows (चंद्र←चंद्र, चंद्र←मंगल, चंद्र←गुरु, शुक्र←मंगल) में पराशरी बनाम प्रचलित वराहमिहिर-शैली के पाठांतर; 337 कुल बिंदु समान रह सकते हैं। अब अष्टकवर्ग दृश्य में `CLASSICAL_RECENSION_OWNER_REVIEW_REQUIRED` status के साथ स्पष्ट सूचना जोड़ी। तालिकाएँ स्वामित्व/ग्रंथ निर्णय के बिना नहीं बदलीं।
- **षड्बल:** चेष्टा-मध्य/शीघ्रोच्च, अयनबल, अहर्गण व संवत्सर, ग्रह-युद्ध और स्फुट-दृष्टि सीमा-व्याख्या का शास्त्रीय स्वतंत्र/रनटाइम प्रमाणन लंबित।
- **भावबल:** स्रोत-दृष्टि, ग्रहबल उपघटकों एवं भाव-गणना के स्वतंत्र ग्रंथ-सम्मत मिलान का प्रमाणन लंबित।
- संबंधित आउटपुट को पूर्ण स्रोत-प्रमाणित घोषित नहीं किया गया; मौजूदा संख्यात्मक गणना-पद्धति बदली नहीं गई।

## 4. परीक्षण और सीमाएँ

- Phase390 के 7 लक्षित परीक्षण पास; Phase385 के 10 स्रोत-गणित परीक्षण पास; **17/17 कुल**। इनमें L1/L2 cleanup, delayed/inflight write, Panchang cache, Kundli history preservation, सेटिंग्स और banner source-bridge शामिल हैं।
- ये परीक्षण मुख्यतः Node के memory-fallback backend पर हैं। ब्राउज़र की वास्तविक IndexedDB transaction behavior का Android/WebView परीक्षण नहीं हुआ है।
- संशोधित पाँच TS/TSX फाइलों की TypeScript parse diagnostics: 0।
- पूर्ण TS semantic check, npm build, device rendering, offline browser IndexedDB, खगोलीय runtime सत्यापन और Android APK build *नहीं चलाए गए*: Node 24 तथा परियोजना के `node_modules` यहाँ उपलब्ध नहीं हैं।
- ऐप-शेल/service-worker के आवश्यक offline asset caches को 'गणना कैश' सफाई में नहीं मिटाया जाता, ताकि ऐप का ऑफलाइन स्टार्ट न टूटे।

## 5. बदली फ़ाइलें
- `src/engine/indexedDbCacheEngine.ts`
- `src/engine/calculationCache.ts`
- `src/components/KundliManagerView.tsx`
- `src/components/HomePageHub.tsx`
- `src/components/CalculationCacheMaintenance.tsx`
- `src/tests/phase390CacheCleanup.test.mjs`
- `package.json`
