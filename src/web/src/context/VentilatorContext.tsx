import React, {
  createContext,
  useContext,
  useReducer,
  useCallback,
  useMemo,
  useRef,
  ReactNode,
} from 'react';
import type {
  VentilatorState,
  VentilatorAction,
  VentilatorSettings,
  VentilatorMeasurements,
  PatientParameters,
  Alarm,
  AlarmThresholds,
  WaveformType,
  WaveformPoint,
  BreathingPhase,
  SystemStatus,
} from '../types';

// Default initial state
const defaultSettings: VentilatorSettings = {
  mode: 'PC-CMV',
  tidalVolume: 500,
  respiratoryRate: 14,
  peep: 5,
  fio2: 0.4,
  inspiratoryPressure: 20,
  inspiratoryTime: 1.2,
  ieRatio: 0.5,
  triggerSensitivity: -2,
  riseTime: 100,
  plateauTime: 200,
};

const defaultMeasurements: VentilatorMeasurements = {
  peakPressure: 0,
  plateauPressure: 0,
  meanPressure: 0,
  peep: 0,
  tidalVolumeInspired: 0,
  tidalVolumeExpired: 0,
  minuteVolume: 0,
  respiratoryRate: 0,
  ieRatioMeasured: 0,
  compliance: 0,
  resistance: 0,
  fio2Measured: 0.21,
  etco2: 0,
  spo2: 0,
};

