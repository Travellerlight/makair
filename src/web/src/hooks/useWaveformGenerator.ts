import { useRef, useCallback, useMemo } from 'react';
import { CircularBuffer } from '../utils/CircularBuffer';
import type { WaveformPoint, WaveformType, BreathingPhase } from '../types';

export interface WaveformGeneratorConfig {
  /** Buffer capacity for each waveform type */
  bufferSize?: number;
  /** Sample rate in Hz */
  sampleRate?: number;
  /** Time window to display in seconds */
  displayWindow?: number;
}

export interface WaveformBuffers {
  pressure: CircularBuffer<WaveformPoint>;
  flow: CircularBuffer<WaveformPoint>;
  volume: CircularBuffer<WaveformPoint>;
}

export interface WaveformGeneratorResult {
  /** Add a new data point to a specific waveform */
  addPoint: (type: WaveformType, value: number) => void;
  /** Add points to all waveforms at once */
  addPoints: (pressure: number, flow: number, volume: number) => void;
  /** Get current waveform data as arrays */
  getWaveforms: () => { pressure: WaveformPoint[]; flow: WaveformPoint[]; volume: WaveformPoint[] };
  /** Get a specific waveform's data */
  getWaveform: (type: WaveformType) => WaveformPoint[];
  /** Clear all waveform data */
  clearAll: () => void;
  /** Clear a specific waveform */
  clear: (type: WaveformType) => void;
  /** Get the last N points from a waveform */
  getLastPoints: (type: WaveformType, count: number) => WaveformPoint[];
  /** Get current time reference */
  getCurrentTime: () => number;
  /** Reset time reference */
  resetTime: () => void;
  /** Generate simulated waveform data for testing */
  generateSimulatedData: (phase: BreathingPhase, settings: SimulationSettings) => void;
}

export interface SimulationSettings {
  peakPressure: number;
  peep: number;
  tidalVolume: number;
  inspiratoryTime: number;
  respiratoryRate: number;
}

const DEFAULT_CONFIG: Required<WaveformGeneratorConfig> = {
  bufferSize: 1000,
  sampleRate: 50, // 50 Hz
  displayWindow: 10, // 10 seconds
};

/**
 * Custom hook for generating and managing ventilator waveform data
 * with efficient circular buffer storage.
 */
export function useWaveformGenerator(
  config: WaveformGeneratorConfig = {}
): WaveformGeneratorResult {
  const { bufferSize, sampleRate } = { ...DEFAULT_CONFIG, ...config };

  // Create circular buffers for each waveform type
  const buffersRef = useRef<WaveformBuffers>({
    pressure: new CircularBuffer<WaveformPoint>(bufferSize),
    flow: new CircularBuffer<WaveformPoint>(bufferSize),
    volume: new CircularBuffer<WaveformPoint>(bufferSize),
  });

  // Time tracking
  const startTimeRef = useRef<number>(performance.now());
  const sampleIntervalRef = useRef<number>(1000 / sampleRate);

  const getCurrentTime = useCallback((): number => {
    return (performance.now() - startTimeRef.current) / 1000;
  }, []);

  const resetTime = useCallback((): void => {
    startTimeRef.current = performance.now();
  }, []);

  const addPoint = useCallback((type: WaveformType, value: number): void => {
    const time = getCurrentTime();
    buffersRef.current[type].push({ time, value });
  }, [getCurrentTime]);

  const addPoints = useCallback(
    (pressure: number, flow: number, volume: number): void => {
      const time = getCurrentTime();
      buffersRef.current.pressure.push({ time, value: pressure });
      buffersRef.current.flow.push({ time, value: flow });
      buffersRef.current.volume.push({ time, value: volume });
    },
    [getCurrentTime]
  );

  const getWaveforms = useCallback(() => {
    return {
      pressure: buffersRef.current.pressure.toArray(),
      flow: buffersRef.current.flow.toArray(),
      volume: buffersRef.current.volume.toArray(),
    };
  }, []);

  const getWaveform = useCallback((type: WaveformType): WaveformPoint[] => {
    return buffersRef.current[type].toArray();
  }, []);

  const clearAll = useCallback((): void => {
    buffersRef.current.pressure.clear();
    buffersRef.current.flow.clear();
    buffersRef.current.volume.clear();
  }, []);

  const clear = useCallback((type: WaveformType): void => {
    buffersRef.current[type].clear();
  }, []);

  const getLastPoints = useCallback(
    (type: WaveformType, count: number): WaveformPoint[] => {
      return buffersRef.current[type].getLast(count);
    },
    []
  );

  const generateSimulatedData = useCallback(
    (phase: BreathingPhase, settings: SimulationSettings): void => {
      const time = getCurrentTime();
      const { peakPressure, peep, tidalVolume, inspiratoryTime, respiratoryRate } = settings;

      // Calculate cycle parameters
      const cycleDuration = 60 / respiratoryRate;
      const expiratoryTime = cycleDuration - inspiratoryTime;
      const cycleTime = time % cycleDuration;

      let pressure: number;
      let flow: number;
      let volume: number;

      if (phase === 'inspiration' || cycleTime < inspiratoryTime) {
        // Inspiration phase
        const inspProgress = cycleTime / inspiratoryTime;
        const riseProgress = Math.min(inspProgress * 5, 1); // Fast rise

        pressure = peep + (peakPressure - peep) * riseProgress;
        flow = 60 * (1 - inspProgress * 0.5); // Decelerating flow pattern
        volume = tidalVolume * inspProgress;
      } else if (phase === 'pause') {
        // Inspiratory pause
        pressure = peakPressure * 0.95; // Plateau pressure
        flow = 0;
        volume = tidalVolume;
      } else {
        // Expiration phase
        const expProgress = (cycleTime - inspiratoryTime) / expiratoryTime;
        const expDecay = Math.exp(-3 * expProgress);

        pressure = peep + (peakPressure - peep) * 0.3 * expDecay;
        flow = -40 * expDecay; // Negative flow during expiration
        volume = tidalVolume * (1 - expProgress);
      }

      // Add some realistic noise
      const noise = (Math.random() - 0.5) * 0.5;
      pressure += noise;
      flow += noise * 2;

      buffersRef.current.pressure.push({ time, value: pressure });
      buffersRef.current.flow.push({ time, value: flow });
      buffersRef.current.volume.push({ time, value: Math.max(0, volume) });
    },
    [getCurrentTime]
  );

  return useMemo(
    () => ({
      addPoint,
      addPoints,
      getWaveforms,
      getWaveform,
      clearAll,
      clear,
      getLastPoints,
      getCurrentTime,
      resetTime,
      generateSimulatedData,
    }),
    [
      addPoint,
      addPoints,
      getWaveforms,
      getWaveform,
      clearAll,
      clear,
      getLastPoints,
      getCurrentTime,
      resetTime,
      generateSimulatedData,
    ]
  );
}

export default useWaveformGenerator;
