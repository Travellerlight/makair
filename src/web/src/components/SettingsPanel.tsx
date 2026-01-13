import React, { useState, useCallback } from 'react';
import { useVentilator, useVentilatorSettings } from '../context';
import type { VentilationMode, VentilatorSettings } from '../types';

const styles: Record<string, React.CSSProperties> = {
  container: {
    padding: '12px',
    backgroundColor: '#1a1a2e',
    borderRadius: '8px',
  },
  header: {
    fontSize: '14px',
    fontWeight: 'bold',
    color: '#4fc3f7',
    marginBottom: '12px',
    borderBottom: '1px solid #3a3a5a',
    paddingBottom: '8px',
  },
  settingRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 0',
    borderBottom: '1px solid #2a2a4a',
  },
  label: {
    fontSize: '13px',
    color: '#aaa',
  },
  valueContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  value: {
    fontSize: '16px',
    fontWeight: 'bold',
    color: '#fff',
    minWidth: '60px',
    textAlign: 'right' as const,
  },
  unit: {
    fontSize: '11px',
    color: '#666',
    minWidth: '50px',
  },
  button: {
    padding: '4px 8px',
    fontSize: '14px',
    fontWeight: 'bold',
    backgroundColor: '#3a3a5a',
    color: '#fff',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    width: '28px',
    height: '28px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeSelect: {
    padding: '6px 12px',
    fontSize: '13px',
    backgroundColor: '#2a2a4a',
    color: '#fff',
    border: '1px solid #3a3a5a',
    borderRadius: '4px',
    cursor: 'pointer',
  },
};

interface SettingRowProps {
  label: string;
  value: number;
  unit: string;
  step: number;
  min: number;
  max: number;
  decimals?: number;
  onChange: (value: number) => void;
}

function SettingRow({
  label,
  value,
  unit,
  step,
  min,
  max,
  decimals = 0,
  onChange,
}: SettingRowProps): React.ReactElement {
  const handleDecrease = useCallback(() => {
    const newValue = Math.max(min, value - step);
    onChange(Number(newValue.toFixed(decimals)));
  }, [value, step, min, decimals, onChange]);

  const handleIncrease = useCallback(() => {
    const newValue = Math.min(max, value + step);
    onChange(Number(newValue.toFixed(decimals)));
  }, [value, step, max, decimals, onChange]);

  return (
    <div style={styles.settingRow}>
      <span style={styles.label}>{label}</span>
      <div style={styles.valueContainer}>
        <button style={styles.button} onClick={handleDecrease}>-</button>
        <span style={styles.value}>{value.toFixed(decimals)}</span>
        <span style={styles.unit}>{unit}</span>
        <button style={styles.button} onClick={handleIncrease}>+</button>
      </div>
    </div>
  );
}

export function SettingsPanel(): React.ReactElement {
  const { actions } = useVentilator();
  const settings = useVentilatorSettings();
  const [isEditing, setIsEditing] = useState(false);

  const handleModeChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      actions.setSettings({ mode: e.target.value as VentilationMode });
    },
    [actions]
  );

  const createSettingHandler = useCallback(
    (key: keyof VentilatorSettings) => (value: number) => {
      actions.setSettings({ [key]: value });
    },
    [actions]
  );

  const modes: VentilationMode[] = ['PC-CMV', 'VC-CMV', 'PC-SIMV', 'BIPAP', 'CPAP'];

  return (
    <div style={styles.container}>
      <div style={styles.header}>Ventilator Settings</div>

      <div style={styles.settingRow}>
        <span style={styles.label}>Mode</span>
        <select
          style={styles.modeSelect}
          value={settings.mode}
          onChange={handleModeChange}
        >
          {modes.map((mode) => (
            <option key={mode} value={mode}>
              {mode}
            </option>
          ))}
        </select>
      </div>

      <SettingRow
        label="Tidal Volume"
        value={settings.tidalVolume}
        unit="mL"
        step={50}
        min={200}
        max={800}
        onChange={createSettingHandler('tidalVolume')}
      />

      <SettingRow
        label="Respiratory Rate"
        value={settings.respiratoryRate}
        unit="b/min"
        step={1}
        min={8}
        max={35}
        onChange={createSettingHandler('respiratoryRate')}
      />

      <SettingRow
        label="PEEP"
        value={settings.peep}
        unit="cmH2O"
        step={1}
        min={0}
        max={20}
        onChange={createSettingHandler('peep')}
      />

      <SettingRow
        label="FiO2"
        value={settings.fio2 * 100}
        unit="%"
        step={5}
        min={21}
        max={100}
        onChange={(v) => actions.setSettings({ fio2: v / 100 })}
      />

      <SettingRow
        label="Insp. Pressure"
        value={settings.inspiratoryPressure}
        unit="cmH2O"
        step={1}
        min={10}
        max={40}
        onChange={createSettingHandler('inspiratoryPressure')}
      />

      <SettingRow
        label="Insp. Time"
        value={settings.inspiratoryTime}
        unit="sec"
        step={0.1}
        min={0.5}
        max={3.0}
        decimals={1}
        onChange={createSettingHandler('inspiratoryTime')}
      />

      <SettingRow
        label="I:E Ratio"
        value={settings.ieRatio}
        unit=""
        step={0.1}
        min={0.2}
        max={1.0}
        decimals={1}
        onChange={createSettingHandler('ieRatio')}
      />

      <SettingRow
        label="Rise Time"
        value={settings.riseTime}
        unit="ms"
        step={25}
        min={50}
        max={400}
        onChange={createSettingHandler('riseTime')}
      />
    </div>
  );
}
