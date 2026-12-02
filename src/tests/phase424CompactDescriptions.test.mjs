import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=(file)=>readFileSync(`src/components/${file}.tsx`,'utf8');

test('Phase424: nonessential extended hints removed from main forms',()=>{
  for(const [file,phrases] of [
    ['KundliManagerView',['नाम से खोजें, रिकॉर्ड खोलें या संपादित करें','कुंडली चक्र के प्रत्येक भाव में 0–100% कार्येश प्रभाव प्रतिशत','बिना इंटरनेट कनेक्शन के पिछली देखी गई कुंडलियाँ']],
    ['KundliMatchmakingView',['जन्म विवरण भरने के बाद ही गणना होगी। उदाहरण नाम']],
    ['OfflineBirthPaste',['सटीक शहर मिलने पर वह अपने आप चुना जाएगा','विवरण सही मिलते ही फॉर्म अपने आप भरेगा']],
    ['OfflineCoupleBirthPaste',['दोनों विवरण और शहर स्पष्ट हों तो एक क्लिक में','एक साथ वर एवं वधू का विवरण पेस्ट करें, Preview']],
    ['SankalpViewer',['1. तारीख, समय और सही स्थान देखें। 2.']],
    ['AppCustomizationStudio',['यह चुने हुए कंपोनेंट का आकार-नमूना है','प्रत्येक ज्योतिष स्क्रीन के लिए लेआउट मोड']],
    ['SmartBirthplaceSearch',['ऊपर शहर या गाँव का नाम हिन्दी/अंग्रेज़ी में लिखें','देश कोड, प्रशासनिक कोड, GeoNames ID, स्थान के निर्देशांक']],
  ]){
    const src=read(file);for(const phrase of phrases)assert.ok(!src.includes(phrase),`${file}: excessive hint remains (${phrase})`);
  }
});

test('Phase424: essential input, navigation and safety warnings remain',()=>{
  for(const [file,needles] of [
    ['KundliManagerView',['data-testid="kundli-input-pob"','data-testid="saved-kundli-list"','जन्म विवरण या समयक्षेत्र अमान्य/अस्पष्ट है']],
    ['KundliMatchmakingView',['OfflineCoupleBirthPaste','validateMatchmakingBirthDetails']],
    ['OfflineBirthPaste',['getSingleBirthQuickFill','SmartBirthplaceSearch','activeWarnings.map']],
    ['OfflineCoupleBirthPaste',['data-testid="couple-preview-warning-banner"','getUnambiguousPasteCity']],
    ['SmartBirthplaceSearch',['onSelectCity','DST','LGD']],
    ['BackupRestoreCenter',['पासफ़्रेज़ याद रखें','cloud-kundli-conflict-warning','backup-owner-restore-guard']],
    ['SankalpViewer',['sankalp-simple-guide','संकल्प मंत्र','सूर्योदय']],
  ]){
   const src=read(file);for(const needle of needles)assert.ok(src.includes(needle),`${file}: essential element missing (${needle})`);
  }
});

test('Phase424: version code and package versions synchronized',()=>{
 const pkg=JSON.parse(readFileSync('package.json','utf8'));
 const lock=JSON.parse(readFileSync('package-lock.json','utf8'));
 const gradle=readFileSync('android/app/build.gradle','utf8');
 // Allow future minor/major versions, not only the original Phase424 1.46.x.
 const [major,minor,patch]=pkg.version.split('.').map(Number);
 assert.ok([major,minor,patch].every(Number.isInteger) && (major>1 || (major===1 && (minor>46 || (minor===46 && patch>=82)))), 'Phase424 baseline or newer expected');
 assert.equal(lock.version,pkg.version);
 assert.equal(lock.packages[''].version,pkg.version);
 assert.ok(Number(gradle.match(/versionCode (\d+)/)?.[1]) >= 129);
 assert.ok(gradle.includes(`versionName "${pkg.version}"`));
});
