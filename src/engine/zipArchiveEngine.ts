/**
 * Universal ZIP Archive Reader, Inspector, Extractor & Packager Engine
 * 100% Offline, Zero-Dependency Web Standard PKZIP Implementation.
 *
 * Features:
 * - Rejects incomplete/truncated Central Directories (never silently recovers a broken ZIP).
 * - Verifies every entry (bounds, uncompressed size, CRC-32) before marking ZIP healthy.
 * - Decompresses DEFLATE (method 8) via standard DecompressionStream('deflate-raw') and STORE (method 0).
 * - Creates standards-compliant PKZIP archives with CRC-32 & UTF-8 flags for rock-solid portability.
 * - Directly inspects & restores Jyotish Backups, Application Source ZIPs, and GeoNames/LGD Location ZIPs.
 */

import {
  collectBackupEntries,
  exportEncryptedLocalBackup,
  inspectEncryptedLocalBackup,
  isBackupEligibleKey,
  validateBackupEntries,
  restoreLocalBackupAtomically
} from './backupStorageAdapter.ts';
import { isValidBackupPassword, isLegacyBackupPin, type EncryptedBackup } from './secureBackupEngine.ts';
import { selectClientBackupRestoreEntries } from './clientBackupScope.ts';

export type ZipEntryCategory =
  | 'backup'
  | 'source'
  | 'json'
  | 'location'
  | 'config'
  | 'image'
  | 'font'
  | 'text'
  | 'nested-zip'
  | 'other';

export interface ZipFileEntry {
  path: string;
  fileName: string;
  isDirectory: boolean;
  compressionMethod: number; // 0 = STORE, 8 = DEFLATE
  compressedSize: number;
  uncompressedSize: number;
  crc32: number;
  localHeaderOffset: number;
  dataOffset: number;
  lastModifiedIso: string;
  category: ZipEntryCategory;
  isTextReadable: boolean;
}

export type DetectedZipKind =
  | 'jyotish-backup'
  | 'jyotish-source'
  | 'location-dataset'
  | 'generic-zip';

export interface ParsedZipArchive {
  fileName: string;
  totalByteSize: number;
  kind: DetectedZipKind;
  kindLabelHindi: string;
  entries: ZipFileEntry[];
  fileCount: number;
  directoryCount: number;
  totalUncompressedBytes: number;
  hasNestedZips: boolean;
  nestedZipPaths: string[];
  isHealthy: boolean;
  warnings: string[];
  rawBytes: Uint8Array;
}

export interface ZipWriteEntry {
  path: string;
  content: string | Uint8Array;
  lastModified?: Date;
}

const TEXT_EXTENSIONS = new Set([
  '.json',
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.cjs',
  '.txt',
  '.csv',
  '.md',
  '.html',
  '.css',
  '.svg',
  '.xml',
  '.webmanifest',
  '.rules',
  '.yml',
  '.yaml',
  '.env',
  '.example',
  '.gitignore'
]);

// Precomputed CRC-32 table
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function getExtension(pathStr: string): string {
  const base = pathStr.split('/').pop() || '';
  if (base === '.gitignore' || base === '.env.example') return '.example';
  const dotIdx = base.lastIndexOf('.');
  return dotIdx >= 0 ? base.slice(dotIdx).toLowerCase() : '';
}

function categorizeEntry(entryPath: string): { category: ZipEntryCategory; isTextReadable: boolean } {
  const lower = entryPath.toLowerCase();
  const ext = getExtension(lower);
  const isTextReadable = TEXT_EXTENSIONS.has(ext);

  if (ext === '.zip' || ext === '.tar' || ext === '.gz') {
    return { category: 'nested-zip', isTextReadable: false };
  }
  if (
    lower.includes('backup') ||
    lower.endsWith('saved-kundlis.json') ||
    lower.endsWith('encrypted-backup.json') ||
    lower.endsWith('custom-formulas-and-categories.json') ||
    lower.endsWith('app-settings.json')
  ) {
    return { category: 'backup', isTextReadable: true };
  }
  if (ext === '.csv' || (ext === '.txt' && (lower.includes('in.txt') || lower.includes('cities') || lower.includes('countries') || lower.includes('lgd') || lower.includes('tehsil') || lower.includes('block')))) {
    return { category: 'location', isTextReadable: true };
  }
  if (['.ts', '.tsx', '.js', '.mjs', '.cjs', '.css', '.html'].includes(ext)) {
    return { category: 'source', isTextReadable: true };
  }
  if (['.json', '.webmanifest', '.rules'].includes(ext)) {
    if (lower.includes('package.json') || lower.includes('tsconfig') || lower.includes('metadata.json') || lower.includes('firebase')) {
      return { category: 'config', isTextReadable: true };
    }
    return { category: 'json', isTextReadable: true };
  }
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.ico'].includes(ext)) {
    return { category: 'image', isTextReadable: ext === '.svg' };
  }
  if (['.woff2', '.woff', '.ttf', '.otf'].includes(ext)) {
    return { category: 'font', isTextReadable: false };
  }
  if (isTextReadable) {
    return { category: 'text', isTextReadable: true };
  }
  return { category: 'other', isTextReadable: false };
}

