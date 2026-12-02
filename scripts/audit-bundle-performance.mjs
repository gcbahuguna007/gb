/** Read-only build footprint audit: no HTTP requests or user data access. */
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const dist = path.resolve(process.cwd(), 'dist');
const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const referenced = new Set([
  ...html.matchAll(/\b(?:src|href)="(\/assets\/[^"?]+\.(?:js|css))"/g)
].map(match => match[1]));
const initial = [...referenced].map(url => {
  const data = fs.readFileSync(path.join(dist, url.slice(1)));
  return { name: url.split('/').pop(), bytes: data.length, gzipBytes: gzipSync(data).length };
});
const allJs = fs.readdirSync(path.join(dist, 'assets'))
  .filter(name => name.endsWith('.js'))
  .map(name => ({ name, bytes: fs.statSync(path.join(dist, 'assets', name)).size }))
  .sort((a, b) => b.bytes - a.bytes);
const result = {
  initial: initial.sort((a, b) => b.bytes - a.bytes),
  initialJsKiB: Number((initial.filter(a => a.name.endsWith('.js'))
    .reduce((sum, a) => sum + a.bytes, 0) / 1024).toFixed(1)),
  initialJsGzipKiB: Number((initial.filter(a => a.name.endsWith('.js'))
    .reduce((sum, a) => sum + a.gzipBytes, 0) / 1024).toFixed(1)),
  largestJs: allJs.slice(0, 10),
  chunksOver500KiB: allJs.filter(a => a.bytes > 500 * 1024).length
};
console.log(JSON.stringify(result, null, 2));
