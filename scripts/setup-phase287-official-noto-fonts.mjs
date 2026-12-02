/** Phase287 font bootstrap: downloads the three required real Noto font files at BUILD time.
 * Nothing is fetched while the app runs. Source: official Noto/Google Fonts.
 * SIL OFL 1.1 attribution is recorded in public/fonts/NOTO_LICENSE_AND_NOTICES.txt.
 * This script needs network access only if the fonts are missing/invalid.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FONT_ASSETS, verifyFonts, validateFontBuffer } from './verify-phase285-fonts.mjs';

export const CSS_URL = 'https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@100..900&display=swap';
export const TTF_URL = 'https://raw.githubusercontent.com/googlefonts/noto-fonts/main/hinted/ttf/NotoSansDevanagari/NotoSansDevanagari-Regular.ttf';
export const MAX_FONT_BYTES = 8 * 1024 * 1024;
const LICENSE_PATH = 'public/fonts/NOTO_LICENSE_AND_NOTICES.txt';
const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

// Google Fonts separates script subsets under /* devanagari */ and /* latin */.
// Reject incomplete/static styles: CSS must describe a genuine variable font.
export function getVariableFontUrls(css) {
  const matches = new Map();
  const blocks = /\/\*\s*([\w-]+)\s*\*\/\s*@font-face\s*\{([^}]+)\}/g;
  for (const match of css.matchAll(blocks)) {
    const subset = match[1].toLowerCase();
    const body = match[2];
    if (!['devanagari', 'latin'].includes(subset)) continue;
    if (!/font-family:\s*['"]?Noto Sans Devanagari['"]?\s*;/i.test(body)) continue;
    if (!/font-weight:\s*100\s+900\s*;/i.test(body)) continue;
    const value = /src:\s*url\((https:\/\/fonts\.gstatic\.com\/[^\s)]+\.woff2)\)\s*format\(['"]woff2['"]\)/i.exec(body);
    if (!value) continue;
    const url = new URL(value[1]);
    if (url.hostname !== 'fonts.gstatic.com' || url.protocol !== 'https:') continue;
    if (subset === 'devanagari' && !/U\+0900/i.test(body)) continue;
    if (subset === 'latin' && !/U\+0000/i.test(body)) continue;
    matches.set(subset, url.href);
  }
  if (!matches.has('devanagari') || !matches.has('latin')) {
    throw new Error('Google Fonts CSS does not include both variable Devanagari and Latin WOFF2 subsets. No files installed.');
  }
  return {devanagari: matches.get('devanagari'), latin: matches.get('latin')};
}

export async function fetchBounded(url, maxBytes = MAX_FONT_BYTES, fetcher = fetch) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || !['fonts.googleapis.com', 'fonts.gstatic.com', 'raw.githubusercontent.com'].includes(parsed.hostname)) {
    throw new Error(`Untrusted font host: ${parsed.hostname}`);
  }
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 25000);
  try {
    const response = await fetcher(url, {
      signal: ac.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36' },
    });
    const final = new URL(response.url || url);
    if (final.protocol !== 'https:' || !['fonts.googleapis.com', 'fonts.gstatic.com', 'raw.githubusercontent.com'].includes(final.hostname)) {
      throw new Error(`Untrusted font redirect: ${final.hostname}`);
    }
    if (!response.ok) throw new Error(`HTTP ${response.status} from ${parsed.hostname}`);
    const declared = Number(response.headers.get('content-length'));
    if (Number.isFinite(declared) && declared > maxBytes) throw new Error(`Font too large (${declared} B)`);
    const reader = response.body?.getReader?.();
    if (!reader) {
      const body = Buffer.from(await response.arrayBuffer());
      if (body.length > maxBytes) throw new Error('Downloaded body too large');
      return body;
    }
    const chunks = [];
    let total = 0;
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) { await reader.cancel(); throw new Error('Downloaded body too large'); }
      chunks.push(value);
    }
    return Buffer.concat(chunks, total);
  } finally { clearTimeout(timer); }
}

export async function setupOfficialFonts({ root = ROOT, force = false, fetcher = fetch } = {}) {
  const existingIssues = verifyFonts(root);
  if (!force && existingIssues.length === 0) return { status: 'already-installed', files: FONT_ASSETS };

  // Stage and verify ALL downloads before modifying any existing file.
  const css = (await fetchBounded(CSS_URL, 256 * 1024, fetcher)).toString('utf8');
  const urlSet = getVariableFontUrls(css);
  const sources = [TTF_URL, urlSet.devanagari, urlSet.latin];
  const data = await Promise.all(sources.map(url => fetchBounded(url, MAX_FONT_BYTES, fetcher)));
  for (let i = 0; i < FONT_ASSETS.length; i++) {
    const issue = validateFontBuffer(FONT_ASSETS[i], data[i]);
    if (issue) throw new Error(`Official font validation failed: ${issue}`);
  }
  const manifest = [];
  for (let i = 0; i < FONT_ASSETS.length; i++) {
    const dst = resolve(root, FONT_ASSETS[i]);
    mkdirSync(dirname(dst), { recursive: true });
    const staged = `${dst}.phase287.tmp`;
    try {
      writeFileSync(staged, data[i], { flag: 'w' });
      renameSync(staged, dst);
    } finally { rmSync(staged, { force: true }); }
    manifest.push({ file: FONT_ASSETS[i], origin: sources[i], sha256: createHash('sha256').update(data[i]).digest('hex'), size_bytes: data[i].length });
  }
  const verified = verifyFonts(root);
  if (verified.length) throw new Error(`Post-install fonts failed verification:\n${verified.join('\n')}`);
  const outFile = resolve(root, 'validation/PHASE287_LOCAL_FONT_PROVENANCE.json');
  mkdirSync(dirname(outFile), {recursive: true});
  writeFileSync(outFile, JSON.stringify({ license: LICENSE_PATH, files: manifest }, null, 2) + '\n');
  return { status: 'installed', files: FONT_ASSETS };
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  setupOfficialFonts({ force: process.argv.includes('--force') }).then(result => {
    console.log(`Phase287 official Noto fonts: ${result.status}; ${result.files.length}/3 assets available.`);
  }).catch(error => {
    console.error('Phase287 official Noto font setup failed: ' + error.message);
    console.error('Internet नहीं है तो npm run install:fonts -- /path/to/authorized-fonts-directory चलाएँ।');
    process.exitCode = 1;
  });
}