function dosDateTimeToIso(dosTime: number, dosDate: number): string {
  if (!dosDate && !dosTime) return new Date(0).toISOString().slice(0, 10);
  const year = ((dosDate >> 9) & 0x7f) + 1980;
  const month = Math.max(1, Math.min(12, (dosDate >> 5) & 0x0f));
  const day = Math.max(1, Math.min(31, dosDate & 0x1f));
  const hours = Math.min(23, (dosTime >> 11) & 0x1f);
  const minutes = Math.min(59, (dosTime >> 5) & 0x3f);
  const seconds = Math.min(59, (dosTime & 0x1f) * 2);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${year}-${pad(month)}-${pad(day)} ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

function dateToDos(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, date.getUTCFullYear());
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const hours = date.getUTCHours();
  const minutes = date.getUTCMinutes();
  const seconds = Math.floor(date.getUTCSeconds() / 2);

  const dosDate = ((year - 1980) << 9) | (month << 5) | day;
  const dosTime = (hours << 11) | (minutes << 5) | seconds;
  return { dosTime, dosDate };
}

async function toUint8Array(input: File | Blob | ArrayBuffer | Uint8Array): Promise<Uint8Array> {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  const buf = await input.arrayBuffer();
  return new Uint8Array(buf);
}

/**
 * Finds the End of Central Directory (EOCD) record (signature 0x06054b50)
 */
function findEocdOffset(bytes: Uint8Array, view: DataView): number {
  const minEocdSize = 22;
  if (bytes.length < minEocdSize) return -1;
  const maxCommentLength = 65535;
  const startSearch = Math.max(0, bytes.length - minEocdSize - maxCommentLength);
  for (let pos = bytes.length - minEocdSize; pos >= startSearch; pos--) {
    if (
      bytes[pos] === 0x50 &&
      bytes[pos + 1] === 0x4b &&
      bytes[pos + 2] === 0x05 &&
      bytes[pos + 3] === 0x06
    ) {
      const commentLen = view.getUint16(pos + 20, true);
      if (pos + minEocdSize + commentLen === bytes.length) {
        return pos;
      }
    }
  }
  return -1;
}

// Limits protect mobile browsers against decompression bombs and oversized archives.
const MAX_ZIP_ENTRY_BYTES = 256_000_000;
const MAX_ZIP_TOTAL_BYTES = 512_000_000;
const MAX_ZIP_ENTRY_COUNT = 20_000;

function rejectInvalidZip(message: string): never {
  throw new Error(`ZIP अस्वीकार: ${message}`);
}

/**
 * Reads and parses any .zip archive in memory with full diagnostics
 */