const defaultAlarmThresholds: AlarmThresholds = {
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

const defaultSystemStatus: SystemStatus = {
  batteryLevel: 100,
  batteryCharging: true,
  powerSource: 'ac',
  selfTestPassed: true,
  firmwareVersion: '1.0.0',
  uptime: 0,
  cpuTemperature: 45,
};

const initialState: VentilatorState = {
  settings: defaultSettings,
  measurements: defaultMeasurements,
  patient: null,
  alarms: [],
  alarmThresholds: defaultAlarmThresholds,
  waveforms: {
    pressure: [],
    flow: [],
    volume: [],
  },
  phase: 'expiration',
  running: false,
  standby: true,
  systemStatus: defaultSystemStatus,
};

// Maximum waveform buffer size
const MAX_WAVEFORM_POINTS = 500;

// Reducer function with typed actions
function ventilatorReducer(
  state: VentilatorState,
  action: VentilatorAction
): VentilatorState {
  switch (action.type) {
    case 'SET_SETTINGS':
      return {
        ...state,
        settings: { ...state.settings, ...action.payload },
      };

    case 'UPDATE_MEASUREMENTS':
      return {
        ...state,
        measurements: { ...state.measurements, ...action.payload },
      };

    case 'SET_PATIENT':
      return {
        ...state,
        patient: action.payload,
      };

    case 'ADD_ALARM': {
      // Check if alarm with same code already exists and is active
      const existingAlarm = state.alarms.find(
        (a) => a.code === action.payload.code && a.active
      );
      if (existingAlarm) {
        return state;
      }
      return {
        ...state,
        alarms: [...state.alarms, action.payload],
      };
    }

    case 'ACKNOWLEDGE_ALARM':
      return {
        ...state,
        alarms: state.alarms.map((alarm) =>
          alarm.id === action.payload
            ? { ...alarm, acknowledged: true }
            : alarm
        ),
      };

    case 'CLEAR_ALARM':
      return {
        ...state,
        alarms: state.alarms.map((alarm) =>
          alarm.id === action.payload ? { ...alarm, active: false } : alarm
        ),
      };

    case 'CLEAR_ALL_ALARMS':
      return {
        ...state,
        alarms: state.alarms.map((alarm) => ({ ...alarm, active: false })),
      };

    case 'SET_ALARM_THRESHOLDS':
      return {
        ...state,
        alarmThresholds: { ...state.alarmThresholds, ...action.payload },
      };

    case 'APPEND_WAVEFORM': {
      const { type, point } = action.payload;
      const currentWaveform = state.waveforms[type];
      const newWaveform =
        currentWaveform.length >= MAX_WAVEFORM_POINTS
          ? [...currentWaveform.slice(1), point]
          : [...currentWaveform, point];

      return {
        ...state,
        waveforms: {
          ...state.waveforms,
          [type]: newWaveform,
        },
      };
    }

    case 'CLEAR_WAVEFORMS':
      return {
        ...state,
        waveforms: {
          pressure: [],
          flow: [],
          volume: [],
        },
      };

    case 'SET_PHASE':
      return {
        ...state,
        phase: action.payload,
      };

    case 'SET_RUNNING':
      return {
        ...state,
        running: action.payload,
        standby: action.payload ? false : state.standby,
      };

    case 'SET_STANDBY':
      return {
        ...state,
        standby: action.payload,
        running: action.payload ? false : state.running,
      };

    case 'UPDATE_SYSTEM_STATUS':
      return {
        ...state,
        systemStatus: { ...state.systemStatus, ...action.payload },
      };

    case 'BATCH_UPDATE':
      return {
        ...state,
        ...action.payload,
        settings: action.payload.settings
          ? { ...state.settings, ...action.payload.settings }
          : state.settings,
        measurements: action.payload.measurements
          ? { ...state.measurements, ...action.payload.measurements }
          : state.measurements,
        alarmThresholds: action.payload.alarmThresholds
          ? { ...state.alarmThresholds, ...action.payload.alarmThresholds }
          : state.alarmThresholds,
        systemStatus: action.payload.systemStatus
          ? { ...state.systemStatus, ...action.payload.systemStatus }
          : state.systemStatus,
      };

    default:
      return state;
  }
}

// Context types
interface VentilatorContextValue {
  state: VentilatorState;
  dispatch: React.Dispatch<VentilatorAction>;
  // Convenience action creators
  actions: {
    setSettings: (settings: Partial<VentilatorSettings>) => void;
    updateMeasurements: (measurements: Partial<VentilatorMeasurements>) => void;
    setPatient: (patient: PatientParameters | null) => void;
    addAlarm: (alarm: Alarm) => void;
    acknowledgeAlarm: (id: string) => void;
    clearAlarm: (id: string) => void;
    clearAllAlarms: () => void;
    setAlarmThresholds: (thresholds: Partial<AlarmThresholds>) => void;
    appendWaveform: (type: WaveformType, point: WaveformPoint) => void;
    clearWaveforms: () => void;
    setPhase: (phase: BreathingPhase) => void;
    setRunning: (running: boolean) => void;
    setStandby: (standby: boolean) => void;
    updateSystemStatus: (status: Partial<SystemStatus>) => void;
    batchUpdate: (updates: Partial<VentilatorState>) => void;
  };
  // Batched updates for performance
  batchedDispatch: (actions: VentilatorAction[]) => void;
}

const VentilatorContext = createContext<VentilatorContextValue | null>(null);

// Provider component
interface VentilatorProviderProps {
  children: ReactNode;
  initialStateOverride?: Partial<VentilatorState>;
}

export function VentilatorProvider({
  children,
  initialStateOverride,
}: VentilatorProviderProps) {
  const mergedInitialState = useMemo(
    () => ({
      ...initialState,
      ...initialStateOverride,
      settings: { ...initialState.settings, ...initialStateOverride?.settings },
      measurements: {
        ...initialState.measurements,
        ...initialStateOverride?.measurements,
      },
      alarmThresholds: {
        ...initialState.alarmThresholds,
        ...initialStateOverride?.alarmThresholds,
      },
      systemStatus: {
        ...initialState.systemStatus,
        ...initialStateOverride?.systemStatus,
      },
    }),
    [initialStateOverride]
  );

  const [state, dispatch] = useReducer(ventilatorReducer, mergedInitialState);

  // Batch queue for optimized updates
  const batchQueueRef = useRef<VentilatorAction[]>([]);
  const batchTimeoutRef = useRef<number | null>(null);

  // Process batched actions
  const processBatch = useCallback(() => {
    if (batchQueueRef.current.length === 0) return;

    const actions = batchQueueRef.current;
    batchQueueRef.current = [];
    batchTimeoutRef.current = null;

    // Merge actions into a single batch update where possible
    let mergedMeasurements: Partial<VentilatorMeasurements> = {};
    let mergedSystemStatus: Partial<SystemStatus> = {};
    const otherActions: VentilatorAction[] = [];

    for (const action of actions) {
      if (action.type === 'UPDATE_MEASUREMENTS') {
        mergedMeasurements = { ...mergedMeasurements, ...action.payload };
      } else if (action.type === 'UPDATE_SYSTEM_STATUS') {
        mergedSystemStatus = { ...mergedSystemStatus, ...action.payload };
      } else {
        otherActions.push(action);
      }
    }

    // Dispatch merged updates
    if (Object.keys(mergedMeasurements).length > 0) {
      dispatch({ type: 'UPDATE_MEASUREMENTS', payload: mergedMeasurements });
    }
    if (Object.keys(mergedSystemStatus).length > 0) {
      dispatch({ type: 'UPDATE_SYSTEM_STATUS', payload: mergedSystemStatus });
    }

    // Dispatch remaining actions
    for (const action of otherActions) {
      dispatch(action);
    }
  }, []);

  // Batched dispatch function
  const batchedDispatch = useCallback(
    (actions: VentilatorAction[]) => {
      batchQueueRef.current.push(...actions);

      if (batchTimeoutRef.current === null) {
        batchTimeoutRef.current = window.requestAnimationFrame(() => {
          processBatch();
        });
      }
    },
    [processBatch]
  );

  // Action creators
  const actions = useMemo(
    () => ({
      setSettings: (settings: Partial<VentilatorSettings>) =>
        dispatch({ type: 'SET_SETTINGS', payload: settings }),

      updateMeasurements: (measurements: Partial<VentilatorMeasurements>) =>
        dispatch({ type: 'UPDATE_MEASUREMENTS', payload: measurements }),

      setPatient: (patient: PatientParameters | null) =>
        dispatch({ type: 'SET_PATIENT', payload: patient }),

      addAlarm: (alarm: Alarm) =>
        dispatch({ type: 'ADD_ALARM', payload: alarm }),

      acknowledgeAlarm: (id: string) =>
        dispatch({ type: 'ACKNOWLEDGE_ALARM', payload: id }),

      clearAlarm: (id: string) =>
        dispatch({ type: 'CLEAR_ALARM', payload: id }),

      clearAllAlarms: () => dispatch({ type: 'CLEAR_ALL_ALARMS' }),

      setAlarmThresholds: (thresholds: Partial<AlarmThresholds>) =>
        dispatch({ type: 'SET_ALARM_THRESHOLDS', payload: thresholds }),

      appendWaveform: (type: WaveformType, point: WaveformPoint) =>
        dispatch({ type: 'APPEND_WAVEFORM', payload: { type, point } }),

      clearWaveforms: () => dispatch({ type: 'CLEAR_WAVEFORMS' }),

      setPhase: (phase: BreathingPhase) =>
        dispatch({ type: 'SET_PHASE', payload: phase }),

      setRunning: (running: boolean) =>
        dispatch({ type: 'SET_RUNNING', payload: running }),

      setStandby: (standby: boolean) =>
        dispatch({ type: 'SET_STANDBY', payload: standby }),

      updateSystemStatus: (status: Partial<SystemStatus>) =>
        dispatch({ type: 'UPDATE_SYSTEM_STATUS', payload: status }),

      batchUpdate: (updates: Partial<VentilatorState>) =>
        dispatch({ type: 'BATCH_UPDATE', payload: updates }),
    }),
    []
  );

  const contextValue = useMemo(
    () => ({
      state,
      dispatch,
      actions,
      batchedDispatch,
    }),
    [state, actions, batchedDispatch]
  );

  return (
    <VentilatorContext.Provider value={contextValue}>
      {children}
    </VentilatorContext.Provider>
  );
}

// Custom hook for using the context
export function useVentilator(): VentilatorContextValue {
  const context = useContext(VentilatorContext);
  if (!context) {
    throw new Error('useVentilator must be used within a VentilatorProvider');
  }
  return context;
}

// Selector hooks for optimized re-renders
export function useVentilatorSettings(): VentilatorSettings {
  const { state } = useVentilator();
  return state.settings;
}

export function useVentilatorMeasurements(): VentilatorMeasurements {
  const { state } = useVentilator();
  return state.measurements;
}

export function useVentilatorAlarms(): Alarm[] {
  const { state } = useVentilator();
  return state.alarms;
}

export function useActiveAlarms(): Alarm[] {
  const { state } = useVentilator();
  return useMemo(
    () => state.alarms.filter((alarm) => alarm.active),
    [state.alarms]
  );
}

export function useVentilatorPhase(): BreathingPhase {
  const { state } = useVentilator();
  return state.phase;
}

export function useVentilatorRunning(): boolean {
  const { state } = useVentilator();
  return state.running;
}

export function useSystemStatus(): SystemStatus {
  const { state } = useVentilator();
  return state.systemStatus;
}

export { VentilatorContext };
export type { VentilatorContextValue };
