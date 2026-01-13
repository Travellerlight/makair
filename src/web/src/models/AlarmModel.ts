import type {
  Alarm,
  AlarmSeverity,
  AlarmCategory,
  AlarmThresholds,
  VentilatorMeasurements,
  VentilatorAction,
} from '../types';

/**
 * Alarm code definitions with metadata
 */
export interface AlarmDefinition {
  code: string;
  message: string;
  severity: AlarmSeverity;
  category: AlarmCategory;
  condition: (
    measurements: VentilatorMeasurements,
    thresholds: AlarmThresholds
  ) => boolean;
}

// Generate unique alarm ID
let alarmIdCounter = 0;
export function generateAlarmId(): string {
  return `alarm_${Date.now()}_${++alarmIdCounter}`;
}

/**
 * Predefined alarm definitions for ventilator conditions
 */
export const ALARM_DEFINITIONS: AlarmDefinition[] = [
  // Pressure alarms
  {
    code: 'PRES_HIGH',
    message: 'High airway pressure',
    severity: 'high',
    category: 'pressure',
    condition: (m, t) => m.peakPressure > t.pressureHigh,
  },
  {
    code: 'PRES_LOW',
    message: 'Low airway pressure',
    severity: 'medium',
    category: 'pressure',
    condition: (m, t) => m.peakPressure > 0 && m.peakPressure < t.pressureLow,
  },
  {
    code: 'PEEP_HIGH',
    message: 'PEEP above limit',
    severity: 'medium',
    category: 'pressure',
    condition: (m, t) => m.peep > t.peepHigh,
  },
  {
    code: 'PEEP_LOW',
    message: 'PEEP below limit',
    severity: 'medium',
    category: 'pressure',
    condition: (m, t) => m.peep > 0 && m.peep < t.peepLow,
  },

  // Volume alarms
  {
    code: 'VOL_HIGH',
    message: 'High tidal volume',
    severity: 'medium',
    category: 'volume',
    condition: (m, t) => m.tidalVolumeExpired > t.volumeHigh,
  },
  {
    code: 'VOL_LOW',
    message: 'Low tidal volume',
    severity: 'high',
    category: 'volume',
    condition: (m, t) =>
      m.tidalVolumeExpired > 0 && m.tidalVolumeExpired < t.volumeLow,
  },

  // Respiratory rate alarms
  {
    code: 'RR_HIGH',
    message: 'High respiratory rate',
    severity: 'medium',
    category: 'patient',
    condition: (m, t) => m.respiratoryRate > t.respiratoryRateHigh,
  },
  {
    code: 'RR_LOW',
    message: 'Low respiratory rate',
    severity: 'high',
    category: 'patient',
    condition: (m, t) =>
      m.respiratoryRate > 0 && m.respiratoryRate < t.respiratoryRateLow,
  },

  // Oxygen alarms
  {
    code: 'SPO2_LOW',
    message: 'Low SpO2 - Patient desaturation',
    severity: 'critical',
    category: 'oxygen',
    condition: (m, t) => m.spo2 > 0 && m.spo2 < t.oxygenLow,
  },
  {
    code: 'FIO2_MISMATCH',
    message: 'FiO2 measurement mismatch',
    severity: 'medium',
    category: 'oxygen',
    condition: (m) => Math.abs(m.fio2Measured - 0.21) > 0.1 && m.fio2Measured < 0.18,
  },
];

/**
 * AlarmModel class for managing ventilator alarms
 */
export class AlarmModel {
  private activeAlarms: Map<string, Alarm> = new Map();
  private alarmHistory: Alarm[] = [];
  private readonly maxHistorySize: number = 100;
  private dispatchFn: ((action: VentilatorAction) => void) | null = null;

  /**
   * Set the dispatch function for context integration
   */
  setDispatch(dispatch: (action: VentilatorAction) => void): void {
    this.dispatchFn = dispatch;
  }

  /**
   * Dispatch an action to the context
   */
  private dispatch(action: VentilatorAction): void {
    if (this.dispatchFn) {
      this.dispatchFn(action);
    }
  }

  /**
   * Create a new alarm from a definition
   */
  createAlarm(definition: AlarmDefinition): Alarm {
    return {
      id: generateAlarmId(),
      code: definition.code,
      message: definition.message,
      severity: definition.severity,
      category: definition.category,
      timestamp: Date.now(),
      acknowledged: false,
      active: true,
    };
  }

  /**
   * Trigger an alarm if not already active
   */
  triggerAlarm(definition: AlarmDefinition): Alarm | null {
    // Check if this alarm code is already active
    if (this.activeAlarms.has(definition.code)) {
      return null;
    }

    const alarm = this.createAlarm(definition);
    this.activeAlarms.set(definition.code, alarm);
    this.addToHistory(alarm);
    this.dispatch({ type: 'ADD_ALARM', payload: alarm });

    return alarm;
  }

  /**
   * Acknowledge an alarm
   */
  acknowledgeAlarm(alarmId: string): boolean {
    for (const alarm of this.activeAlarms.values()) {
      if (alarm.id === alarmId) {
        alarm.acknowledged = true;
        this.dispatch({ type: 'ACKNOWLEDGE_ALARM', payload: alarmId });
        return true;
      }
    }
    return false;
  }