export async function readZipArchive(
  input: File | Blob | ArrayBuffer | Uint8Array,
  customFileName?: string
): Promise<ParsedZipArchive> {
  const fileName =
    customFileName || (typeof File !== 'undefined' && input instanceof File ? input.name : 'archive.zip');
  const bytes = await toUint8Array(input);
  if (bytes.length < 22) rejectInvalidZip('फ़ाइल खाली, अधूरी या EOCD के बिना है।');

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const firstSig = view.getUint32(0, true);
  if (firstSig !== 0x04034b50 && firstSig !== 0x06054b50) {
    rejectInvalidZip('चयनित फ़ाइल मानक PKZIP प्रारूप में नहीं है।');
  }

  // The central directory and EOCD are mandatory: a partial stream is NOT a healthy archive.
  const eocdOffset = findEocdOffset(bytes, view);
  if (eocdOffset < 0) rejectInvalidZip('Central Directory/EOCD अनुपस्थित या ZIP अधूरी है।');
  if (view.getUint16(eocdOffset + 4, true) !== 0 ||
      view.getUint16(eocdOffset + 6, true) !== 0) {
    rejectInvalidZip('एकाधिक डिस्क वाला ZIP समर्थित नहीं है।');
  }
  const diskEntries = view.getUint16(eocdOffset + 8, true);
  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const centralDirSize = view.getUint32(eocdOffset + 12, true);
  const centralDirOffset = view.getUint32(eocdOffset + 16, true);
  if (totalEntries === 0 || totalEntries > MAX_ZIP_ENTRY_COUNT || diskEntries !== totalEntries ||
      totalEntries === 0xffff || centralDirSize === 0xffffffff || centralDirOffset === 0xffffffff) {
    rejectInvalidZip('प्रविष्टि संख्या गलत है, या ZIP64/असमर्थित आर्काइव मिला।');
  }
  if (centralDirOffset > eocdOffset || centralDirSize > eocdOffset - centralDirOffset ||
      centralDirOffset + centralDirSize !== eocdOffset) {
    rejectInvalidZip('Central Directory की सीमा अधूरी या असंगत है।');
  }

  const decoder = new TextDecoder('utf-8', { fatal: true });
  const entries: ZipFileEntry[] = [];
  const warnings: string[] = [];
  const usedPaths = new Set<string>();
  const usedRanges: Array<{ start: number; end: number }> = [];
  let ptr = centralDirOffset;
  let totalUncompressedBytes = 0;

  for (let i = 0; i < totalEntries; i++) {
    if (ptr + 46 > eocdOffset || view.getUint32(ptr, true) !== 0x02014b50) {
      rejectInvalidZip(`Central Directory प्रविष्टि ${i + 1} अधूरी या खराब है।`);
    }
    const flags = view.getUint16(ptr + 8, true);
    const compressionMethod = view.getUint16(ptr + 10, true);
    const dosTime = view.getUint16(ptr + 12, true);
    const dosDate = view.getUint16(ptr + 14, true);
    const crc32 = view.getUint32(ptr + 16, true);
    const compressedSize = view.getUint32(ptr + 20, true);
    const uncompressedSize = view.getUint32(ptr + 24, true);
    const fileNameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const diskStart = view.getUint16(ptr + 34, true);
    const localHeaderOffset = view.getUint32(ptr + 42, true);
    const nameStart = ptr + 46;
    const endOfCentralEntry = nameStart + fileNameLen + extraLen + commentLen;
    if (!fileNameLen || endOfCentralEntry > eocdOffset || diskStart !== 0 ||
        localHeaderOffset === 0xffffffff || compressedSize === 0xffffffff || uncompressedSize === 0xffffffff) {
      rejectInvalidZip(`प्रविष्टि ${i + 1} का शीर्षक, सीमा या ZIP64 डेटा अमान्य है।`);
    }
    if ((flags & 0x0001) !== 0 || (flags & 0x0040) !== 0) {
      rejectInvalidZip('पासवर्ड-सुरक्षित ZIP एंट्री समर्थित नहीं है; एप्लिकेशन AES-GCM बैकअप का उपयोग करें।');
    }
    if (compressionMethod !== 0 && compressionMethod !== 8) {
      rejectInvalidZip(`असमर्थित संपीड़न विधि ${compressionMethod}।`);
    }
    let rawPath: string;
    try {
      rawPath = decoder.decode(bytes.subarray(nameStart, nameStart + fileNameLen));
    } catch {
      rejectInvalidZip(`प्रविष्टि ${i + 1} के नाम का UTF-8 अमान्य है।`);
    }
    const cleanPath = rawPath.replace(/\\/g, '/');
    if (cleanPath.startsWith('/') || /^[a-zA-Z]:/.test(cleanPath) ||
        cleanPath.split('/').some(piece => piece === '..' || piece === '.') ||
        cleanPath.includes('\0') || usedPaths.has(cleanPath.toLowerCase())) {
      rejectInvalidZip(`असुरक्षित या दोहराया हुआ फ़ाइल पथ: ${cleanPath}`);
    }
    usedPaths.add(cleanPath.toLowerCase());
    const isDirectory = cleanPath.endsWith('/');
    if (isDirectory && (uncompressedSize !== 0 || compressedSize !== 0)) {
      rejectInvalidZip(`डायरेक्टरी ${cleanPath} का आकार शून्य होना चाहिए।`);
    }
    if (uncompressedSize > MAX_ZIP_ENTRY_BYTES ||
        totalUncompressedBytes + uncompressedSize > MAX_ZIP_TOTAL_BYTES) {
      rejectInvalidZip('अत्यधिक विस्तारित डेटा; ZIP bomb या मोबाइल मेमोरी सीमा का खतरा।');
    }
    totalUncompressedBytes += uncompressedSize;

    // Inspect the real local header, not just the Central Directory pointer.
    if (localHeaderOffset + 30 > centralDirOffset ||
        view.getUint32(localHeaderOffset, true) !== 0x04034b50) {
      rejectInvalidZip(`${cleanPath}: Local File Header गायब या गलत है।`);
    }
    const localFlags = view.getUint16(localHeaderOffset + 6, true);
    const localMethod = view.getUint16(localHeaderOffset + 8, true);
    const localFileNameLen = view.getUint16(localHeaderOffset + 26, true);
    const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const localNameStart = localHeaderOffset + 30;
    const dataOffset = localNameStart + localFileNameLen + localExtraLen;
    if (localFlags !== flags || localMethod !== compressionMethod ||
        localFileNameLen !== fileNameLen || dataOffset > centralDirOffset ||
        dataOffset + compressedSize > centralDirOffset ||
        !bytes.subarray(localNameStart, localNameStart + fileNameLen)
          .every((value, index) => value === bytes[nameStart + index])) {
      rejectInvalidZip(`${cleanPath}: Local Header और Central Directory मेल नहीं खाते।`);
    }
    if ((flags & 0x08) === 0 &&
        (view.getUint32(localHeaderOffset + 14, true) !== crc32 ||
         view.getUint32(localHeaderOffset + 18, true) !== compressedSize ||
         view.getUint32(localHeaderOffset + 22, true) !== uncompressedSize)) {
      rejectInvalidZip(`${cleanPath}: स्थानीय CRC अथवा आकार गलत है।`);
    }
    const baseName = cleanPath.replace(/\/$/, '').split('/').pop() || cleanPath;
    const { category, isTextReadable } = categorizeEntry(cleanPath);
    entries.push({
      path: cleanPath, fileName: baseName, isDirectory, compressionMethod,
      compressedSize, uncompressedSize, crc32, localHeaderOffset, dataOffset,
      lastModifiedIso: dosDateTimeToIso(dosTime, dosDate), category,
      isTextReadable: !isDirectory && isTextReadable
    });
    usedRanges.push({ start: localHeaderOffset, end: dataOffset + compressedSize });
    ptr = endOfCentralEntry;
  }
  if (ptr !== eocdOffset) rejectInvalidZip('Central Directory में छिपा या अधूरा डेटा मिला।');
  usedRanges.sort((a, b) => a.start - b.start);
  for (let i = 1; i < usedRanges.length; i++) {
    if (usedRanges[i].start < usedRanges[i - 1].end) {
      rejectInvalidZip('ZIP में दो एंट्री का डेटा एक-दूसरे पर चढ़ रहा है।');
    }
  }

  const fileEntries = entries.filter(entry => !entry.isDirectory);
  if (fileEntries.length === 0) rejectInvalidZip('ZIP में कोई वास्तविक फ़ाइल नहीं है।');
  // Verify ALL payloads before showing the archive as healthy / enabling a restore.
  for (const entry of fileEntries) {
    await extractZipEntryBytes(bytes, entry);
  }
  const nestedZipPaths = fileEntries.filter(entry => entry.category === 'nested-zip').map(entry => entry.path);
  if (nestedZipPaths.length) {
    warnings.push(`${nestedZipPaths.length} नेस्टेड ZIP मौजूद हैं; इन्हें स्वतः नहीं खोला गया है।`);
  }

  const lowerPaths = new Set(fileEntries.map(entry => entry.path.toLowerCase()));
  let kind: DetectedZipKind = 'generic-zip';
  let kindLabelHindi = 'सामान्य ZIP आर्काइव (Standard ZIP)';
  if (lowerPaths.has('saved-kundlis.json') || lowerPaths.has('encrypted-backup.json') ||
      lowerPaths.has('jyotish-backup.json') ||
      Array.from(lowerPaths).some(path => path.includes('jyotish-backup'))) {
    kind = 'jyotish-backup';
    kindLabelHindi = 'ज्योतिष कुंडली एवं सेटिंग्स बैकअप ZIP';
  } else if (lowerPaths.has('package.json') || lowerPaths.has('src/app.tsx') ||
      Array.from(lowerPaths).some(path => path.endsWith('/src/app.tsx') || path.endsWith('universaljyotishengine.ts'))) {
    kind = 'jyotish-source';
    kindLabelHindi = 'ज्योतिष एप्लीकेशन सोर्स कोड ZIP';
  } else if (Array.from(lowerPaths).some(path => path.endsWith('.txt') || path.endsWith('.csv'))) {
    kind = 'location-dataset';
    kindLabelHindi = 'स्थान/निर्देशांक डेटासेट ZIP';
  }
  // App-created backups carry an explicit manifest: a valid CRC does not prove
  // that all files the application promised to include are actually present.
  const manifestEntry = fileEntries.find(entry => entry.path.toLowerCase() === 'manifest.json');
  if (!manifestEntry && /^jyotish-complete-backup[\w-]*\.zip$/i.test(fileName)) {
    rejectInvalidZip('एप्लिकेशन बैकअप का अनिवार्य manifest.json गायब है।');
  }
  if (manifestEntry) {
    let manifest: { format?: unknown; files?: unknown; hasEncryptedBackup?: unknown; containsPlainPersonalData?: unknown };
    try {
      manifest = JSON.parse(await extractZipEntryText(bytes, manifestEntry));
    } catch {
      rejectInvalidZip('manifest.json अमान्य JSON है।');
    }
    if (manifest && manifest.format === 'jyotish-portable-zip-v1') {
      if (!Array.isArray(manifest.files) || manifest.files.length < 3 ||
          manifest.files.some(path => typeof path !== 'string' || !lowerPaths.has(path.toLowerCase()))) {
        rejectInvalidZip('एप्लिकेशन बैकअप की manifest सूची में अनिवार्य फ़ाइलें गायब हैं।');
      }
      const protectedMode = manifest.hasEncryptedBackup === true;
      if (protectedMode) {
        if (!lowerPaths.has('encrypted-backup.json') || manifest.containsPlainPersonalData !== false ||
            lowerPaths.has('local-storage-backup.json') || lowerPaths.has('saved-kundlis.json')) {
          rejectInvalidZip('एन्क्रिप्टेड बैकअप अधूरा है या उसमें सादा निजी डेटा है।');
        }
      } else if (!['saved-kundlis.json', 'custom-formulas-and-categories.json',
                    'app-settings.json', 'local-storage-backup.json'].every(path => lowerPaths.has(path))) {
        rejectInvalidZip('सादा बैकअप की आवश्यक JSON फ़ाइलें गायब हैं।');
      }
    }
  }
  if (/full[_ -]?source/i.test(fileName) && kind === 'jyotish-source' &&
      !['package.json', 'tsconfig.json', 'src/app.tsx'].every(path => lowerPaths.has(path))) {
    rejectInvalidZip('Full Source ZIP में ऐप की अनिवार्य स्रोत फ़ाइलें गायब हैं।');
  }
  return {
    fileName, totalByteSize: bytes.length, kind, kindLabelHindi, entries,
    fileCount: fileEntries.length, directoryCount: entries.length - fileEntries.length,
    totalUncompressedBytes, hasNestedZips: nestedZipPaths.length > 0,
    nestedZipPaths, isHealthy: true, warnings, rawBytes: bytes
  };
}

