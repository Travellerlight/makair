import type { WaveformPoint } from '../types';

/**
 * Simple memoization cache with configurable size
 */
class MemoCache<K, V> {
  private cache: Map<K, V> = new Map();
  private readonly maxSize: number;

  constructor(maxSize: number = 100) {
    this.maxSize = maxSize;
  }

  get(key: K): V | undefined {
    return this.cache.get(key);
  }

  set(key: K, value: V): void {
    if (this.cache.size >= this.maxSize) {
      // Remove oldest entry (first key)
      const firstKey = this.cache.keys().next().value;
      if (firstKey !== undefined) {
        this.cache.delete(firstKey);
      }
    }
    this.cache.set(key, value);
  }

  has(key: K): boolean {
    return this.cache.has(key);
  }

  clear(): void {
    this.cache.clear();
  }
}

/**
 * Generate a hash key for waveform data
 */
function generateWaveformHash(points: WaveformPoint[]): string {
  if (points.length === 0) return 'empty';
  const first = points[0];
  const last = points[points.length - 1];
  return `${points.length}_${first.time.toFixed(3)}_${last.time.toFixed(3)}_${last.value.toFixed(2)}`;
}

/**
 * Statistical result interface
 */
export interface WaveformStats {
  min: number;
  max: number;
  mean: number;
  stdDev: number;
  rms: number;
  peak: number;
  peakTime: number;
}

/**
 * Peak detection result
 */
export interface PeakInfo {
  index: number;
  time: number;
  value: number;
}

/**
 * WaveformMath class providing memoized mathematical operations on waveform data
 */
export class WaveformMath {
  private statsCache: MemoCache<string, WaveformStats>;
  private integralCache: MemoCache<string, number>;
  private derivativeCache: MemoCache<string, WaveformPoint[]>;
  private peaksCache: MemoCache<string, PeakInfo[]>;

  constructor(cacheSize: number = 50) {
    this.statsCache = new MemoCache(cacheSize);
    this.integralCache = new MemoCache(cacheSize);
    this.derivativeCache = new MemoCache(cacheSize);
    this.peaksCache = new MemoCache(cacheSize);
  }

  /**
   * Calculate comprehensive statistics for a waveform
   */
  calculateStats(points: WaveformPoint[]): WaveformStats {
    if (points.length === 0) {
      return {
        min: 0,
        max: 0,
        mean: 0,
        stdDev: 0,
        rms: 0,
        peak: 0,
        peakTime: 0,
      };
    }

    const hash = generateWaveformHash(points);
    const cached = this.statsCache.get(hash);
    if (cached) return cached;

    let min = Infinity;
    let max = -Infinity;
    let sum = 0;
    let sumSquares = 0;
    let peakValue = -Infinity;
    let peakTime = 0;

    for (const point of points) {
      const value = point.value;
      if (value < min) min = value;
      if (value > max) max = value;
      if (Math.abs(value) > Math.abs(peakValue)) {
        peakValue = value;
        peakTime = point.time;
      }
      sum += value;
      sumSquares += value * value;
    }

    const n = points.length;
    const mean = sum / n;
    const variance = sumSquares / n - mean * mean;
    const stdDev = Math.sqrt(Math.max(0, variance));
    const rms = Math.sqrt(sumSquares / n);

    const stats: WaveformStats = {
      min,
      max,
      mean,
      stdDev,
      rms,
      peak: peakValue,
      peakTime,
    };

    this.statsCache.set(hash, stats);
    return stats;
  }

  /**
   * Calculate the integral of a waveform using trapezoidal rule
   */
  integrate(points: WaveformPoint[]): number {
    if (points.length < 2) return 0;

    const hash = generateWaveformHash(points);
    const cached = this.integralCache.get(hash);
    if (cached !== undefined) return cached;

    let integral = 0;
    for (let i = 1; i < points.length; i++) {
      const dt = points[i].time - points[i - 1].time;
      const avgValue = (points[i].value + points[i - 1].value) / 2;
      integral += avgValue * dt;
    }

    this.integralCache.set(hash, integral);
    return integral;
  }

  /**
   * Calculate the derivative of a waveform
   */
  differentiate(points: WaveformPoint[]): WaveformPoint[] {
    if (points.length < 2) return [];

    const hash = generateWaveformHash(points);
    const cached = this.derivativeCache.get(hash);
    if (cached) return cached;

    const derivative: WaveformPoint[] = [];
    for (let i = 1; i < points.length; i++) {
      const dt = points[i].time - points[i - 1].time;
      if (dt > 0) {
        const dv = points[i].value - points[i - 1].value;
        derivative.push({
          time: (points[i].time + points[i - 1].time) / 2,
          value: dv / dt,
        });
      }
    }

    this.derivativeCache.set(hash, derivative);
    return derivative;
  }

  /**
   * Find peaks in waveform data
   */
  findPeaks(
    points: WaveformPoint[],
    minHeight: number = 0,
    minDistance: number = 0.1
  ): PeakInfo[] {
    if (points.length < 3) return [];

    const hash = `${generateWaveformHash(points)}_${minHeight}_${minDistance}`;
    const cached = this.peaksCache.get(hash);
    if (cached) return cached;

    const peaks: PeakInfo[] = [];
    let lastPeakTime = -Infinity;

    for (let i = 1; i < points.length - 1; i++) {
      const prev = points[i - 1].value;
      const curr = points[i].value;
      const next = points[i + 1].value;

      if (
        curr > prev &&
        curr > next &&
        curr >= minHeight &&
        points[i].time - lastPeakTime >= minDistance
      ) {
        peaks.push({
          index: i,
          time: points[i].time,
          value: curr,
        });
        lastPeakTime = points[i].time;
      }
    }

    this.peaksCache.set(hash, peaks);
    return peaks;
  }

