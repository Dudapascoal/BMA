import { Box, Coins, CalendarDays, PieChart } from 'lucide-react';
import { formatMoney, formatNumber, formatPercent } from '../services/format.js';

export default function Cards({ summary, loading }) {
  const values = [
    [Box, 'Itens Slow Moving', formatNumber(summary?.totalSlowMoving)],
    [Coins, 'Valor em Estoque Parado', formatMoney(summary?.valorEstoqueParado)],
    [
      CalendarDays,
      'Tempo Médio sem Movimentação',
      summary?.mediaDiasSlowMoving == null
        ? '—'
        : formatNumber(summary.mediaDiasSlowMoving) + ' dias',
    ],
    [
      PieChart,
      '% do Estoque Total',
      summary
        ? formatPercent(
            summary.totalRegistros ? summary.totalSlowMoving / summary.totalRegistros : 0
          )
        : '—',
    ],
  ];
  return <MetricCards values={values.map((value, index) => [
    ...value, index === 3 ? 'proporção de registros slow moving' : 'em todo o estoque',
  ])} loading={loading} />;
}

export function MetricCards({ values, loading, label = 'Indicadores' }) {
  return (
    <section className="metrics" aria-label={label} aria-busy={loading}>
      {values.map(([Icon, label, value, caption, tone]) => (
        <article key={label} className="card card-metric h-100" data-tone={tone}>
          <span className="metric-icon">
            <Icon size={29} strokeWidth={1.7} aria-hidden="true" />
          </span>
          <div>
            <small>{label}</small>
            <strong>{value}</strong>
            {caption && <p>{caption}</p>}
          </div>
        </article>
      ))}
    </section>
  );
}
