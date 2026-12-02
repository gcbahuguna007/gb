/** Fail-fast release prerequisite check; avoids thousands of misleading TSX test failures. */
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = resolve(fileURLToPath(new URL('..', import.meta.url)));

export function isSupportedNode(version) {
  const parts = String(version).split('.').map(Number);
  if (parts.length !== 3 || parts.some(x => !Number.isInteger(x) || x < 0)) return false;
  return parts[0] > 24 || (parts[0] === 24 && (parts[1] > 12 || (parts[1] === 12 && parts[2] >= 0)));
}

export const REQUIRED_PACKAGES = Object.freeze([
  'typescript', 'typescript-compiler-api', 'tsx', 'vite', '@vitejs/plugin-react',
  'react', 'react-dom', '@capacitor/core',
  // Firebase v13 is modular: test real entry points, not the unavailable package root.
  'firebase/app', 'firebase/auth', 'firebase/firestore',
]);

export function inspectToolchain({ version = process.versions.node, resolver = require.resolve } = {}) {
  const issues = [];
  if (!isSupportedNode(version)) issues.push(`Node.js ${version} मिला; प्रोजेक्ट में 24.12.0 या उससे नया चाहिए`);
  for (const name of REQUIRED_PACKAGES) {
    try { resolver(name, { paths: [root] }); }
    catch { issues.push(`npm dependency उपलब्ध नहीं: ${name}`); }
  }
  return issues;
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const issues = inspectToolchain();
  if (issues.length) {
    console.error('Release toolchain तैयार नहीं:\n' + issues.map(x => ` - ${x}`).join('\n'));
    console.error('Node 24.12.0+ चुनें और प्रोजेक्ट रूट में npm ci चलाएँ; फिर npm test / npm run build चलाएँ।');
    process.exitCode = 1;
  } else console.log('Release toolchain: Node.js तथा 8 प्रमुख npm dependencies उपलब्ध।');
}
