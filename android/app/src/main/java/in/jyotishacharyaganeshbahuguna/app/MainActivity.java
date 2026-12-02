package in.jyotishacharyaganeshbahuguna.app;

import com.getcapacitor.BridgeActivity;
import androidx.activity.EdgeToEdge;
import android.os.Bundle;
import android.webkit.WebView;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends BridgeActivity {
    private boolean startupRepairScheduled = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(VastuCompassSensorPlugin.class);
        registerPlugin(NativePdfPrintPlugin.class);
        super.onCreate(savedInstanceState);
        // Android 15/16 enforce edge-to-edge. Capacitor SystemBars now owns
        // inset handling and constrains the WebView via viewport-fit=contain.
        // This also keeps a sticky header out of the OS status-bar strip.
        EdgeToEdge.enable(this);
    }

    @Override
    public void onResume() {
        super.onResume();
        if (startupRepairScheduled || getBridge() == null || getBridge().getWebView() == null) return;
        startupRepairScheduled = true;

        // An OLD service worker may have cached the whole startup page, so a
        // React-side cleanup alone is insufficient. Execute the recovery code
        // FROM THE APK ASSET on the actual WebView after initial page loading.
        // Never clear WebStorage/HTTP cache: those can hold saved Kundlis.
        final WebView view = getBridge().getWebView();
        try (InputStream input = getAssets().open("native-sw-recovery.js");
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096];
            int bytes;
            while ((bytes = input.read(buffer)) != -1) output.write(buffer, 0, bytes);
            final String recoveryScript = new String(output.toByteArray(), StandardCharsets.UTF_8);
            // A second attempt covers slower WebView first loads; the script
            // is idempotent and only reloads once when an OUR old SW was found.
            view.postDelayed(() -> view.evaluateJavascript(recoveryScript, null), 1200);
            view.postDelayed(() -> view.evaluateJavascript(recoveryScript, null), 4000);
        } catch (Exception ignored) {
            // Best effort only: a missing asset must not crash Android startup.
        }
    }
}
