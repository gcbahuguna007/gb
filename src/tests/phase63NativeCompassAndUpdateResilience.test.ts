import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const projectFile = (path: string) => readFileSync(path, 'utf8');

describe('Phase 63 — Android compass integration and non-blocking updates', () => {
  it('actually registers the named Capacitor sensor plugin in Android MainActivity', () => {
    const activity = projectFile('android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/MainActivity.java');
    const plugin = projectFile('android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/VastuCompassSensorPlugin.java');
    const bridge = projectFile('src/engine/capacitorBridge.ts');
    assert.match(activity, /registerPlugin\(VastuCompassSensorPlugin\.class\)/);
    assert.match(plugin, /@CapacitorPlugin\(name = "VastuCompassSensor"\)/);
    assert.match(bridge, /registerPlugin<VastuCompassSensorPluginInterface>\('VastuCompassSensor'\)/);
    for (const method of ['startWatching', 'stopWatching', 'getDeclination']) {
      assert.match(plugin, new RegExp(`public void ${method}\\(PluginCall call\\)`));
    }
  });

  it('provides magnetic-heading fusion, sane lifecycle and no invasive permissions', () => {
    const plugin = projectFile('android/app/src/main/java/in/jyotishacharyaganeshbahuguna/app/VastuCompassSensorPlugin.java');
    const manifest = projectFile('android/app/src/main/AndroidManifest.xml');
    for (const type of ['TYPE_ROTATION_VECTOR', 'TYPE_MAGNETIC_FIELD', 'TYPE_ACCELEROMETER']) {
      assert.ok(plugin.includes(type));
    }
    assert.match(plugin, /SensorManager\.getRotationMatrixFromVector/);
    assert.match(plugin, /SensorManager\.getRotationMatrix\(/);
    assert.match(plugin, /SensorManager\.getOrientation\(/);
    assert.match(plugin, /notifyListeners\("compassHeading", sample\)/);
    assert.match(plugin, /handleOnPause\(\)/);
    assert.match(plugin, /handleOnResume\(\)/);
    assert.match(plugin, /unregisterSensors\(\)/);
    assert.doesNotMatch(manifest, /android\.permission\.ACCESS_(FINE|COARSE)_LOCATION/);
    // Android gives accuracy classes, not an angular error in degrees.
    assert.match(plugin, /sample\.put\("accuracyDeg", JSONObject\.NULL\)/);
  });

  it('uses device geomagnetic declination when available and labels the offline estimate', () => {
    const bridge = projectFile('src/engine/capacitorBridge.ts');
    const view = projectFile('src/components/DishaYantraView.tsx');
    assert.match(bridge, /export async function getNativeGeomagneticDeclination/);
    assert.match(bridge, /VastuCompassSensorNative\.getDeclination/);
    assert.match(view, /getNativeGeomagneticDeclination\(activeCity\.latitude, activeCity\.longitude\)/);
    assert.match(view, /nativeDeclinationDeg \?\? estimatedDeclinationDeg/);
    assert.match(view, /अनुमानित /);
    assert.match(view, /दिक्पात: स्थान अनुपलब्ध/);
  });

  it('website update only reloads after controller change and handles activation failures', () => {
    const notice = projectFile('src/components/OfflineUpdateNotice.tsx');
    assert.match(notice, /if \(isPackagedApp\) return null/);
    assert.match(notice, /window\.setTimeout\(\(\) => \{/);
    assert.match(notice, /setUpdateFailed\(true\)/);
    assert.match(notice, /window\.location\.reload\(\)/);
    assert.match(notice, /removeEventListener\('controllerchange', onControllerChange\)/);
    assert.match(notice, /navigator\.serviceWorker\.register\('\/sw\.js'\)/);
    assert.match(notice, /बाद में/);
  });

  it('Android release version advances without changing its package identifier', () => {
    const gradle = projectFile('android/app/build.gradle');
    const config = projectFile('capacitor.config.ts');
    const version = gradle.match(/\bversionCode\s+(\d+)/);
    assert.ok(version);
    assert.ok(Number(version[1]) > 1);
    assert.match(gradle, /applicationId "in\.jyotishacharyaganeshbahuguna\.app"/);
    assert.match(config, /appId: 'in\.jyotishacharyaganeshbahuguna\.app'/);
  });
});