  /**
   * Find valleys (local minima) in waveform data
   */
  findValleys(
    points: WaveformPoint[],
    maxHeight: number = Infinity,
    minDistance: number = 0.1
  ): PeakInfo[] {
    if (points.length < 3) return [];

    const valleys: PeakInfo[] = [];
    let lastValleyTime = -Infinity;

    for (let i = 1; i < points.length - 1; i++) {
      const prev = points[i - 1].value;
      const curr = points[i].value;
      const next = points[i + 1].value;

      if (
        curr < prev &&
        curr < next &&
        curr <= maxHeight &&
        points[i].time - lastValleyTime >= minDistance
      ) {
        valleys.push({
          index: i,
          time: points[i].time,
          value: curr,
        });
        lastValleyTime = points[i].time;
      }
    }

    return valleys;
  }

  /**
   * Calculate respiratory rate from pressure or flow waveform
   */
  calculateRespiratoryRate(points: WaveformPoint[]): number {
    const peaks = this.findPeaks(points, 5, 0.5);
    if (peaks.length < 2) return 0;

    // Calculate average time between peaks
    let totalInterval = 0;
    for (let i = 1; i < peaks.length; i++) {
      totalInterval += peaks[i].time - peaks[i - 1].time;
    }

    const avgInterval = totalInterval / (peaks.length - 1);
    if (avgInterval <= 0) return 0;

    return 60 / avgInterval; // Convert to breaths per minute
  }

  /**
   * Calculate tidal volume from flow waveform
   */
  calculateTidalVolume(flowPoints: WaveformPoint[]): {
    inspired: number;
    expired: number;
  } {
    let inspired = 0;
    let expired = 0;

    for (let i = 1; i < flowPoints.length; i++) {
      const dt = flowPoints[i].time - flowPoints[i - 1].time;
      const avgFlow = (flowPoints[i].value + flowPoints[i - 1].value) / 2;
      const volume = Math.abs(avgFlow * dt * (1000 / 60)); // Convert L/min to mL

      if (avgFlow > 0) {
        inspired += volume;
      } else {
        expired += volume;
      }
    }

    return { inspired, expired };
  }

  /**
   * Calculate compliance from pressure and volume data
   * Compliance = ΔVolume / ΔPressure (mL/cmH2O)
   */
  calculateCompliance(
    plateauPressure: number,
    peep: number,
    tidalVolume: number
  ): number {
    const deltaPressure = plateauPressure - peep;
    if (deltaPressure <= 0) return 0;
    return tidalVolume / deltaPressure;
  }

  /**
   * Calculate resistance from pressure and flow data
   * Resistance = (Peak - Plateau) / Flow (cmH2O/(L/s))
   */
  calculateResistance(
    peakPressure: number,
    plateauPressure: number,
    peakFlow: number
  ): number {
    if (peakFlow <= 0) return 0;
    const flowLPerSec = peakFlow / 60; // Convert L/min to L/s
    return (peakPressure - plateauPressure) / flowLPerSec;
  }

  /**
   * Apply a moving average filter to smooth waveform data
   */
  movingAverage(points: WaveformPoint[], windowSize: number = 5): WaveformPoint[] {
    if (points.length < windowSize) return points;

    const result: WaveformPoint[] = [];
    const halfWindow = Math.floor(windowSize / 2);

    for (let i = 0; i < points.length; i++) {
      const start = Math.max(0, i - halfWindow);
      const end = Math.min(points.length, i + halfWindow + 1);
      let sum = 0;

      for (let j = start; j < end; j++) {
        sum += points[j].value;
      }

      result.push({
        time: points[i].time,
        value: sum / (end - start),
      });
    }

    return result;
  }

  /**
   * Resample waveform to a target number of points
   */
  resample(points: WaveformPoint[], targetCount: number): WaveformPoint[] {
    if (points.length === 0 || targetCount <= 0) return [];
    if (points.length <= targetCount) return points;

    const result: WaveformPoint[] = [];
    const step = (points.length - 1) / (targetCount - 1);

    for (let i = 0; i < targetCount; i++) {
      const index = i * step;
      const lowerIndex = Math.floor(index);
      const upperIndex = Math.min(lowerIndex + 1, points.length - 1);
      const fraction = index - lowerIndex;

      // Linear interpolation
      const time =
        points[lowerIndex].time * (1 - fraction) +
        points[upperIndex].time * fraction;
      const value =
        points[lowerIndex].value * (1 - fraction) +
        points[upperIndex].value * fraction;

      result.push({ time, value });
    }

    return result;
  }

  /**
   * Calculate mean airway pressure from pressure waveform
   */
  calculateMeanPressure(pressurePoints: WaveformPoint[]): number {
    if (pressurePoints.length === 0) return 0;
    const stats = this.calculateStats(pressurePoints);
    return stats.mean;
  }

  /**
   * Get time-weighted mean of waveform
   */
  calculateTimeWeightedMean(points: WaveformPoint[]): number {
    if (points.length < 2) return 0;

    let weightedSum = 0;
    let totalTime = 0;

    for (let i = 1; i < points.length; i++) {
      const dt = points[i].time - points[i - 1].time;
      const avgValue = (points[i].value + points[i - 1].value) / 2;
      weightedSum += avgValue * dt;
      totalTime += dt;
    }

    return totalTime > 0 ? weightedSum / totalTime : 0;
  }

  /**
   * Clear all caches
   */
  clearCaches(): void {
    this.statsCache.clear();
    this.integralCache.clear();
    this.derivativeCache.clear();
    this.peaksCache.clear();
  }
}

// Singleton instance
export const waveformMath = new WaveformMath();
