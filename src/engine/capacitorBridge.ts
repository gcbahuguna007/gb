/**
 * Android / Capacitor Production Readiness & Native Runtime Bridge
 * Project: Jyotishacharya Ganesh Bahuguna (ज्योतिषाचार्य गणेश बहुगुणा)
 *
 * Provides network-independent, offline-first integration with Capacitor Android plugins:
 * 1. Platform & Native Environment Detection (@capacitor/core)
 * 2. Status Bar & Navigation Bar Styling (@capacitor/status-bar)
 * 3. Native Splash Screen Coordination (@capacitor/splash-screen)
 * 4. Hardware Back Button Navigation & Root Minimize (@capacitor/app)
 * 5. Android Activity Lifecycle (pause / resume / appStateChange / restoredResult)
 *    with persistent @capacitor/preferences synchronization
 * 6. Native File Storage (@capacitor/filesystem) & Native PDF Sharing (@capacitor/share)
 * 7. Soft Keyboard Resize & Focused Input Auto-Scroll (@capacitor/keyboard)
 * 8. Portrait Orientation & Scoped Storage Permissions Policy
 */

import { Capacitor, registerPlugin } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { StatusBar, Style as StatusBarStyle } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Keyboard, KeyboardResize, KeyboardStyle } from '@capacitor/keyboard';
import { Preferences } from '@capacitor/preferences';
import { STORAGE_KEY_AUDIT_REGISTRY } from './kundliStorageEngine.ts';
import { isAdditionalDurableBackupKey } from './backupStorageAdapter.ts';
import { DEFAULT_OFFICIAL_LOGO_URL } from './authSystem.ts';

export interface VastuCompassNativeSample {
  headingDeg: number;
  isAbsolute: boolean;
  accuracyDeg: number | null;
  fieldStrengthMicroTesla?: number;
  hasMagneticInterference?: boolean;
}

interface VastuCompassSensorPluginInterface {
  startWatching(): Promise<{
    available: boolean;
    hasRotationVector?: boolean;
    hasMagnetometer?: boolean;
    hasAccelerometer?: boolean;
  }>;
  stopWatching(): Promise<{ stopped: boolean }>;
  getDeclination(options: { latitude: number; longitude: number }): Promise<{
    declinationDeg: number;
    fieldStrengthMicroTesla: number;
  }>;
  addListener(
    eventName: 'compassHeading',
    listenerFunc: (sample: VastuCompassNativeSample) => void
  ): Promise<{ remove: () => Promise<void> }>;
}

const VastuCompassSensorNative = registerPlugin<VastuCompassSensorPluginInterface>('VastuCompassSensor');

interface NativePdfPrintPluginInterface {
  printWebView(): Promise<{ dialogOpened: boolean; printSource: string }>;
  printCachedPdf(options: { fileName: string }): Promise<{ dialogOpened: boolean; filename: string }>;
  exportWebViewPdf(options: { expectedPages: 18 | 46 }): Promise<{
    fileName: string; pageCount: number; byteCount: number; printSource: string
  }>;
  persistMilanPdf(options: { fileName: string; displayName: string }): Promise<{
    uri: string; displayName: string; byteCount: number; pageCount: number;
    directory: string; pdfSource: string;
  }>;
  persistWebViewPdf(options: { fileName: string; displayName: string; expectedPages: 18 | 46 }): Promise<{
    uri: string; displayName: string; pageCount: number; byteCount: number;
    directory: string; pdfSource: string;
  }>;
}

const NativePdfPrint = registerPlugin<NativePdfPrintPluginInterface>('NativePdfPrint');

/**
 * A verified Milan canvas PDF is saved to public Downloads with no Print/Share
 * dialog. Cached birth information is removed whether publishing succeeds or not.
 */
