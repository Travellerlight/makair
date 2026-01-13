import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  AlarmModel,
  generateAlarmId,
  getSeverityColor,
  getSeverityPriority,
  sortAlarmsBySeverity,
  ALARM_DEFINITIONS,
} from '../models/AlarmModel';
import type { Alarm, AlarmThresholds, VentilatorMeasurements } from '../types';

describe('AlarmModel', () => {
  let alarmModel: AlarmModel;
  let mockDispatch: ReturnType<typeof vi.fn>;

  const defaultMeasurements: VentilatorMeasurements = {
    peakPressure: 20,
    plateauPressure: 18,
    meanPressure: 12,
    peep: 5,
    tidalVolumeInspired: 500,
    tidalVolumeExpired: 490,
    minuteVolume: 7,
    respiratoryRate: 14,
    ieRatioMeasured: 0.5,
    compliance: 50,
    resistance: 10,
    fio2Measured: 0.4,
    etco2: 38,
    spo2: 96,
  };

  const defaultThresholds: AlarmThresholds = {
    pressureHigh: 40,
    pressureLow: 5,
    volumeHigh: 800,
    volumeLow: 200,
    respiratoryRateHigh: 30,
    respiratoryRateLow: 8,
    oxygenHigh: 100,
    oxygenLow: 88,
    peepHigh: 15,
    peepLow: 3,
  };

  beforeEach(() => {
    alarmModel = new AlarmModel();
    mockDispatch = vi.fn();
    alarmModel.setDispatch(mockDispatch);
  });

  describe('createAlarm', () => {
    it('should create an alarm from definition', () => {
      const definition = ALARM_DEFINITIONS[0];
      const alarm = alarmModel.createAlarm(definition);

      expect(alarm.code).toBe(definition.code);
      expect(alarm.message).toBe(definition.message);
      expect(alarm.severity).toBe(definition.severity);
      expect(alarm.category).toBe(definition.category);
      expect(alarm.acknowledged).toBe(false);
      expect(alarm.active).toBe(true);
      expect(alarm.id).toBeDefined();
      expect(alarm.timestamp).toBeDefined();
    });
  });

  describe('triggerAlarm', () => {
    it('should trigger a new alarm', () => {
      const definition = ALARM_DEFINITIONS[0];
      const alarm = alarmModel.triggerAlarm(definition);

      expect(alarm).not.toBeNull();
      expect(mockDispatch).toHaveBeenCalledWith({
        type: 'ADD_ALARM',
        payload: alarm,
      });
    });

    it('should not trigger duplicate alarm', () => {
      const definition = ALARM_DEFINITIONS[0];
      alarmModel.triggerAlarm(definition);
      const duplicate = alarmModel.triggerAlarm(definition);

      expect(duplicate).toBeNull();
      expect(mockDispatch).toHaveBeenCalledTimes(1);
    });
  });

  describe('acknowledgeAlarm', () => {
    it('should acknowledge an active alarm', () => {
      const definition = ALARM_DEFINITIONS[0];
      const alarm = alarmModel.triggerAlarm(definition);

      const result = alarmModel.acknowledgeAlarm(alarm!.id);

      expect(result).toBe(true);
      expect(mockDispatch).toHaveBeenCalledWith({
        type: 'ACKNOWLEDGE_ALARM',
        payload: alarm!.id,
      });
    });

    it('should return false for non-existent alarm', () => {
      const result = alarmModel.acknowledgeAlarm('nonexistent');
      expect(result).toBe(false);
    });
  });

  describe('clearAlarm', () => {
    it('should clear an active alarm', () => {
      const definition = ALARM_DEFINITIONS[0];
      const alarm = alarmModel.triggerAlarm(definition);

      const result = alarmModel.clearAlarm(alarm!.id);

      expect(result).toBe(true);
      expect(alarmModel.getActiveAlarms()).toHaveLength(0);
    });
  });

  describe('clearAllAlarms', () => {
    it('should clear all active alarms', () => {
      alarmModel.triggerAlarm(ALARM_DEFINITIONS[0]);
      alarmModel.triggerAlarm(ALARM_DEFINITIONS[1]);

      alarmModel.clearAllAlarms();

      expect(alarmModel.getActiveAlarms()).toHaveLength(0);
      expect(mockDispatch).toHaveBeenCalledWith({ type: 'CLEAR_ALL_ALARMS' });
    });
  });

  describe('getAlarmsBySeverity', () => {
    it('should filter alarms by severity', () => {
      // Trigger alarms with different severities
      const highDef = ALARM_DEFINITIONS.find((d) => d.severity === 'high');
      const medDef = ALARM_DEFINITIONS.find((d) => d.severity === 'medium');

      if (highDef) alarmModel.triggerAlarm(highDef);
      if (medDef) alarmModel.triggerAlarm(medDef);

      const highAlarms = alarmModel.getAlarmsBySeverity('high');
      const medAlarms = alarmModel.getAlarmsBySeverity('medium');

      expect(highAlarms.every((a) => a.severity === 'high')).toBe(true);
      expect(medAlarms.every((a) => a.severity === 'medium')).toBe(true);
    });
  });

  describe('checkMeasurements', () => {
    it('should trigger alarm for high pressure', () => {
      const highPressureMeasurements = {
        ...defaultMeasurements,
        peakPressure: 45,
      };

      const triggered = alarmModel.checkMeasurements(
        highPressureMeasurements,
        defaultThresholds
      );

      expect(triggered.some((a) => a.code === 'PRES_HIGH')).toBe(true);
    });

    it('should trigger alarm for low SpO2', () => {
      const lowSpO2Measurements = {
        ...defaultMeasurements,
        spo2: 85,
      };

      const triggered = alarmModel.checkMeasurements(
        lowSpO2Measurements,
        defaultThresholds
      );

      expect(triggered.some((a) => a.code === 'SPO2_LOW')).toBe(true);
    });

    it('should clear alarm when condition resolves', () => {
      // First trigger the alarm
      const highPressureMeasurements = {
        ...defaultMeasurements,
        peakPressure: 45,
      };
      alarmModel.checkMeasurements(highPressureMeasurements, defaultThresholds);
      expect(alarmModel.getActiveAlarms().some((a) => a.code === 'PRES_HIGH')).toBe(true);

      // Then resolve the condition
      alarmModel.checkMeasurements(defaultMeasurements, defaultThresholds);
      expect(alarmModel.getActiveAlarms().some((a) => a.code === 'PRES_HIGH')).toBe(false);
    });
  });

  describe('hasCriticalAlarms', () => {
    it('should detect critical alarms', () => {
      const criticalDef = ALARM_DEFINITIONS.find((d) => d.severity === 'critical');
      if (criticalDef) {
        alarmModel.triggerAlarm(criticalDef);
        expect(alarmModel.hasCriticalAlarms()).toBe(true);
      }
    });

    it('should return false when no critical alarms', () => {
      const medDef = ALARM_DEFINITIONS.find((d) => d.severity === 'medium');
      if (medDef) {
        alarmModel.triggerAlarm(medDef);
        expect(alarmModel.hasCriticalAlarms()).toBe(false);
      }
    });
  });

  describe('getHighestSeverity', () => {
    it('should return highest severity among active alarms', () => {
      const highDef = ALARM_DEFINITIONS.find((d) => d.severity === 'high');
      const medDef = ALARM_DEFINITIONS.find((d) => d.severity === 'medium');

      if (medDef) alarmModel.triggerAlarm(medDef);
      expect(alarmModel.getHighestSeverity()).toBe('medium');

      if (highDef) alarmModel.triggerAlarm(highDef);
      expect(alarmModel.getHighestSeverity()).toBe('high');
    });

    it('should return null when no alarms', () => {
      expect(alarmModel.getHighestSeverity()).toBeNull();
    });
  });
});

