import React, { useCallback } from 'react';
import { useVentilator, useActiveAlarms } from '../context';
import { getSeverityColor, sortAlarmsBySeverity } from '../models';
import type { Alarm, AlarmSeverity } from '../types';

const styles: Record<string, React.CSSProperties> = {
  container: {
    padding: '12px',
    backgroundColor: '#1a1a2e',
    borderRadius: '8px',
    maxHeight: '200px',
    overflowY: 'auto' as const,
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '12px',
    borderBottom: '1px solid #3a3a5a',
    paddingBottom: '8px',
  },
  headerTitle: {
    fontSize: '14px',
    fontWeight: 'bold',
    color: '#f44336',
  },
  clearButton: {
    padding: '4px 8px',
    fontSize: '11px',
    backgroundColor: '#3a3a5a',
    color: '#fff',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
  },
  alarmItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px',
    marginBottom: '6px',
    borderRadius: '4px',
    borderLeft: '4px solid',
  },
  alarmContent: {
    flex: 1,
  },
  alarmMessage: {
    fontSize: '13px',
    fontWeight: 'bold',
    marginBottom: '2px',
  },
  alarmMeta: {
    fontSize: '11px',
    color: '#888',
  },
  alarmActions: {
    display: 'flex',
    gap: '6px',
  },
  actionButton: {
    padding: '4px 8px',
    fontSize: '11px',
    border: 'none',
    borderRadius: '3px',
    cursor: 'pointer',
  },
  ackButton: {
    backgroundColor: '#ff9800',
    color: '#000',
  },
  dismissButton: {
    backgroundColor: '#666',
    color: '#fff',
  },
  noAlarms: {
    color: '#4caf50',
    fontSize: '13px',
    textAlign: 'center' as const,
    padding: '20px',
  },
};

function getAlarmBackgroundColor(severity: AlarmSeverity): string {
  switch (severity) {
    case 'critical':
      return 'rgba(244, 67, 54, 0.2)';
    case 'high':
      return 'rgba(255, 152, 0, 0.2)';
    case 'medium':
      return 'rgba(255, 235, 59, 0.15)';
    case 'low':
      return 'rgba(33, 150, 243, 0.15)';
    default:
      return 'rgba(128, 128, 128, 0.1)';
  }
}

function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString();
}

interface AlarmItemProps {
  alarm: Alarm;
  onAcknowledge: (id: string) => void;
  onDismiss: (id: string) => void;
}

function AlarmItem({
  alarm,
  onAcknowledge,
  onDismiss,
}: AlarmItemProps): React.ReactElement {
  return (
    <div
      style={{
        ...styles.alarmItem,
        backgroundColor: getAlarmBackgroundColor(alarm.severity),
        borderLeftColor: getSeverityColor(alarm.severity),
        opacity: alarm.acknowledged ? 0.7 : 1,
      }}
    >
      <div style={styles.alarmContent}>
        <div
          style={{
            ...styles.alarmMessage,
            color: getSeverityColor(alarm.severity),
          }}
        >
          {alarm.message}
        </div>
        <div style={styles.alarmMeta}>
          {alarm.code} | {alarm.category} | {formatTimestamp(alarm.timestamp)}
          {alarm.acknowledged && ' | ACK'}
        </div>
      </div>
      <div style={styles.alarmActions}>
        {!alarm.acknowledged && (
          <button
            style={{ ...styles.actionButton, ...styles.ackButton }}
            onClick={() => onAcknowledge(alarm.id)}
          >
            ACK
          </button>
        )}
        <button
          style={{ ...styles.actionButton, ...styles.dismissButton }}
          onClick={() => onDismiss(alarm.id)}
        >
          X
        </button>
      </div>
    </div>
  );
}

export function AlarmPanel(): React.ReactElement {
  const { actions } = useVentilator();
  const activeAlarms = useActiveAlarms();
  const sortedAlarms = sortAlarmsBySeverity(activeAlarms);

  const handleAcknowledge = useCallback(
    (id: string) => {
      actions.acknowledgeAlarm(id);
    },
    [actions]
  );

  const handleDismiss = useCallback(
    (id: string) => {
      actions.clearAlarm(id);
    },
    [actions]
  );

  const handleClearAll = useCallback(() => {
    actions.clearAllAlarms();
  }, [actions]);

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <span style={styles.headerTitle}>
          Active Alarms ({activeAlarms.length})
        </span>
        {activeAlarms.length > 0 && (
          <button style={styles.clearButton} onClick={handleClearAll}>
            Clear All
          </button>
        )}
      </div>

      {sortedAlarms.length === 0 ? (
        <div style={styles.noAlarms}>No active alarms</div>
      ) : (
        sortedAlarms.map((alarm) => (
          <AlarmItem
            key={alarm.id}
            alarm={alarm}
            onAcknowledge={handleAcknowledge}
            onDismiss={handleDismiss}
          />
        ))
      )}
    </div>
  );
}