/**
 * Decompresses and extracts a single file entry from a parsed ZIP archive
 */
export async function extractZipEntryBytes(
  archiveBytes: Uint8Array,
  entry: ZipFileEntry
): Promise<Uint8Array> {
  if (entry.isDirectory) return new Uint8Array(0);
  if (entry.uncompressedSize > MAX_ZIP_ENTRY_BYTES) {
    rejectInvalidZip(`${entry.path}: अत्यधिक विस्तारित डेटा।`);
  }
  const start = entry.dataOffset;
  const end = start + entry.compressedSize;
  if (start < 0 || end > archiveBytes.length) {
    throw new Error(`ZIP प्रविष्टि (${entry.path}) की सीमा अमान्य है।`);
  }

  const slice = archiveBytes.subarray(start, end);

  if (entry.compressionMethod === 0) {
    if (slice.length !== entry.uncompressedSize || computeCrc32(slice) !== entry.crc32) {
      rejectInvalidZip(`${entry.path}: डेटा आकार/CRC-32 मेल नहीं खाता।`);
    }
    return new Uint8Array(slice);
  }

  if (entry.compressionMethod === 8) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('इस वातावरण में DecompressionStream उपलब्ध नहीं है।');
    }
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    // Write compressed slice and close
    const writePromise = writer.write(new Uint8Array(slice)).then(() => writer.close());

    const reader = ds.readable.getReader();
    const chunks: Uint8Array[] = [];
    let totalLen = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        totalLen += value.byteLength;
        if (totalLen > entry.uncompressedSize || totalLen > MAX_ZIP_ENTRY_BYTES) {
          await reader.cancel();
          rejectInvalidZip(`${entry.path}: विस्तारित डेटा घोषित सीमा से अधिक है।`);
        }
      }
    }
    await writePromise;
    if (totalLen !== entry.uncompressedSize) {
      rejectInvalidZip(`${entry.path}: विघटित फ़ाइल का आकार गलत है।`);
    }

    const result = new Uint8Array(totalLen);
    let offset = 0;
    for (const chunk of chunks) {
      result.set(chunk, offset);
      offset += chunk.byteLength;
    }
    if (computeCrc32(result) !== entry.crc32) {
      rejectInvalidZip(`${entry.path}: CRC-32 सत्यापन असफल, ZIP क्षतिग्रस्त है।`);
    }
    return result;
  }

  throw new Error(`असमर्थित ZIP संपीड़न विधि (Method ${entry.compressionMethod})`);
}

