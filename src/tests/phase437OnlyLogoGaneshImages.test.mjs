import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync, statSync} from 'node:fs';
import {join, relative, extname} from 'node:path';

const root = process.cwd();
const read = name => readFileSync(join(root, name), 'utf8');
const allFiles = (dir, out=[]) => {
  for (const entry of readdirSync(join(root,dir),{withFileTypes:true})) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) allFiles(path,out);
    else if (entry.isFile()) out.push(path);
  }
  return out;
};
const imageExtensions = new Set(['.png','.jpg','.jpeg','.webp','.gif','.bmp','.avif','.svg','.ico','.tif','.tiff','.heic']);
const imageAssets = allFiles('public').concat(allFiles('android/app/src/main/res'),allFiles('resources'),allFiles('output'),allFiles('scripts'))
  .filter(path => imageExtensions.has(extname(path).toLowerCase()));

function isApprovedImage(path) {
  if (path === 'public/assets/pdf/ganesh-kundali-cover.png') return true;
  if (path === 'public/assets/aistudio/IMG_20261019_200609_b2560f1b.png') return true;
  if (['public/assets/official_logo.png','public/assets/official_logo.svg', 'public/assets/official_logo_header.svg','resources/logo.png'].includes(path)) return true;
  if (/^android\/app\/src\/main\/res\/mipmap-[^/]+\/ic_launcher(?:_round|_background|_foreground)?\.png$/.test(path)) return true;
  if (/^android\/app\/src\/main\/res\/drawable[^/]*\/splash\.png$/.test(path)) return true;
  return false;
}

test('Phase437: bundled still images contain only the official logo and the first-page Ganesh cover',()=>{
  const unauthorized=imageAssets.filter(path=>!isApprovedImage(path));
  assert.deepEqual(unauthorized,[],`Unexpected images: ${unauthorized.join(', ')}`);
  assert.ok(imageAssets.length>10,'Android launcher/splash logo variants should remain');
  assert.ok(imageAssets.every(path=>statSync(join(root,path)).size>0),'No empty images');
});

test('Phase437: PDF first-page Ganesh and official app logo references are preserved',()=>{
  assert.ok(existsSync(join(root,'public/assets/pdf/ganesh-kundali-cover.png')));
  assert.match(read('src/engine/kundliPdfCoverAssets.ts'),/ganesh-kundali-cover\.png/);
  assert.match(read('src/components/OfficialBrandLogo.tsx'),/official_logo\.png/);
  assert.ok(existsSync(join(root,'android/app/src/main/res/drawable/splash.png')));
  assert.ok(existsSync(join(root,'android/app/src/main/res/mipmap-hdpi/ic_launcher.png')));
});

test('Phase437: Bhakoot source rule text remains and scanned photo gallery is removed',()=>{
  const panel=read('src/components/BhakootOtherPanel.tsx');
  assert.match(panel,/evaluateBhakootOther/);
  assert.match(panel,/result\.rules\.map/);
  assert.doesNotMatch(panel,/bhakoot-other\/|<img|page-215\.jpg|navpancham\.jpg/);
  assert.ok(!existsSync(join(root,'public/sources/bhakoot-other')));
});

test('Phase437: daily Panchang has text-only festival banner without broken screenshot link',()=>{
  const view=read('src/components/DailyPanchangView.tsx');
  assert.match(view,/selected-date-festival-strip/);
  assert.match(view,/dp-feature-band/);
  assert.match(view,/openFestivalMuhuratScreen/);
  assert.doesNotMatch(view,/Screenshot_20261104_193744|dp-feature-art/);
});

test('Phase437: no QA preview screenshots or source scan JPGs shipped in release',()=>{
  assert.ok(!existsSync(join(root,'qa_previews')));
  assert.ok(!existsSync(join(root,'output/pdf/matching-sample-page1.png')));
  assert.ok(!existsSync(join(root,'output/pdf/Kundli_Milan_Edition_Verification_SAMPLE_2026-11-07.pdf')));
  assert.ok(!existsSync(join(root,'scripts/fixtures/tiny.jpg')));
  assert.match(read('scripts/test-personality-unicode-pdf.mjs'),/const base64=/);
  const checksumManifest=JSON.parse(read('Anya_Tab_SHA256.json'));
  assert.ok(Object.keys(checksumManifest).every(key=>existsSync(join(root,key))));
});
