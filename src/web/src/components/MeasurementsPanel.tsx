import React from 'react';
import { useVentilatorMeasurements, useVentilatorSettings } from '../context';

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '8px',
    padding: '12px',
    backgroundColor: '#1a1a2e',
    borderRadius: '8px',
  },
  card: {
    padding: '12px',
    backgroundColor: '#2a2a4a',
    borderRadius: '6px',
    textAlign: 'center' as const,
  },
  label: {
    fontSize: '11px',
    color: '#888',
    marginBottom: '4px',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.5px',
  },
  value: {
    fontSize: '28px',
    fontWeight: 'bold',
    lineHeight: '1.2',
  },
  unit: {
    fontSize: '11px',
    color: '#666',
    marginTop: '2px',
  },
  primaryValue: {
    color: '#4fc3f7',
  },
  warningValue: {
    color: '#ff9800',
  },
  dangerValue: {
    color: '#f44336',
  },
  normalValue: {
    color: '#4caf50',
  },
};

interface MeasurementCardProps {
  label: string;
  value: number;
  unit: string;
  decimals?: number;
  colorClass?: 'primary' | 'warning' | 'danger' | 'normal';
}

function MeasurementCard({
  label,
  value,
  unit,
  decimals = 0,
  colorClass = 'primary',
}: MeasurementCardProps): React.ReactElement {
  const colorStyle =
    colorClass === 'warning'
      ? styles.warningValue
      : colorClass === 'danger'
        ? styles.dangerValue
        : colorClass === 'normal'
          ? styles.normalValue
          : styles.primaryValue;

  return (
    <div style={styles.card}>
      <div style={styles.label}>{label}</div>
      <div style={{ ...styles.value, ...colorStyle }}>
        {value.toFixed(decimals)}
      </div>
      <div style={styles.unit}>{unit}</div>
    </div>
  );
}

export function MeasurementsPanel(): React.ReactElement {
  const measurements = useVentilatorMeasurements();
  const settings = useVentilatorSettings();

  // Determine color based on thresholds
  const getPressureColor = (value: number): 'primary' | 'warning' | 'danger' | 'normal' => {
    if (value > 35) return 'danger';
    if (value > 30) return 'warning';
    return 'normal';
  };

  const getVolumeColor = (value: number): 'primary' | 'warning' | 'danger' | 'normal' => {
    const target = settings.tidalVolume;
    const deviation = Math.abs(value - target) / target;
    if (deviation > 0.2) return 'warning';
    return 'normal';
  };

  return (
    <div style={styles.container}>
      <MeasurementCard
        label="Peak Pressure"
        value={measurements.peakPressure}
        unit="cmH2O"
        decimals={1}
        colorClass={getPressureColor(measurements.peakPressure)}
      />
      <MeasurementCard
        label="PEEP"
        value={measurements.peep}
        unit="cmH2O"
        decimals={1}
        colorClass="primary"
      />
      <MeasurementCard
        label="Mean Pressure"
        value={measurements.meanPressure}
        unit="cmH2O"
        decimals={1}
        colorClass="primary"
      />
      <MeasurementCard
        label="Tidal Volume (I)"
        value={measurements.tidalVolumeInspired}
        unit="mL"
        colorClass={getVolumeColor(measurements.tidalVolumeInspired)}
      />
      <MeasurementCard
        label="Tidal Volume (E)"
        value={measurements.tidalVolumeExpired}
        unit="mL"
        colorClass={getVolumeColor(measurements.tidalVolumeExpired)}
      />
      <MeasurementCard
        label="Minute Volume"
        value={measurements.minuteVolume}
        unit="L/min"
        decimals={1}
        colorClass="normal"
      />
      <MeasurementCard
        label="Resp Rate"
        value={measurements.respiratoryRate}
        unit="b/min"
        colorClass="primary"
      />
      <MeasurementCard
        label="Compliance"
        value={measurements.compliance}
        unit="mL/cmH2O"
        decimals={1}
        colorClass="primary"
      />
      <MeasurementCard
        label="Resistance"
        value={measurements.resistance}
        unit="cmH2O/L/s"
        decimals={1}
        colorClass="primary"
      />
      <MeasurementCard
        label="FiO2"
        value={measurements.fio2Measured * 100}
        unit="%"
        colorClass="normal"
      />
      <MeasurementCard
        label="SpO2"
        value={measurements.spo2}
        unit="%"
        colorClass={measurements.spo2 < 92 ? 'danger' : 'normal'}
      />
      <MeasurementCard
        label="EtCO2"
        value={measurements.etco2}
        unit="mmHg"
        colorClass="primary"
      />
    </div>
  );
}
