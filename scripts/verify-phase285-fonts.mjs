/** Phase286: fail-closed offline font asset structural verification.
 * The source archive intentionally contains no font binaries. This verifier
 * detects absent, truncated or obviously forged files before a release build.
 * It cannot independently establish glyph coverage or font licensing.
 */
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const FONT_ASSETS = Object.freeze([
  'public/fonts/NotoSansDevanagari-Regular.ttf',
  'public/assets/fonts/NotoSansDevanagari-Variable.woff2',
  'public/assets/fonts/NotoSansDevanagari-Latin-Variable.woff2',
]);

function validateSfnt(bytes) {
  if (bytes.length < 4096) return 'TTF/OTF आकार बहुत छोटा है';
  const signature = bytes.toString('ascii', 0, 4);
  const isTrueType = bytes.readUInt32BE(0) === 0x00010000;
  if (!isTrueType && signature !== 'OTTO') return 'TTF/OTF signature गलत है';
  const count = bytes.readUInt16BE(4);
  if (count < 5 || count > 200 || 12 + 16 * count > bytes.length) return 'SFNT table directory अमान्य है';
  const tags = new Set();
  for (let i = 0; i < count; i++) {
    const base = 12 + 16 * i;
    const tag = bytes.toString('ascii', base, base + 4);
    const offset = bytes.readUInt32BE(base + 8);
    const size = bytes.readUInt32BE(base + 12);
    if (size === 0 || offset < 12 + 16 * count || offset > bytes.length || size > bytes.length - offset) {
      return `SFNT table ${tag} सीमा अमान्य है`;
    }
    tags.add(tag);
  }
  const required = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name'];
  if (!required.every(tag => tags.has(tag))) return 'आवश्यक SFNT table अनुपस्थित है';
  if (!(tags.has('glyf') && tags.has('loca')) && !tags.has('CFF ') && !tags.has('CFF2')) {
    return 'glyph outlines अनुपस्थित हैं';
  }
  return null;
}

function validateWoff2(bytes) {
  if (bytes.length < 2048 || bytes.length < 48) return 'WOFF2 आकार बहुत छोटा है';
  if (bytes.toString('ascii', 0, 4) !== 'wOF2') return 'WOFF2 signature गलत है';
  const length = bytes.readUInt32BE(8);
  const tables = bytes.readUInt16BE(12);
  const reserved = bytes.readUInt16BE(14);
  const uncompressedSize = bytes.readUInt32BE(16);
  const compressedSize = bytes.readUInt32BE(20);
  if (length !== bytes.length || tables < 5 || tables > 200 || reserved !== 0 ||
    uncompressedSize < 4096 || compressedSize < 100 || compressedSize > bytes.length - 48) {
    return 'WOFF2 header / length / table-count अमान्य है';
  }
  return null;
}

export function validateFontBuffer(relativePath, bytes) {
  if (!Buffer.isBuffer(bytes)) return `${relativePath}: data must be a Buffer`;
  if (bytes.length > 30 * 1024 * 1024) return `${relativePath}: आकार संदिग्ध रूप से बड़ा है`;
  const issue = relativePath.endsWith('.woff2') ? validateWoff2(bytes) : validateSfnt(bytes);
  return issue ? `${relativePath}: ${issue}` : null;
}

export function checkFontAsset(root, relativePath) {
  const absolutePath = resolve(root, relativePath);
  try {
    const info = statSync(absolutePath);
    if (!info.isFile()) return `${relativePath}: फ़ॉन्ट फ़ाइल नहीं है`;
    if (info.size > 30 * 1024 * 1024) return `${relativePath}: आकार संदिग्ध रूप से बड़ा है`;
    return validateFontBuffer(relativePath, readFileSync(absolutePath));
  } catch {
    return `${relativePath}: उपलब्ध नहीं है या पढ़ा नहीं जा सकता`;
  }
}

export function verifyFonts(root) {
  return FONT_ASSETS.map(path => checkFontAsset(root, path)).filter(Boolean);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const issues = verifyFonts(process.cwd());
  if (issues.length) {
    console.error('ऑफ़लाइन PDF फ़ॉन्ट प्रीफ्लाइट असफल:');
    for (const issue of issues) console.error(` - ${issue}`);
    console.error('फ़ॉन्ट जोड़ने के निर्देश: PHASE285_FONT_TEST_RELEASE_PREP_HI.md');
    process.exitCode = 1;
  } else {
    console.log('3/3 फ़ॉन्ट फ़ाइलों की संरचना प्राथमिक स्तर पर सही; वास्तविक PDF glyph/Android परीक्षण फिर भी आवश्यक।');
  }
}
