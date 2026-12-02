import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  X,
  Compass,
  ZoomIn,
  ZoomOut,
  CheckCircle2,
  MapPin,
  RotateCcw,
  Hand,
  Radio,
  Sparkles,
  HousePlus
} from 'lucide-react';
import { getActiveAppLocation, subscribeToDefaultLocation } from '../engine/timezoneEngine';
import { VastuHouseSurveyView } from './VastuHouseSurveyView.tsx';
import { isCompassSampleFresh, clampCompassPan, normalizeCompassAccuracyDeg, hasRecentPreferredCompassSample } from '../engine/vastuCompassSensorSafety';
import {
  registerAndroidLifecycleHandlers,
  getNativeGeomagneticDeclination,
  subscribeNativeCompassSensor,
  VastuCompassNativeSample
} from '../engine/capacitorBridge';
import {
  NorthReferenceMode,
  VASTU_DIRECTIONS_8,
  VASTU_ZONES_16,
  VASTU_PADAS_32,
  normalizeCompassAngle,
  shortestAngleDelta,
  smoothCompassHeading,
  computeUnwrappedDialRotation,
  computeMagneticDeclinationDeg,
  canClaimTrueNorth,
  magneticToTrueHeading,
  computeTiltCompensatedHeadingFromMagAccel,
  extractHeadingFromOrientationEvent,
  classifySensorAccuracy,
  resolveDirection8ForAngle,
  resolveZone16ForAngle,
  resolvePada32ForAngle
} from '../engine/vastuCompassEngine';

interface Props {
  onBack: () => void;
}

/**
 * Generates an SVG path for an annular sector wedge from `startDeg` to `endDeg`
 * where 0° is at the top (12 o'clock) and angles increase clockwise.
 */
function describeCompassSectorWedge(
  cx: number,
  cy: number,
  innerRadius: number,
  outerRadius: number,
  startDeg: number,
  endDeg: number
): string {
  const normStart = normalizeCompassAngle(startDeg);
  const normEnd = normalizeCompassAngle(endDeg);
  let sweep = normEnd - normStart;
  if (sweep <= 0) sweep += 360;

  const startRad = ((normStart - 90) * Math.PI) / 180;
  const endRad = ((normStart + sweep - 90) * Math.PI) / 180;

  const x1Out = cx + outerRadius * Math.cos(startRad);
  const y1Out = cy + outerRadius * Math.sin(startRad);
  const x2Out = cx + outerRadius * Math.cos(endRad);
  const y2Out = cy + outerRadius * Math.sin(endRad);

  const x1In = cx + innerRadius * Math.cos(endRad);
  const y1In = cy + innerRadius * Math.sin(endRad);
  const x2In = cx + innerRadius * Math.cos(startRad);
  const y2In = cy + innerRadius * Math.sin(startRad);

  const largeArc = sweep > 180 ? 1 : 0;

  return [
    `M ${x1Out.toFixed(2)} ${y1Out.toFixed(2)}`,
    `A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${x2Out.toFixed(2)} ${y2Out.toFixed(2)}`,
    `L ${x1In.toFixed(2)} ${y1In.toFixed(2)}`,
    `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${x2In.toFixed(2)} ${y2In.toFixed(2)}`,
    'Z'
  ].join(' ');
}

/**
 * Full Screen Universal Vastu Compass (पूर्ण स्क्रीन वास्तु दिशा यंत्र)
 *
 * Features:
 * - Live Mobile Sensor Fusion (Capacitor Native, W3C DeviceOrientationAbsolute, Magnetometer+Accelerometer).
 * - Fallback Interactive 360° Drag & Button Controls for all devices/desktops.
 * - Quick 8-Direction Jump Buttons (उत्तर, ईशान, पूर्व, आग्नेय, दक्षिण, नैऋत्य, पश्चिम, वायव्य).
 * - 8 Primary Directions, 16 Vastu Zones, and 32 Vastu Dwara Devata Padas.
 * - True North vs Magnetic North calculation with geomagnetic declination.
 */
