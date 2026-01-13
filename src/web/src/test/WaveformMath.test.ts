import { describe, it, expect, beforeEach } from 'vitest';
import { WaveformMath } from '../models/WaveformMath';
import type { WaveformPoint } from '../types';

describe('WaveformMath', () => {
  let waveformMath: WaveformMath;

  beforeEach(() => {
    waveformMath = new WaveformMath();
  });

  // Helper to create test waveform data
  function createSineWave(
    frequency: number,
    amplitude: number,
    samples: number,
    duration: number
  ): WaveformPoint[] {
    const points: WaveformPoint[] = [];
    for (let i = 0; i < samples; i++) {
      const time = (i / samples) * duration;
      const value = amplitude * Math.sin(2 * Math.PI * frequency * time);
      points.push({ time, value });
    }
    return points;
  }

  function createLinearRamp(
    startValue: number,
    endValue: number,
    samples: number
  ): WaveformPoint[] {
    const points: WaveformPoint[] = [];
    for (let i = 0; i < samples; i++) {
      const time = i * 0.01;
      const value = startValue + ((endValue - startValue) * i) / (samples - 1);
      points.push({ time, value });
    }
    return points;
  }

  describe('calculateStats', () => {
    it('should calculate correct statistics for simple data', () => {
      const data: WaveformPoint[] = [
        { time: 0, value: 10 },
        { time: 1, value: 20 },
        { time: 2, value: 30 },
        { time: 3, value: 20 },
        { time: 4, value: 10 },
      ];

      const stats = waveformMath.calculateStats(data);

      expect(stats.min).toBe(10);
      expect(stats.max).toBe(30);
      expect(stats.mean).toBe(18);
      expect(stats.peak).toBe(30);
      expect(stats.peakTime).toBe(2);
    });

    it('should handle empty data', () => {
      const stats = waveformMath.calculateStats([]);

      expect(stats.min).toBe(0);
      expect(stats.max).toBe(0);
      expect(stats.mean).toBe(0);
    });

    it('should cache results for same data', () => {
      const data = createSineWave(1, 10, 100, 1);
      const stats1 = waveformMath.calculateStats(data);
      const stats2 = waveformMath.calculateStats(data);

      expect(stats1).toEqual(stats2);
    });
  });

  describe('integrate', () => {
    it('should calculate correct integral for constant function', () => {
      const data: WaveformPoint[] = [
        { time: 0, value: 10 },
        { time: 1, value: 10 },
        { time: 2, value: 10 },
      ];

      const integral = waveformMath.integrate(data);
      expect(integral).toBe(20); // 10 * 2 seconds
    });

    it('should calculate correct integral for linear ramp', () => {
      const data = createLinearRamp(0, 10, 11); // 0 to 10 over 0.1 seconds

      const integral = waveformMath.integrate(data);
      // For linear ramp from 0 to 10 over 0.1s, integral = 0.5 * 10 * 0.1 = 0.5
      expect(integral).toBeCloseTo(0.5, 1);
    });

    it('should return 0 for insufficient data', () => {
      expect(waveformMath.integrate([])).toBe(0);
      expect(waveformMath.integrate([{ time: 0, value: 10 }])).toBe(0);
    });
  });

  describe('differentiate', () => {
    it('should calculate correct derivative for linear ramp', () => {
      const data = createLinearRamp(0, 10, 101);
      const derivative = waveformMath.differentiate(data);

      // Derivative of linear ramp should be constant
      expect(derivative.length).toBeGreaterThan(0);
      for (const point of derivative) {
        expect(point.value).toBeCloseTo(1000, 0); // 10 / 0.01
      }
    });

    it('should return empty for insufficient data', () => {
      expect(waveformMath.differentiate([])).toEqual([]);
      expect(waveformMath.differentiate([{ time: 0, value: 10 }])).toEqual([]);
    });
  });

  describe('findPeaks', () => {
    it('should find peaks in sine wave', () => {
      const data = createSineWave(2, 10, 200, 1); // 2Hz sine, should have 2 peaks
      const peaks = waveformMath.findPeaks(data, 5, 0.3);

      expect(peaks.length).toBe(2);
      for (const peak of peaks) {
        expect(peak.value).toBeCloseTo(10, 0);
      }
    });

    it('should respect minHeight threshold', () => {
      const data: WaveformPoint[] = [
        { time: 0, value: 0 },
        { time: 1, value: 5 },
        { time: 2, value: 0 },
        { time: 3, value: 15 },
        { time: 4, value: 0 },
      ];

      const peaksAbove10 = waveformMath.findPeaks(data, 10, 0);
      expect(peaksAbove10.length).toBe(1);
      expect(peaksAbove10[0].value).toBe(15);
    });

    it('should respect minDistance', () => {
      const data: WaveformPoint[] = [
        { time: 0, value: 0 },
        { time: 0.1, value: 10 },
        { time: 0.2, value: 0 },
        { time: 0.3, value: 10 },
        { time: 0.4, value: 0 },
      ];

      const peaks = waveformMath.findPeaks(data, 0, 0.25);
      expect(peaks.length).toBe(1);
    });
  });

  describe('findValleys', () => {
    it('should find valleys in sine wave', () => {
      const data = createSineWave(2, 10, 200, 1);
      const valleys = waveformMath.findValleys(data, 0, 0.3);

      expect(valleys.length).toBe(2);
      for (const valley of valleys) {
        expect(valley.value).toBeCloseTo(-10, 0);
      }
    });
  });

  describe('calculateRespiratoryRate', () => {
    it('should calculate correct rate from periodic waveform', () => {
      // Create 3 breaths over 15 seconds = 12 breaths/min
      const data: WaveformPoint[] = [];
      for (let i = 0; i < 150; i++) {
        const time = i * 0.1;
        const value = 20 * Math.sin((2 * Math.PI * time) / 5) + 10; // Period = 5s
        data.push({ time, value });
      }

      const rr = waveformMath.calculateRespiratoryRate(data);
      expect(rr).toBeCloseTo(12, 0);
    });
  });

  describe('calculateTidalVolume', () => {
    it('should separate inspired and expired volumes', () => {
      // Simplified flow waveform: positive during inspiration, negative during expiration
      const data: WaveformPoint[] = [
        { time: 0, value: 30 },
        { time: 1, value: 30 },
        { time: 2, value: -30 },
        { time: 3, value: -30 },
      ];

      const { inspired, expired } = waveformMath.calculateTidalVolume(data);

      expect(inspired).toBeGreaterThan(0);
      expect(expired).toBeGreaterThan(0);
    });
  });

  describe('calculateCompliance', () => {
    it('should calculate correct compliance', () => {
      const compliance = waveformMath.calculateCompliance(25, 5, 500);
      // 500 / (25 - 5) = 25 mL/cmH2O
      expect(compliance).toBe(25);
    });

    it('should return 0 for invalid pressure difference', () => {
      expect(waveformMath.calculateCompliance(5, 5, 500)).toBe(0);
      expect(waveformMath.calculateCompliance(3, 5, 500)).toBe(0);
    });
  });

  describe('calculateResistance', () => {
    it('should calculate correct resistance', () => {
      // R = (40 - 30) / (60 / 60) = 10 cmH2O/(L/s)
      const resistance = waveformMath.calculateResistance(40, 30, 60);
      expect(resistance).toBe(10);
    });

    it('should return 0 for zero flow', () => {
      expect(waveformMath.calculateResistance(40, 30, 0)).toBe(0);
    });
  });

  describe('movingAverage', () => {
    it('should smooth noisy data', () => {
      const data: WaveformPoint[] = [
        { time: 0, value: 10 },
        { time: 1, value: 12 },
        { time: 2, value: 8 },
        { time: 3, value: 11 },
        { time: 4, value: 9 },
      ];

      const smoothed = waveformMath.movingAverage(data, 3);

      expect(smoothed.length).toBe(data.length);
      // Middle values should be averaged
      expect(smoothed[2].value).toBe(10); // (12 + 8 + 11) / 3
    });

    it('should return original data if too short', () => {
      const data: WaveformPoint[] = [
        { time: 0, value: 10 },
        { time: 1, value: 20 },
      ];

      const result = waveformMath.movingAverage(data, 5);
      expect(result).toEqual(data);
    });
  });

  describe('resample', () => {
    it('should downsample data correctly', () => {
      const data = createLinearRamp(0, 100, 101);
      const resampled = waveformMath.resample(data, 11);

      expect(resampled.length).toBe(11);
      expect(resampled[0].value).toBe(0);
      expect(resampled[10].value).toBe(100);
    });

    it('should handle edge cases', () => {
      expect(waveformMath.resample([], 10)).toEqual([]);
      expect(waveformMath.resample([{ time: 0, value: 5 }], 0)).toEqual([]);
    });
  });

  describe('calculateMeanPressure', () => {
    it('should calculate mean pressure', () => {
      const data: WaveformPoint[] = [
        { time: 0, value: 10 },
        { time: 1, value: 20 },
        { time: 2, value: 30 },
      ];

      const mean = waveformMath.calculateMeanPressure(data);
      expect(mean).toBe(20);
    });
  });

  describe('clearCaches', () => {
    it('should clear all caches without error', () => {
      // Populate caches
      const data = createSineWave(1, 10, 100, 1);
      waveformMath.calculateStats(data);
      waveformMath.integrate(data);
      waveformMath.differentiate(data);
      waveformMath.findPeaks(data);

      // Clear should not throw
      expect(() => waveformMath.clearCaches()).not.toThrow();
    });
  });
});
