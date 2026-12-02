import { calculateMonthlyHinduCalendar, calculateCompleteDailyPanchangDetail } from './hinduCalendarPanchangEngine.ts';
/**
 * Web Worker for Heavy Vedic Astrology & Astronomy Computations
 * Offloads multi-day Muhurat scanning, Birth Time Rectification (BTR) candidate grid search,
 * and deep Kundli multi-system tab calculations from the main UI thread.
 * 100% offline, deterministic, and preserves exact calculation rules.
 */

import { calculateVedicPlanets, calculateDailyPanchang } from './astronomy.ts';
import { calculateBirthTimeRectification, type BTRInput, type BTRResult } from './btrEngine.ts';
import { getUpcomingCeremonyMuhurats, type MuhuratItem } from './muhuratEngine.ts';
import { calculateAshtakavarga, type AshtakavargaResult } from './ashtakavargaEngine.ts';
import { calculateShadbala, type PlanetShadbala } from './shadbalaEngine.ts';
import { calculateJaimini, type JaiminiAnalysis } from './jaiminiEngine.ts';
import { calculateKPSystem, type KPAnalysis } from './kpEngine.ts';
import type { CityLocation } from './citiesData.ts';

type PanchangResult = ReturnType<typeof calculateMonthlyHinduCalendar> | ReturnType<typeof calculateCompleteDailyPanchangDetail>;
export type AstrologyWorkerRequest =
  | { id: number; type: 'PANCHANG_MONTH'; payload: Parameters<typeof calculateMonthlyHinduCalendar> }
  | { id: number; type: 'PANCHANG_DETAIL'; payload: Parameters<typeof calculateCompleteDailyPanchangDetail> }
  | {
      id: number;
      type: 'BTR_COMPUTE';
      payload: Omit<BTRInput, 'date'> & { dateMs: number };
    }
  | {
      id: number;
      type: 'MUHURAT_SCAN';
      payload: {
        startDateStr: string;
        city: CityLocation;
        rangeDays: number;
      };
    }
  | {
      id: number;
      type: 'KUNDLI_DEEP_ANALYSIS';
      payload: {
        dateMs: number;
        latitude: number;
        longitude: number;
        timezoneOffsetHours: number;
        timezoneId?: string;
        ayanamsha: 'Lahiri' | 'Raman' | 'KP';
        houseSystem?: 'WholeSign' | 'Equal' | 'Placidus';
        nodeMode?: 'Mean' | 'True';
      };
    };

export interface KundliDeepAnalysisPayload {
  ashtakavarga: AshtakavargaResult;
  shadbala: PlanetShadbala[];
  jaimini: JaiminiAnalysis;
  kp: KPAnalysis;
}

export type AstrologyWorkerResponse =
  | {
      id: number;
      ok: true;
      type: AstrologyWorkerRequest['type'];
      result: BTRResult | MuhuratItem[] | KundliDeepAnalysisPayload | PanchangResult;
    }
  | {
      id: number;
      ok: false;
      type: AstrologyWorkerRequest['type'];
      error: string;
    };

/**
 * Pure task executor shared by both the Web Worker thread and synchronous fallback.
 * Guarantees 100% identical astrological output regardless of execution context.
 */
export function executeAstrologyWorkerTask(
  req: AstrologyWorkerRequest
): BTRResult | MuhuratItem[] | KundliDeepAnalysisPayload | PanchangResult {
  switch (req.type) {
    case 'PANCHANG_MONTH': return calculateMonthlyHinduCalendar(...req.payload);
    case 'PANCHANG_DETAIL': return calculateCompleteDailyPanchangDetail(...req.payload);
    case 'BTR_COMPUTE': {
      const { dateMs, ...rest } = req.payload;
      return calculateBirthTimeRectification({
        ...rest,
        date: new Date(dateMs)
      });
    }

    case 'MUHURAT_SCAN': {
      const { startDateStr, city, rangeDays } = req.payload;
      return getUpcomingCeremonyMuhurats(
        startDateStr,
        city,
        undefined,
        undefined,
        undefined,
        rangeDays
      );
    }

    case 'KUNDLI_DEEP_ANALYSIS': {
      const { dateMs, latitude, longitude, timezoneOffsetHours, timezoneId, ayanamsha } = req.payload;
      const parsedDate = new Date(dateMs);
      const chartData = calculateVedicPlanets(parsedDate, latitude, longitude, ayanamsha, { houseSystem: req.payload.houseSystem, nodeMode: req.payload.nodeMode });
      const ashtakavarga = calculateAshtakavarga(chartData.planets, chartData.ascendant);
      const shadbala = calculateShadbala(
        chartData.planets,
        chartData.houses,
        parsedDate,
        undefined,
        undefined,
        chartData.ayanamsha,
        {
          latitude,
          longitude,
          timezoneOffsetHours
        }
      );
      const jaimini = calculateJaimini(chartData.planets, chartData.ascendant, parsedDate);
      const kpChartData = calculateVedicPlanets(
        parsedDate,
        latitude,
        longitude,
        'KP',
        { houseSystem: 'Placidus', nodeMode: req.payload.nodeMode }
      );
      const kp = calculateKPSystem(
        kpChartData.planets,
        kpChartData.houses,
        'KP',
        kpChartData.ayanamsha,
        {
          date: parsedDate,
          latitude,
          longitude,
          timezoneOffsetHours,
          timezoneId
        }
      );
      // Warm daily panchang cache in worker as well if needed
      void calculateDailyPanchang;
      return { ashtakavarga, shadbala, jaimini, kp };
    }
  }
}

// Register Web Worker message handler only when running inside a dedicated Worker global scope
if (
  typeof self !== 'undefined' &&
  typeof (self as any).postMessage === 'function' &&
  typeof window === 'undefined'
) {
  self.onmessage = (event: MessageEvent<AstrologyWorkerRequest>) => {
    const req = event.data;
    if (!req || typeof req.id !== 'number') return;
    try {
      const result = executeAstrologyWorkerTask(req);
      const response: AstrologyWorkerResponse = {
        id: req.id,
        ok: true,
        type: req.type,
        result
      };
      (self as any).postMessage(response);
    } catch (err: any) {
      const response: AstrologyWorkerResponse = {
        id: req.id,
        ok: false,
        type: req.type,
        error: err?.message || 'Astrology worker computation error'
      };
      (self as any).postMessage(response);
    }
  };
}
