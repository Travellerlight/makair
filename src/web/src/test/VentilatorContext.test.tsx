import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import React, { ReactNode } from 'react';
import {
  VentilatorProvider,
  useVentilator,
  useVentilatorSettings,
  useVentilatorMeasurements,
  useActiveAlarms,
} from '../context/VentilatorContext';
import type { Alarm } from '../types';

// Wrapper component for testing hooks
function createWrapper() {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <VentilatorProvider>{children}</VentilatorProvider>;
  };
}

describe('VentilatorContext', () => {
  describe('useVentilator', () => {
    it('should throw error when used outside provider', () => {
      // We need to suppress the error boundary
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      expect(() => {
        renderHook(() => useVentilator());
      }).toThrow('useVentilator must be used within a VentilatorProvider');

      consoleSpy.mockRestore();
    });

    it('should return initial state', () => {
      const { result } = renderHook(() => useVentilator(), {
        wrapper: createWrapper(),
      });

      expect(result.current.state).toBeDefined();
      expect(result.current.state.settings).toBeDefined();
      expect(result.current.state.measurements).toBeDefined();
      expect(result.current.state.alarms).toEqual([]);
      expect(result.current.state.running).toBe(false);
      expect(result.current.state.standby).toBe(true);
    });

    it('should provide action creators', () => {
      const { result } = renderHook(() => useVentilator(), {
        wrapper: createWrapper(),
      });

      expect(result.current.actions.setSettings).toBeDefined();
      expect(result.current.actions.updateMeasurements).toBeDefined();
      expect(result.current.actions.setPatient).toBeDefined();
      expect(result.current.actions.addAlarm).toBeDefined();
    });
  });

  describe('actions.setSettings', () => {
    it('should update ventilator settings', () => {
      const { result } = renderHook(() => useVentilator(), {
        wrapper: createWrapper(),
      });

      act(() => {
        result.current.actions.setSettings({ tidalVolume: 600 });
      });

      expect(result.current.state.settings.tidalVolume).toBe(600);
    });

    it('should merge partial settings', () => {
      const { result } = renderHook(() => useVentilator(), {
        wrapper: createWrapper(),
      });

      const originalPeep = result.current.state.settings.peep;

      act(() => {
        result.current.actions.setSettings({ tidalVolume: 600 });
      });

      expect(result.current.state.settings.tidalVolume).toBe(600);
      expect(result.current.state.settings.peep).toBe(originalPeep);
    });
  });

  describe('actions.updateMeasurements', () => {
    it('should update measurements', () => {
      const { result } = renderHook(() => useVentilator(), {
        wrapper: createWrapper(),
      });

      act(() => {
        result.current.actions.updateMeasurements({ peakPressure: 25 });
      });

      expect(result.current.state.measurements.peakPressure).toBe(25);
    });
  });

  describe('actions.setRunning', () => {
    it('should set running state and clear standby', () => {
      const { result } = renderHook(() => useVentilator(), {
        wrapper: createWrapper(),
      });

      act(() => {
        result.current.actions.setRunning(true);
      });

      expect(result.current.state.running).toBe(true);
      expect(result.current.state.standby).toBe(false);
    });
  });

  describe('actions.setStandby', () => {
    it('should set standby state and clear running', () => {
      const { result } = renderHook(() => useVentilator(), {
        wrapper: createWrapper(),
      });

      // First start running
      act(() => {
        result.current.actions.setRunning(true);
      });

      // Then set standby
      act(() => {
        result.current.actions.setStandby(true);
      });

      expect(result.current.state.standby).toBe(true);
      expect(result.current.state.running).toBe(false);
    });
  });

  describe('alarm management', () => {
    const testAlarm: Alarm = {
      id: 'test-alarm-1',
      code: 'TEST_ALARM',
      message: 'Test alarm message',
      severity: 'medium',
      category: 'system',
      timestamp: Date.now(),
      acknowledged: false,
      active: true,
    };

    it('should add alarm', () => {
      const { result } = renderHook(() => useVentilator(), {
        wrapper: createWrapper(),
      });

      act(() => {
        result.current.actions.addAlarm(testAlarm);
      });

      expect(result.current.state.alarms).toHaveLength(1);
      expect(result.current.state.alarms[0].code).toBe('TEST_ALARM');
    });

    it('should not add duplicate alarm', () => {
      const { result } = renderHook(() => useVentilator(), {
        wrapper: createWrapper(),
      });

      act(() => {
        result.current.actions.addAlarm(testAlarm);
        result.current.actions.addAlarm({ ...testAlarm, id: 'test-alarm-2' });
      });

      expect(result.current.state.alarms).toHaveLength(1);
    });

    it('should acknowledge alarm', () => {
      const { result } = renderHook(() => useVentilator(), {
        wrapper: createWrapper(),
      });

      act(() => {
        result.current.actions.addAlarm(testAlarm);
      });

      act(() => {
        result.current.actions.acknowledgeAlarm(testAlarm.id);
      });

      expect(result.current.state.alarms[0].acknowledged).toBe(true);
    });

    it('should clear alarm', () => {
      const { result } = renderHook(() => useVentilator(), {
        wrapper: createWrapper(),
      });

      act(() => {
        result.current.actions.addAlarm(testAlarm);
      });

      act(() => {
        result.current.actions.clearAlarm(testAlarm.id);
      });

      expect(result.current.state.alarms[0].active).toBe(false);
    });

    it('should clear all alarms', () => {
      const { result } = renderHook(() => useVentilator(), {
        wrapper: createWrapper(),
      });

      act(() => {
        result.current.actions.addAlarm(testAlarm);
        result.current.actions.addAlarm({
          ...testAlarm,
          id: 'test-alarm-2',
          code: 'TEST_ALARM_2',
        });
      });

      act(() => {
        result.current.actions.clearAllAlarms();
      });

      expect(result.current.state.alarms.every((a) => !a.active)).toBe(true);
    });
  });

  describe('useActiveAlarms', () => {
    it('should filter active alarms', () => {
      const wrapper = createWrapper();
      const { result: contextResult } = renderHook(() => useVentilator(), {
        wrapper,
      });

      act(() => {
        contextResult.current.actions.addAlarm({
          id: 'active-1',
          code: 'ACTIVE',
          message: 'Active alarm',
          severity: 'high',
          category: 'pressure',
          timestamp: Date.now(),
          acknowledged: false,
          active: true,
        });
      });

      const { result: alarmsResult } = renderHook(() => useActiveAlarms(), {
        wrapper,
      });

      expect(alarmsResult.current.length).toBe(1);
      expect(alarmsResult.current[0].active).toBe(true);
    });
  });

  describe('useVentilatorSettings', () => {
    it('should return settings', () => {
      const { result } = renderHook(() => useVentilatorSettings(), {
        wrapper: createWrapper(),
      });

      expect(result.current.mode).toBeDefined();
      expect(result.current.tidalVolume).toBeDefined();
      expect(result.current.peep).toBeDefined();
    });
  });

  describe('useVentilatorMeasurements', () => {
    it('should return measurements', () => {
      const { result } = renderHook(() => useVentilatorMeasurements(), {
        wrapper: createWrapper(),
      });

      expect(result.current.peakPressure).toBeDefined();
      expect(result.current.tidalVolumeInspired).toBeDefined();
    });
  });

  describe('batchUpdate', () => {
    it('should update multiple state sections at once', () => {
      const { result } = renderHook(() => useVentilator(), {
        wrapper: createWrapper(),
      });

      act(() => {
        result.current.actions.batchUpdate({
          running: true,
          phase: 'inspiration',
        });
      });

      expect(result.current.state.running).toBe(true);
      expect(result.current.state.phase).toBe('inspiration');
    });
  });

  describe('VentilatorProvider with initialStateOverride', () => {
    it('should merge initial state override', () => {
      const WrapperWithOverride = ({ children }: { children: ReactNode }) => (
        <VentilatorProvider
          initialStateOverride={{
            settings: { tidalVolume: 700 },
            running: true,
          }}
        >
          {children}
        </VentilatorProvider>
      );

      const { result } = renderHook(() => useVentilator(), {
        wrapper: WrapperWithOverride,
      });

      expect(result.current.state.settings.tidalVolume).toBe(700);
      expect(result.current.state.running).toBe(true);
    });
  });
});
