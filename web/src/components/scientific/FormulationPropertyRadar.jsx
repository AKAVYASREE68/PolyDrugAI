import React from 'react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { useTheme } from '../../context/ThemeContext';

const RADAR_METRICS = [
  { key: 'Drug_MW', label: 'Drug MW', unit: 'g/mol', defaultMax: 1200 },
  { key: 'Drug_LogP', label: 'LogP', unit: '', defaultMax: 8 },
  { key: 'Drug_TPSA', label: 'TPSA', unit: 'Å²', defaultMax: 400 },
  { key: 'Polymer_MW', label: 'Polymer MW', unit: 'kDa', defaultMax: 200 },
  { key: 'LA_GA', label: 'LA:GA', unit: 'ratio', defaultMax: 5.67 },
  { key: 'Particle_Size', label: 'Size', unit: 'µm', defaultMax: 250 },
];

export default function FormulationPropertyRadar({ formulation, bounds }) {
  const { isDark } = useTheme();
  if (!formulation) return null;

  const data = RADAR_METRICS.map(({ key, label, unit, defaultMax }) => {
    const raw = Number(formulation[key] ?? 0);
    const minVal = bounds?.[key]?.min ?? 0;
    const maxVal = bounds?.[key]?.max ?? defaultMax;
    const span = maxVal - minVal > 0 ? maxVal - minVal : 1;
    const normalized = Math.max(0, Math.min(100, Math.round(((raw - minVal) / span) * 100)));
    return {
      metric: label,
      normalized,
      display: `${raw.toFixed(2)}${unit ? ` ${unit}` : ''}`,
    };
  });

  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data}>
          <PolarGrid stroke={isDark ? '#1e3a5f' : '#cbd5e1'} />
          <PolarAngleAxis
            dataKey="metric"
            tick={{ fill: isDark ? '#94a3b8' : '#334155', fontSize: 10 }}
          />
          <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
          <Tooltip
            contentStyle={{
              backgroundColor: isDark ? '#050B18' : '#ffffff',
              borderColor: isDark ? '#1E3A5F' : '#cbd5e1',
              color: isDark ? '#f8fafc' : '#0f172a',
              fontSize: '12px',
            }}
            formatter={(_val, _name, item) => [item?.payload?.display || '', 'Observed Value']}
          />
          <Radar
            name="Normalized vs Dataset Range"
            dataKey="normalized"
            stroke="#14B8A6"
            fill="#14B8A6"
            fillOpacity={0.3}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