/**
 * Extracts and decodes UTF-8 text from a ZIP entry
 */
export async function extractZipEntryText(
  archiveBytes: Uint8Array,
  entry: ZipFileEntry
): Promise<string> {
  const bytes = await extractZipEntryBytes(archiveBytes, entry);
  const decoder = new TextDecoder('utf-8', { fatal: false });
  return decoder.decode(bytes);
}

/**
 * Extracts the first matching text file (.txt or .csv) from a ZIP file or returns raw file text if not a ZIP
 */
export async function readTextOrZipFirstMatchingFile(
  file: File,
  preferredExtensions: string[] = ['.txt', '.csv']
): Promise<{ fileName: string; text: string; fromZip: boolean }> {
  const isZipName = file.name.toLowerCase().endsWith('.zip') || file.type === 'application/zip';
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const isZipMagic =
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    (bytes[2] === 0x03 || bytes[2] === 0x05);

  if (!isZipName && !isZipMagic) {
    const decoder = new TextDecoder('utf-8', { fatal: false });
    return {
      fileName: file.name,
      text: decoder.decode(bytes),
      fromZip: false
    };
  }

  const archive = await readZipArchive(bytes, file.name);
  const candidate =
    archive.entries.find(
      e =>
        !e.isDirectory &&
        !e.fileName.toLowerCase().startsWith('readme') &&
        preferredExtensions.some(ext => e.fileName.toLowerCase().endsWith(ext.toLowerCase()))
    );

  if (!candidate) {
    throw new Error(`ZIP फ़ाइल (${file.name}) में कोई पठनीय ${preferredExtensions.join('/')} डेटा फ़ाइल नहीं मिली।`);
  }

  const text = await extractZipEntryText(archive.rawBytes, candidate);
  return {
    fileName: candidate.path,
    text,
    fromZip: true
  };
}

