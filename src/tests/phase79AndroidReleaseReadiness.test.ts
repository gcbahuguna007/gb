import {describe, it} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {auditAndroidRelease} from '../../scripts/verify-android-release.mjs';

describe('Phase 79 — Android update, offline payload and release guardrails', () => {
  it('all static gates pass with the actual built Android asset directory', async () => {
    const result = await auditAndroidRelease(process.cwd());
    const failed = result.checks.filter(c => !c.ok);
    assert.deepEqual(failed, [], failed.map(c => `${c.name}: ${c.details}`).join('\n'));
    assert.equal(result.appId, 'in.jyotishacharyaganeshbahuguna.app');
    assert.ok(result.versionCode >= 11, 'Android upgrades must not reuse an older version code');
    assert.match(result.versionName, /^\d+\.\d+\.\d+$/);
    assert.ok(result.assetBytes < 80 * 1024 * 1024, 'offline payload budget: 80 MiB');
  });

  it('native app retains data and does not set a remote runtime URL', () => {
    const config = fs.readFileSync(path.resolve('capacitor.config.ts'), 'utf8');
    const nativeRecovery = fs.readFileSync(path.resolve('android/app/src/main/assets/native-sw-recovery.js'), 'utf8');
    assert.doesNotMatch(config, /server:\s*\{[^}]*\burl\s*:/s);
    assert.doesNotMatch(nativeRecovery, /localStorage\.(?:clear|removeItem)|indexedDB\.deleteDatabase|deleteAllData/);
    assert.match(nativeRecovery, /jyotish-offline-/);
  });

  it('keeps the user in control of debug builds, signing and installation', () => {
    const script = fs.readFileSync(path.resolve('scripts/phase79-android-qa.ps1'), 'utf8');
    assert.match(script, /assembleDebug/);
    assert.match(script, /Generate Signed App Bundle \/ APK/);
    assert.doesNotMatch(script, /adb(?:\.exe)?\s+install|keytool\s+-genkey|pm\s+clear|uninstall/);
    const gradle = fs.readFileSync(path.resolve('android/app/build.gradle'), 'utf8');
    assert.match(gradle, /applicationId "in\.jyotishacharyaganeshbahuguna\.app"/);
    const versionCode = Number(gradle.match(/\bversionCode\s+(\d+)/)?.[1]);
    assert.ok(versionCode >= 11);
  });
});
