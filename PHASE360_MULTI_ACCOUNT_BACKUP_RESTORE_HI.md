# JGB Phase360 — Multi-Account Portable Backup Restore (Hindi Audit)

दिनांक: 16 नवम्बर 2026

## स्रोत समस्या

`collectBackupEntries()` एक ही डिवाइस के सभी eligible account-scoped keys को जानबूझकर portable archive में रखता है। पहले `BackupRestoreCenter.tsx` restore-preview तथा commit दोनों चरणों में **संपूर्ण** archive को `assertClientBackupRestoreScope()` में देता था। दूसरे owner की `jyotish_kundlis_v2_*` key मिलते ही restore निष्फल हो जाता था, भले ही उसी archive में वर्तमान authenticated user के वैध records मौजूद हों।

## समाधान

- `clientBackupScope.ts` में `selectClientBackupRestoreEntries()` — पहले पूर्ण archive की key/size/type validation, फिर वर्तमान verified local owner की निजी entries चुनना। पूरे encrypted archive में अन्य owners की copies बनी रहेंगी; उन पर कोई local write नहीं।
- वर्तमान owner की Kundlis के अंदर सभी records का `userId`, ID non-empty और duplicate IDs का पहले वाला कठोर सत्यापन बरकरार।
- Owner-scoped परिवार: `jyotish_kundlis_v2_*`, `jyotish_posters_*`, `jyotish_custom_sutras_v1_*`, `jyotish_vaidik_sankalp_edit_v2_*` तथा historical guest preference। दूसरे owner की इन keys को restore में नहीं लिखा जाता।
- साझा/device-wide settings को मौजूदा merge/replace policy के अनुसार restore किया जाता है; UI में इनके साझा होने का संकेत है।
- `jyotish_saved_kundlis` जैसी legacy unscoped lists **स्वतः restore नहीं** होतीं। Verified-owner list साथ में होने पर बाकी डेटा restore हो सकता है और legacy count दिखता है; केवल legacy/foreign-owner backup में सुरक्षित restore अवरुद्ध है। इनके लिए explicit legacy ownership recovery आवश्यक है।
- `BackupRestoreCenter.tsx`: preview में **केवल selected** records का restore plan, अन्य खातों की छोड़ी गई entries की संख्या, commit से तुरंत पहले दोबारा owner पहचान-जाँच तथा atomic rollback सुरक्षित। Preview के बाद owner बदलने पर पुनः review/confirmation अनिवार्य।
- `zipArchiveEngine.ts` की generic `restoreZipEntriesToStorage` helper अब बिना `authorizedScopedKey` के restore नहीं करती; selected, validated entries ही apply करती है। `scripts/test-zip-archive-engine.mjs` उसी नए guard का उपयोग करता है।
- `backupStorageAdapter.ts` का full-account export, एन्क्रिप्शन, allowlist, login secrets का exclusion और rollback अपरिवर्तित हैं। Import में दूसरे मालिक के डेटा को नाम बदलकर वर्तमान user के डेटा में नहीं मिलाया गया।
- दो पुराने runtime scripts के V2 के विरुद्ध अप्रचलित चार-अंक passphrase expectations को 12+ character passphrase पर अपडेट किया गया; encryption policy नहीं बदली।

## उदाहरण

एक portable backup में खाता A और B की अलग Kundlis हों तो:

1. A के मूल, सत्यापित स्थानीय लॉगिन में खोलें: केवल A की Kundlis और अन्य A-scoped सामग्री restore, B की कोई private key overwrite नहीं।
2. मूल बैकअप फ़ाइल को सुरक्षित रखें। B के अपने सत्यापित लॉगिन में वही backup दोबारा खोलें: केवल B की सामग्री restore।
3. `merge` मौजूदा अलग ID वाली Kundlis जोड़ता और ID conflicts सुरक्षित रखता है; `replace` केवल चयनित keys पर ही लागू होता है।

## परीक्षण

- 19 नए multi-account regression tests: PASS (both owners, JSON/ZIP encrypted roundtrip, scope, duplicate IDs, wrong IDs, invalid JSON, malformed keys, rollback, legacy recovery, preview-commit guard).
- संशोधित `phase264DataProtection.test.mjs` सहित targeted: 33 PASS / 0 FAIL।
- सभी उपलब्ध `.test.mjs`: **1,400 PASS / 0 FAIL**, 0 skipped।
- `scripts/test-backup-runtime.mjs`: PASS।
- `scripts/test-zip-archive-engine.mjs`: PASS।
- संशोधित 3 `.ts` / `.tsx` files का TypeScript 5.8.3 parser: 0 syntax diagnostics।
- Latest Full Source तथा Updates ZIP: CRC, per-file payload equality, untouched source byte-for-byte checksum जाँचे गए।

## सीमाएँ और Deployment

- 19 mock/in-memory tests वास्तविक multi-user authentication/real device data नहीं हैं। अलग-अलग स्थानीय accounts पर staging test करना चाहिए।
- बैकअप से registered account profile, login credentials या sessions **जानबूझकर restore नहीं होते**। नए डिवाइस पर पुराने owner IDs सुरक्षित रूप से पुनः जोड़ने/पहचान सत्यापित करने का अलग तरीका आवश्यक होगा; सिर्फ इस पैकेज से नया user बनाने पर वही old ID मिलेगा इसकी गारंटी नहीं।
- Unscoped पुराने Kundli records स्वतः किसी खाते के नाम नहीं किए जाते।
- Global/device-wide settings owner-scoped नहीं हैं। Restore preview में साझा keys की समीक्षा जरूरी।
- कोई Firestore rule change इस चरण में नहीं है। पिछले Phase358 के gender rules अभी deploy न हुए हों तो उन्हें अलग deploy करें।
- Full `npm test`, complete type-check, production Web/Android build तथा live Firebase E2E यहाँ उपलब्ध dependencies/fonts न होने के कारण अप्रमाणित हैं। नौ font binaries अभी पैकेज में नहीं हैं।
