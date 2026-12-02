import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'in.jyotishacharyaganeshbahuguna.app',
  appName: 'Jyotishacharya Ganesh Bahuguna',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    hostname: 'app.jyotishacharyaganeshbahuguna.in',
    cleartext: false
  },
  android: {
    backgroundColor: '#FAF6EC',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false
  },
  plugins: {
    // Phase414: embed the WebView inside Android system-bar insets.
    // With targetSdk 36, StatusBar.overlaysWebView=false no longer prevents overlap.
    // 'contain' in index.html keeps scrolling content below the clock and battery.
    SystemBars: {
      insetsHandling: 'native',
      initialViewportFitValueHint: 'contain',
      style: 'DARK'
    },
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      launchFadeOutDuration: 0,
      // The system splash icon is OS-sized; our following WebView splash is full-screen.
      backgroundColor: '#FAF6EC',
      androidSplashResourceName: 'splash',
      androidScaleType: 'FIT_CENTER',
      showSpinner: false,
      splashFullScreen: false,
      splashImmersive: false
    },
    StatusBar: {
      overlaysWebView: false,
      style: 'DARK',
      backgroundColor: '#F6FBF9'
    },
    Keyboard: {
      resizeOnFullScreen: true
    }
  }
};

export default config;
