# Phase358 — SavedKundli.gender Cloud Sync सुधार

## मूल समस्या

`SavedKundli.gender` स्थानीय डेटा में मौजूद था, लेकिन `buildValidatedCloudKundliPayload()` से गायब था। `importVerifiedRemoteKundli()` भी इसे वापस local save में नहीं भेजता था। Firestore security rules और `firebase-blueprint.json` में field की अनुमति नहीं थी। `sameCloudKundliFacts()`/SHA-256 fingerprints और offline deletion queue इस जानकारी को नहीं पहचानते थे। इसका परिणाम दूसरे डिवाइस पर gender का खो जाना तथा लिंग-मात्र बदलाव पर गलत conflict/deletion निर्णय हो सकता था।

## सुधार

1. `cloudSyncEngine.ts` — तीन मान्य मान (`पुरुष`, `स्त्री`, `अन्य`) वाला optional `gender` Cloud payload में सहेजा जाता है। Remote import के दौरान मान्य gender `saveKundliRecord()` तक वापस भेजा जाता है। अमान्य Cloud gender पर fail-closed; कोई स्थानीय overwrite नहीं।
2. `cloudKundliConflictPolicy.ts` — gender अब cloud fact equality तथा SHA-256 digest का हिस्सा है, ताकि gender-only edits और concurrency में सही conflict निर्णय हों। `gender` न होने पर **पुराने canonical field array के SHA-256 bytes बदले नहीं**, इसलिए legacy journal/tombstone digests compatible रहते हैं। Invalid gender न तो चुपचाप हटता है, न उसका fingerprint स्वीकार होता है।
3. `cloudPendingDeletionQueue.ts` — offline deletion fingerprint में उपस्थित gender शामिल है; इसे plaintext में queue में सहेजा नहीं जाता।
4. `firestore.rules` — optional enum field को create/update में अनुमति; अगर cloud record में gender मौजूद है तो पुराने client को उसे चुपचाप हटाने की अनुमति नहीं। मौजूदा gender-विहीन records वैध हैं।
5. `firebase-blueprint.json` — `CloudKundliRecord` में optional, enum-validated `gender` property जोड़ी।
6. `src/tests/phase358CloudGenderRoundTrip.test.mjs` — 11 नए realistic deterministic tests: तीनों gender मान, दूसरे डिवाइस पर import, restart, offline edit, snapshot update, concurrent conflict, legacy migration, invalid gender, legacy digest, deletion digest, Firestore/schema guards।

## परीक्षण

- `node --experimental-strip-types --test src/tests/*.mjs`: **1,371 PASS, 0 FAIL, 0 SKIP**। यह केवल उपलब्ध `.mjs` suite है; पूरा `npm test` नहीं।
- नए Phase358 tests: **11/11 PASS**।
- TypeScript 5.8.3 syntax parser: नए/बदले `.ts` में कोई नया parser error नहीं। `src` स्रोत में parser diagnostics 0। `scripts` के सात पुराने `.mts` files में 16 parser diagnostics मूल Phase357 में भी थे; इन्हें इस patch ने नहीं बदला।
- ZIP integrity एवं Phase357→Phase358 अपरिवर्तित फाइलों की byte-level तुलना पैकेजिंग के समय की गई।
- असली Firebase emulator/production, full `npm test`, Node 24.12+ production build और Android APK परीक्षण **अप्रमाणित**।

## Deployment और migration ध्यान दें

**पहले `firestore.rules` deploy करें**, उसके बाद नया app deploy करें। नहीं तो नया `gender` field भेजने वाले writes पुराने rules से reject होंगे।

पुराने Cloud documents, जिनमें gender नहीं था, अभी भी स्वीकार किए जाते हैं; **नए डिवाइस पर गायब जानकारी का अनुमान नहीं लगाया जा सकता**। जिस पुराने डिवाइस पर gender अभी मौजूद है, वहाँ नया Phase358 client लॉगिन करके verified baseline मिलने पर field backfill कर सकता है। यदि उस रिकॉर्ड में दोनों तरफ अलग बदलाव हैं अथवा verified baseline नहीं है, automatic overwrite के बजाय manual conflict रहेगा। दूसरे पुराने clients को upgrade करना चाहिए: पुराने writes में gender drop होने को Firestore rules रोकेंगे।

पुराने Phase356/357 के gender-विहीन deletion SHA-256 digests उन्हीं पुराने records के लिए यथावत valid रहते हैं। Cloud में gender पहले से होने पर पुराने gender-विहीन deletion intents में mismatch सुरक्षित रूप से conflict होगा (silent deletion नहीं)।

नौ font binaries इस source ZIP में अभी भी नहीं हैं; यह self-contained offline release package नहीं है।