/**
 * Builds a clean, standards-compliant PKZIP archive (STORE method 0 with UTF-8 flag & CRC-32)
 * so every OS, Android device, and browser can read it instantaneously with zero compatibility issues.
 */
export function createZipArchive(entries: ZipWriteEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const prepared = entries.map(entry => {
    const cleanPath = entry.path.replace(/^\/+/, '').replace(/\\/g, '/');
    const pathBytes = encoder.encode(cleanPath);
    const dataBytes =
      typeof entry.content === 'string' ? encoder.encode(entry.content) : entry.content;
    const crc = computeCrc32(dataBytes);
    const { dosTime, dosDate } = dateToDos(entry.lastModified || new Date());
    return {
      pathBytes,
      dataBytes,
      crc,
      dosTime,
      dosDate
    };
  });

  let localSectionSize = 0;
  let centralDirSize = 0;
  for (const item of prepared) {
    localSectionSize += 30 + item.pathBytes.length + item.dataBytes.length;
    centralDirSize += 46 + item.pathBytes.length;
  }

  const totalSize = localSectionSize + centralDirSize + 22;
  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer);

  const localHeaderOffsets: number[] = [];
  let offset = 0;

  // 1. Write Local File Headers + File Data
  for (const item of prepared) {
    localHeaderOffsets.push(offset);
    view.setUint32(offset, 0x04034b50, true); // Local file header signature
    view.setUint16(offset + 4, 20, true); // Version needed to extract (2.0)
    view.setUint16(offset + 6, 0x0800, true); // General purpose bit flag: UTF-8 filenames
    view.setUint16(offset + 8, 0, true); // Compression method: 0 (STORE)
    view.setUint16(offset + 10, item.dosTime, true);
    view.setUint16(offset + 12, item.dosDate, true);
    view.setUint32(offset + 14, item.crc, true);
    view.setUint32(offset + 18, item.dataBytes.length, true); // Compressed size
    view.setUint32(offset + 22, item.dataBytes.length, true); // Uncompressed size
    view.setUint16(offset + 26, item.pathBytes.length, true);
    view.setUint16(offset + 28, 0, true); // Extra field length

    out.set(item.pathBytes, offset + 30);
    out.set(item.dataBytes, offset + 30 + item.pathBytes.length);
    offset += 30 + item.pathBytes.length + item.dataBytes.length;
  }

  const centralDirStart = offset;

  // 2. Write Central Directory Headers
  for (let i = 0; i < prepared.length; i++) {
    const item = prepared[i];
    view.setUint32(offset, 0x02014b50, true); // Central directory file header signature
    view.setUint16(offset + 4, 20, true); // Version made by
    view.setUint16(offset + 6, 20, true); // Version needed to extract
    view.setUint16(offset + 8, 0x0800, true); // UTF-8 flag
    view.setUint16(offset + 10, 0, true); // Compression method: 0 (STORE)
    view.setUint16(offset + 12, item.dosTime, true);
    view.setUint16(offset + 14, item.dosDate, true);
    view.setUint32(offset + 16, item.crc, true);
    view.setUint32(offset + 20, item.dataBytes.length, true);
    view.setUint32(offset + 24, item.dataBytes.length, true);
    view.setUint16(offset + 28, item.pathBytes.length, true);
    view.setUint16(offset + 30, 0, true); // Extra field length
    view.setUint16(offset + 32, 0, true); // File comment length
    view.setUint16(offset + 34, 0, true); // Disk number start
    view.setUint16(offset + 36, 0, true); // Internal file attributes
    view.setUint32(offset + 38, 0, true); // External file attributes
    view.setUint32(offset + 42, localHeaderOffsets[i], true);

    out.set(item.pathBytes, offset + 46);
    offset += 46 + item.pathBytes.length;
  }

  // 3. Write End of Central Directory (EOCD)
  view.setUint32(offset, 0x06054b50, true);
  view.setUint16(offset + 4, 0, true); // Number of this disk
  view.setUint16(offset + 6, 0, true); // Disk where central directory starts
  view.setUint16(offset + 8, prepared.length, true);
  view.setUint16(offset + 10, prepared.length, true);
  view.setUint32(offset + 12, centralDirSize, true);
  view.setUint32(offset + 16, centralDirStart, true);
  view.setUint16(offset + 20, 0, true); // Comment length

  return out;
}

/**
 * Packages all permitted user data (Saved Kundlis, Custom Formulas, Settings, and optional AES-GCM Encrypted Backup)
 * into a clean, self-documented .zip archive that is easy to read in the future on any device.
 */
