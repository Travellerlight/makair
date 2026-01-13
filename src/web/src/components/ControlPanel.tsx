import React, { useCallback } from 'react';
import { useVentilator, useVentilatorRunning } from '../context';

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '12px',
    padding: '12px',
    backgroundColor: '#1a1a2e',
    borderRadius: '8px',
  },
  header: {
    fontSize: '14px',
    fontWeight: 'bold',
    color: '#4fc3f7',
    borderBottom: '1px solid #3a3a5a',
    paddingBottom: '8px',
  },
  buttonRow: {
    display: 'flex',
    gap: '12px',
  },
  button: {
    flex: 1,
    padding: '16px',
    fontSize: '16px',
    fontWeight: 'bold',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  startButton: {
    backgroundColor: '#4caf50',
    color: '#fff',
  },
  stopButton: {
    backgroundColor: '#f44336',
    color: '#fff',
  },
  standbyButton: {
    backgroundColor: '#ff9800',
    color: '#000',
  },
  disabledButton: {
    opacity: 0.5,
    cursor: 'not-allowed',
  },
  statusIndicator: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '8px 12px',
    borderRadius: '6px',
    backgroundColor: '#2a2a4a',
  },
  statusDot: {
    width: '12px',
    height: '12px',
    borderRadius: '50%',
    animation: 'pulse 1.5s infinite',
  },
  statusText: {
    fontSize: '14px',
    fontWeight: 'bold',
  },
  phaseIndicator: {
    display: 'flex',
    justifyContent: 'space-around',
    padding: '12px',
    backgroundColor: '#2a2a4a',
    borderRadius: '6px',
  },
  phaseItem: {
    textAlign: 'center' as const,
    padding: '4px 12px',
    borderRadius: '4px',
  },
  phaseLabel: {
    fontSize: '10px',
    color: '#888',
    textTransform: 'uppercase' as const,
  },
};

export function ControlPanel(): React.ReactElement {
  const { state, actions } = useVentilator();
  const isRunning = useVentilatorRunning();

  const handleStart = useCallback(() => {
    actions.setRunning(true);
  }, [actions]);

  const handleStop = useCallback(() => {
    actions.setRunning(false);
    actions.setStandby(true);
  }, [actions]);

  const handleStandby = useCallback(() => {
    actions.setStandby(!state.standby);
  }, [actions, state.standby]);

  const getStatusColor = (): string => {
    if (isRunning) return '#4caf50';
    if (state.standby) return '#ff9800';
    return '#f44336';
  };

  const getStatusText = (): string => {
    if (isRunning) return 'Ventilating';
    if (state.standby) return 'Standby';
    return 'Stopped';
  };

  const getPhaseColor = (phase: string): string => {
    if (!isRunning) return '#444';
    if (state.phase === phase) return '#4fc3f7';
    return '#444';
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>Ventilator Control</div>

      <div style={styles.statusIndicator}>
        <div
          style={{
            ...styles.statusDot,
            backgroundColor: getStatusColor(),
            boxShadow: isRunning ? `0 0 10px ${getStatusColor()}` : 'none',
          }}
        />
        <span style={{ ...styles.statusText, color: getStatusColor() }}>
          {getStatusText()}
        </span>
      </div>

      <div style={styles.phaseIndicator}>
        {['inspiration', 'pause', 'expiration', 'end-expiratory-pause'].map((phase) => (
          <div
            key={phase}
            style={{
              ...styles.phaseItem,
              backgroundColor: getPhaseColor(phase),
            }}
          >
            <div style={styles.phaseLabel}>
              {phase === 'inspiration'
                ? 'INSP'
                : phase === 'pause'
                  ? 'PAUSE'
                  : phase === 'expiration'
                    ? 'EXP'
                    : 'EEP'}
            </div>
          </div>
        ))}
      </div>

      <div style={styles.buttonRow}>
        <button
          style={{
            ...styles.button,
            ...styles.startButton,
            ...(isRunning ? styles.disabledButton : {}),
          }}
          onClick={handleStart}
          disabled={isRunning}
        >
          START
        </button>
        <button
          style={{
            ...styles.button,
            ...styles.stopButton,
            ...(!isRunning ? styles.disabledButton : {}),
          }}
          onClick={handleStop}
          disabled={!isRunning}
        >
          STOP
        </button>
      </div>

      <button
        style={{
          ...styles.button,
          ...styles.standbyButton,
          ...(isRunning ? styles.disabledButton : {}),
        }}
        onClick={handleStandby}
        disabled={isRunning}
      >
        {state.standby ? 'EXIT STANDBY' : 'ENTER STANDBY'}
      </button>
    </div>
  );
}
