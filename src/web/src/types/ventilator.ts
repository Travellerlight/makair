/**
 * Core ventilator types for the MakAir Control UI
 */

// Ventilation modes supported by MakAir
export type VentilationMode = 'PC-CMV' | 'VC-CMV' | 'PC-SIMV' | 'BIPAP' | 'CPAP';

// Alarm severity levels
export type AlarmSeverity = 'low' | 'medium' | 'high' | 'critical';

// Alarm categories
export type AlarmCategory =
  | 'pressure'
  | 'volume'
  | 'flow'
  | 'oxygen'
  | 'power'
  | 'system'
  | 'patient';

// Individual alarm definition
export interface Alarm {
  id: string;
  code: string;
  message: string;
  severity: AlarmSeverity;
  category: AlarmCategory;
  timestamp: number;
  acknowledged: boolean;
  active: boolean;
}

// Alarm thresholds configuration
export interface AlarmThresholds {
  pressureHigh: number;
  pressureLow: number;
  volumeHigh: number;
  volumeLow: number;
  respiratoryRateHigh: number;
  respiratoryRateLow: number;
  oxygenHigh: number;
  oxygenLow: number;
  peepHigh: number;
  peepLow: number;
}

// Waveform data point
export interface WaveformPoint {
  time: number;
  value: number;
}

// Waveform types displayed
export type WaveformType = 'pressure' | 'flow' | 'volume';

// Complete waveform data set
export interface WaveformData {
  pressure: WaveformPoint[];
  flow: WaveformPoint[];
  volume: WaveformPoint[];
}

// Patient parameters
export interface PatientParameters {
  height: number; // cm
  weight: number; // kg
  gender: 'male' | 'female';
  age: number;
  idealBodyWeight: number; // calculated
  predictedBodyWeight: number; // calculated
}

// Ventilator settings
export interface VentilatorSettings {
  mode: VentilationMode;
  tidalVolume: number; // mL
  respiratoryRate: number; // breaths/min
  peep: number; // cmH2O
  fio2: number; // fraction (0.21 - 1.0)
  inspiratoryPressure: number; // cmH2O
  inspiratoryTime: number; // seconds
  ieRatio: number; // I:E ratio (e.g., 0.5 for 1:2)
  triggerSensitivity: number; // cmH2O or L/min
  riseTime: number; // ms
  plateauTime: number; // ms
}

// Real-time measurements
export interface VentilatorMeasurements {
  peakPressure: number;
  plateauPressure: number;
  meanPressure: number;
  peep: number;
  tidalVolumeInspired: number;
  tidalVolumeExpired: number;
  minuteVolume: number;
  respiratoryRate: number;
  ieRatioMeasured: number;
  compliance: number;
  resistance: number;
  fio2Measured: number;
  etco2: number;
  spo2: number;
}

// Breathing cycle phase
export type BreathingPhase = 'inspiration' | 'pause' | 'expiration' | 'end-expiratory-pause';

// System status
export interface SystemStatus {
  batteryLevel: number;
  batteryCharging: boolean;
  powerSource: 'ac' | 'battery';
  selfTestPassed: boolean;
  firmwareVersion: string;
  uptime: number;
  cpuTemperature: number;
}

// Complete ventilator state
export interface VentilatorState {
  settings: VentilatorSettings;
  measurements: VentilatorMeasurements;
  patient: PatientParameters | null;
  alarms: Alarm[];
  alarmThresholds: AlarmThresholds;
  waveforms: WaveformData;
  phase: BreathingPhase;
  running: boolean;
  standby: boolean;
  systemStatus: SystemStatus;
}

// Action types for state management
export type VentilatorAction =
  | { type: 'SET_SETTINGS'; payload: Partial<VentilatorSettings> }
  | { type: 'UPDATE_MEASUREMENTS'; payload: Partial<VentilatorMeasurements> }
  | { type: 'SET_PATIENT'; payload: PatientParameters | null }
  | { type: 'ADD_ALARM'; payload: Alarm }
  | { type: 'ACKNOWLEDGE_ALARM'; payload: string }
  | { type: 'CLEAR_ALARM'; payload: string }
  | { type: 'CLEAR_ALL_ALARMS' }
  | { type: 'SET_ALARM_THRESHOLDS'; payload: Partial<AlarmThresholds> }
  | { type: 'APPEND_WAVEFORM'; payload: { type: WaveformType; point: WaveformPoint } }
  | { type: 'CLEAR_WAVEFORMS' }
  | { type: 'SET_PHASE'; payload: BreathingPhase }
  | { type: 'SET_RUNNING'; payload: boolean }
  | { type: 'SET_STANDBY'; payload: boolean }
  | { type: 'UPDATE_SYSTEM_STATUS'; payload: Partial<SystemStatus> }
  | { type: 'BATCH_UPDATE'; payload: Partial<VentilatorState> };