export async function buildPortableAppBackupZip(
  storage: Pick<Storage, 'length' | 'key' | 'getItem'>,
  password?: string
): Promise<{ zipBytes: Uint8Array; fileName: string; entryCount: number }> {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);

  const rawStorageSnapshot = collectBackupEntries(storage);
  if (password !== undefined && !isValidBackupPassword(password)) {
    throw new Error('ZIP एन्क्रिप्शन के लिए कम से कम 12 अक्षरों का सुरक्षित पासफ़्रेज़ आवश्यक है');
  }
  const encryptedOnly = password !== undefined;
  const kundliMap: Record<string, unknown> = {};
  const formulaMap: Record<string, unknown> = {};
  const settingsMap: Record<string, unknown> = {};

  for (const [key, val] of Object.entries(rawStorageSnapshot)) {
    let parsedVal: unknown = val;
    try {
      parsedVal = JSON.parse(val);
    } catch {
      parsedVal = val;
    }

    if (/kundli|chart|birth/i.test(key)) {
      kundliMap[key] = parsedVal;
    } else if (/formula|categor|rule/i.test(key)) {
      formulaMap[key] = parsedVal;
    } else {
      settingsMap[key] = parsedVal;
    }
  }

  const writeEntries: ZipWriteEntry[] = [];

  const manifest = {
    format: 'jyotish-portable-zip-v1',
    application: 'Jyotishacharya Ganesh Bahuguna | ज्योतिषाचार्य गणेश बहुगुणा',
    createdAt: now.toISOString(),
    hasEncryptedBackup: encryptedOnly,
    containsPlainPersonalData: !encryptedOnly,
    totalStorageKeys: Object.keys(rawStorageSnapshot).length,
    files: [
      'manifest.json',
      ...(encryptedOnly ? ['encrypted-backup.json'] : [
        'saved-kundlis.json',
        'custom-formulas-and-categories.json',
        'app-settings.json',
        'local-storage-backup.json'
      ]),
      'README-RESTORE.txt'
    ]
  };

  writeEntries.push({
    path: 'manifest.json',
    content: JSON.stringify(manifest, null, 2),
    lastModified: now
  });

  if (!encryptedOnly) {
    writeEntries.push({
      path: 'saved-kundlis.json',
      content: JSON.stringify(kundliMap, null, 2),
      lastModified: now
    });
    writeEntries.push({
      path: 'custom-formulas-and-categories.json',
      content: JSON.stringify(formulaMap, null, 2),
      lastModified: now
    });
    writeEntries.push({
      path: 'app-settings.json',
      content: JSON.stringify(settingsMap, null, 2),
      lastModified: now
    });
    writeEntries.push({
      path: 'local-storage-backup.json',
      content: JSON.stringify(
        {
          format: 'jyotish-plain-storage-v1',
          createdAt: now.toISOString(),
          entries: rawStorageSnapshot
        },
        null,
        2
      ),
      lastModified: now
    });
  } else {
    const encrypted = await exportEncryptedLocalBackup(storage, password!);
    // Verify the in-memory archive before exporting. Never include readable copies
    // of personal charts in an otherwise encrypted ZIP.
    const inspected = await inspectEncryptedLocalBackup(encrypted, password!);
    if (inspected.keys.length !== Object.keys(rawStorageSnapshot).length ||
      Object.entries(rawStorageSnapshot).some(([key, value]) => inspected.entries[key] !== value)) {
      throw new Error('एन्क्रिप्टेड बैकअप सत्यापन असफल');
    }
    writeEntries.push({
      path: 'encrypted-backup.json',
      content: JSON.stringify(encrypted, null, 2),
      lastModified: now
    });
  }

  const readmeText = [
    '======================================================================',
    'ज्योतिषाचार्य गणेश बहुगुणा — पोर्टेबल ZIP बैकअप एवं डेटा पैकेज',
    'Jyotishacharya Ganesh Bahuguna — Portable ZIP Backup & Data Archive',
    '======================================================================',
    `निर्माण तिथि (Created At): ${now.toISOString()}`,
    '',
    'इस ZIP फ़ाइल में आपकी सभी सहेजी गई कुण्डलियाँ, कस्टम ज्योतिष सूत्र, एवं सेटिंग्स',
    'मानक JSON प्रारूप में सुरक्षित हैं ताकि भविष्य में किसी भी कंप्यूटर, मोबाइल या',
    'एप्लीकेशन के "सुरक्षित बैकअप एवं रिस्टोर" केंद्र में इसे आसानी से पढ़ा और रिस्टोर',
    'किया जा सके।',
    '',
    'शामिल फ़ाइलें (Included Files):',
    '1. manifest.json                       - आर्काइव विवरण एवं मेटाडेटा',
    ...(encryptedOnly
      ? [
        '2. encrypted-backup.json              - AES-GCM; कोई सादा व्यक्तिगत डेटा नहीं',
        '3. README-RESTORE.txt                 - निर्देश',
        'इस ZIP का डेटा 12+ अक्षरों वाले पासफ़्रेज़ एवं AES-GCM से एन्क्रिप्टेड है।',
        'पासफ़्रेज़ भूलने पर डेटा वापस नहीं खोला जा सकता।'
      ]
      : [
        '2. saved-kundlis.json                 - सहेजी गई कुण्डलियाँ (Readable JSON)',
        '3. custom-formulas-and-categories.json - कस्टम सूत्र',
        '4. app-settings.json                  - सेटिंग्स',
        '5. local-storage-backup.json          - सीधा रिस्टोर स्नैपशॉट',
        'चेतावनी: यह ZIP एन्क्रिप्टेड नहीं है। निजी डेटा खुला पढ़ा जा सकता है।'
      ]),
    'लॉगिन पासवर्ड, सेशन, और प्रमाण-पत्र इस पोर्टेबल बैकअप में शामिल नहीं हैं।',
    '======================================================================'
  ].join('\n');

  writeEntries.push({
    path: 'README-RESTORE.txt',
    content: readmeText,
    lastModified: now
  });

  const zipBytes = createZipArchive(writeEntries);
  return {
    zipBytes,
    fileName: `jyotish-complete-backup-${dateStr}.zip`,
    entryCount: writeEntries.length
  };
}

