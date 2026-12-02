package in.jyotishacharyaganeshbahuguna.app;

import android.content.Context;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelFileDescriptor;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintDocumentInfo;
import android.print.PrintManager;
import android.print.PageRange;
import android.webkit.WebView;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

/**
 * Presents the Android system print dialog for an already-generated, offline PDF.
 *
 * The caller writes a file into the app's private cache with Capacitor Filesystem.
 * Only a SINGLE cache basename is accepted; arbitrary paths and external URIs
 * cannot be opened by JavaScript. The print service receives bytes solely via
 * the Android PrintDocumentAdapter, with no storage permissions or network.
 */
@CapacitorPlugin(name = "NativePdfPrint")
public class NativePdfPrintPlugin extends Plugin {
    /** Print the live 18/46-page HTML preview with its @media print A4 CSS. */
    @PluginMethod
    public void printWebView(PluginCall call) {
        getBridge().executeOnMainThread(() -> {
            try {
                WebView view = getBridge().getWebView();
                PrintManager manager = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                if (view == null || manager == null) {
                    call.reject("The Android WebView print service is unavailable.");
                    return;
                }
                String jobName = "Jyotishacharya Ganesh Bahuguna - Kundli A4";
                PrintAttributes attributes = new PrintAttributes.Builder()
                        .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                        .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
                        .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                        .build();
                manager.print(jobName, view.createPrintDocumentAdapter(jobName), attributes);
                JSObject response = new JSObject();
                response.put("dialogOpened", true);
                response.put("printSource", "web-preview");
                call.resolve(response);
            } catch (Exception error) {
                call.reject("Android WebView print is unavailable.", error);
            }
        });
    }
    /**
     * The Android print framework owns WebView PDF-layout callbacks; their
     * constructors are package-private. Java application code cannot invoke
     * WebView's PrintDocumentAdapter.onLayout/onWrite directly. Keep this
     * method for bridge compatibility and reject it explicitly instead of
     * returning an unverifiable or empty PDF. The supported action is
     * printWebView() -> Android Print UI -> Save as PDF.
     */
    @PluginMethod
    public void exportWebViewPdf(PluginCall call) {
        call.reject("Direct WebView PDF bytes are unavailable on Android. Use Print > Save as PDF.");
    }

    /**
     * Separate durable-save stage: take ONLY the verified private WebView A4
     * PDF and publish it directly to Downloads, with no print or save dialog.
     * The independent VerifiedA4PdfStore performs physical-page/A4 checks.
     */
    @PluginMethod
    public void persistWebViewPdf(PluginCall call) {
        final String cacheName = call.getString("fileName");
        final String displayName = call.getString("displayName");
        final Integer expectedPages = call.getInt("expectedPages");
        if (expectedPages == null || (expectedPages != 18 && expectedPages != 46)) {
            call.reject("Only 18 or 46 A4 pages can be saved.");
            return;
        }
        new Thread(() -> {
            try {
                VerifiedA4PdfStore.Saved saved = VerifiedA4PdfStore.saveToDownloads(
                        getContext(), cacheName, displayName, expectedPages);
                JSObject response = new JSObject();
                response.put("uri", saved.uri);
                response.put("displayName", saved.displayName);
                response.put("byteCount", saved.byteCount);
                response.put("pageCount", saved.pageCount);
                response.put("directory", "Downloads");
                response.put("pdfSource", "web-preview-a4-downloads");
                getBridge().executeOnMainThread(() -> call.resolve(response));
            } catch (Exception error) {
                getBridge().executeOnMainThread(() ->
                        call.reject(error.getMessage() == null
                                ? "Unable to save A4 PDF to Downloads." : error.getMessage()));
            }
        }, "kundli-pdf-downloads").start();
    }

    /** Publish the generated Milan PDF from a UUID cache basename to public Downloads. */
    @PluginMethod
    public void persistMilanPdf(PluginCall call) {
        final String cacheName = call.getString("fileName");
        final String displayName = call.getString("displayName");
        new Thread(() -> {
            try {
                VerifiedA4PdfStore.Saved saved = VerifiedA4PdfStore.saveMilanToDownloads(
                        getContext(), cacheName, displayName);
                JSObject response = new JSObject();
                response.put("uri", saved.uri);
                response.put("displayName", saved.displayName);
                response.put("byteCount", saved.byteCount);
                response.put("pageCount", saved.pageCount);
                response.put("directory", "Downloads");
                response.put("pdfSource", "milan-canvas-downloads");
                getBridge().executeOnMainThread(() -> call.resolve(response));
            } catch (Exception error) {
                getBridge().executeOnMainThread(() -> call.reject(
                        error.getMessage() == null ? "Could not save Milan PDF to Downloads."
                                : error.getMessage()));
            }
        }, "milan-pdf-downloads").start();
    }