export const DishaYantraView: React.FC<Props> = ({ onBack }) => {
  const [activeCity, setActiveCity] = useState(() => getActiveAppLocation());
  // Follow Settings/Panchang location changes without remounting the compass.
  useEffect(() => subscribeToDefaultLocation(setActiveCity), []);
  const hasValidDeclinationData = useMemo(() => canClaimTrueNorth(activeCity), [activeCity]);
  const estimatedDeclinationDeg = useMemo(
    () =>
      hasValidDeclinationData
        ? computeMagneticDeclinationDeg(activeCity.latitude, activeCity.longitude)
        : 0,
    [activeCity.latitude, activeCity.longitude, hasValidDeclinationData]
  );
  const [nativeDeclinationDeg, setNativeDeclinationDeg] = useState<number | null>(null);
  useEffect(() => {
    let cancelled = false;
    setNativeDeclinationDeg(null);
    if (hasValidDeclinationData) {
      void getNativeGeomagneticDeclination(activeCity.latitude, activeCity.longitude)
        .then(value => { if (!cancelled) setNativeDeclinationDeg(value); });
    }
    return () => { cancelled = true; };
  }, [activeCity.latitude, activeCity.longitude, hasValidDeclinationData]);
  const magneticDeclinationDeg = nativeDeclinationDeg ?? estimatedDeclinationDeg;

  // Live sensor state
  const [sensorMagneticHeading, setSensorMagneticHeading] = useState<number | null>(null);
  const [isSensorAvailable, setIsSensorAvailable] = useState<boolean>(false);
  const [isAbsoluteSensor, setIsAbsoluteSensor] = useState<boolean>(false);
  const [hardwareAccuracyDeg, setHardwareAccuracyDeg] = useState<number | null>(null);
  const [sensorJitterDeg, setSensorJitterDeg] = useState<number>(0);
  const [hasMagneticInterference, setHasMagneticInterference] = useState<boolean>(false);
  const [fieldStrengthMicroTesla, setFieldStrengthMicroTesla] = useState<number | null>(null);
  const [isLifecyclePaused, setIsLifecyclePaused] = useState<boolean>(false);
  const [sensorIsStale, setSensorIsStale] = useState(false);
  const lastSensorAtRef = useRef<number | null>(null);
  const manualModeRef = useRef(false);

  // Manual interactive rotation fallback state
  const [manualHeading, setManualHeading] = useState<number>(0);
  const [surveyOpen, setSurveyOpen] = useState(false);
  const [isManualMode, setIsManualMode] = useState<boolean>(false);
  const [isDraggingWheel, setIsDraggingWheel] = useState<boolean>(false);

  // North reference mode: True North only if valid declination data exists, else Magnetic North
  const [northMode, setNorthMode] = useState<NorthReferenceMode>(() =>
    canClaimTrueNorth(getActiveAppLocation()) ? 'true' : 'magnetic'
  );

  // Responsive viewport & Zoom/Pan state
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isLandscapeViewport, setIsLandscapeViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth > window.innerHeight : false
  );

  // Refs for low-pass circular smoothing, unwrapped dial rotation, and touch gestures
  const smoothedHeadingRef = useRef<number | null>(null);
  const unwrappedDialRef = useRef<number>(0);
  const recentDeltasRef = useRef<number[]>([]);
  const latestAccelRef = useRef<{ x: number; y: number; z: number } | null>(null);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef<number>(1);
  const activePointersRef = useRef(new Map<number, { x: number; y: number }>());
  const gestureOriginRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const pinchOriginRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const dialContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => { manualModeRef.current = isManualMode; }, [isManualMode]);

  // Sensor timeouts are not a valid direction measurement. Transfer a frozen
  // last sample into explicitly labelled MANUAL mode and stop claiming LIVE.
  useEffect(() => {
    const timer = window.setInterval(() => {
      const last = lastSensorAtRef.current;
      if (last === null || isCompassSampleFresh(last, Date.now(), isLifecyclePaused)) return;
      lastSensorAtRef.current = null;
      if (!manualModeRef.current) {
        setManualHeading(smoothedHeadingRef.current ?? 0);
        manualModeRef.current = true;
        setIsManualMode(true);
      }
      smoothedHeadingRef.current = null;
      setSensorMagneticHeading(null);
      setHardwareAccuracyDeg(null);
      setSensorJitterDeg(0);
      setSensorIsStale(true);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isLifecyclePaused]);

  // Notify App.tsx that Full Screen Compass is active
  useEffect(() => {
    if (typeof window === 'undefined') return;
    document.body.dataset.fullscreenCompass = 'true';
    window.dispatchEvent(
      new CustomEvent('jyotish_fullscreen_compass_change', {
        detail: { active: true }
      })
    );
    return () => {
      document.body.dataset.fullscreenCompass = 'false';
      window.dispatchEvent(
        new CustomEvent('jyotish_fullscreen_compass_change', {
          detail: { active: false }
        })
      );
    };
  }, []);

  // Viewport orientation listener & Escape/Back key handler
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleResizeOrientation = () => {
      setIsLandscapeViewport(window.innerWidth > window.innerHeight);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onBack();
      }
    };

    window.addEventListener('resize', handleResizeOrientation);
    window.addEventListener('orientationchange', handleResizeOrientation);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('resize', handleResizeOrientation);
      window.removeEventListener('orientationchange', handleResizeOrientation);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onBack]);

  const getScreenOrientationAngle = useCallback((): number => {
    if (typeof window === 'undefined') return 0;
    if (window.screen?.orientation && typeof window.screen.orientation.angle === 'number') {
      return window.screen.orientation.angle;
    }
    const legacyOrientation = (window as unknown as { orientation?: number }).orientation;
    return typeof legacyOrientation === 'number' ? legacyOrientation : 0;
  }, []);

  // Unified live sensor sample ingestion
  const ingestLiveSensorHeading = useCallback(
    (sample: {
      headingDeg: number | null;
      isAbsolute: boolean;
      accuracyDeg: number | null;
      fieldStrengthMicroTesla?: number;
      hasMagneticInterference?: boolean;
    }) => {
      if (sample.headingDeg === null || !Number.isFinite(sample.headingDeg)) {
        return;
      }

      const prev = smoothedHeadingRef.current;
      let nextSmoothed: number;
      let avgJitter = 0;

      if (prev === null) {
        nextSmoothed = normalizeCompassAngle(sample.headingDeg);
        recentDeltasRef.current = [0];
      } else {
        const rawDelta = Math.abs(shortestAngleDelta(prev, sample.headingDeg));
        const samples = recentDeltasRef.current;
        samples.push(rawDelta);
        if (samples.length > 16) samples.shift();
        avgJitter = samples.reduce((a, b) => a + b, 0) / samples.length;
        nextSmoothed = smoothCompassHeading(prev, sample.headingDeg, 0.28, 0.2);
      }

      lastSensorAtRef.current = Date.now();
      setSensorIsStale(false);
      smoothedHeadingRef.current = nextSmoothed;
      setIsSensorAvailable(true);
      if (sample.isAbsolute) {
        setIsAbsoluteSensor(true);
      }
      // Android accuracy may be unknown. Never carry an old numeric accuracy
      // into a newly arrived sample that does not report one.
      setHardwareAccuracyDeg(normalizeCompassAccuracyDeg(sample.accuracyDeg));
      // A missing/non-finite magnetometer value must not persist from an old sample.
      setFieldStrengthMicroTesla(
        typeof sample.fieldStrengthMicroTesla === 'number' && Number.isFinite(sample.fieldStrengthMicroTesla)
          ? Number(sample.fieldStrengthMicroTesla.toFixed(1)) : null
      );
      setHasMagneticInterference(sample.hasMagneticInterference === true);
      setSensorJitterDeg(Number(avgJitter.toFixed(1)));
      setSensorMagneticHeading(Number(nextSmoothed.toFixed(1)));
    },
    []
  );

  // Automatic Sensor Activation + Background Pause / Foreground Resume
  useEffect(() => {
    if (typeof window === 'undefined') return;

    let activeCleanup: (() => void) | null = null;

    const startSensorListeners = () => {
      if (activeCleanup) return;

      if ('DeviceOrientationEvent' in window) {
        const DevOrient = window.DeviceOrientationEvent as unknown as {
          requestPermission?: () => Promise<'granted' | 'denied'>;
        };
        if (typeof DevOrient.requestPermission === 'function') {
          DevOrient.requestPermission().catch(() => {});
        }
      }

      // Native fusion should take precedence over duplicate browser orientation
      // events. Time-based priority lets WebView readings recover automatically
      // when the native stream stops rather than locking out fallback forever.
      let lastNativeSampleAt: number | null = null;
      let lastAbsoluteSampleAt: number | null = null;
      const nativeRecentlyActive = () => hasRecentPreferredCompassSample(lastNativeSampleAt, Date.now());

      // 1. Native Android Capacitor Sensor Fusion Bridge
      const unsubscribeNative = subscribeNativeCompassSensor((sample: VastuCompassNativeSample) => {
        if (!Number.isFinite(sample.headingDeg)) return;
        lastNativeSampleAt = Date.now();
        lastAbsoluteSampleAt = lastNativeSampleAt;
        ingestLiveSensorHeading(sample);
      });

      // 2. W3C / Android DeviceOrientationAbsolute
      const onAbsoluteOrientation = (e: Event) => {
        if (nativeRecentlyActive()) return;
        const oe = e as DeviceOrientationEvent;
        const extracted = extractHeadingFromOrientationEvent(
          {
            alpha: oe.alpha,
            beta: oe.beta,
            gamma: oe.gamma,
            absolute: true,
            webkitCompassHeading: (oe as unknown as { webkitCompassHeading?: number }).webkitCompassHeading,
            webkitCompassAccuracy: (oe as unknown as { webkitCompassAccuracy?: number }).webkitCompassAccuracy
          },
          getScreenOrientationAngle()
        );
        if (extracted.headingDeg !== null) {
          lastAbsoluteSampleAt = Date.now();
          ingestLiveSensorHeading(extracted);
        }
      };

      // 3. Standard DeviceOrientation
      const onStandardOrientation = (e: DeviceOrientationEvent) => {
        if (nativeRecentlyActive()) return;
        // A valid absolute/compass stream takes precedence over relative
        // browser events only while that absolute stream is still recent.
        if (!e.absolute && !('webkitCompassHeading' in e) &&
            hasRecentPreferredCompassSample(lastAbsoluteSampleAt, Date.now())) {
          return;
        }
        const extracted = extractHeadingFromOrientationEvent(
          {
            alpha: e.alpha,
            beta: e.beta,
            gamma: e.gamma,
            absolute: Boolean(e.absolute),
            webkitCompassHeading: (e as unknown as { webkitCompassHeading?: number }).webkitCompassHeading,
            webkitCompassAccuracy: (e as unknown as { webkitCompassAccuracy?: number }).webkitCompassAccuracy
          },
          getScreenOrientationAngle()
        );
        if (extracted.headingDeg !== null) {
          if (extracted.isAbsolute) lastAbsoluteSampleAt = Date.now();
          ingestLiveSensorHeading(extracted);
        }
      };

      // 4. DeviceMotion Accelerometer
      const onDeviceMotion = (e: DeviceMotionEvent) => {
        const acc = e.accelerationIncludingGravity;
        if (
          acc &&
          typeof acc.x === 'number' &&
          typeof acc.y === 'number' &&
          typeof acc.z === 'number'
        ) {
          latestAccelRef.current = { x: acc.x, y: acc.y, z: acc.z };
        }
      };

      // 5. Sensor Fusion Sample Event Hook
      const onSensorFusionSample = (e: Event) => {
        if (nativeRecentlyActive()) return;
        const custom = e as CustomEvent<{
          heading?: number;
          accuracyDeg?: number;
          magneticFieldUt?: number;
          hasMagneticInterference?: boolean;
          mag?: { x: number; y: number; z: number };
          accel?: { x: number; y: number; z: number };
        }>;
        const detail = custom.detail;
        if (!detail) return;

        if (typeof detail.heading === 'number' && Number.isFinite(detail.heading)) {
          lastAbsoluteSampleAt = Date.now();
          ingestLiveSensorHeading({
            headingDeg: detail.heading,
            isAbsolute: true,
            // Angular accuracy is unknown unless the sensor reports it.
            accuracyDeg: normalizeCompassAccuracyDeg(detail.accuracyDeg),
            fieldStrengthMicroTesla: detail.magneticFieldUt,
            hasMagneticInterference: detail.hasMagneticInterference
          });
          return;
        }

        const mag = detail.mag;
        const accel = detail.accel || latestAccelRef.current || { x: 0, y: 0, z: 9.81 };
        if (!mag) return;
        const fused = computeTiltCompensatedHeadingFromMagAccel(
          mag,
          accel,
          getScreenOrientationAngle()
        );
        if (fused.headingDeg !== null) {
          lastAbsoluteSampleAt = Date.now();
          ingestLiveSensorHeading({
            headingDeg: fused.headingDeg,
            isAbsolute: true,
            // Field-strength heuristics cannot establish a measured angular error.
            accuracyDeg: null,
            fieldStrengthMicroTesla: fused.fieldStrengthMicroTesla,
            hasMagneticInterference: fused.hasMagneticInterference
          });
        }
      };

      window.addEventListener('deviceorientationabsolute', onAbsoluteOrientation as EventListener, true);
      window.addEventListener('deviceorientation', onStandardOrientation, true);
      window.addEventListener('devicemotion', onDeviceMotion, true);
      window.addEventListener('jyotish_sensor_fusion_sample', onSensorFusionSample as EventListener);

      activeCleanup = () => {
        unsubscribeNative();
        window.removeEventListener('deviceorientationabsolute', onAbsoluteOrientation as EventListener, true);
        window.removeEventListener('deviceorientation', onStandardOrientation, true);
        window.removeEventListener('devicemotion', onDeviceMotion, true);
        window.removeEventListener('jyotish_sensor_fusion_sample', onSensorFusionSample as EventListener);
      };
    };

    const stopSensorListeners = () => {
      if (activeCleanup) {
        activeCleanup();
        activeCleanup = null;
      }
    };

    if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
      startSensorListeners();
    } else {
      setIsLifecyclePaused(true);
    }

    const unregisterLifecycle = registerAndroidLifecycleHandlers({
      onPause: () => {
        setIsLifecyclePaused(true);
        lastSensorAtRef.current = null;
        if (!manualModeRef.current && smoothedHeadingRef.current !== null) {
          setManualHeading(smoothedHeadingRef.current);
          manualModeRef.current = true;
          setIsManualMode(true);
        }
        setSensorMagneticHeading(null);
        smoothedHeadingRef.current = null;
        setHardwareAccuracyDeg(null);
        setSensorJitterDeg(0);
        setSensorIsStale(true);
        stopSensorListeners();
      },
      onResume: () => {
        setIsLifecyclePaused(false);
        startSensorListeners();
      }
    });

    return () => {
      unregisterLifecycle();
      stopSensorListeners();
    };
  }, [getScreenOrientationAngle, ingestLiveSensorHeading]);

  const hasFreshSensor = sensorMagneticHeading !== null && !sensorIsStale && !isLifecyclePaused;
  const hasDirectionMeasurement = hasFreshSensor || isManualMode;

  // Effective North Mode
  const effectiveNorthMode: NorthReferenceMode =
    northMode === 'true' && hasValidDeclinationData ? 'true' : 'magnetic';

  // Determine active raw heading
  const activeRawHeading: number = useMemo(() => {
    if (isManualMode || sensorMagneticHeading === null) {
      return manualHeading;
    }
    return sensorMagneticHeading;
  }, [isManualMode, sensorMagneticHeading, manualHeading]);

  // Apply declination if True North is selected
  const activeLiveHeading: number = useMemo(() => {
    if (effectiveNorthMode === 'true' && hasValidDeclinationData) {
      return magneticToTrueHeading(activeRawHeading, magneticDeclinationDeg);
    }
    return activeRawHeading;
  }, [effectiveNorthMode, hasValidDeclinationData, activeRawHeading, magneticDeclinationDeg]);

  // Continuous unwrapped dial rotation
  const unwrappedDialRotation = useMemo(() => {
    const next = computeUnwrappedDialRotation(unwrappedDialRef.current, activeLiveHeading);
    unwrappedDialRef.current = next;
    return next;
  }, [activeLiveHeading]);

  // Resolved live directions
  const currentDir8 = useMemo(() => resolveDirection8ForAngle(activeLiveHeading), [activeLiveHeading]);
  const currentZone16 = useMemo(() => resolveZone16ForAngle(activeLiveHeading), [activeLiveHeading]);
  const currentPada32 = useMemo(() => resolvePada32ForAngle(activeLiveHeading), [activeLiveHeading]);

  const sensorAccuracyInfo = useMemo(
    () =>
      classifySensorAccuracy(
        hasFreshSensor && !isManualMode,
        hardwareAccuracyDeg,
        sensorJitterDeg,
        hasMagneticInterference
      ),
    [hasFreshSensor, isManualMode, hardwareAccuracyDeg, sensorJitterDeg, hasMagneticInterference]
  );

  // Radial Drag Handler (allows dragging on the compass dial to set manual heading)
  const updateManualHeadingFromPointer = useCallback((clientX: number, clientY: number) => {
    if (!dialContainerRef.current) return;
    const rect = dialContainerRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;

    // Angle from top (12 o'clock / North) clockwise
    let rad = Math.atan2(dy, dx);
    let deg = (rad * 180) / Math.PI + 90;
    deg = normalizeCompassAngle(deg);

    setManualHeading(Number(deg.toFixed(1)));
    setIsManualMode(true);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (activePointersRef.current.size === 2) {
      const [a, b] = Array.from(activePointersRef.current.values());
      pinchStartDistRef.current = Math.hypot(a.x - b.x, a.y - b.y);
      pinchStartScaleRef.current = zoomScale;
      pinchOriginRef.current = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, panX: panOffset.x, panY: panOffset.y };
      setIsDraggingWheel(false);
      return;
    }
    if (activePointersRef.current.size === 1) {
      gestureOriginRef.current = { x: e.clientX, y: e.clientY, panX: panOffset.x, panY: panOffset.y };
      if (zoomScale <= 1.02) {
        setIsDraggingWheel(true);
        // A touch may be the first finger of a pinch. Do not rotate the dial
        // merely by touching it; wait for deliberate movement.
        if (e.pointerType !== 'touch') updateManualHeadingFromPointer(e.clientX, e.clientY);
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const stage = { width: e.currentTarget.clientWidth, height: e.currentTarget.clientHeight };
    if (activePointersRef.current.size >= 2 && pinchStartDistRef.current && pinchOriginRef.current) {
      const [a, b] = Array.from(activePointersRef.current.values());
      const scale = Math.max(1, Math.min(3.2, pinchStartScaleRef.current * Math.hypot(a.x - b.x, a.y - b.y) / pinchStartDistRef.current));
      const origin = pinchOriginRef.current;
      setZoomScale(Number(scale.toFixed(2)));
      setPanOffset(clampCompassPan({
        x: origin.panX + (a.x + b.x) / 2 - origin.x,
        y: origin.panY + (a.y + b.y) / 2 - origin.y
      }, scale, stage));
      return;
    }
    if (zoomScale > 1.02 && gestureOriginRef.current) {
      const origin = gestureOriginRef.current;
      setPanOffset(clampCompassPan({ x: origin.panX + e.clientX - origin.x, y: origin.panY + e.clientY - origin.y }, zoomScale, stage));
    } else if (isDraggingWheel && gestureOriginRef.current) {
      const origin = gestureOriginRef.current;
      // Avoid false direction changes from tiny finger jitter on touchdown.
      if (e.pointerType !== 'touch' || Math.hypot(e.clientX - origin.x, e.clientY - origin.y) >= 8) {
        updateManualHeadingFromPointer(e.clientX, e.clientY);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStartDistRef.current = null;
      pinchOriginRef.current = null;
    }
    setIsDraggingWheel(false);
    if (activePointersRef.current.size === 1) {
      // When one finger remains after a pinch, allow subsequent one-finger pan.
      const remaining = Array.from(activePointersRef.current.values())[0];
      gestureOriginRef.current = {
        x: remaining.x, y: remaining.y, panX: panOffset.x, panY: panOffset.y
      };
    } else {
      gestureOriginRef.current = null;
    }
  };

  // Zoom & Pan helpers
  const handleZoomChange = useCallback((nextScale: number) => {
    const clamped = Number(Math.max(1, Math.min(3.2, nextScale)).toFixed(2));
    setZoomScale(clamped);
    if (clamped <= 1.02) {
      setPanOffset({ x: 0, y: 0 });
    }
  }, []);

  const handleResetZoomAndPan = useCallback(() => {
    setZoomScale(1);
    setPanOffset({ x: 0, y: 0 });
  }, []);

  const handleQuickDirectionSelect = (angle: number) => {
    setManualHeading(angle);
    setIsManualMode(true);
  };

  return (
    <div
      data-testid="vastu-fullscreen-modal"
      data-sensor-live={hasFreshSensor && !isManualMode ? 'true' : 'false'}
      data-sensor-stale={sensorIsStale ? 'true' : 'false'}
      data-heading-available={hasDirectionMeasurement ? 'true' : 'false'}
      data-lifecycle-paused={isLifecyclePaused ? 'true' : 'false'}
      role="region"
      aria-label="पूर्ण स्क्रीन वास्तु दिशा यंत्र"
      className="fixed inset-0 w-screen h-[100dvh] z-[100] bg-[#071D1B] text-white flex flex-col landscape:flex-row overflow-hidden select-none font-devanagari"
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)'
      }}
    >
      {surveyOpen && (
        <VastuHouseSurveyView
          onClose={() => setSurveyOpen(false)}
          headingDeg={hasFreshSensor && !isManualMode ? activeLiveHeading : null}
          headingNorthReference={effectiveNorthMode}
        />
      )}
      <button type="button" data-testid="jgb-open-vastu-house-survey" onClick={() => setSurveyOpen(true)}
        className="absolute top-14 right-2 z-20 rounded-lg bg-amber-300 text-[#14312B] shadow-lg px-3 py-2 flex gap-1 items-center text-xs font-bold border border-amber-100">
        <HousePlus className="w-4 h-4"/> गृह वास्तु सर्वेक्षण
      </button>

      {/* =====================================================================
          TOP HEADER BAR (Back + Heading + Mode Badge + Zoom)
         ===================================================================== */}
      <div className="flex items-center justify-between gap-2 px-2.5 py-2 bg-[#0D2B28] border-b border-[#1B4B46] shrink-0 landscape:hidden">
        <button
          type="button"
          data-testid="vastu-close-btn"
          aria-label="दिशा-यंत्र बंद करें"
          onClick={onBack}
          style={{ fontWeight: 700 }}
          className="px-2.5 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#0D9488] text-white border border-[#5EEAD4]/40 text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer active:scale-95"
        >
          <X className="w-3.5 h-3.5" />
          <span>बंद करें</span>
        </button>

        {/* Live Heading Readout */}
        <div className="flex items-center gap-2 min-w-0 flex-1 justify-center">
          <span
            data-testid="vastu-live-heading-deg"
            className="text-lg font-bold text-[#5EEAD4] font-mono tabular-nums shrink-0"
            style={{ fontWeight: 700 }}
          >
            {hasDirectionMeasurement ? `${activeLiveHeading.toFixed(1)}°` : '—'}
          </span>
          <div className="min-w-0 leading-tight">
            <strong
              data-testid="vastu-active-direction-title"
              className="text-xs font-bold text-white block truncate"
              style={{ fontWeight: 700 }}
            >
              {hasDirectionMeasurement ? `${currentDir8.name} (${currentDir8.code}) • 16 ज़ोन: ${currentZone16.code}` : 'सेंसर रीडिंग उपलब्ध नहीं'}
            </strong>
            <span
              data-testid="vastu-active-pada-title"
              className="text-[10.5px] font-bold text-[#A7F3D0] block truncate"
              style={{ fontWeight: 700 }}
            >
              32 द्वार: {hasDirectionMeasurement ? `${currentPada32.code} (${currentPada32.devataHindi})` : 'उपलब्ध नहीं'} —{' '}
              {hasDirectionMeasurement ? (currentPada32.auspiciousForEntrance ? 'शुभ द्वार' : 'सामान्य/वर्जित') : 'अभी रीडिंग नहीं'}
            </span>
          </div>
        </div>

        {/* Zoom Reset Badge */}
        <div className="inline-flex items-center gap-0.5 bg-[#071D1B] p-0.5 rounded-lg border border-[#1B4B46] shrink-0">
          <button
            type="button"
            data-testid="vastu-zoom-out-btn"
            aria-label="ज़ूम कम करें"
            onClick={() => handleZoomChange(zoomScale - 0.25)}
            className="p-1 rounded hover:bg-[#1B4B46] text-[#CCFBF1] cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            data-testid="vastu-zoom-reset-btn"
            onClick={handleResetZoomAndPan}
            style={{ fontWeight: 700 }}
            className="px-1.5 py-0.5 rounded text-[10px] font-bold text-[#5EEAD4] hover:bg-[#1B4B46] cursor-pointer tabular-nums"
          >
            {Math.round(zoomScale * 100)}%
          </button>
          <button
            type="button"
            data-testid="vastu-zoom-in-btn"
            aria-label="ज़ूम बढ़ाएँ"
            onClick={() => handleZoomChange(zoomScale + 0.25)}
            className="p-1 rounded hover:bg-[#1B4B46] text-[#CCFBF1] cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* QUICK 8-DIRECTION SELECTOR BAR */}
      <div className="flex items-center gap-1 px-2 py-1 bg-[#071D1B] border-b border-[#1B4B46] overflow-x-auto no-scrollbar shrink-0 landscape:hidden">
        <span className="text-[10px] font-bold text-[#5EEAD4] shrink-0 flex items-center gap-1 mr-1">
          <Sparkles className="w-3 h-3" />
          दिशा चुनें:
        </span>
        {VASTU_DIRECTIONS_8.map(dir => (
          <button
            key={`quick-${dir.code}`}
            type="button"
            onClick={() => handleQuickDirectionSelect(dir.angle)}
            style={{ fontWeight: 700 }}
            className={`px-2 py-0.5 rounded text-[10.5px] font-bold shrink-0 transition-colors cursor-pointer ${
              Math.abs(shortestAngleDelta(activeLiveHeading, dir.angle)) < 22.5
                ? 'bg-[#0F766E] text-white border border-[#5EEAD4]'
                : 'bg-[#0D2B28] text-[#CCFBF1] border border-[#1B4B46] hover:bg-[#1B4B46]'
            }`}
          >
            {dir.name} ({dir.angle}°)
          </button>
        ))}
      </div>

      {/* =====================================================================
          CENTER MAXIMIZED 360° DIRECTION CHAKRA STAGE
         ===================================================================== */}
      <div
        data-testid="vastu-fullscreen-chakra-stage"
        onDoubleClick={handleResetZoomAndPan}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="flex-1 min-h-0 min-w-0 relative flex items-center justify-center overflow-hidden p-1.5 sm:p-2.5 touch-none cursor-grab active:cursor-grabbing"
      >
        {/* Responsive 1:1 Square Chakra Container Auto-Adjusting */}
        <div
          ref={dialContainerRef}
          data-testid="vastu-fullscreen-dial-box"
          style={{
            width: isLandscapeViewport
              ? 'min(calc(100dvh - 20px), calc(62vw - 20px))'
              : 'min(calc(100vw - 12px), calc(100dvh - 180px))',
            height: isLandscapeViewport
              ? 'min(calc(100dvh - 20px), calc(62vw - 20px))'
              : 'min(calc(100vw - 12px), calc(100dvh - 180px))',
            transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomScale})`,
            transformOrigin: 'center center'
          }}
          className="relative aspect-square flex items-center justify-center transition-transform duration-75"
        >
          {/* Fixed Top Lubber Line / Facing Direction Marker */}
          <div
            aria-hidden="true"
            className="absolute top-0 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center pointer-events-none"
          >
            <div className="w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-t-[13px] border-t-red-500 drop-shadow-xs" />
          </div>

          <svg
            data-testid="vastu-fullscreen-svg-dial"
            viewBox="0 0 420 420"
            className="w-full h-full block select-none pointer-events-none"
          >
            <g
              data-testid="vastu-fullscreen-svg-dial-rotating-group"
              className="transition-transform duration-150 ease-out will-change-transform"
              style={{
                transform: `rotate(${unwrappedDialRotation}deg)`,
                transformOrigin: '210px 210px'
              }}
            >
              {/* Concentric Chakra Rings */}
              <circle cx="210" cy="210" r="206" fill="#F6FBF9" stroke="#0F766E" strokeWidth="3.5" />
              <circle cx="210" cy="210" r="190" fill="#FFFFFF" stroke="#DCE7E3" strokeWidth="1.2" />
              <circle
                cx="210"
                cy="210"
                r="152"
                fill="#F6FBF9"
                stroke="#C69C45"
                strokeWidth="1.2"
                strokeDasharray="3 2"
              />
              <circle cx="210" cy="210" r="114" fill="#FFFFFF" stroke="#DCE7E3" strokeWidth="1.2" />
              <circle
                cx="210"
                cy="210"
                r="72"
                fill="#FEF3C7"
                fillOpacity="0.35"
                stroke="#C69C45"
                strokeWidth="1"
              />

              {/* Auspicious Dwara Highlights on 32-Dwara Ring */}
              {VASTU_PADAS_32.filter(p => p.auspiciousForEntrance).map(pada => (
                <path
                  key={`ausp-pada-${pada.code}`}
                  d={describeCompassSectorWedge(210, 210, 152, 190, pada.startAngle, pada.endAngle)}
                  fill="rgba(16, 185, 129, 0.12)"
                />
              ))}

              {/* Active Direction Sector Highlight */}
              <path
                data-testid="vastu-compass-active-dir8-wedge"
                d={describeCompassSectorWedge(
                  210,
                  210,
                  72,
                  114,
                  currentDir8.startAngle,
                  currentDir8.endAngle
                )}
                fill="rgba(15, 118, 110, 0.16)"
                stroke="#0F766E"
                strokeWidth="1.5"
              />
              <path
                data-testid="vastu-compass-active-zone16-wedge"
                d={describeCompassSectorWedge(
                  210,
                  210,
                  114,
                  152,
                  currentZone16.startAngle,
                  currentZone16.endAngle
                )}
                fill="rgba(15, 118, 110, 0.22)"
                stroke="#0F766E"
                strokeWidth="1.5"
              />
              <path
                data-testid="vastu-compass-active-sector-wedge"
                d={describeCompassSectorWedge(
                  210,
                  210,
                  152,
                  190,
                  currentPada32.startAngle,
                  currentPada32.endAngle
                )}
                fill="rgba(16, 185, 129, 0.32)"
                stroke="#047857"
                strokeWidth="2"
              />

              {/* 32 Vastu Dwara Division Lines */}
              {VASTU_PADAS_32.map(pada => {
                const rad = ((pada.startAngle - 90) * Math.PI) / 180;
                const x1 = 210 + 152 * Math.cos(rad);
                const y1 = 210 + 152 * Math.sin(rad);
                const x2 = 210 + 190 * Math.cos(rad);
                const y2 = 210 + 190 * Math.sin(rad);
                return (
                  <line
                    key={`line32-${pada.code}`}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#0F766E"
                    strokeOpacity="0.42"
                    strokeWidth="1.1"
                  />
                );
              })}

              {/* 16 Sub-Direction Division Lines */}
              {VASTU_ZONES_16.map(zone => {
                const rad = ((zone.startAngle - 90) * Math.PI) / 180;
                const x1 = 210 + 114 * Math.cos(rad);
                const y1 = 210 + 114 * Math.sin(rad);
                const x2 = 210 + 152 * Math.cos(rad);
                const y2 = 210 + 152 * Math.sin(rad);
                return (
                  <line
                    key={`line16-${zone.code}`}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#C69C45"
                    strokeOpacity="0.5"
                    strokeWidth="1.1"
                  />
                );
              })}

              {/* 8 Main Direction Division Lines */}
              {VASTU_DIRECTIONS_8.map(dir => {
                const rad = ((dir.startAngle - 90) * Math.PI) / 180;
                const x1 = 210 + 72 * Math.cos(rad);
                const y1 = 210 + 72 * Math.sin(rad);
                const x2 = 210 + 114 * Math.cos(rad);
                const y2 = 210 + 114 * Math.sin(rad);
                return (
                  <line
                    key={`line8-${dir.code}`}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#0F766E"
                    strokeOpacity="0.4"
                    strokeWidth="1.3"
                  />
                );
              })}

              {/* 72 Degree Ticks */}
              {Array.from({ length: 72 }).map((_, i) => {
                const deg = i * 5;
                const isCardinal45 = deg % 45 === 0;
                const isMedium15 = deg % 15 === 0;
                const rInner = isCardinal45 ? 190 : isMedium15 ? 194 : 197;
                const rOuter = 204;
                const rad = ((deg - 90) * Math.PI) / 180;
                const x1 = 210 + rInner * Math.cos(rad);
                const y1 = 210 + rInner * Math.sin(rad);
                const x2 = 210 + rOuter * Math.cos(rad);
                const y2 = 210 + rOuter * Math.sin(rad);

                const labelR = 197;
                const lx = 210 + labelR * Math.cos(((deg + 4.2 - 90) * Math.PI) / 180);
                const ly = 210 + labelR * Math.sin(((deg + 4.2 - 90) * Math.PI) / 180);

                return (
                  <g key={`tick-${deg}`}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={deg === 0 ? '#DC2626' : isCardinal45 ? '#0F766E' : '#64748B'}
                      strokeWidth={isCardinal45 ? 2.2 : isMedium15 ? 1.3 : 0.8}
                    />
                    {isCardinal45 && (
                      <text
                        x={lx}
                        y={ly}
                        textAnchor="middle"
                        dominantBaseline="central"
                        transform={`rotate(${deg + 4.2}, ${lx}, ${ly})`}
                        fill={deg === 0 ? '#DC2626' : '#163B39'}
                        fontSize="8.5"
                        fontWeight="700"
                      >
                        {deg}°
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Ring 1: 32 Vastu Dwaras */}
              {VASTU_PADAS_32.map(pada => {
                const rad = ((pada.angle - 90) * Math.PI) / 180;
                const rCode = 179;
                const rName = 164;
                const cxCode = 210 + rCode * Math.cos(rad);
                const cyCode = 210 + rCode * Math.sin(rad);
                const cxName = 210 + rName * Math.cos(rad);
                const cyName = 210 + rName * Math.sin(rad);
                const isCurrent = currentPada32.code === pada.code;
                return (
                  <g key={`p32-${pada.code}`}>
                    <text
                      x={cxCode}
                      y={cyCode}
                      textAnchor="middle"
                      dominantBaseline="central"
                      transform={`rotate(${pada.angle}, ${cxCode}, ${cyCode})`}
                      fill={isCurrent ? '#0F766E' : pada.auspiciousForEntrance ? '#047857' : '#1E293B'}
                      fontSize="8"
                      fontWeight="700"
                    >
                      {pada.code}
                    </text>
                    <text
                      x={cxName}
                      y={cyName}
                      textAnchor="middle"
                      dominantBaseline="central"
                      transform={`rotate(${pada.angle}, ${cxName}, ${cyName})`}
                      fill={isCurrent ? '#0F766E' : pada.auspiciousForEntrance ? '#065F46' : '#334155'}
                      fontSize="7"
                      fontWeight="700"
                    >
                      {pada.devataHindi.split(' ')[0]}
                    </text>
                  </g>
                );
              })}

              {/* Ring 2: 16 Vastu Zones */}
              {VASTU_ZONES_16.map(zone => {
                const rad = ((zone.angle - 90) * Math.PI) / 180;
                const rCode = 139;
                const rHindi = 125;
                const zx = 210 + rCode * Math.cos(rad);
                const zy = 210 + rCode * Math.sin(rad);
                const hx = 210 + rHindi * Math.cos(rad);
                const hy = 210 + rHindi * Math.sin(rad);
                const isCurrent = currentZone16.code === zone.code;
                return (
                  <g key={`z16-${zone.code}`}>
                    <text
                      x={zx}
                      y={zy}
                      textAnchor="middle"
                      dominantBaseline="central"
                      transform={`rotate(${zone.angle}, ${zx}, ${zy})`}
                      fill={isCurrent ? '#0F766E' : '#163B39'}
                      fontSize="9"
                      fontWeight="700"
                    >
                      {zone.code}
                    </text>
                    <text
                      x={hx}
                      y={hy}
                      textAnchor="middle"
                      dominantBaseline="central"
                      transform={`rotate(${zone.angle}, ${hx}, ${hy})`}
                      fill={isCurrent ? '#0F766E' : '#334155'}
                      fontSize="7.5"
                      fontWeight="700"
                    >
                      {zone.nameHindi}
                    </text>
                  </g>
                );
              })}

              {/* Ring 3: 8 Primary Directions */}
              {VASTU_DIRECTIONS_8.map(dir => {
                const rad = ((dir.angle - 90) * Math.PI) / 180;
                const rText = 93;
                const tx = 210 + rText * Math.cos(rad);
                const ty = 210 + rText * Math.sin(rad);
                const isNorth = dir.angle === 0;
                const isCardinal = dir.angle % 90 === 0;
                return (
                  <g key={`dir8-${dir.code}`}>
                    <text
                      x={tx}
                      y={ty}
                      textAnchor="middle"
                      dominantBaseline="central"
                      transform={`rotate(${dir.angle}, ${tx}, ${ty})`}
                      fill={isNorth ? '#DC2626' : isCardinal ? '#0F766E' : '#B45309'}
                      fontSize={isCardinal ? '11.5' : '10'}
                      fontWeight="700"
                    >
                      {dir.code} • {dir.name}
                    </text>
                  </g>
                );
              })}

              {/* Center Brahmasthan Ring */}
              <circle cx="210" cy="210" r="36" fill="#FFFFFF" stroke="#0F766E" strokeWidth="1.6" />
            </g>
          </svg>

          {/* Static Needle & Center Medallion */}
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div className="w-16 h-48 relative flex items-center justify-center">
              <div
                className="w-0 h-0 border-l-[6.5px] border-l-transparent border-r-[6.5px] border-r-transparent border-b-[86px] border-b-red-600 absolute top-0"
                style={{ filter: 'drop-shadow(0px 2px 3px rgba(220, 38, 38, 0.45))' }}
              />
              <div className="compass-center-medallion w-14 h-14 rounded-full bg-white border-2 border-[#0F766E] shadow-md z-10 flex flex-col items-center justify-center leading-tight px-0.5">
                <span className="text-[9px] font-bold text-[#B45309] tracking-tight" style={{ fontWeight: 700 }}>
                  वास्तु केंद्र
                </span>
                <span className="text-[10px] font-bold text-[#0F766E] mt-0.5" style={{ fontWeight: 700 }}>
                  ब्रह्मस्थान
                </span>
              </div>
              <div className="w-0 h-0 border-l-[6.5px] border-l-transparent border-r-[6.5px] border-r-transparent border-t-[86px] border-t-[#0F766E] absolute bottom-0" />
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          BOTTOM STATUS STRIP & CONTROL PANEL
         ===================================================================== */}
      <div className="bg-[#0D2B28] border-t landscape:border-t-0 landscape:border-l border-[#1B4B46] px-3 py-2 space-y-1.5 shrink-0 landscape:w-[36%] landscape:max-w-[340px] landscape:h-full landscape:flex landscape:flex-col landscape:justify-between">
        {/* Landscape Header */}
        <div className="hidden landscape:flex items-center justify-between gap-2 border-b border-[#1B4B46] pb-2">
          <button
            type="button"
            data-testid="vastu-landscape-close-btn"
            onClick={onBack}
            style={{ fontWeight: 700 }}
            className="px-2.5 py-1.5 rounded-lg bg-[#0F766E] text-white border border-[#5EEAD4]/40 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>बंद करें</span>
          </button>

          <div className="text-right">
            <span
              className="text-lg font-bold text-[#5EEAD4] font-mono tabular-nums block"
              style={{ fontWeight: 700 }}
            >
              {hasDirectionMeasurement ? `${activeLiveHeading.toFixed(1)}°` : '—'}
            </span>
            <span className="text-[11px] font-bold text-white block" style={{ fontWeight: 700 }}>
              {hasDirectionMeasurement ? `${currentDir8.name} (${currentDir8.code})` : 'सेंसर की प्रतीक्षा'}
            </span>
          </div>
        </div>

        {/* Live Active Direction Summary */}
        <div
          data-testid="vastu-live-direction-summary"
          className="px-2.5 py-1.5 rounded-lg bg-[#071D1B] border border-[#1B4B46] space-y-0.5 text-[11px]"
          style={{ fontWeight: 700 }}
        >
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="text-[#5EEAD4] font-bold">
              {hasDirectionMeasurement
                ? `8 दिशा: ${currentDir8.name} (${currentDir8.code}) • 16 उपदिशा: ${currentZone16.nameHindi} (${currentZone16.code})`
                : 'वास्तविक दिशा उपलब्ध नहीं — मैनुअल दिशा चुनें'}
            </span>
            <span className="text-[10px] font-bold text-[#A7F3D0] tabular-nums">
              {hasDirectionMeasurement ? `${currentPada32.startAngle}°–${currentPada32.endAngle}°` : '—'}
            </span>
          </div>
          <span className="text-[#CCFBF1] block leading-snug text-[10.5px]">
            {hasDirectionMeasurement
              ? `32 द्वार: ${currentPada32.code} (${currentPada32.devataHindi}) — ${currentPada32.phalaHindi}`
              : 'वास्तविक सेंसर या मैनुअल चुनाव के बिना वास्तु द्वार का फल न पढ़ें।'}
          </span>
        </div>

        {/* Mode Toggle Bar: LIVE Sensor vs Manual Drag Mode */}
        <div className="flex items-center justify-between gap-2 text-[10.5px]" style={{ fontWeight: 700 }}>
          <div className="flex items-center gap-1.5 bg-[#071D1B] p-1 rounded-lg border border-[#1B4B46] flex-1">
            <button
              type="button"
              onClick={() => setIsManualMode(false)}
              disabled={!hasFreshSensor}
              style={{ fontWeight: 700 }}
              className={`flex-1 py-1 px-2 rounded text-[10px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                !isManualMode
                  ? 'bg-[#0F766E] text-white shadow-xs'
                  : 'text-[#CCFBF1] hover:bg-[#1B4B46] disabled:opacity-50 disabled:cursor-not-allowed'
              }`}
            >
              <Radio className="w-3 h-3 text-[#5EEAD4]" />
              <span>LIVE सेंसर</span>
            </button>
            <button
              type="button"
              onClick={() => setIsManualMode(true)}
              style={{ fontWeight: 700 }}
              className={`flex-1 py-1 px-2 rounded text-[10px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                isManualMode
                  ? 'bg-[#0F766E] text-white shadow-xs'
                  : 'text-[#CCFBF1] hover:bg-[#1B4B46]'
              }`}
            >
              <Hand className="w-3 h-3 text-[#FEF3C7]" />
              <span>मैनुअल / ड्रैग</span>
            </button>
          </div>

          <div className="flex items-center gap-1 bg-[#071D1B] px-2 py-1 rounded-lg border border-[#1B4B46] shrink-0">
            {isManualMode ? (
              <span className="text-amber-300 font-bold text-[10px] flex items-center gap-1">
                <Hand className="w-3 h-3" /> ड्रैग घुमाएँ
              </span>
            ) : hasFreshSensor ? (
              <span className="text-emerald-400 font-bold text-[10px] flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> सेंसर सक्रिय
              </span>
            ) : (
              <span className="text-amber-300 font-bold text-[10px] flex items-center gap-1">
                <Compass className="w-3 h-3" /> सेंसर उपलब्ध नहीं
              </span>
            )}
          </div>
        </div>

        <div data-testid="vastu-sensor-quality-status" role="status" aria-live="polite"
          className={`rounded-lg px-2.5 py-1.5 text-[11px] leading-relaxed border ${sensorIsStale || sensorAccuracyInfo.needsCalibration ? 'bg-amber-950/70 border-amber-500/60 text-amber-100' : 'bg-[#071D1B] border-[#1B4B46] text-[#CCFBF1]'}`}>
          {sensorIsStale
            ? 'सेंसर रीडिंग पुरानी है। LIVE बंद है; दिखाई गई दिशा मैनुअल है। फोन की दिशा बदलने पर नई सेंसर रीडिंग आने तक इसे माप न मानें।'
            : isManualMode
              ? 'मैनुअल दिशा — यह वास्तविक सेंसर माप नहीं है। एक उंगली से घुमाएँ; दो उंगलियों से ज़ूम करें।'
              : hasFreshSensor && hardwareAccuracyDeg === null && !hasMagneticInterference
                ? 'LIVE सेंसर सक्रिय है, लेकिन कोणीय सटीकता ज्ञात नहीं है। कैलिब्रेशन करें और वास्तविक उत्तर दिशा से मिलान करें।'
                : `${sensorAccuracyInfo.labelHindi}। ${sensorAccuracyInfo.calibrationTipHindi}`}
          {fieldStrengthMicroTesla !== null && !isManualMode && hasFreshSensor && (
            <span className="block text-[10px]">चुंबकीय क्षेत्र: {fieldStrengthMicroTesla} μT</span>
          )}
        </div>

        {/* North Reference Bar: True N vs Mag N */}
        <div
          data-testid="vastu-north-reference-bar"
          className="flex flex-wrap items-center justify-between gap-1.5 text-[10.5px]"
          style={{ fontWeight: 700 }}
        >
          <div className="flex items-center gap-1.5">
            <div className="inline-flex items-center gap-0.5 bg-[#071D1B] p-0.5 rounded-lg border border-[#1B4B46]">
              <button
                type="button"
                data-testid="north-mode-true"
                disabled={!hasValidDeclinationData}
                onClick={() => {
                  if (hasValidDeclinationData) setNorthMode('true');
                }}
                style={{ fontWeight: 700 }}
                className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                  effectiveNorthMode === 'true'
                    ? 'bg-[#0F766E] text-white'
                    : hasValidDeclinationData
                      ? 'text-[#CCFBF1] hover:bg-[#1B4B46]'
                      : 'text-slate-500 cursor-not-allowed'
                }`}
              >
                True N
              </button>
              <button
                type="button"
                data-testid="north-mode-magnetic"
                onClick={() => setNorthMode('magnetic')}
                style={{ fontWeight: 700 }}
                className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                  effectiveNorthMode === 'magnetic'
                    ? 'bg-[#0F766E] text-white'
                    : 'text-[#CCFBF1] hover:bg-[#1B4B46]'
                }`}
              >
                Mag N
              </button>
            </div>

            <span
              data-testid="vastu-north-comparison-readout"
              className="text-[10px] font-bold text-[#A7F3D0] bg-[#071D1B] px-2 py-1 rounded-lg border border-[#1B4B46] flex items-center gap-1 tabular-nums"
            >
              <MapPin className="w-3 h-3 text-[#5EEAD4] shrink-0" />
              {hasValidDeclinationData ? (
                <span>
                  {nativeDeclinationDeg === null ? 'अनुमानित ' : ''}दिक्पात: {magneticDeclinationDeg >= 0 ? `+${magneticDeclinationDeg.toFixed(2)}° पू.` : `${magneticDeclinationDeg.toFixed(2)}° प.`}
                </span>
              ) : (
                <span>Mag N (दिक्पात: स्थान अनुपलब्ध)</span>
              )}
            </span>
          </div>

          <button
            type="button"
            onClick={() => handleQuickDirectionSelect(0)}
            className="px-2 py-1 bg-[#071D1B] hover:bg-[#1B4B46] text-[#5EEAD4] rounded-lg border border-[#1B4B46] text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            style={{ fontWeight: 700 }}
          >
            <RotateCcw className="w-3 h-3" />
            <span>0° उत्तर सेट करें</span>
          </button>
        </div>
      </div>
    </div>
  );
};