/**
 * Inspects a parsed ZIP archive for restorable Jyotish backup entries
 */
export async function inspectRestorableEntriesFromZip(
  archive: ParsedZipArchive,
  password?: string
): Promise<{
  createdAt: string;
  keys: string[];
  entries: Record<string, string>;
  sourceFileUsed: string;
} | null> {
  // Encrypted-only archives made by Phase 78 intentionally have no readable data.
  // Older ZIP archives containing both formats remain supported below.
  const encryptedEntry = archive.entries.find(e => !e.isDirectory &&
    (e.fileName.toLowerCase() === 'encrypted-backup.json' ||
     e.fileName.toLowerCase().includes('jyotish-backup')));
  if (encryptedEntry && password && (isValidBackupPassword(password) || isLegacyBackupPin(password))) {
    const text = await extractZipEntryText(archive.rawBytes, encryptedEntry);
    const parsed = JSON.parse(text) as EncryptedBackup;
    if (parsed && parsed.format === 'jyotish-aes-gcm') {
      const inspected = await inspectEncryptedLocalBackup(parsed, password);
      return { ...inspected, sourceFileUsed: encryptedEntry.path };
    }
  }

  // 1. Check for plain local-storage-backup.json inside the ZIP
  const plainEntry = archive.entries.find(
    e => !e.isDirectory && e.fileName.toLowerCase() === 'local-storage-backup.json'
  );
  if (plainEntry) {
    const text = await extractZipEntryText(archive.rawBytes, plainEntry);
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === 'object' && parsed.entries && typeof parsed.entries === 'object') {
      const entriesRecord: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed.entries)) {
        if (!isBackupEligibleKey(k)) continue;
        entriesRecord[k] = typeof v === 'string' ? v : JSON.stringify(v);
      }
      validateBackupEntries(entriesRecord);
      return {
        createdAt: String(parsed.createdAt || plainEntry.lastModifiedIso),
        keys: Object.keys(entriesRecord),
        entries: entriesRecord,
        sourceFileUsed: plainEntry.path
      };
    }
  }

  // 2. Check for encrypted-backup.json inside the ZIP (if PIN is valid)
  // 3. Check for individual saved-kundlis.json / custom-formulas-and-categories.json / app-settings.json
  const combinedEntries: Record<string, string> = {};
  for (const targetName of [
    'saved-kundlis.json',
    'custom-formulas-and-categories.json',
    'app-settings.json'
  ]) {
    const entry = archive.entries.find(
      e => !e.isDirectory && e.fileName.toLowerCase() === targetName
    );
    if (entry) {
      try {
        const text = await extractZipEntryText(archive.rawBytes, entry);
        const obj = JSON.parse(text);
        if (obj && typeof obj === 'object') {
          for (const [k, v] of Object.entries(obj)) {
            if (!isBackupEligibleKey(k)) continue;
            combinedEntries[k] = typeof v === 'string' ? v : JSON.stringify(v);
          }
        }
      } catch {
        rejectInvalidZip(`बैकअप में ${targetName} का JSON अधूरा या खराब है; आंशिक रिस्टोर नहीं होगा।`);
      }
    }
  }

  if (Object.keys(combinedEntries).length > 0) {
    validateBackupEntries(combinedEntries);
    return {
      createdAt: archive.entries[0]?.lastModifiedIso || new Date().toISOString(),
      keys: Object.keys(combinedEntries),
      entries: combinedEntries,
      sourceFileUsed: 'saved-kundlis.json + app-settings.json'
    };
  }

  return null;
}

/**
 * Restores extracted entries atomically into localStorage
 */
export function restoreZipEntriesToStorage(
  storage: Storage,
  entries: Record<string, string>,
  authorizedScopedKey: string
): number {
  const selection = selectClientBackupRestoreEntries(entries, authorizedScopedKey);
  return restoreLocalBackupAtomically(storage, selection.entries);
}
