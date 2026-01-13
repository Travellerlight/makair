import React from 'react';
import { useVentilator, useActiveAlarms, useSystemStatus } from '../context';
import { getSeverityColor } from '../models';
import type { AlarmSeverity } from '../types';

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 16px',
    backgroundColor: '#2a2a4a',
    borderBottom: '1px solid #3a3a5a',
  },
  leftSection: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
  },
  logo: {
    fontSize: '18px',
    fontWeight: 'bold',
    color: '#4fc3f7',
  },
  modeIndicator: {
    padding: '4px 12px',
    backgroundColor: '#1a1a2e',
    borderRadius: '4px',
    fontSize: '14px',
    fontWeight: 'bold',
  },
  rightSection: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
  },
  alarmIndicator: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '4px 12px',
    borderRadius: '4px',
    fontSize: '13px',
    fontWeight: 'bold',
  },
  batteryContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  batteryIcon: {
    width: '24px',
    height: '12px',
    border: '1px solid #888',
    borderRadius: '2px',
    position: 'relative' as const,
    display: 'flex',
    alignItems: 'center',
  },
  batteryLevel: {
    height: '8px',
    marginLeft: '1px',
    borderRadius: '1px',
    transition: 'width 0.3s ease',
  },
  batteryTip: {
    width: '2px',
    height: '6px',
    backgroundColor: '#888',
    marginLeft: '1px',
    borderRadius: '0 1px 1px 0',
  },
  timeDisplay: {
    fontSize: '14px',
    color: '#aaa',
  },
};

function getAlarmBackgroundColor(severity: AlarmSeverity): string {
  switch (severity) {
    case 'critical':
      return 'rgba(255, 0, 0, 0.3)';
    case 'high':
      return 'rgba(255, 102, 0, 0.3)';
    case 'medium':
      return 'rgba(255, 204, 0, 0.3)';
    case 'low':
      return 'rgba(0, 204, 255, 0.3)';
    default:
      return 'transparent';
  }
}

function getBatteryColor(level: number, charging: boolean): string {
  if (charging) return '#4fc3f7';
  if (level > 50) return '#4caf50';
  if (level > 20) return '#ff9800';
  return '#f44336';
}

export function StatusBar(): React.ReactElement {
  const { state } = useVentilator();
  const activeAlarms = useActiveAlarms();
  const systemStatus = useSystemStatus();

  const highestSeverityAlarm = activeAlarms.reduce<AlarmSeverity | null>(
    (highest, alarm) => {
      const severityOrder: AlarmSeverity[] = ['critical', 'high', 'medium', 'low'];
      if (!highest) return alarm.severity;
      const currentIndex = severityOrder.indexOf(alarm.severity);
      const highestIndex = severityOrder.indexOf(highest);
      return currentIndex < highestIndex ? alarm.severity : highest;
    },
    null
  );

  const [time, setTime] = React.useState(new Date());

  React.useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const modeColor = state.running ? '#4caf50' : state.standby ? '#ff9800' : '#f44336';

  return (
    <div style={styles.container}>
      <div style={styles.leftSection}>
        <span style={styles.logo}>MakAir</span>
        <span style={{ ...styles.modeIndicator, color: modeColor }}>
          {state.settings.mode}
        </span>
        <span style={{ fontSize: '12px', color: state.running ? '#4caf50' : '#888' }}>
          {state.running ? 'RUNNING' : state.standby ? 'STANDBY' : 'STOPPED'}
        </span>
      </div>

      <div style={styles.rightSection}>
        {activeAlarms.length > 0 && highestSeverityAlarm && (
          <div
            style={{
              ...styles.alarmIndicator,
              backgroundColor: getAlarmBackgroundColor(highestSeverityAlarm),
              color: getSeverityColor(highestSeverityAlarm),
            }}
          >
            <span>{activeAlarms.length} ALARM{activeAlarms.length !== 1 ? 'S' : ''}</span>
          </div>
        )}

        <div style={styles.batteryContainer}>
          <div style={styles.batteryIcon}>
            <div
              style={{
                ...styles.batteryLevel,
                width: `${Math.max(0, Math.min(100, systemStatus.batteryLevel)) * 0.2}px`,
                backgroundColor: getBatteryColor(
                  systemStatus.batteryLevel,
                  systemStatus.batteryCharging
                ),
              }}
            />
          </div>
          <div style={styles.batteryTip} />
          <span style={{ fontSize: '12px', color: '#aaa' }}>
            {systemStatus.batteryLevel}%
            {systemStatus.batteryCharging && ' +'}
          </span>
        </div>

        <span style={styles.timeDisplay}>
          {time.toLocaleTimeString()}
        </span>
      </div>
    </div>
  );
}
