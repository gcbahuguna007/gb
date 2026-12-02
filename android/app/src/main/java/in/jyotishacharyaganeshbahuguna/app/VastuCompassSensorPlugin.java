package in.jyotishacharyaganeshbahuguna.app;

import android.content.Context;
import android.hardware.GeomagneticField;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.SystemClock;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

/**
 * Native magnetic-north heading for the offline Vastu compass. Rotation-vector
 * data is preferred; accelerometer + magnetometer fusion is the fallback.
 * Sensor data stays on-device and no location permission is required.
 */
@CapacitorPlugin(name = "VastuCompassSensor")
public class VastuCompassSensorPlugin extends Plugin implements SensorEventListener {
    private SensorManager manager;
    private Sensor rotationVector;
    private Sensor magnetometer;
    private Sensor accelerometer;
    private boolean watchingRequested = false;
    private boolean registered = false;
    private boolean haveMagnetic = false;
    private boolean haveGravity = false;
    private final float[] magnetic = new float[3];
    private final float[] gravity = new float[3];
    private final float[] rotationMatrix = new float[9];
    private final float[] orientation = new float[3];
    private float fieldStrengthMicroTesla = Float.NaN;
    private long lastEmitElapsedMs = 0L;

    @Override
    public void load() {
        manager = (SensorManager) getContext().getSystemService(Context.SENSOR_SERVICE);
        if (manager != null) {
            rotationVector = manager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
            magnetometer = manager.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD);
            accelerometer = manager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        }
    }

    private boolean hasUsableSensors() {
        return rotationVector != null || (magnetometer != null && accelerometer != null);
    }

    @PluginMethod
    public void startWatching(PluginCall call) {
        getBridge().executeOnMainThread(() -> {
            watchingRequested = true;
            registerSensors();
            JSObject response = new JSObject();
            response.put("available", registered);
            response.put("hasRotationVector", rotationVector != null);
            response.put("hasMagnetometer", magnetometer != null);
            response.put("hasAccelerometer", accelerometer != null);
            call.resolve(response);
        });
    }

    @PluginMethod
    public void stopWatching(PluginCall call) {
        getBridge().executeOnMainThread(() -> {
            watchingRequested = false;
            unregisterSensors();
            JSObject response = new JSObject();
            response.put("stopped", true);
            call.resolve(response);
        });
    }

    @PluginMethod
    public void getDeclination(PluginCall call) {
        Double latitude = call.getDouble("latitude");
        Double longitude = call.getDouble("longitude");
        if (latitude == null || longitude == null || !Double.isFinite(latitude)
                || !Double.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
            call.reject("Valid latitude and longitude are required.");
            return;
        }
        GeomagneticField field = new GeomagneticField(latitude.floatValue(), longitude.floatValue(),
                0f, System.currentTimeMillis());
        JSObject response = new JSObject();
        response.put("declinationDeg", field.getDeclination());
        response.put("fieldStrengthMicroTesla", field.getFieldStrength() / 1000f);
        call.resolve(response);
    }

    private void registerSensors() {
        if (registered || !watchingRequested || manager == null || !hasUsableSensors()) return;
        haveGravity = false;
        haveMagnetic = false;
        lastEmitElapsedMs = 0L;
        // The rotation vector is a fused, earth-referenced heading. An
        // additional magnetic sensor is used only to flag interference.
        if (rotationVector != null) {
            registered = manager.registerListener(this, rotationVector, SensorManager.SENSOR_DELAY_UI);
            if (registered && magnetometer != null) {
                manager.registerListener(this, magnetometer, SensorManager.SENSOR_DELAY_UI);
            }
        } else {
            boolean magneticOk = manager.registerListener(this, magnetometer, SensorManager.SENSOR_DELAY_UI);
            boolean gravityOk = manager.registerListener(this, accelerometer, SensorManager.SENSOR_DELAY_UI);
            registered = magneticOk && gravityOk;
            if (!registered) manager.unregisterListener(this);
        }
    }

    private void unregisterSensors() {
        if (manager != null) manager.unregisterListener(this);
        registered = false;
        haveGravity = false;
        haveMagnetic = false;
    }

    @Override
    protected void handleOnPause() {
        unregisterSensors();
    }

    @Override
    protected void handleOnResume() {
        if (watchingRequested) registerSensors();
    }

    @Override
    protected void handleOnDestroy() {
        watchingRequested = false;
        unregisterSensors();
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (!registered || !watchingRequested) return;
        final int type = event.sensor.getType();
        if (type == Sensor.TYPE_MAGNETIC_FIELD) {
            System.arraycopy(event.values, 0, magnetic, 0, 3);
            haveMagnetic = true;
            fieldStrengthMicroTesla = (float) Math.sqrt(magnetic[0] * magnetic[0]
                    + magnetic[1] * magnetic[1] + magnetic[2] * magnetic[2]);
        } else if (type == Sensor.TYPE_ACCELEROMETER) {
            System.arraycopy(event.values, 0, gravity, 0, 3);
            haveGravity = true;
        }

        if (rotationVector != null) {
            if (type != Sensor.TYPE_ROTATION_VECTOR) return;
            SensorManager.getRotationMatrixFromVector(rotationMatrix, event.values);
        } else {
            if (!haveGravity || !haveMagnetic
                    || !SensorManager.getRotationMatrix(rotationMatrix, null, gravity, magnetic)) return;
        }

        long now = SystemClock.elapsedRealtime();
        if (now - lastEmitElapsedMs < 80L) return; // Max ~12 updates per second.
        lastEmitElapsedMs = now;
        SensorManager.getOrientation(rotationMatrix, orientation);
        float azimuth = (float) Math.toDegrees(orientation[0]);
        if (!Float.isFinite(azimuth)) return;

        JSObject sample = new JSObject();
        sample.put("headingDeg", (azimuth % 360f + 360f) % 360f);
        sample.put("isAbsolute", true); // Earth-referenced *magnetic*, not true north.
        // SensorManager status categories are not degree measurements.
        sample.put("accuracyDeg", JSONObject.NULL);
        if (Float.isFinite(fieldStrengthMicroTesla)) {
            sample.put("fieldStrengthMicroTesla", fieldStrengthMicroTesla);
            sample.put("hasMagneticInterference", fieldStrengthMicroTesla < 20f
                    || fieldStrengthMicroTesla > 70f);
        }
        notifyListeners("compassHeading", sample);
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
        // Android reports ordinal categories, not trustworthy angular degrees.
    }
}
