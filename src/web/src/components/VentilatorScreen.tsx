import React, { useEffect, useRef, useCallback } from 'react';
import { useVentilator } from '../context';
import { StatusBar } from './StatusBar';
import { WaveformCanvas } from './WaveformCanvas';
import { MeasurementsPanel } from './MeasurementsPanel';
import { SettingsPanel } from './SettingsPanel';
import { AlarmPanel } from './AlarmPanel';
import { ControlPanel } from './ControlPanel';
import { useWaveformGenerator } from '../hooks';

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column' as const,
    height: '100vh',
    backgroundColor: '#0a0a1a',
    color: '#fff',
    overflow: 'hidden',
  },
  main: {
    display: 'flex',
    flex: 1,
    padding: '12px',
    gap: '12px',
    overflow: 'hidden',
  },
  leftPanel: {
    display: 'flex',
    flexDirection: 'column' as const,
    flex: 2,
    gap: '12px',
    overflow: 'hidden',
  },
  waveformContainer: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '8px',
    backgroundColor: '#1a1a2e',
    borderRadius: '8px',
    padding: '12px',
    overflow: 'hidden',
  },
  waveformTitle: {
    fontSize: '12px',
    color: '#888',
    marginBottom: '4px',
  },
  rightPanel: {
    display: 'flex',
    flexDirection: 'column' as const,
    flex: 1,
    gap: '12px',
    overflow: 'auto',
    maxWidth: '400px',
  },
};

export function VentilatorScreen(): React.ReactElement {
  const { state, actions, batchedDispatch } = useVentilator();
  const waveformGenerator = useWaveformGenerator();
  const animationFrameRef = useRef<number | null>(null);
  const lastUpdateRef = useRef<number>(0);

  // Simulation loop
  const simulationLoop = useCallback(() => {
    if (!state.running) {
      animationFrameRef.current = requestAnimationFrame(simulationLoop);
      return;
    }

    const now = performance.now();
    const deltaTime = now - lastUpdateRef.current;

    // Update at ~50Hz
    if (deltaTime >= 20) {
      lastUpdateRef.current = now;

      const { settings } = state;
      const cycleDuration = 60 / settings.respiratoryRate;
      const time = (now / 1000) % cycleDuration;

      // Determine breathing phase
      let phase: 'inspiration' | 'pause' | 'expiration' | 'end-expiratory-pause';
      if (time < settings.inspiratoryTime) {
        phase = 'inspiration';
      } else if (time < settings.inspiratoryTime + 0.1) {
        phase = 'pause';
      } else if (time < cycleDuration - 0.1) {
        phase = 'expiration';
      } else {
        phase = 'end-expiratory-pause';
      }

      // Generate simulated waveform data
      waveformGenerator.generateSimulatedData(phase, {
        peakPressure: settings.inspiratoryPressure,
        peep: settings.peep,
        tidalVolume: settings.tidalVolume,
        inspiratoryTime: settings.inspiratoryTime,
        respiratoryRate: settings.respiratoryRate,
      });

      // Get waveform data
      const waveforms = waveformGenerator.getWaveforms();

      // Calculate simulated measurements
      const inspiratoryProgress = time / settings.inspiratoryTime;
      const peakPressure = settings.inspiratoryPressure;
      const plateauPressure = peakPressure * 0.9;
      const meanPressure = (peakPressure + settings.peep) / 2;

      // Update state with batched dispatch for performance
      batchedDispatch([
        { type: 'SET_PHASE', payload: phase },
        {
          type: 'UPDATE_MEASUREMENTS',
          payload: {
            peakPressure: peakPressure + (Math.random() - 0.5),
            plateauPressure,
            meanPressure,
            peep: settings.peep + (Math.random() - 0.5) * 0.5,
            tidalVolumeInspired: settings.tidalVolume + (Math.random() - 0.5) * 20,
            tidalVolumeExpired: settings.tidalVolume + (Math.random() - 0.5) * 20,
            minuteVolume:
              (settings.tidalVolume * settings.respiratoryRate) / 1000,
            respiratoryRate: settings.respiratoryRate,
            ieRatioMeasured: settings.ieRatio,
            compliance: 50 + (Math.random() - 0.5) * 10,
            resistance: 10 + (Math.random() - 0.5) * 2,
            fio2Measured: settings.fio2,
            spo2: 96 + (Math.random() - 0.5) * 2,
            etco2: 38 + (Math.random() - 0.5) * 4,
          },
        },
      ]);
    }

    animationFrameRef.current = requestAnimationFrame(simulationLoop);
  }, [state.running, state.settings, waveformGenerator, batchedDispatch]);

  // Start/stop simulation loop
  useEffect(() => {
    animationFrameRef.current = requestAnimationFrame(simulationLoop);
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [simulationLoop]);

  // Reset waveform data when stopping
  useEffect(() => {
    if (!state.running) {
      waveformGenerator.clearAll();
      waveformGenerator.resetTime();
    }
  }, [state.running, waveformGenerator]);

  return (
    <div style={styles.container}>
      <StatusBar />

      <div style={styles.main}>
        <div style={styles.leftPanel}>
          <div style={styles.waveformContainer}>
            <div style={styles.waveformTitle}>PRESSURE (cmH2O)</div>
            <WaveformCanvas
              data={waveformGenerator.getWaveform('pressure')}
              color="#4fc3f7"
              minValue={-5}
              maxValue={50}
              gridLines={5}
            />
          </div>

          <div style={styles.waveformContainer}>
            <div style={styles.waveformTitle}>FLOW (L/min)</div>
            <WaveformCanvas
              data={waveformGenerator.getWaveform('flow')}
              color="#81c784"
              minValue={-80}
              maxValue={80}
              gridLines={4}
            />
          </div>

          <div style={styles.waveformContainer}>
            <div style={styles.waveformTitle}>VOLUME (mL)</div>
            <WaveformCanvas
              data={waveformGenerator.getWaveform('volume')}
              color="#ffb74d"
              minValue={0}
              maxValue={800}
              gridLines={4}
            />
          </div>
        </div>

        <div style={styles.rightPanel}>
          <ControlPanel />
          <MeasurementsPanel />
          <AlarmPanel />
          <SettingsPanel />
        </div>
      </div>
    </div>
  );
}
