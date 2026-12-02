import {exportJsonFile} from '../engine/jsonFileExport.ts';
import React, { useState, useEffect, useMemo } from 'react';
import {
  Cloud,
  RefreshCw,
  LogOut,
  FileArchive,
  Download,
  FolderOpen,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Search,
  Eye,
  X
} from 'lucide-react';
import {
  exportEncryptedLocalBackup,
  inspectEncryptedLocalBackup,
  sanitizeLegacyBackupProfiles,
  planLocalBackupRestore,
  restoreLocalBackupAtomically
} from '../engine/backupStorageAdapter.ts';
import {
  isNativeMobilePlatform,
  saveZipBackupToAndroidStorage,
  syncCriticalStorageToNativePreferences
} from '../engine/capacitorBridge.ts';
import type { BackupRestoreMode } from '../engine/backupStorageAdapter.ts';
import { isValidBackupPassword, isLegacyBackupPin, createEncryptedBackup, type EncryptedBackup } from '../engine/secureBackupEngine.ts';
import { collectActiveOwnerKundliBackupEntries, getAuthorizedKundliRestoreKey } from '../engine/kundliStorageEngine.ts';
import { assertClientBackupRestoreScope, selectClientBackupRestoreEntries } from '../engine/clientBackupScope.ts';
import { getOfflineDiagnostics } from '../engine/offlineDiagnostics.ts';
import {
  getCloudSyncState,
  subscribeToCloudSyncState,
  signInWithGoogleCloud,
  signOutFromGoogleCloud,
  syncAllLocalDataToCloud,
  type CloudSyncState
} from '../engine/cloudSyncEngine.ts';
import {
  readZipArchive,
  extractZipEntryText,
  buildPortableAppBackupZip,
  inspectRestorableEntriesFromZip,
  type ParsedZipArchive,
  type ZipFileEntry
} from '../engine/zipArchiveEngine.ts';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Cloud Multi-Device Sync (Firestore) + Portable ZIP Reader/Manager + Local Encrypted Backup. */
export function BackupRestoreCenter({ onBack }: { onBack: () => void }) {
  const [password, setPassword] = useState('');
  const [envelope, setEnvelope] = useState<EncryptedBackup | null>(null);
  const [preview, setPreview] = useState<{
    createdAt: string;
    keys: string[];
    entries: Record<string, string>;
    sourceLabel?: string;
  } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [restoreMode, setRestoreMode] = useState<BackupRestoreMode>('merge');
  const [allowUnencryptedZip, setAllowUnencryptedZip] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [cloudState, setCloudState] = useState<CloudSyncState>(() => getCloudSyncState());

  // ZIP Archive Reader & Inspector State
  const [parsedZip, setParsedZip] = useState<ParsedZipArchive | null>(null);
  const [zipSearchQuery, setZipSearchQuery] = useState('');
  const [selectedZipEntry, setSelectedZipEntry] = useState<ZipFileEntry | null>(null);
  const [selectedZipEntryContent, setSelectedZipEntryContent] = useState<string>('');
  const [readingEntryBusy, setReadingEntryBusy] = useState(false);

  const diagnostics = getOfflineDiagnostics();
  const validPassword = isValidBackupPassword(password);
  const validRestorePassword = validPassword || isLegacyBackupPin(password);
  const restoreSafety = useMemo(() => {
    if (!preview) return {
      error: '', plan: null as ReturnType<typeof planLocalBackupRestore> | null,
      selection: null as ReturnType<typeof selectClientBackupRestoreEntries> | null,
      authorizedKey: ''
    };
    try {
      const authorizedKey = getAuthorizedKundliRestoreKey();
      const selection = selectClientBackupRestoreEntries(preview.entries, authorizedKey);
      assertClientBackupRestoreScope(selection.entries, authorizedKey);
      return {
        error: '', plan: planLocalBackupRestore(localStorage, selection.entries, restoreMode),
        selection, authorizedKey
      };
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : 'रिस्टोर में खाते का विरोध है।',
        plan: null, selection: null, authorizedKey: ''
      };
    }
  }, [preview, restoreMode]);
  const restorePlan = restoreSafety.plan;

  useEffect(() => {
    return subscribeToCloudSyncState(setCloudState);
  }, []);

  const filteredZipEntries = useMemo(() => {
    if (!parsedZip) return [];
    const nonDirs = parsedZip.entries.filter(e => !e.isDirectory);
    const q = zipSearchQuery.trim().toLowerCase();
    if (!q) return nonDirs.slice(0, 150);
    return nonDirs.filter(e => e.path.toLowerCase().includes(q)).slice(0, 150);
  }, [parsedZip, zipSearchQuery]);

  async function handleCloudSignIn() {
    setMessage('');
    try {
      await signInWithGoogleCloud();
      const afterLogin = getCloudSyncState();
      setMessage(afterLogin.conflictedKundliCount > 0
        ? `Google से संपर्क हुआ; ${afterLogin.conflictedKundliCount} रिकॉर्डों में मतभेद हैं, उन्हें स्वतः नहीं बदला गया।`
        : 'Google क्लाउड से संपर्क हुआ। रिकॉर्ड की सिंक-स्थिति नीचे देखें।');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'क्लाउड लॉगिन विफल');
    }
  }

  async function handleCloudSyncNow() {
    setMessage('');
    try {
      const res = await syncAllLocalDataToCloud();
      setMessage(res.conflictCount > 0
        ? `क्लाउड में ${res.totalCloudCount} कुंडलियाँ हैं; ${res.conflictCount} मतभेद सुरक्षित रखे गए हैं। दोनों प्रतियों का बैकअप लेकर समीक्षा करें।`
        : `क्लाउड संपर्क पूर्ण: ${res.totalCloudCount} कुंडलियाँ मिलीं; ${res.uploadedCount} स्थानीय रिकॉर्ड जाँचे गए।`);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'क्लाउड सिंक विफल');
    }
  }

  async function handleCloudSignOut() {
    await signOutFromGoogleCloud();
    setMessage('क्लाउड से लॉगआउट किया गया। स्थानीय डेटा सुरक्षित है।');
  }

  async function exportFile() {
    setBusy(true);
    setMessage('');
    try {
      const backup = await exportEncryptedLocalBackup(localStorage, password);
      await inspectEncryptedLocalBackup(backup, password);
      const result=await exportJsonFile(`jyotish-backup-${new Date().toISOString().slice(0, 10)}.json`,JSON.stringify(backup));
      setMessage(result==='ANDROID_SAVED' ? 'एन्क्रिप्टेड बैकअप Android के Documents में सुरक्षित हुआ।' :
        'एन्क्रिप्टेड बैकअप डाउनलोड शुरू किया गया। फ़ाइल सुरक्षित स्थान पर रखें।');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'बैकअप असफल');
    } finally {
      setBusy(false);
    }
  }

  async function exportCurrentClientBackup() {
    setBusy(true);
    setMessage('');
    try {
      if (!validPassword) throw new Error('ग्राहक डेटा का बैकअप केवल 12+ अक्षरों के सुरक्षित पासफ़्रेज़ से बनेगा।');
      const entries = collectActiveOwnerKundliBackupEntries();
      const backup = await createEncryptedBackup(entries, password);
      const inspected = await inspectEncryptedLocalBackup(backup, password);
      if (inspected.keys.length !== 1 || inspected.keys[0] !== Object.keys(entries)[0]) {
        throw new Error('ग्राहक बैकअप सत्यापन असफल।');
      }
      const fileName = `jyotish-client-kundlis-${new Date().toISOString().slice(0, 10)}.json`;
      const outcome = await exportJsonFile(fileName, JSON.stringify(backup));
      setMessage(outcome === 'ANDROID_SAVED'
        ? 'वर्तमान खाते की ग्राहक कुंडलियों का एन्क्रिप्टेड बैकअप Android Documents में सुरक्षित हुआ।'
        : 'वर्तमान खाते की ग्राहक कुंडलियों का एन्क्रिप्टेड बैकअप डाउनलोड शुरू हुआ। रिस्टोर के लिए यही पासफ़्रेज़ आवश्यक होगा।');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'ग्राहक बैकअप नहीं बन सका।');
    } finally {
      setBusy(false);
    }
  }

  async function exportPortableZip() {
    setBusy(true);
    setMessage('');
    try {
      if (!validPassword && !allowUnencryptedZip) {
        throw new Error('सुरक्षित ZIP के लिए कम से कम 12 अक्षरों का पासफ़्रेज़ भरें। खुली ZIP के लिए असुरक्षित विकल्प को स्पष्ट अनुमति दें।');
      }
      const { zipBytes, fileName, entryCount } = await buildPortableAppBackupZip(
        localStorage,
        validPassword ? password : undefined
      );
      const verifiedArchive = await readZipArchive(zipBytes, fileName);
      const restorable = await inspectRestorableEntriesFromZip(verifiedArchive, validPassword ? password : undefined);
      if (!restorable) throw new Error('बैकअप ZIP का रिस्टोर सत्यापन असफल');
      if (isNativeMobilePlatform()) {
        const saved = await saveZipBackupToAndroidStorage(zipBytes, fileName);
        if (!saved.saved || saved.directory !== 'Documents') {
          throw new Error('ZIP को Android Documents में सहेजने की पुष्टि नहीं मिली');
        }
      } else {
        const blob = new Blob([new Uint8Array(zipBytes)], { type: 'application/zip' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      }

      // Also load the generated ZIP into the reader so the user can immediately verify & inspect it
      setParsedZip(verifiedArchive);
      setMessage(
        `पोर्टेबल ZIP बैकअप (${fileName}, ${entryCount} फ़ाइलें, ${restorable.keys.length} डेटा प्रविष्टियाँ) सत्यापित ${isNativeMobilePlatform() ? 'और Android Documents/backups में सेव' : 'और डाउनलोड'} किया गया। ${validPassword ? 'कुंडली डेटा केवल एन्क्रिप्टेड रूप में है।' : 'चेतावनी: यह ZIP बिना एन्क्रिप्शन के है।'}`
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'ZIP निर्माण असफल');
    } finally {
      setBusy(false);
    }
  }

  async function loadFile(file?: File) {
    setEnvelope(null);
    setPreview(null);
    setConfirm(false);
    setParsedZip(null);
    setSelectedZipEntry(null);
    setSelectedZipEntryContent('');
    setMessage('');
    if (!file) return;

    setBusy(true);
    try {
      if (file.size > 120_000_000) throw new Error('फ़ाइल बहुत बड़ी है (अधिकतम 120 MB)');

      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      const isZipSignature =
        bytes.length >= 4 &&
        bytes[0] === 0x50 &&
        bytes[1] === 0x4b &&
        (bytes[2] === 0x03 || bytes[2] === 0x05);
      const isZipFile =
        isZipSignature ||
        file.name.toLowerCase().endsWith('.zip') ||
        file.type === 'application/zip';

      if (isZipFile) {
        const archive = await readZipArchive(bytes, file.name);
        setParsedZip(archive);

        // Automatically check if it contains restorable backup data
        const restorable = await inspectRestorableEntriesFromZip(
          archive,
          validRestorePassword ? password : undefined
        );
        if (restorable && restorable.keys.length > 0) {
          setPreview({
            createdAt: restorable.createdAt,
            keys: restorable.keys,
            entries: restorable.entries,
            sourceLabel: restorable.sourceFileUsed
          });
          setMessage(
            `ZIP फ़ाइल (${archive.fileName}) सफलतापूर्वक पढ़ी गई: कुल ${archive.fileCount} फ़ाइलें और ${restorable.keys.length} रिस्टोर योग्य प्रविष्टियाँ मिलीं।`
          );
        } else {
          // Auto-preview the first README or manifest or package.json inside the ZIP
          const firstDoc =
            archive.entries.find(
              e =>
                !e.isDirectory &&
                (e.fileName.toLowerCase() === 'manifest.json' ||
                  e.fileName.toLowerCase() === 'package.json' ||
                  e.fileName.toLowerCase().startsWith('readme'))
            ) || archive.entries.find(e => !e.isDirectory && e.isTextReadable);

          if (firstDoc) {
            const text = await extractZipEntryText(archive.rawBytes, firstDoc);
            setSelectedZipEntry(firstDoc);
            setSelectedZipEntryContent(text.slice(0, 20000));
          }
          const needsPin = archive.entries.some(entry => entry.fileName === 'encrypted-backup.json');
          setMessage(needsPin
            ? `ZIP पढ़ी गई। एन्क्रिप्टेड डेटा देखने के लिए उसका पासफ़्रेज़ (पुराने बैकअप के लिए 4-अंकों का PIN) दर्ज करके “डिक्रिप्ट” दबाएँ।`
            : `ZIP फ़ाइल (${archive.fileName}) सफलतापूर्वक पढ़ी गई: ${archive.kindLabelHindi} (${archive.fileCount} फ़ाइलें)। नीचे फ़ाइल पर क्लिक करके पढ़ें।`);
        }
        return;
      }

      // Otherwise parse as JSON EncryptedBackup or Plain Backup
      const decoder = new TextDecoder('utf-8', { fatal: false });
      const text = decoder.decode(bytes);
      const parsed: unknown = JSON.parse(text);

      if (
        parsed &&
        typeof parsed === 'object' &&
        'format' in parsed &&
        (parsed as { format?: string }).format === 'jyotish-aes-gcm'
      ) {
        setEnvelope(parsed as EncryptedBackup);
        setMessage('एन्क्रिप्टेड बैकअप फ़ाइल चुनी गई। पासफ़्रेज़ दर्ज करके पूर्वावलोकन देखें; पुराने बैकअप का 4-अंकों का PIN भी स्वीकार है।');
      } else if (
        parsed &&
        typeof parsed === 'object' &&
        'entries' in parsed &&
        typeof (parsed as { entries?: unknown }).entries === 'object'
      ) {
        const rawEntries = sanitizeLegacyBackupProfiles(
          (parsed as { createdAt?: string; entries: Record<string, string> }).entries
        );
        setPreview({
          createdAt: String((parsed as { createdAt?: string }).createdAt || new Date().toISOString()),
          keys: Object.keys(rawEntries),
          entries: rawEntries,
          sourceLabel: file.name
        });
        setMessage(`JSON बैकअप फ़ाइल (${file.name}) सफलतापूर्वक पढ़ी गई।`);
      } else {
        throw new Error('यह समर्थित एन्क्रिप्टेड बैकअप या ZIP फ़ाइल नहीं है');
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'फ़ाइल पढ़ी नहीं जा सकी');
    } finally {
      setBusy(false);
    }
  }

  async function handleReadZipEntry(entry: ZipFileEntry) {
    if (!parsedZip) return;
    setSelectedZipEntry(entry);
    if (!entry.isTextReadable) {
      setSelectedZipEntryContent(
        `[बाइनरी फ़ाइल: ${entry.path} • आकार: ${formatBytes(entry.uncompressedSize)} • CRC32: 0x${entry.crc32
          .toString(16)
          .toUpperCase()}]`
      );
      return;
    }
    setReadingEntryBusy(true);
    try {
      const text = await extractZipEntryText(parsedZip.rawBytes, entry);
      setSelectedZipEntryContent(
        text.length > 50000
          ? `${text.slice(0, 50000)}\n\n... [फ़ाइल बड़ी होने के कारण प्रथम 50,000 अक्षर प्रदर्शित किए गए हैं]`
          : text
      );
    } catch (e) {
      setSelectedZipEntryContent(
        `फ़ाइल पढ़ने में त्रुटि: ${e instanceof Error ? e.message : String(e)}`
      );
    } finally {
      setReadingEntryBusy(false);
    }
  }

  async function inspect() {
    setBusy(true);
    setMessage('');
    setPreview(null);
    setConfirm(false);
    try {
      if (envelope) {
        setPreview(await inspectEncryptedLocalBackup(envelope, password));
      } else if (parsedZip) {
        const restorable = await inspectRestorableEntriesFromZip(parsedZip, password);
        if (!restorable) throw new Error('इस ZIP में डिक्रिप्ट करने योग्य बैकअप डेटा नहीं मिला');
        setPreview({
          createdAt: restorable.createdAt,
          keys: restorable.keys,
          entries: restorable.entries,
          sourceLabel: restorable.sourceFileUsed
        });
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'पासवर्ड या बैकअप अमान्य है');
    } finally {
      setBusy(false);
    }
  }

  async function restore() {
    if (!preview || !confirm || !restorePlan) return;
    setBusy(true);
    setMessage('');
    try {
      // Recheck at commit time; another account may have signed in since preview.
      const authorizedKey = getAuthorizedKundliRestoreKey();
      if (authorizedKey !== restoreSafety.authorizedKey) {
        throw new Error('खाता बदल गया है। नए खाते में रिस्टोर से पहले बैकअप का पुनः पूर्वावलोकन और पुष्टि करें।');
      }
      const selection = selectClientBackupRestoreEntries(preview.entries, authorizedKey);
      assertClientBackupRestoreScope(selection.entries, authorizedKey);
      const actualPlan = planLocalBackupRestore(localStorage, selection.entries, restoreMode);
      const count = restoreLocalBackupAtomically(localStorage, selection.entries, restoreMode);
      let nativeBackupStatus = '';
      try {
        await syncCriticalStorageToNativePreferences({throwOnFailure: true});
      } catch {
        nativeBackupStatus = ' ध्यान दें: Android की अतिरिक्त सुरक्षित प्रति अपडेट नहीं हो सकी; कृपया डाउनलोड किया हुआ बैकअप संभालकर रखें।';
      }
      setMessage(
        `${count} संग्रह प्रविष्टियाँ सुरक्षित रूप से पुनर्स्थापित/विलय की गईं। ${actualPlan.addedKundlis} नई कुंडलियाँ; ${actualPlan.excludedDeletedKundlis} पहले हटाई गई कुंडलियाँ वापस नहीं लाई गईं; ${actualPlan.addedVastuSurveys} नए वास्तु सर्वेक्षण जोड़े गए; ${actualPlan.preservedKeys} मौजूदा प्रविष्टियाँ सुरक्षित रहीं। ${selection.excludedOtherAccountKeys} दूसरे खाते की प्रविष्टियाँ इस लॉगिन में नहीं बदली गईं। बदलाव देखने के लिए एप्लीकेशन पुनः खोलें।${nativeBackupStatus}`
      );
      setPreview(null);
      setConfirm(false);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'रिस्टोर असफल');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="max-w-3xl mx-auto space-y-5 pb-12" aria-label="सुरक्षित बैकअप एवं रिस्टोर">
      <header className="flex gap-3 items-center justify-between flex-wrap">
        <div className="flex gap-3 items-center">
          
          <div>
            <h1 className="text-xl font-bold text-teal-950">
              सुरक्षित बैकअप, रिस्टोर एवं ZIP फ़ाइल प्रबंधक
            </h1>
            
          </div>
        </div>
      </header>

      {/* Cloud Multi-Device Sync Card */}
      <div
        data-testid="backup-cloud-sync-card"
        className="rounded-2xl border border-teal-700/25 bg-gradient-to-br from-emerald-50/90 to-teal-50/50 p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Cloud className="w-5 h-5 text-teal-800" />
            <h2 className="font-bold text-base text-teal-950">
              क्लाउड लॉगिन एवं मल्टी-डिवाइस सिंक (Firebase Cloud)
            </h2>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${
              cloudState.isConnected
                ? 'bg-teal-800 text-white'
                : 'bg-amber-100 text-amber-900 border border-amber-300'
            }`}
          >
            {cloudState.isConnected ? 'क्लाउड से जुड़ा हुआ' : 'लोकल मोड'}
          </span>
        </div>
        <p className="text-xs text-slate-700">
          {cloudState.isConnected
            ? `सक्रिय Google खाता: ${cloudState.email || 'सत्यापित'} • क्लाउड में सुरक्षित कुण्डलियाँ: ${
                cloudState.syncedKundliCount
              }${cloudState.lastSyncedAt ? ` • अंतिम सिंक: ${cloudState.lastSyncedAt}` : ''}`
            : 'Google खाते से लॉगिन करके अपनी सभी सहेजी गई कुण्डलियाँ, ब्रांडिंग प्रोफ़ाइल और कस्टमाइजेशन सेटिंग्स को सभी डिवाइस (मोबाइल, टैबलेट, कंप्यूटर) पर रीयल-टाइम सिंक करें।'}
        </p>
        {cloudState.conflictedKundliCount > 0 && (
          <p role="alert" data-testid="cloud-kundli-conflict-warning" className="text-xs text-red-800 bg-red-50 border border-red-300 rounded-lg p-2">
            {cloudState.conflictedKundliCount} कुंडली रिकॉर्ड दो डिवाइसों में अलग हैं। कोई प्रति चुपचाप बदली नहीं गई। दोनों डिवाइसों का अलग एन्क्रिप्टेड बैकअप लेकर रिकॉर्ड की जाँच करें।
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {!cloudState.isConnected ? (
            <button
              type="button"
              data-testid="backup-cloud-login-btn"
              disabled={cloudState.isSyncing}
              onClick={() => void handleCloudSignIn()}
              className="flex items-center gap-2 rounded-xl bg-teal-800 hover:bg-teal-900 text-white px-4 py-2.5 text-xs font-bold disabled:opacity-50"
            >
              <Cloud className="w-4 h-4" />
              <span>
                {cloudState.isSyncing ? 'कनेक्ट हो रहा है...' : 'Google से क्लाउड लॉगिन व सिंक करें'}
              </span>
            </button>
          ) : (
            <>
              <button
                type="button"
                data-testid="backup-cloud-sync-btn"
                disabled={cloudState.isSyncing}
                onClick={() => void handleCloudSyncNow()}
                className="flex items-center gap-1.5 rounded-xl bg-teal-800 hover:bg-teal-900 text-white px-3.5 py-2 text-xs font-bold disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${cloudState.isSyncing ? 'animate-spin' : ''}`} />
                <span>{cloudState.isSyncing ? 'सिंक हो रहा है...' : 'अभी क्लाउड सिंक करें'}</span>
              </button>
              <button
                type="button"
                data-testid="backup-cloud-logout-btn"
                disabled={cloudState.isSyncing}
                onClick={() => void handleCloudSignOut()}
                className="flex items-center gap-1.5 rounded-xl border border-red-300 bg-white hover:bg-red-50 text-red-700 px-3.5 py-2 text-xs font-bold disabled:opacity-50"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>क्लाउड लॉगआउट</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Backup Creation Card (Encrypted JSON + Standard Portable ZIP) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs">
        <div className="flex items-center gap-2">
          <FileArchive className="w-5 h-5 text-teal-800" />
          <h2 className="font-bold text-base text-teal-950">
            1. पोर्टेबल ZIP एवं एन्क्रिप्टेड बैकअप डाउनलोड करें
          </h2>
        </div>
        <p className="text-xs text-slate-600">कुंडली, प्रोफ़ाइल और सेटिंग्स का बैकअप। लॉगिन पासवर्ड शामिल नहीं है।</p>
        <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 p-2 rounded-lg">
          नया बैकअप कम से कम 12 अक्षरों के पासफ़्रेज़ और मजबूत एन्क्रिप्शन से सुरक्षित होगा। पासफ़्रेज़ याद रखें; खो जाने पर डेटा डिक्रिप्ट नहीं होगा। पुराने 4-अंकों वाले बैकअप केवल रिस्टोर के लिए समर्थित हैं।
        </p>
        <div className="flex items-center gap-2">
          <label className="text-sm font-semibold shrink-0">बैकअप पासफ़्रेज़:</label>
          <input
            aria-label="बैकअप पासवर्ड"
            data-testid="backup-password-input"
            className="flex-1 min-w-0 rounded-lg border p-2 text-sm font-mono tracking-widest"
            type="password"
            inputMode="text"
            maxLength={128}
            placeholder="नया: 12+ अक्षर; पुराना रिस्टोर: 4-अंकों का PIN"
            autoComplete="new-password"
            value={password}
            onChange={e => {
              setPassword(e.target.value);
              setPreview(null);
              setConfirm(false);
            }}
          />
        </div>
        <label className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50 p-2 rounded-lg">
          <input
            type="checkbox"
            checked={allowUnencryptedZip}
            onChange={e => setAllowUnencryptedZip(e.target.checked)}
            className="mt-0.5"
            data-testid="backup-allow-plain-zip-checkbox"
          />
          बिना पासफ़्रेज़ खुली ZIP बनाने की अनुमति (असुरक्षित, निजी कुंडलियाँ पढ़ी जा सकेंगी)। पुराने पोर्टेबल बैकअप का विकल्प सुरक्षित रखा गया है।
        </label>
        <div className="rounded-xl border border-teal-200 bg-teal-50 p-3 space-y-2">
          <strong className="block text-sm text-teal-950">केवल वर्तमान खाते की ग्राहक कुंडलियों का बैकअप</strong>
          <p className="text-xs text-teal-900">जन्म विवरण और ग्राहक नोट्स एन्क्रिप्ट होंगे। दूसरे खातों का डेटा, पासवर्ड या अन्य एप्लिकेशन सेटिंग्स इसमें नहीं होंगी। इसी पृष्ठ के JSON रिस्टोर से वापस ला सकते हैं; पहले पूर्वावलोकन जाँचें।</p>
          <button type="button" data-testid="client-only-encrypted-backup-btn"
            disabled={busy || !validPassword}
            onClick={() => void exportCurrentClientBackup()}
            className="rounded-xl bg-teal-800 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
            केवल ग्राहक कुंडलियों का एन्क्रिप्टेड बैकअप (.json)
          </button>
        </div>
        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            data-testid="backup-zip-export-btn"
            disabled={busy || (!validPassword && !allowUnencryptedZip)}
            onClick={() => void exportPortableZip()}
            className="flex items-center gap-2 rounded-xl bg-teal-800 hover:bg-teal-900 text-white px-4 py-2.5 text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{validPassword ? 'एन्क्रिप्टेड ZIP बैकअप डाउनलोड करें (.zip)' : 'पोर्टेबल ZIP बैकअप डाउनलोड करें (.zip)'}</span>
          </button>
          <button
            type="button"
            data-testid="backup-export-btn"
            disabled={busy || !validPassword}
            onClick={() => void exportFile()}
            className="rounded-xl border border-teal-800 bg-teal-50/70 hover:bg-teal-100 text-teal-950 px-4 py-2.5 text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            एन्क्रिप्टेड बैकअप डाउनलोड करें (.json)
          </button>
        </div>
      </div>

      {/* Universal ZIP & JSON Reader + Restore Section */}
      <div
        data-testid="zip-archive-reader-card"
        className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4 shadow-2xs"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <FolderOpen className="w-5 h-5 text-teal-800" />
            <h2 className="font-bold text-base text-teal-950">
              2. यूनिवर्सल ZIP फ़ाइल रीडर एवं बैकअप रिस्टोर
            </h2>
          </div>
          <span className="text-[11px] font-semibold text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-md">
            .ZIP एवं .JSON दोनों समर्थित
          </span>
        </div>

        <p className="text-xs text-slate-600">ZIP या JSON फ़ाइल चुनें।</p>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 cursor-pointer rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-300 px-4 py-2.5 text-xs font-bold text-teal-950">
            <FileArchive className="w-4 h-4 text-teal-800" />
            <span>ZIP या JSON फ़ाइल चुनें (Open File)</span>
            <input
              aria-label="बैकअप फ़ाइल चुनें"
              data-testid="zip-or-json-file-input"
              type="file"
              accept=".zip,.json,application/zip,application/x-zip-compressed,application/json"
              className="hidden"
              onChange={e => void loadFile(e.target.files?.[0])}
            />
          </label>

          <button
            type="button"
            data-testid="backup-inspect-btn"
            disabled={(!envelope && !parsedZip) || busy || (Boolean(envelope) && !validRestorePassword)}
            onClick={() => void inspect()}
            className="rounded-xl border border-slate-300 hover:bg-slate-50 px-3.5 py-2.5 text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            डिक्रिप्ट करके पूर्वावलोकन देखें
          </button>
        </div>

        {/* Parsed ZIP Archive Explorer & Reader */}
        {parsedZip && (
          <div
            data-testid="parsed-zip-summary"
            className="rounded-xl border border-teal-700/30 bg-slate-50/70 p-3.5 space-y-3"
          >
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm text-teal-950">{parsedZip.fileName}</span>
                  <span className="px-2 py-0.5 rounded bg-teal-800 text-white text-[11px] font-bold">
                    {parsedZip.kindLabelHindi}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    मानक PKZIP पठनीय
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  कुल फ़ाइलें: <b>{parsedZip.fileCount}</b> • फ़ोल्डर: <b>{parsedZip.directoryCount}</b> •
                  ZIP आकार: <b>{formatBytes(parsedZip.totalByteSize)}</b> • अनकम्प्रेस्ड आकार:{' '}
                  <b>{formatBytes(parsedZip.totalUncompressedBytes)}</b>
                </p>
              </div>
            </div>

            {parsedZip.warnings.length > 0 && (
              <div className="rounded-lg bg-amber-50 border border-amber-300 p-2.5 text-xs text-amber-900 space-y-1">
                {parsedZip.warnings.map((w, idx) => (
                  <div key={idx} className="flex items-start gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Search inside ZIP */}
            <div className="flex items-center gap-2 bg-white border rounded-lg px-2.5 py-1.5">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={zipSearchQuery}
                onChange={e => setZipSearchQuery(e.target.value)}
                placeholder="ZIP के अंदर फ़ाइल खोजें (उदा. manifest.json, App.tsx, kundli)..."
                className="w-full text-xs outline-none bg-transparent"
              />
              {zipSearchQuery && (
                <button
                  type="button"
                  onClick={() => setZipSearchQuery('')}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* File list inside ZIP */}
            <div className="max-h-52 overflow-y-auto divide-y divide-slate-200 rounded-lg border bg-white text-xs">
              {filteredZipEntries.map(entry => {
                const isSelected = selectedZipEntry?.path === entry.path;
                return (
                  <div
                    key={entry.path}
                    className={`flex items-center justify-between gap-2 px-3 py-2 ${
                      isSelected ? 'bg-teal-50/90 font-semibold' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-slate-800 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                        <span className="truncate">{entry.path}</span>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {formatBytes(entry.uncompressedSize)} •{' '}
                        {entry.compressionMethod === 0 ? 'STORE' : 'DEFLATE'} • {entry.lastModifiedIso}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleReadZipEntry(entry)}
                      className="shrink-0 inline-flex items-center gap-1 rounded-md border border-teal-700/30 bg-white hover:bg-teal-800 hover:text-white px-2.5 py-1 text-[11px] font-bold text-teal-900 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      <span>{entry.isTextReadable ? 'पढ़ें' : 'विवरण'}</span>
                    </button>
                  </div>
                );
              })}
              {filteredZipEntries.length === 0 && (
                <div className="p-3 text-center text-slate-500">कोई मिलान वाली फ़ाइल नहीं मिली।</div>
              )}
            </div>

            {/* Selected ZIP Entry Content Reader */}
            {selectedZipEntry && (
              <div className="rounded-lg border border-slate-300 bg-white overflow-hidden">
                <div className="flex items-center justify-between gap-2 bg-slate-100 px-3 py-1.5 border-b text-xs">
                  <span className="font-bold text-slate-800 truncate">
                    फ़ाइल सामग्री: {selectedZipEntry.path}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedZipEntry(null);
                      setSelectedZipEntryContent('');
                    }}
                    className="text-slate-500 hover:text-slate-900 font-bold"
                  >
                    बंद करें ✕
                  </button>
                </div>
                <pre className="p-3 text-[11px] font-mono text-slate-800 max-h-60 overflow-auto whitespace-pre-wrap break-words bg-slate-950/5">
                  {readingEntryBusy ? 'फ़ाइल पढ़ी जा रही है...' : selectedZipEntryContent}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* Restore Preview & Confirmation */}
        {preview && (
          <div className="space-y-3 rounded-xl border border-teal-700/40 bg-teal-50/30 p-3.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <p className="text-xs font-bold text-teal-950">
                बैकअप तिथि: {preview.createdAt}{' '}
                {preview.sourceLabel ? `• स्रोत: ${preview.sourceLabel}` : ''}
              </p>
              <span className="px-2 py-0.5 rounded bg-teal-800 text-white text-xs font-bold">
                प्रविष्टियाँ: {preview.keys.length}
              </span>
            </div>
            <ul className="max-h-36 overflow-y-auto text-xs bg-white border rounded-lg p-2 space-y-1">
              {preview.keys.map(k => (
                <li key={k} className="font-mono text-[11px] text-slate-700">
                  • {k}
                </li>
              ))}
            </ul>
            <p data-testid="backup-auth-profile-safety-notice" className="text-xs rounded-lg border border-amber-200 bg-amber-50 text-amber-950 p-2">
              सुरक्षा सूचना: पुराने बैकअप में मौजूद पंजीकृत खातों की लॉगिन प्रोफाइल आयात नहीं की जाएगी।
              केवल अनुमत कुंडली, सूत्र, सेटिंग्स एवं अन्य ऐप सामग्री पुनर्स्थापित होगी; खाते का लॉगिन अलग से करें।
            </p>
            {restoreSafety.selection && (
              <p data-testid="backup-multi-account-scope-preview" className="text-xs rounded-lg border border-teal-300 bg-teal-50 p-2">
                इस खाते के लिए चयनित प्रविष्टियाँ: {Object.keys(restoreSafety.selection.entries).length}।
                दूसरे खातों की {restoreSafety.selection.excludedOtherAccountKeys} प्रविष्टियाँ छोड़ी जाएँगी।
                पुराने बिना मालिक वाले रिकॉर्ड: {restoreSafety.selection.excludedLegacyKundliKeys} — उनका स्वतः आयात नहीं होगा।
                अन्य खाते की कुंडलियाँ पाने के लिए उसी मूल खाते में लॉगिन करके यही बैकअप फिर खोलें।
                साझा सेटिंग्स सभी खातों के लिए हो सकती हैं; बदलने से पहले पूर्वावलोकन जाँचें।
              </p>
            )}
            <fieldset className="space-y-2 text-xs rounded-lg border bg-white p-3" data-testid="backup-restore-policy">
              <legend className="font-bold text-teal-950 px-1">रिस्टोर करते समय पुराना डेटा कैसे रखें?</legend>
              <label className="flex items-start gap-2 cursor-pointer">
                <input type="radio" name="restore-mode" checked={restoreMode === 'merge'} onChange={() => {setRestoreMode('merge');setConfirm(false);}} />
                <span><b>सुरक्षित विलय (सुझावित):</b> नई कुंडलियाँ जोड़ें, समान ID वाली पुरानी कुंडलियाँ और अन्य मौजूदा सेटिंग्स न बदलें।</span>
              </label>
              <label className="flex items-start gap-2 cursor-pointer">
                <input type="radio" name="restore-mode" checked={restoreMode === 'replace'} onChange={() => {setRestoreMode('replace');setConfirm(false);}} />
                <span><b>पूर्ण प्रतिस्थापन:</b> बैकअप के समान नाम वाली मौजूदा प्रविष्टियाँ बदलें (पहले वर्तमान बैकअप लें)।</span>
              </label>
            </fieldset>
            {restorePlan ? (
              <p className="text-xs rounded-lg border border-teal-300 bg-teal-50 p-2" data-testid="backup-restore-diff">
                नई संग्रह कुंजियाँ: {restorePlan.newKeys} • अपडेट होने वाली कुंजियाँ: {restorePlan.changedKeys} • सुरक्षित मौजूदा कुंजियाँ: {restorePlan.preservedKeys} • नई कुंडलियाँ: {restorePlan.addedKundlis} • समान कुंडली-ID का अंतर: {restorePlan.conflictedKundlis} • नए वास्तु सर्वेक्षण: {restorePlan.addedVastuSurveys} • अलग मौजूदा सर्वेक्षण: {restorePlan.conflictedVastuSurveys}
              </p>
            ) : <p role="alert" data-testid="backup-owner-restore-guard" className="text-xs text-red-800">{restoreSafety.error || 'बैकअप सामग्री का सुरक्षित पूर्वावलोकन नहीं बन सका। रिस्टोर अवरुद्ध है।'}</p>}
            {restoreMode === 'replace' && <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-2">चेतावनी: मौजूदा कुंडली सूची या सेटिंग्स बदल सकती हैं। पहले वर्तमान डेटा का अलग बैकअप बना लें।</p>}
            <label className="flex gap-2 items-center text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={confirm}
                onChange={e => setConfirm(e.target.checked)}
              />
              मैंने बदलाव की समीक्षा कर ली है और रिस्टोर की अनुमति देता/देती हूँ।
            </label>
            <button
              type="button"
              disabled={!confirm || busy || !restorePlan}
              onClick={() => void restore()}
              className="rounded-lg bg-teal-800 hover:bg-teal-900 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
            >
              रिस्टोर की पुष्टि करें
            </button>
          </div>
        )}
      </div>

      {message && (
        <p role="status" className="rounded-xl bg-teal-50 border border-teal-300 text-teal-950 p-3 text-xs font-semibold">
          {message}
        </p>
      )}

      <details className="rounded-xl border bg-white p-3 text-xs">
        <summary className="cursor-pointer font-semibold text-slate-800">
          ऑफलाइन और सुरक्षा जाँच
        </summary>
        <ul className="mt-2 space-y-1 text-xs text-slate-600">
          {diagnostics.map(d => (
            <li key={d.name}>
              {d.ok ? '✓' : '⚠'} {d.name}: {d.detail}
            </li>
          ))}
          
        </ul>
      </details>
    </section>
  );
}
