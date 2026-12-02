package in.jyotishacharyaganeshbahuguna.app;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.graphics.pdf.PdfRenderer;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.provider.MediaStore;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Phase 261: durable, dialog-free A4 PDF saving.
 *
 * The existing WebView print adapter produces the exact HTML-preview PDF in
 * private Cache. This separate service checks physical pages AND A4 geometry,
 * then publishes the already-rendered bytes via Android's scoped MediaStore.
 * No PrintManager, SAF file picker, WRITE_EXTERNAL_STORAGE or cloud service.
 * Android 10+ is required for permissionless, public Downloads writes.
 */
final class VerifiedA4PdfStore {
    private static final long MAX_BYTES = 80L * 1024L * 1024L;
    private static final Pattern CACHE_NAME = Pattern.compile(
            "kundli-a4-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.pdf",
            Pattern.CASE_INSENSITIVE);
    private static final String DOWNLOAD_FOLDER = "Jyotishacharya_Ganesh_Bahuguna";

    static final class Saved {
        final String uri;
        final String displayName;
        final long byteCount;
        final int pageCount;
        Saved(Uri uri, String displayName, long byteCount, int pageCount) {
            this.uri = uri.toString();
            this.displayName = displayName;
            this.byteCount = byteCount;
            this.pageCount = pageCount;
        }
    }

    private VerifiedA4PdfStore() { }

    static Saved saveToDownloads(Context context, String cacheName,
                                 String filename, int expectedPages) throws IOException {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            throw new IOException("Android 10+ is required for automatic Downloads saving without storage permission.");
        }
        if (expectedPages != 18 && expectedPages != 46) {
            throw new IOException("Only 18 or 46 A4 pages are supported.");
        }
        if (cacheName == null || !CACHE_NAME.matcher(cacheName).matches()) {
            throw new IOException("Invalid private PDF cache filename.");
        }
        if (!validDisplayName(filename)) {
            throw new IOException("Unsafe PDF download filename.");
        }
        File cacheDir = context.getCacheDir().getCanonicalFile();
        File source = new File(cacheDir, cacheName).getCanonicalFile();
        if (!cacheDir.equals(source.getParentFile()) || !source.isFile()
                || !source.canRead() || source.length() < 8 || source.length() > MAX_BYTES) {
            throw new IOException("A valid generated PDF was not found in private cache.");
        }
        validateHeader(source);
        verifyPdfPages(source, expectedPages);