export async function saveMilanPdfToAndroidDownloads(bytes: Uint8Array, rawFilename: string) {
  if (!isNativeAndroid()) throw new Error('Milan PDF Downloads saving needs Android.');
  if (!(bytes instanceof Uint8Array) || bytes.length < 100 || bytes.length > 80 * 1024 * 1024 ||
      new TextDecoder().decode(bytes.slice(0, 5)) !== '%PDF-') {
    throw new Error('Invalid Milan PDF bytes.');
  }
  const filename = sanitizeAndroidFilename(rawFilename, '.pdf');
  const fileName = `kundli-milan-${crypto.randomUUID()}.pdf`;
  await Filesystem.writeFile({ path: fileName, directory: Directory.Cache,
    data: uint8ArrayToBase64(bytes) });
  try {
    const result = await NativePdfPrint.persistMilanPdf({ fileName, displayName: filename });
    if (result.directory !== 'Downloads' || result.pdfSource !== 'milan-canvas-downloads' ||
        result.byteCount !== bytes.byteLength || !/^content:\/\/media\/[^/?#]+\/downloads\/\d+$/i.test(result.uri) || result.pageCount < 1) {
      throw new Error('Milan PDF public Downloads confirmation failed.');
    }
    return result;
  } finally {
    await Filesystem.deleteFile({ path: fileName, directory: Directory.Cache }).catch(() => {});
  }
}

/** Print the already-mounted 18- or 46-page HTML preview using Android WebView. */
export async function printHtmlPreviewWithAndroidSystem(): Promise<void> {
  if (!isNativeAndroid()) throw new Error('Android सिस्टम प्रिंट केवल Android ऐप पर उपलब्ध है।');
  const result = await NativePdfPrint.printWebView();
  if (!result?.dialogOpened || result.printSource !== 'web-preview') {
    throw new Error('Android HTML प्रिंट संवाद नहीं खुला।');
  }
}


/**
 * Deprecated pre-Phase432 helpers: Android does not expose the WebView's
 * PrintDocumentAdapter callback constructors to app packages. Never promise
 * background A4 byte export / Downloads publication without PDF bytes.
 * Use printHtmlPreviewWithAndroidSystem(), then Save as PDF in the system UI.
 */
export async function exportHtmlPreviewPdfWithAndroidSystem(
  _expectedPages: 18 | 46
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  throw new Error('सीधे A4 PDF बाइट्स निकालना उपलब्ध नहीं है। Android Print → Save as PDF चुनें।');
}

export async function saveHtmlPreviewPdfToAndroidDownloads(
  _expectedPages: 18 | 46,
  _rawFilename: string
): Promise<{ uri: string; filename: string; pageCount: number; byteCount: number }> {
  throw new Error('बिना संवाद सीधे A4 PDF सेव उपलब्ध नहीं है। Android Print → Save as PDF चुनें।');
}

/**
 * Launch Android's system print dialog for the existing offline-generated PDF.
 * The print dialog opening does not mean a printer accepted or printed the job.
 * Only private Cache basenames reach the native plugin (never external URIs).
 */
export async function printPdfWithAndroidSystem(
  bytes: Uint8Array,
  rawFilename: string
): Promise<{ dialogOpened: boolean; filename: string }> {
  if (!isNativeAndroid()) throw new Error('Android का सिस्टम प्रिंट केवल Android ऐप में उपलब्ध है।');
  if (bytes.byteLength < 8 ||
      bytes[0] !== 0x25 || bytes[1] !== 0x50 || bytes[2] !== 0x44 ||
      bytes[3] !== 0x46 || bytes[4] !== 0x2d) {
    throw new Error('प्रिंट हेतु वैध PDF फाइल नहीं मिली।');
  }
  // The basename is also verified in the Java plugin; no relative paths allowed.
  const filename = sanitizeAndroidFilename(rawFilename, '.pdf');
  if (!filename || filename.length > 180 || filename === '.' || filename === '..') {
    throw new Error('PDF फाइल का नाम अमान्य है।');
  }
  await Filesystem.writeFile({
    path: filename,
    data: uint8ArrayToBase64(bytes),
    directory: Directory.Cache,
    recursive: false
  });
  const response = await NativePdfPrint.printCachedPdf({ fileName: filename });
  if (!response?.dialogOpened) throw new Error('Android प्रिंट संवाद शुरू नहीं हुआ।');
  return response;
}


/** Use Android's on-device geomagnetic model when available; never fake a native reading. */
export async function getNativeGeomagneticDeclination(
  latitude: number,
  longitude: number
): Promise<number | null> {
  if (!isNativeAndroid() || !Number.isFinite(latitude) || !Number.isFinite(longitude)
    || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  try {
    const result = await VastuCompassSensorNative.getDeclination({ latitude, longitude });
    return Number.isFinite(result.declinationDeg) && Math.abs(result.declinationDeg) <= 90
      ? result.declinationDeg
      : null;
  } catch {
    return null; // The web/offline estimation remains available on older APKs.
  }
}

/**
 * Subscribe to the native Android Capacitor VastuCompassSensor plugin (Sensor.TYPE_ROTATION_VECTOR +
 * Magnetometer & Accelerometer fusion). Automatically stops watching when unsubscribed.
 */
export function subscribeNativeCompassSensor(
  onSample: (sample: VastuCompassNativeSample) => void
): () => void {
  if (!isNativeMobilePlatform()) {
    return () => {};
  }

  let listenerHandle: { remove: () => Promise<void> } | null = null;
  let active = true;

  VastuCompassSensorNative.addListener('compassHeading', sample => {
    if (active && sample && typeof sample.headingDeg === 'number') {
      onSample(sample);
    }
  })
    .then(handle => {
      if (!active) {
        handle.remove().catch(() => {});
        return;
      }
      listenerHandle = handle;
      return VastuCompassSensorNative.startWatching();
    })
    .catch(() => {
      // Fallback to WebView DeviceOrientation events if native plugin is unavailable
    });

  return () => {
    active = false;
    if (listenerHandle) {
      listenerHandle.remove().catch(() => {});
      listenerHandle = null;
    }
    VastuCompassSensorNative.stopWatching().catch(() => {});
  };
}

export const ANDROID_APP_ID = 'in.jyotishacharyaganeshbahuguna.app';
export const ANDROID_APP_NAME_EN = 'Jyotishacharya Ganesh Bahuguna';
export const ANDROID_APP_NAME_HI = 'ज्योतिषाचार्य गणेश बहुगुणा';
export const ANDROID_DOCUMENTS_SUBFOLDER = 'Jyotishacharya_Ganesh_Bahuguna';

export type AndroidThemeSurface = 'default' | 'paper' | 'night';

export interface AndroidBackButtonContext {
  currentScreen: string;
  isModalOpen: boolean;
  closeModal: () => void;
  navigateTo: (screen: string) => void;
  navigateBack: () => void;
}

export interface AndroidLifecycleCallbacks {
  onPause?: () => void;
  onResume?: () => void;
  onAppStateChange?: (isActive: boolean) => void;
}

export interface AndroidFileSaveResult {
  saved: boolean;
  filename: string;
  uri: string;
  directory: 'Documents' | 'Cache' | 'WebDownload' | 'MemoryFallback';
  byteLength: number;
  isNative: boolean;
}

export interface AndroidShareResult {
  shared: boolean;
  method: 'capacitor-share' | 'web-share' | 'file-download-fallback';
  uri: string;
  filename: string;
}

export interface AndroidLifecycleStateSnapshot {
  lastPausedAt: string | null;
  lastResumedAt: string | null;
  isAppActive: boolean;
  pauseCount: number;
  resumeCount: number;
  syncedPreferenceKeys: number;
}

// Internal state for deterministic lifecycle & back-button testing
const lifecycleSnapshot: AndroidLifecycleStateSnapshot = {
  lastPausedAt: null,
  lastResumedAt: null,
  isAppActive: true,
  pauseCount: 0,
  resumeCount: 0,
  syncedPreferenceKeys: 0
};

let activeBackContextGetter: (() => AndroidBackButtonContext) | null = null;

// In-memory filesystem fallback for headless Node.js unit tests and non-native browsers
const memoryFileStore = new Map<string, { base64: string; byteLength: number; updatedAt: string }>();

/**
 * Determine if the app is currently executing inside a native Capacitor container (Android/iOS).
 */
export function isNativeMobilePlatform(): boolean {
  try {
    return typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/**
 * Determine if the app is running specifically on the Capacitor Android platform.
 */
export function isNativeAndroid(): boolean {
  try {
    return typeof Capacitor !== 'undefined' && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

/**
 * Convert a binary Uint8Array (e.g. generated PDF-1.7 document) to a Base64 string
 * safely in chunks without exceeding maximum call stack size on mobile engines.
 */
export function uint8ArrayToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined' && typeof Buffer.from === 'function') {
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
  }
  const chunkSize = 0x8000;
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    let binaryChunk = '';
    for (let j = 0; j < slice.length; j++) {
      binaryChunk += String.fromCharCode(slice[j]);
    }
    chunks.push(binaryChunk);
  }
  return btoa(chunks.join(''));
}

/**
 * Convert a Base64 string back to a binary Uint8Array.
 */
export function base64ToUint8Array(base64: string): Uint8Array {
  const cleaned = base64.replace(/^data:[^;]+;base64,/, '');
  if (typeof Buffer !== 'undefined' && typeof Buffer.from === 'function') {
    const buf = Buffer.from(cleaned, 'base64');
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  const binary = atob(cleaned);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

/**
 * Configure Android Status Bar & System Navigation Bar colors to match the sacred teal/gold palette.
 */
export async function configureAndroidSystemBars(surface: AndroidThemeSurface = 'default'): Promise<{
  statusBarColor: string;
  navigationBarColor: string;
  style: 'DARK' | 'LIGHT';
  overlaysWebView: boolean;
}> {
  // Light background + dark icons; webview remains inset, not behind system text.
  const statusBarColor = surface === 'night' ? '#0F172A' : '#F6FBF9';
  const navigationBarColor = surface === 'night' ? '#0F172A' : '#FFFFFF';
  const style: 'DARK' | 'LIGHT' = surface === 'night' ? 'LIGHT' : 'DARK';

  // Sync <meta name="theme-color"> in DOM for WebView & PWA consistency
  if (typeof document !== 'undefined') {
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', statusBarColor);
    }
  }

  if (isNativeMobilePlatform()) {
    try {
      await StatusBar.setOverlaysWebView({ overlay: false });
      await StatusBar.setBackgroundColor({ color: statusBarColor });
      await StatusBar.setStyle({ style: surface === 'night' ? StatusBarStyle.Light : StatusBarStyle.Dark });
      await StatusBar.show();
    } catch {
      // Ignore if plugin is unavailable in current runtime
    }
  }

  return {
    statusBarColor,
    navigationBarColor,
    style,
    overlaysWebView: false
  };
}

/** Hide Android's status icons while the image-only startup view is visible. */
export async function hideAndroidStartupStatusBar(): Promise<void> {
  if (!isNativeMobilePlatform()) return;
  try {
    await StatusBar.hide();
  } catch {
    // Unsupported devices still show the splash image without crashing.
  }
}

/**
 * Hide the native Android launch splash screen smoothly once the React application
 * or PersonalizedSplashScreen is ready.
 */
export async function hideNativeSplashScreen(fadeOutDuration = 300): Promise<boolean> {
  if (isNativeMobilePlatform()) {
    try {
      await SplashScreen.hide({ fadeOutDuration });
      return true;
    } catch {
      return false;
    }
  }
  return true;
}

/**
 * Evaluate and execute deterministic Android hardware back-button routing.
 * Returns the action taken so both runtime listeners and automated tests can verify behavior.
 */
export function handleAndroidBackButtonAction(
  ctx: AndroidBackButtonContext,
  canGoBack = false
): 'closed-modal' | 'navigated-back' | 'navigated-home' | 'minimized-app' {
  // 1. Highest priority: close open modal (Auth Profile Modal or Audit Report Modal)
  if (ctx.isModalOpen) {
    ctx.closeModal();
    return 'closed-modal';
  }

  // Tool detail screens always return to the Tools directory, even when
  // Capacitor reports that WebView has no browser history entry.
  if (ctx.currentScreen.startsWith('tools-')) {
    ctx.navigateBack();
    return 'navigated-back';
  }

  // 2. Any non-home screen navigates back in history or returns to 'home'
  if (ctx.currentScreen !== 'home') {
    if (canGoBack) {
      ctx.navigateBack();
      return 'navigated-back';
    }
    ctx.navigateTo('home');
    return 'navigated-home';
  }

  // 4. At root 'home' screen with no modal open: minimize native Android app
  if (isNativeMobilePlatform()) {
    CapacitorApp.minimizeApp().catch(() => {});
  }
  return 'minimized-app';
}

/**
 * Register the hardware Android Back Button listener via @capacitor/app.
 * Returns an unregister cleanup function.
 */
export function registerAndroidBackButtonHandler(
  getContext: () => AndroidBackButtonContext
): () => void {
  activeBackContextGetter = getContext;
  let pluginListenerHandle: { remove: () => Promise<void> } | null = null;

  if (isNativeMobilePlatform()) {
    CapacitorApp.addListener('backButton', ({ canGoBack }) => {
      if (activeBackContextGetter) {
        handleAndroidBackButtonAction(activeBackContextGetter(), Boolean(canGoBack));
      }
    })
      .then(handle => {
        pluginListenerHandle = handle;
      })
      .catch(() => {});
  }

  return () => {
    if (activeBackContextGetter === getContext) {
      activeBackContextGetter = null;
    }
    if (pluginListenerHandle) {
      pluginListenerHandle.remove().catch(() => {});
    }
  };
}

/**
 * Simulate an Android hardware Back button press using the currently registered context.
 */
export function simulateAndroidBackButtonPress(canGoBack = false): string {
  if (!activeBackContextGetter) return 'no-handler';
  return handleAndroidBackButtonAction(activeBackContextGetter(), canGoBack);
}

/** Strict allowlist: never restore arbitrary keys or transient signed sessions. */
export function isCriticalNativeBackupKey(key: string): boolean {
  return isAdditionalDurableBackupKey(key) ||
    key.startsWith(STORAGE_KEY_AUDIT_REGISTRY.scopedSavedKundlisPrefix) ||
    key.startsWith(STORAGE_KEY_AUDIT_REGISTRY.userProfilePrefix) ||
    key.startsWith(STORAGE_KEY_AUDIT_REGISTRY.userCredentialPrefix) ||
    key.startsWith(STORAGE_KEY_AUDIT_REGISTRY.scopedPostersPrefix) ||
    key === STORAGE_KEY_AUDIT_REGISTRY.legacySavedKundlis ||
    key === STORAGE_KEY_AUDIT_REGISTRY.registeredUsersIndex ||
    key === STORAGE_KEY_AUDIT_REGISTRY.activeLocation ||
    key === STORAGE_KEY_AUDIT_REGISTRY.officialBrandLogo;
}

// Pause, visibilitychange and explicit Kundli saves may race. Serialize native
// writes so an older manifest cannot overwrite the one from the latest save.
let nativePreferencesSyncQueue: Promise<void> = Promise.resolve();

/** Back up durable user records to Preferences without mutating WebView data. */
export function syncCriticalStorageToNativePreferences(options: { throwOnFailure?: boolean } = {}): Promise<number> {
  const operation=nativePreferencesSyncQueue.then(()=>performCriticalStorageSync(options));
  nativePreferencesSyncQueue=operation.then(()=>undefined,()=>undefined);
  return operation;
}

async function performCriticalStorageSync(options: { throwOnFailure?: boolean } = {}): Promise<number> {
  if (typeof globalThis === 'undefined' || !globalThis.localStorage) return 0;
  let syncedCount = 0;

  try {
    const storage = globalThis.localStorage;
    const keysToSync: string[] = [];

    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (!k) continue;
      if (isCriticalNativeBackupKey(k)) {
        keysToSync.push(k);
      }
    }

    if (isNativeMobilePlatform()) {
      for (const key of keysToSync) {
        const val = storage.getItem(key);
        if (val !== null) {
          await Preferences.set({ key, value: val });
          syncedCount++;
        }
      }
      await Preferences.set({
        key: 'jyotish_native_synced_keys_manifest',
        value: JSON.stringify(keysToSync)
      });
    } else {
      syncedCount = keysToSync.length;
    }
  } catch (error) {
    // Optional strict mode lets an explicit restore warn if native backup failed.
    if (options.throwOnFailure) throw error;
  }

  lifecycleSnapshot.syncedPreferenceKeys = syncedCount;
  return syncedCount;
}

/**
 * Restore critical offline keys from @capacitor/preferences into localStorage if missing on cold start/resume.
 */
export async function restoreCriticalStorageFromNativePreferences(options: { throwOnFailure?: boolean } = {}): Promise<number> {
  if (!isNativeMobilePlatform() || typeof globalThis === 'undefined' || !globalThis.localStorage) {
    return 0;
  }

  let restored = 0;
  try {
    const manifest = await Preferences.get({ key: 'jyotish_native_synced_keys_manifest' });
    if (!manifest.value) return 0;
    const parsed: unknown = JSON.parse(manifest.value);
    if (!Array.isArray(parsed)) return 0;
    const keys = parsed.filter((key): key is string =>
      typeof key === 'string' && isCriticalNativeBackupKey(key)).slice(0, 5000);
    for (const key of keys) {
      if (globalThis.localStorage.getItem(key) === null) {
        const entry = await Preferences.get({ key });
        if (entry.value !== null) {
          globalThis.localStorage.setItem(key, entry.value);
          restored++;
        }
      }
    }
  } catch (error) {
    // Normal resume can continue on errors; cold startup must NOT initialize
    // a blank user profile and overwrite a backup that could not be read.
    if (options.throwOnFailure) throw error;
  }
  return restored;
}

/**
 * Register Android Lifecycle listeners (pause, resume, appStateChange, visibilitychange).
 */
export function registerAndroidLifecycleHandlers(
  callbacks: AndroidLifecycleCallbacks = {}
): () => void {
  const handlePause = () => {
    lifecycleSnapshot.isAppActive = false;
    lifecycleSnapshot.pauseCount += 1;
    lifecycleSnapshot.lastPausedAt = new Date().toISOString();
    syncCriticalStorageToNativePreferences().catch(() => {});
    callbacks.onPause?.();
    callbacks.onAppStateChange?.(false);
  };

  const handleResume = () => {
    lifecycleSnapshot.isAppActive = true;
    lifecycleSnapshot.resumeCount += 1;
    lifecycleSnapshot.lastResumedAt = new Date().toISOString();
    restoreCriticalStorageFromNativePreferences()
      .then(() => {
        callbacks.onResume?.();
        callbacks.onAppStateChange?.(true);
      })
      .catch(() => {
        callbacks.onResume?.();
        callbacks.onAppStateChange?.(true);
      });
  };

  const handles: Array<{ remove: () => Promise<void> }> = [];

  if (isNativeMobilePlatform()) {
    CapacitorApp.addListener('pause', handlePause)
      .then(h => handles.push(h))
      .catch(() => {});
    CapacitorApp.addListener('resume', handleResume)
      .then(h => handles.push(h))
      .catch(() => {});
  }

  const onVisibilityChange = () => {
    if (typeof document !== 'undefined') {
      if (document.visibilityState === 'hidden') {
        handlePause();
      } else if (document.visibilityState === 'visible') {
        handleResume();
      }
    }
  };

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  return () => {
    for (const h of handles) {
      h.remove().catch(() => {});
    }
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
  };
}

/**
 * Trigger a lifecycle state transition programmatically (useful for deterministic lifecycle tests).
 */
export async function triggerAndroidLifecycleTransition(state: 'pause' | 'resume'): Promise<AndroidLifecycleStateSnapshot> {
  if (state === 'pause') {
    lifecycleSnapshot.isAppActive = false;
    lifecycleSnapshot.pauseCount += 1;
    lifecycleSnapshot.lastPausedAt = new Date().toISOString();
    await syncCriticalStorageToNativePreferences();
  } else {
    lifecycleSnapshot.isAppActive = true;
    lifecycleSnapshot.resumeCount += 1;
    lifecycleSnapshot.lastResumedAt = new Date().toISOString();
    await restoreCriticalStorageFromNativePreferences();
  }
  return { ...lifecycleSnapshot };
}

export function getAndroidLifecycleSnapshot(): AndroidLifecycleStateSnapshot {
  return { ...lifecycleSnapshot };
}

/**
 * Initialize Android soft-keyboard handling (@capacitor/keyboard + focused input auto-scroll)
 * so text inputs in Kundli forms, City search, and Auth modal are never covered.
 */
export function initializeAndroidKeyboardHandling(): () => void {
  const handles: Array<{ remove: () => Promise<void> }> = [];

  if (isNativeMobilePlatform()) {
    Keyboard.setResizeMode({ mode: KeyboardResize.Body }).catch(() => {});
    Keyboard.setStyle({ style: KeyboardStyle.Light }).catch(() => {});
    Keyboard.setScroll({ isDisabled: false }).catch(() => {});

    Keyboard.addListener('keyboardWillShow', info => {
      if (typeof document !== 'undefined') {
        document.body.dataset.keyboardVisible = 'true';
        document.documentElement.style.setProperty('--keyboard-inset-height', `${info.keyboardHeight}px`);
      }
    })
      .then(h => handles.push(h))
      .catch(() => {});

    Keyboard.addListener('keyboardDidHide', () => {
      if (typeof document !== 'undefined') {
        document.body.dataset.keyboardVisible = 'false';
        document.documentElement.style.setProperty('--keyboard-inset-height', '0px');
      }
    })
      .then(h => handles.push(h))
      .catch(() => {});
  }

  // Universal focus-in scroll helper for Android WebView and Mobile Web
  const handleFocusIn = (e: Event) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const tag = target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      setTimeout(() => {
        try {
          if (typeof target.scrollIntoView === 'function') {
            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        } catch {
          // Ignore scrollIntoView errors
        }
      }, 180);
    }
  };

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('focusin', handleFocusIn, { passive: true });
  }

  return () => {
    for (const h of handles) {
      h.remove().catch(() => {});
    }
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('focusin', handleFocusIn);
    }
  };
}