    @PluginMethod
    public void printCachedPdf(PluginCall call) {
        final String fileName = call.getString("fileName");
        if (fileName == null || fileName.length() == 0 || fileName.length() > 180
                || fileName.contains("/") || fileName.contains("\\")
                || fileName.equals(".") || fileName.equals("..")
                || !fileName.toLowerCase(java.util.Locale.ROOT).endsWith(".pdf")) {
            call.reject("A safe PDF cache filename is required.");
            return;
        }
        for (int i = 0; i < fileName.length(); i++) {
            if (Character.isISOControl(fileName.charAt(i))) {
                call.reject("Control characters are not allowed in PDF filenames.");
                return;
            }
        }
        final File file = new File(getContext().getCacheDir(), fileName);
        try {
            if (!file.getCanonicalFile().getParentFile().equals(getContext().getCacheDir().getCanonicalFile())
                    || !file.isFile() || !file.canRead() || file.length() < 8) {
                call.reject("The PDF is not available in the app's private cache.");
                return;
            }
            try (FileInputStream stream = new FileInputStream(file)) {
                byte[] header = new byte[5];
                if (stream.read(header) != 5 || !"%PDF-".equals(new String(header, StandardCharsets.US_ASCII))) {
                    call.reject("Invalid PDF header.");
                    return;
                }
            }
        } catch (IOException exception) {
            call.reject("Unable to read the cached PDF.", exception);
            return;
        }

        getBridge().executeOnMainThread(() -> {
            try {
                PrintManager printManager = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                if (printManager == null) {
                    call.reject("Android print service is unavailable.");
                    return;
                }
                String jobName = "Jyotishacharya Ganesh Bahuguna - " + fileName;
                PrintAttributes attributes = new PrintAttributes.Builder()
                        .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                        .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
                        .build();
                printManager.print(jobName, new CachedPdfAdapter(file, fileName), attributes);
                JSObject result = new JSObject();
                // This means the dialog was requested, NOT that the document printed.
                result.put("dialogOpened", true);
                result.put("filename", fileName);
                call.resolve(result);
            } catch (Exception exception) {
                call.reject("Unable to open Android print dialog.", exception);
            }
        });
    }

    private static final class CachedPdfAdapter extends PrintDocumentAdapter {
        private final File source;
        private final String fileName;
        private final Handler mainHandler = new Handler(Looper.getMainLooper());

        CachedPdfAdapter(File source, String fileName) {
            this.source = source;
            this.fileName = fileName;
        }

        @Override
        public void onLayout(PrintAttributes oldAttributes, PrintAttributes newAttributes,
                             CancellationSignal cancellationSignal, LayoutResultCallback callback, Bundle extras) {
            if (cancellationSignal.isCanceled()) {
                callback.onLayoutCancelled();
                return;
            }
            PrintDocumentInfo info = new PrintDocumentInfo.Builder(fileName)
                    .setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
                    .setPageCount(PrintDocumentInfo.PAGE_COUNT_UNKNOWN)
                    .build();
            callback.onLayoutFinished(info, !newAttributes.equals(oldAttributes));
        }

        @Override
        public void onWrite(PageRange[] pages, ParcelFileDescriptor destination,
                            CancellationSignal cancellationSignal, WriteResultCallback callback) {
            // Copy off the UI thread; Android's print spooler owns the destination.
            new Thread(() -> {
                boolean canceled = false;
                String error = null;
                try (FileInputStream input = new FileInputStream(source);
                     FileOutputStream output = new FileOutputStream(destination.getFileDescriptor())) {
                    byte[] buffer = new byte[32768];
                    int count;
                    while ((count = input.read(buffer)) != -1) {
                        if (cancellationSignal.isCanceled()) {
                            canceled = true;
                            break;
                        }
                        output.write(buffer, 0, count);
                    }
                    if (!canceled) output.flush();
                } catch (IOException exception) {
                    error = "Unable to send PDF to print service.";
                } finally {
                    try { destination.close(); } catch (IOException ignored) { }
                }
                final boolean wasCanceled = canceled || cancellationSignal.isCanceled();
                final String finalError = error;
                mainHandler.post(() -> {
                    if (wasCanceled) callback.onWriteCancelled();
                    else if (finalError != null) callback.onWriteFailed(finalError);
                    else callback.onWriteFinished(new PageRange[]{PageRange.ALL_PAGES});
                });
            }, "native-pdf-print").start();
        }
    }
}