describe('generateAlarmId', () => {
  it('should generate unique IDs', () => {
    const id1 = generateAlarmId();
    const id2 = generateAlarmId();
    expect(id1).not.toBe(id2);
  });
});

describe('getSeverityColor', () => {
  it('should return correct colors for severities', () => {
    expect(getSeverityColor('critical')).toBe('#ff0000');
    expect(getSeverityColor('high')).toBe('#ff6600');
    expect(getSeverityColor('medium')).toBe('#ffcc00');
    expect(getSeverityColor('low')).toBe('#00ccff');
  });
});

describe('getSeverityPriority', () => {
  it('should return lower number for higher severity', () => {
    expect(getSeverityPriority('critical')).toBeLessThan(getSeverityPriority('high'));
    expect(getSeverityPriority('high')).toBeLessThan(getSeverityPriority('medium'));
    expect(getSeverityPriority('medium')).toBeLessThan(getSeverityPriority('low'));
  });
});

describe('sortAlarmsBySeverity', () => {
  it('should sort alarms with critical first', () => {
    const alarms: Alarm[] = [
      {
        id: '1',
        code: 'LOW1',
        message: 'Low',
        severity: 'low',
        category: 'system',
        timestamp: Date.now(),
        acknowledged: false,
        active: true,
      },
      {
        id: '2',
        code: 'CRIT1',
        message: 'Critical',
        severity: 'critical',
        category: 'system',
        timestamp: Date.now(),
        acknowledged: false,
        active: true,
      },
      {
        id: '3',
        code: 'MED1',
        message: 'Medium',
        severity: 'medium',
        category: 'system',
        timestamp: Date.now(),
        acknowledged: false,
        active: true,
      },
    ];

    const sorted = sortAlarmsBySeverity(alarms);

    expect(sorted[0].severity).toBe('critical');
    expect(sorted[1].severity).toBe('medium');
    expect(sorted[2].severity).toBe('low');
  });
});