/**
 * Sanitize a filename for safe storage on Android EXT4/F2FS filesystems and FileProvider URIs.
 */
export function sanitizeAndroidFilename(rawFilename: string, defaultExtension = '.pdf'): string {
  const trimmed = (rawFilename || 'Vedic_Kundli_Report').trim();
  const safe = trimmed
    .replace(/[\\/:*?"<>|\x00-\x1F]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_');
  if (defaultExtension && !safe.toLowerCase().endsWith(defaultExtension.toLowerCase())) {
    return `${safe}${defaultExtension}`;
  }
  return safe;
}

/**
 * Save a generated PDF binary (Uint8Array) to Android Filesystem (Directory.Documents & Directory.Cache)
 * with full fallback for Web browsers and headless test environments.
 */
export async function savePdfToAndroidStorage(
  bytes: Uint8Array,
  rawFilename: string
): Promise<AndroidFileSaveResult> {
  const filename = sanitizeAndroidFilename(rawFilename, '.pdf');
  const base64Data = uint8ArrayToBase64(bytes);

  // Store in memory fallback map for deterministic inspection in headless environments
  memoryFileStore.set(filename, {
    base64: base64Data,
    byteLength: bytes.byteLength,
    updatedAt: new Date().toISOString()
  });

  if (isNativeMobilePlatform()) {
    const relativePath = `${ANDROID_DOCUMENTS_SUBFOLDER}/${filename}`;
    try {
      await Filesystem.writeFile({
        path: relativePath,
        data: base64Data,
        directory: Directory.Documents,
        recursive: true
      });
      const uriResult = await Filesystem.getUri({
        path: relativePath,
        directory: Directory.Documents
      });
      return {
        saved: true,
        filename,
        uri: uriResult.uri,
        directory: 'Documents',
        byteLength: bytes.byteLength,
        isNative: true
      };
    } catch {
      // Fallback to Directory.Cache on restricted scoped storage devices
      const cacheWrite = await Filesystem.writeFile({
        path: filename,
        data: base64Data,
        directory: Directory.Cache,
        recursive: true
      });
      return {
        saved: true,
        filename,
        uri: cacheWrite.uri || `file:///cache/${filename}`,
        directory: 'Cache',
        byteLength: bytes.byteLength,
        isNative: true
      };
    }
  }

  return {
    saved: true,
    filename,
    uri: `file:///documents/${ANDROID_DOCUMENTS_SUBFOLDER}/${filename}`,
    directory: typeof window !== 'undefined' ? 'WebDownload' : 'MemoryFallback',
    byteLength: bytes.byteLength,
    isNative: false
  };
}

/**
 * Share a generated Vedic PDF document using the native Android Share Sheet (@capacitor/share)
 * backed by @capacitor/filesystem (Directory.Cache FileProvider URI), with Web Share / download fallback.
 */
export async function sharePdfOnAndroid(
  bytes: Uint8Array,
  rawFilename: string,
  title = 'वैदिक जन्मपत्रिका रिपोर्ट — ज्योतिषाचार्य गणेश बहुगुणा',
  text = 'ज्योतिषाचार्य गणेश बहुगुणा द्वारा निर्मित प्रामाणिक वैदिक जन्मपत्रिका एवं ज्योतिष रिपोर्ट।'
): Promise<AndroidShareResult> {
  const filename = sanitizeAndroidFilename(rawFilename, '.pdf');
  const savedRecord = await savePdfToAndroidStorage(bytes, filename);

  // 1. Native Android / iOS Capacitor Share Sheet
  if (isNativeMobilePlatform()) {
    try {
      const base64Data = uint8ArrayToBase64(bytes);
      await Filesystem.writeFile({
        path: filename,
        data: base64Data,
        directory: Directory.Cache,
        recursive: true
      });
      const cacheUri = await Filesystem.getUri({
        path: filename,
        directory: Directory.Cache
      });
      const canShareRes = await Share.canShare();
      if (canShareRes.value) {
        await Share.share({
          title,
          text,
          url: cacheUri.uri,
          dialogTitle: 'जन्मपत्रिका PDF साझा करें'
        });
        return {
          shared: true,
          method: 'capacitor-share',
          uri: cacheUri.uri,
          filename
        };
      }
    } catch {
      // User dismissed share sheet or share unavailable; file remains saved in Documents/Cache
    }
  }

  // 2. Web Share API Level 2 (File sharing on Android Chrome / Mobile Web)
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    typeof File !== 'undefined'
  ) {
    try {
      const pdfFile = new File([bytes as unknown as BlobPart], filename, { type: 'application/pdf' });
      if (navigator.canShare({ files: [pdfFile] })) {
        await navigator.share({
          title,
          text,
          files: [pdfFile]
        });
        return {
          shared: true,
          method: 'web-share',
          uri: savedRecord.uri,
          filename
        };
      }
    } catch {
      // Fallback to file download
    }
  }

  return {
    shared: true,
    method: 'file-download-fallback',
    uri: savedRecord.uri,
    filename
  };
}

/**
 * Save a JSON backup file (e.g. Saved Kundlis) to Android storage.
 */
export async function saveJsonBackupToAndroidStorage(
  rawFilename: string,
  jsonPayload: string
): Promise<AndroidFileSaveResult> {
  const filename = sanitizeAndroidFilename(rawFilename, '.json');
  const bytes = new TextEncoder().encode(jsonPayload);
  const base64Data = uint8ArrayToBase64(bytes);

  memoryFileStore.set(filename, {
    base64: base64Data,
    byteLength: bytes.byteLength,
    updatedAt: new Date().toISOString()
  });

  if (isNativeMobilePlatform()) {
    const relativePath = `${ANDROID_DOCUMENTS_SUBFOLDER}/backups/${filename}`;
    await Filesystem.writeFile({
      path: relativePath,
      data: jsonPayload,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
      recursive: true
    });
    const uriRes = await Filesystem.getUri({
      path: relativePath,
      directory: Directory.Documents
    });
    return {
      saved: true,
      filename,
      uri: uriRes.uri,
      directory: 'Documents',
      byteLength: bytes.byteLength,
      isNative: true
    };
  }

  return {
    saved: true,
    filename,
    uri: `file:///documents/${ANDROID_DOCUMENTS_SUBFOLDER}/backups/${filename}`,
    directory: 'MemoryFallback',
    byteLength: bytes.byteLength,
    isNative: false
  };
}

/** Save a portable ZIP backup in persistent Android Documents (never in evictable Cache). */
export async function saveZipBackupToAndroidStorage(
  bytes: Uint8Array,
  rawFilename: string
): Promise<AndroidFileSaveResult> {
  const filename = sanitizeAndroidFilename(rawFilename, '.zip');
  if (!bytes.byteLength) throw new Error('खाली ZIP बैकअप सहेजा नहीं जा सकता');
  const relativePath = `${ANDROID_DOCUMENTS_SUBFOLDER}/backups/${filename}`;
  if (isNativeMobilePlatform()) {
    await Filesystem.writeFile({
      path: relativePath,
      data: uint8ArrayToBase64(bytes),
      directory: Directory.Documents,
      recursive: true
    });
    const uriResult = await Filesystem.getUri({path: relativePath, directory: Directory.Documents});
    return {
      saved: true, filename, uri: uriResult.uri,
      directory: 'Documents', byteLength: bytes.byteLength, isNative: true
    };
  }
  memoryFileStore.set(filename, {
    base64: uint8ArrayToBase64(bytes), byteLength: bytes.byteLength,
    updatedAt: new Date().toISOString()
  });
  return {
    saved: true, filename,
    uri: `file:///documents/${relativePath}`,
    directory: typeof window !== 'undefined' ? 'WebDownload' : 'MemoryFallback',
    byteLength: bytes.byteLength, isNative: false
  };
}

/**
 * Read back a saved file from Android storage or memory fallback for verification.
 */
export async function readSavedAndroidFileBytes(filename: string): Promise<Uint8Array | null> {
  const isPortableBackup = filename.toLowerCase().endsWith('.zip');
  const cleanName = sanitizeAndroidFilename(
    filename,
    isPortableBackup ? '.zip' : filename.endsWith('.json') ? '.json' : '.pdf'
  );

  if (isNativeMobilePlatform()) {
    try {
      const res = await Filesystem.readFile({
        path: `${ANDROID_DOCUMENTS_SUBFOLDER}/${isPortableBackup ? 'backups/' : ''}${cleanName}`,
        directory: Directory.Documents
      });
      if (typeof res.data === 'string') {
        return base64ToUint8Array(res.data);
      }
    } catch {
      // Fallback to memory store
    }
  }

  const mem = memoryFileStore.get(cleanName);
  if (mem) {
    return base64ToUint8Array(mem.base64);
  }
  return null;
}

/**
 * Comprehensive Android Production Readiness Manifest for verification & diagnostics.
 */
export function getAndroidProductionReadinessManifest() {
  return {
    appId: ANDROID_APP_ID,
    appNameEn: ANDROID_APP_NAME_EN,
    appNameHi: ANDROID_APP_NAME_HI,
    officialLogoAssetPath: DEFAULT_OFFICIAL_LOGO_URL,
    fallbackLogoAssetPath: '/assets/official_logo.png',
    orientation: {
      defaultScreenOrientation: 'portrait',
      retainsStateOnConfigChanges: true,
      configChangesFlags: 'orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode|navigation'
    },
    statusBar: {
      defaultColor: '#0F766E',
      nightColor: '#0F172A',
      style: 'DARK',
      overlaysWebView: false
    },
    splashScreen: {
      backgroundColor: '#0F766E',
      launchShowDurationMs: 1200,
      scaleType: 'FIT_CENTER',
      usesOfficialLogo: true
    },
    keyboard: {
      windowSoftInputMode: 'adjustResize',
      resizeMode: 'body',
      autoScrollFocusedInput: true
    },
    permissions: {
      scopedStorageAndroid10Plus: true,
      legacyStorageMaxSdkVersion: 28,
      usesFileProviderForPdfSharing: true,
      optionalHardwareFeatures: [
        'android.hardware.sensor.compass',
        'android.hardware.sensor.accelerometer'
      ],
      dangerousRuntimePermissionsRequired: [] as string[]
    },
    offlineOperation: {
      requiresNetworkForCalculations: false,
      requiresNetworkForFontsOrStyles: false,
      requiresNetworkForPdfExport: false
    }
  };
}

/**
 * Share plain text content (such as Daily Panchang summary) via native Android Share sheet
 * or Web Share API, falling back gracefully to clipboard copy.
 */
export async function shareNativeText(title: string, text: string): Promise<boolean> {
  if (isNativeMobilePlatform()) {
    try {
      await Share.share({
        title,
        text,
        dialogTitle: title
      });
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text });
      return true;
    } catch {
      // Fallback below
    }
  }
  return false;
}

