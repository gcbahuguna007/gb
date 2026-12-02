/**
 * One-time/offline source-code generation for the legacy synchronous PDF engine.
 * The JPEG is a size-limited encoding of the EXISTING official PNG logo.
 * No new art is generated. The original transparent PNG stays unchanged.
 *
 * Run manually after an intentional official-logo asset replacement:
 *   node scripts/build-brand-watermark-pdf-asset.mjs
 * Requires ImageMagick for this maintenance step only, not for app builds.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const source = 'public/assets/aistudio/IMG_20261019_200609_b2560f1b.png';
const output = 'src/engine/embeddedWatermarkLogo.ts';
const dimensions = { width: 360, height: 272 };
if (!readFileSync(source).length) throw Error('Official logo is empty');
const result = spawnSync('magick', [
  source, '-resize', `${dimensions.width}x${dimensions.height}!`,
  '-background', 'white', '-alpha', 'remove', '-alpha', 'off',
  '-strip', '-interlace', 'none', '-quality', '68', 'jpeg:-'
], { encoding: 'buffer', maxBuffer: 5 * 1024 * 1024 });
if (result.status !== 0 || !result.stdout?.length) {
  throw Error(`ImageMagick could not encode the official logo: ${String(result.stderr)}`);
}
const hex = result.stdout.toString('hex').toUpperCase();
const literal = hex.match(/.{1,180}/g).map(part => `'${part}'`).join(' +\n  ');
writeFileSync(output, `/** Generated from the unmodified official local PNG. Do not hand-edit. */\nexport const EMBEDDED_WATERMARK_JPEG_WIDTH = ${dimensions.width};\nexport const EMBEDDED_WATERMARK_JPEG_HEIGHT = ${dimensions.height};\nexport const EMBEDDED_WATERMARK_JPEG_HEX = ${literal};\n`);
console.log(`Generated ${output} from original logo (${result.stdout.length} JPEG bytes)`);
