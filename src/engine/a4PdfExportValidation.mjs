/**
 * Shared, dependency-free guards for Android's WebView-produced A4 PDF.
 * A DOM page count is not sufficient. Android PdfRenderer validates the true
 * number of pages; this guard separately checks what Capacitor reports.
 */
const SAFE_CACHE_NAME = /^kundli-a4-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$/i;
const MAX_PDF_BYTES = 80 * 1024 * 1024;

export function verifyA4PdfExportMetadata(result, expectedPages) {
  if (expectedPages !== 18 && expectedPages !== 46) {
    throw new Error('18 या 46 पृष्ठों का चयन करें।');
  }
  if (!result || result.printSource !== 'web-preview-a4' ||
      result.pageCount !== expectedPages ||
      typeof result.fileName !== 'string' || !SAFE_CACHE_NAME.test(result.fileName) ||
      !Number.isSafeInteger(result.byteCount) || result.byteCount < 8 ||
      result.byteCount > MAX_PDF_BYTES) {
    throw new Error('Android से सत्यापित A4 PDF नहीं मिली।');
  }
  return result.fileName;
}

export function verifyA4PdfFileBytes(bytes, declaredByteCount) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength !== declaredByteCount ||
      bytes.byteLength < 8 || bytes.byteLength > MAX_PDF_BYTES ||
      bytes[0] !== 0x25 || bytes[1] !== 0x50 || bytes[2] !== 0x44 ||
      bytes[3] !== 0x46 || bytes[4] !== 0x2d) {
    throw new Error('PDF फाइल अपूर्ण या अमान्य है।');
  }
  return bytes;
}

/** Guard the result of a permissionless MediaStore Downloads publication. */
export function verifyA4PdfSavedMetadata(saved, expectedPages, requestedDisplayName, expectedBytes) {
  if ((expectedPages !== 18 && expectedPages !== 46) ||
      !saved || saved.pdfSource !== 'web-preview-a4-downloads' ||
      saved.directory !== 'Downloads' || saved.pageCount !== expectedPages ||
      saved.displayName !== requestedDisplayName ||
      !Number.isSafeInteger(saved.byteCount) || saved.byteCount !== expectedBytes ||
      typeof saved.uri !== 'string' ||
      !/^content:\/\/media\/[^/?#]+\/downloads\/\d+$/i.test(saved.uri)) {
    throw new Error('PDF के Android Downloads में सुरक्षित होने की पुष्टि नहीं हुई।');
  }
  return { uri: saved.uri, filename: saved.displayName, pageCount: saved.pageCount, byteCount: saved.byteCount };
}