        ContentResolver resolver = context.getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, filename);
        values.put(MediaStore.MediaColumns.MIME_TYPE, "application/pdf");
        values.put(MediaStore.MediaColumns.RELATIVE_PATH,
                Environment.DIRECTORY_DOWNLOADS + "/" + DOWNLOAD_FOLDER + "/");
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);

        Uri created = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
        if (created == null) throw new IOException("Android could not create a Downloads entry.");
        boolean published = false;
        try {
            long copied = 0;
            try (InputStream input = new FileInputStream(source);
                 OutputStream output = resolver.openOutputStream(created, "w")) {
                if (output == null) throw new IOException("Downloads output stream unavailable.");
                byte[] block = new byte[32768];
                int count;
                while ((count = input.read(block)) != -1) {
                    copied += count;
                    if (copied > MAX_BYTES) throw new IOException("PDF exceeds the allowed size.");
                    output.write(block, 0, count);
                }
                output.flush();
            }
            if (copied != source.length()) throw new IOException("Incomplete Downloads PDF copy.");
            // Before making the file visible, verify the *saved* PDF, not only
            // the source cache document. Reject extra blank pages or non-A4.
            try (ParcelFileDescriptor descriptor = resolver.openFileDescriptor(created, "r")) {
                if (descriptor == null) throw new IOException("Cannot reopen saved PDF for verification.");
                verifyPdfPages(descriptor, expectedPages);
            }
            ContentValues reveal = new ContentValues();
            reveal.put(MediaStore.MediaColumns.IS_PENDING, 0);
            if (resolver.update(created, reveal, null, null) != 1) {
                throw new IOException("The saved PDF could not be published.");
            }
            published = true;
            return new Saved(created, filename, copied, expectedPages);
        } finally {
            if (!published) resolver.delete(created, null, null);
        }
    }

    /**
     * Publish a generated Milan report; unlike Kundli A4, the canvas report
     * does not promise 18/46 pages or the HTML preview's pagination.
     * Never accepts an arbitrary path: only one UUID-named cache PDF.
     */
    static Saved saveMilanToDownloads(Context context, String cacheName, String filename) throws IOException {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            throw new IOException("Android 10+ required for dialog-free Downloads saving.");
        }
        if (cacheName == null || !cacheName.matches(
                "kundli-milan-[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\\.pdf")) {
            throw new IOException("Invalid private Milan PDF cache filename.");
        }
        if (!validDisplayName(filename)) throw new IOException("Unsafe Milan PDF filename.");
        File cacheDir = context.getCacheDir().getCanonicalFile();
        File source = new File(cacheDir, cacheName).getCanonicalFile();
        if (!cacheDir.equals(source.getParentFile()) || !source.isFile() ||
                !source.canRead() || source.length() < 100 || source.length() > MAX_BYTES) {
            throw new IOException("Milan PDF is missing or invalid.");
        }
        validateHeader(source);
        int pages;
        try (ParcelFileDescriptor inputFd = ParcelFileDescriptor.open(source, ParcelFileDescriptor.MODE_READ_ONLY);
             PdfRenderer inputPdf = new PdfRenderer(inputFd)) {
            pages = inputPdf.getPageCount();
            if (pages < 1 || pages > 200) throw new IOException("Invalid Milan PDF page count.");
        }

        ContentResolver resolver = context.getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, filename);
        values.put(MediaStore.MediaColumns.MIME_TYPE, "application/pdf");
        values.put(MediaStore.MediaColumns.RELATIVE_PATH,
                Environment.DIRECTORY_DOWNLOADS + "/" + DOWNLOAD_FOLDER + "/");
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
        if (uri == null) throw new IOException("Could not create Downloads entry.");
        boolean published = false;
        try {
            long copied = 0;
            try (InputStream input = new FileInputStream(source);
                 OutputStream output = resolver.openOutputStream(uri, "w")) {
                if (output == null) throw new IOException("Downloads stream unavailable.");
                byte[] buffer = new byte[32768];
                int n;
                while ((n = input.read(buffer)) != -1) {
                    copied += n;
                    if (copied > MAX_BYTES) throw new IOException("Milan PDF too large.");
                    output.write(buffer, 0, n);
                }
                output.flush();
            }
            if (copied != source.length()) throw new IOException("Incomplete Milan PDF write.");
            try (ParcelFileDescriptor savedFd = resolver.openFileDescriptor(uri, "r")) {
                if (savedFd == null) throw new IOException("Could not verify saved Milan PDF.");
                try (PdfRenderer savedPdf = new PdfRenderer(savedFd)) {
                    if (savedPdf.getPageCount() != pages) {
                        throw new IOException("Saved Milan PDF page count differs.");
                    }
                }
            }
            ContentValues reveal = new ContentValues();
            reveal.put(MediaStore.MediaColumns.IS_PENDING, 0);
            if (resolver.update(uri, reveal, null, null) != 1) {
                throw new IOException("Milan PDF could not be published.");
            }
            published = true;
            return new Saved(uri, filename, copied, pages);
        } finally {
            if (!published) resolver.delete(uri, null, null);
        }
    }

    private static boolean validDisplayName(String name) {
        if (name == null || name.length() < 5 || name.length() > 160 ||
                !name.toLowerCase(Locale.ROOT).endsWith(".pdf") ||
                name.equals(".") || name.equals("..") || name.startsWith(".")) return false;
        for (int i = 0; i < name.length(); i++) {
            char ch = name.charAt(i);
            if (Character.isISOControl(ch) || ch == '/' || ch == '\\' || ch == ':' ||
                    ch == '*' || ch == '?' || ch == '"' || ch == '<' || ch == '>' || ch == '|') {
                return false;
            }
        }
        return true;
    }

    private static void validateHeader(File file) throws IOException {
        try (InputStream stream = new FileInputStream(file)) {
            byte[] header = new byte[5];
            if (stream.read(header) != 5 || !"%PDF-".equals(new String(header, StandardCharsets.US_ASCII))) {
                throw new IOException("The generated file has no valid PDF header.");
            }
        }
    }

    private static void verifyPdfPages(File source, int expectedPages) throws IOException {
        try (ParcelFileDescriptor descriptor = ParcelFileDescriptor.open(source, ParcelFileDescriptor.MODE_READ_ONLY)) {
            verifyPdfPages(descriptor, expectedPages);
        }
    }

    private static void verifyPdfPages(ParcelFileDescriptor descriptor, int expectedPages) throws IOException {
        try (PdfRenderer renderer = new PdfRenderer(descriptor)) {
            if (renderer.getPageCount() != expectedPages) {
                throw new IOException("A4 page count mismatch: expected " + expectedPages
                        + ", actual " + renderer.getPageCount());
            }
            for (int index = 0; index < expectedPages; index++) {
                try (PdfRenderer.Page page = renderer.openPage(index)) {
                    // Android reports page dimensions in PostScript points.
                    if (Math.abs(page.getWidth() - 595) > 3 || Math.abs(page.getHeight() - 842) > 3) {
                        throw new IOException("Page " + (index + 1) + " is not A4 portrait.");
                    }
                }
            }
        }
    }
}