  /**
   * Clear (deactivate) an alarm
   */
  clearAlarm(alarmId: string): boolean {
    for (const [code, alarm] of this.activeAlarms.entries()) {
      if (alarm.id === alarmId) {
        alarm.active = false;
        this.activeAlarms.delete(code);
        this.dispatch({ type: 'CLEAR_ALARM', payload: alarmId });
        return true;
      }
    }
    return false;
  }

  /**
   * Clear alarm by code
   */
  clearAlarmByCode(code: string): boolean {
    const alarm = this.activeAlarms.get(code);
    if (alarm) {
      alarm.active = false;
      this.activeAlarms.delete(code);
      this.dispatch({ type: 'CLEAR_ALARM', payload: alarm.id });
      return true;
    }
    return false;
  }

  /**
   * Clear all active alarms
   */
  clearAllAlarms(): void {
    for (const alarm of this.activeAlarms.values()) {
      alarm.active = false;
    }
    this.activeAlarms.clear();
    this.dispatch({ type: 'CLEAR_ALL_ALARMS' });
  }

  /**
   * Get all active alarms
   */
  getActiveAlarms(): Alarm[] {
    return Array.from(this.activeAlarms.values());
  }

  /**
   * Get active alarms by severity
   */
  getAlarmsBySeverity(severity: AlarmSeverity): Alarm[] {
    return this.getActiveAlarms().filter((a) => a.severity === severity);
  }

  /**
   * Get active alarms by category
   */
  getAlarmsByCategory(category: AlarmCategory): Alarm[] {
    return this.getActiveAlarms().filter((a) => a.category === category);
  }

  /**
   * Get unacknowledged alarms
   */
  getUnacknowledgedAlarms(): Alarm[] {
    return this.getActiveAlarms().filter((a) => !a.acknowledged);
  }

  /**
   * Check if there are any critical alarms
   */
  hasCriticalAlarms(): boolean {
    return this.getActiveAlarms().some((a) => a.severity === 'critical');
  }

  /**
   * Get the highest severity among active alarms
   */
  getHighestSeverity(): AlarmSeverity | null {
    const severityOrder: AlarmSeverity[] = ['critical', 'high', 'medium', 'low'];
    const alarms = this.getActiveAlarms();

    for (const severity of severityOrder) {
      if (alarms.some((a) => a.severity === severity)) {
        return severity;
      }
    }
    return null;
  }

  /**
   * Add alarm to history
   */
  private addToHistory(alarm: Alarm): void {
    this.alarmHistory.unshift({ ...alarm });
    if (this.alarmHistory.length > this.maxHistorySize) {
      this.alarmHistory.pop();
    }
  }

  /**
   * Get alarm history
   */
  getAlarmHistory(): Alarm[] {
    return [...this.alarmHistory];
  }

  /**
   * Check measurements against thresholds and trigger alarms
   */
  checkMeasurements(
    measurements: VentilatorMeasurements,
    thresholds: AlarmThresholds
  ): Alarm[] {
    const triggeredAlarms: Alarm[] = [];

    for (const definition of ALARM_DEFINITIONS) {
      const conditionMet = definition.condition(measurements, thresholds);

      if (conditionMet) {
        // Trigger alarm if condition is met
        const alarm = this.triggerAlarm(definition);
        if (alarm) {
          triggeredAlarms.push(alarm);
        }
      } else {
        // Clear alarm if condition is no longer met
        this.clearAlarmByCode(definition.code);
      }
    }

    return triggeredAlarms;
  }

  /**
   * Get alarm count by severity
   */
  getAlarmCounts(): Record<AlarmSeverity, number> {
    const counts: Record<AlarmSeverity, number> = {
      low: 0,
      medium: 0,
      high: 0,
      critical: 0,
    };

    for (const alarm of this.activeAlarms.values()) {
      counts[alarm.severity]++;
    }

    return counts;
  }

  /**
   * Reset the alarm model state
   */
  reset(): void {
    this.activeAlarms.clear();
    this.alarmHistory = [];
  }
}

// Singleton instance for use across the application
export const alarmModel = new AlarmModel();

/**
 * Hook helper for using AlarmModel with context
 */
export function createAlarmModelWithDispatch(
  dispatch: (action: VentilatorAction) => void
): AlarmModel {
  const model = new AlarmModel();
  model.setDispatch(dispatch);
  return model;
}

/**
 * Utility to get severity color
 */
export function getSeverityColor(severity: AlarmSeverity): string {
  switch (severity) {
    case 'critical':
      return '#ff0000';
    case 'high':
      return '#ff6600';
    case 'medium':
      return '#ffcc00';
    case 'low':
      return '#00ccff';
    default:
      return '#888888';
  }
}

/**
 * Utility to get severity priority (lower = higher priority)
 */
export function getSeverityPriority(severity: AlarmSeverity): number {
  switch (severity) {
    case 'critical':
      return 0;
    case 'high':
      return 1;
    case 'medium':
      return 2;
    case 'low':
      return 3;
    default:
      return 4;
  }
}

/**
 * Sort alarms by severity (most severe first)
 */
export function sortAlarmsBySeverity(alarms: Alarm[]): Alarm[] {
  return [...alarms].sort(
    (a, b) => getSeverityPriority(a.severity) - getSeverityPriority(b.severity)
  );
}
