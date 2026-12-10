import { TriangleAlert } from 'lucide-react';
import { ChartTooltip, useChartTooltip } from './ChartTooltip.jsx';
import { formatCompact, formatMoney, formatNumber, formatPercent, normalize } from '../services/format.js';

const isSlow = (label) => normalize(label).trim().replace(/[\s-]+/g, '_') === 'slow_moving';

function groups(values) {
  const entries = Object.entries(values).sort((a, b) => b[1] - a[1]);
  if (entries.length <= 5) return entries;
  return [
    ...entries.slice(0, 4),
    ['Outros', entries.slice(4).reduce((sum, row) => sum + row[1], 0)],
  ];
}
function Donut({ entries, colors, center, caption, formatValue, critical = false }) {
  const hover = useChartTooltip();
  const total = entries.reduce((sum, row) => sum + row[1], 0);
  let end = 0;
  const arcs = entries.map(([, value], index) => {
    const start = end;
    end += total ? (value / total) * 100 : 0;
    return { start, end, color: colors[index] };
  });
  const details = (index) => ({
    label: entries[index][0],
    value: formatValue(entries[index][1]) + ' · ' + formatPercent(total ? entries[index][1] / total : 0),
    color: colors[index],
  });
  const slices = arcs.map(({ color, start, end }) => color + ' ' + start + '% ' + end + '%');
  function trackSlice(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    if (event.target !== event.currentTarget || Math.hypot(x, y) > 0.5 || total <= 0) {
      hover.hide();
      return;
    }
    const angle = ((Math.atan2(x, -y) * 180 / Math.PI + 360) % 360) / 3.6;
    const index = arcs.findIndex(({ start, end }) => angle >= start && angle < end);
    hover.follow(event, index < 0 ? null : details(index));
  }
  return (
    <div className="donut-layout">
      <div
        className="donut"
        aria-hidden="true" onPointerMove={trackSlice} onPointerLeave={hover.hide}
        style={{ background: total > 0 ? 'conic-gradient(' + slices.join(',') + ')' : '#444' }}
      >
        <div data-critical={critical || undefined}>
          {critical && <TriangleAlert size={15} aria-hidden="true" />}
          <strong>{center}</strong>
          <small>{caption}</small>
        </div>
      </div>
      <div className="legend">
        {entries.length ? (
          entries.map(([label, value], index) => (
            <div key={label} tabIndex={0} aria-label={label + ': ' + details(index).value}
              {...hover.target(details(index))}>
              <i style={{ background: colors[index] }} />
              <span>{label}</span>
              <span>{formatPercent(total ? value / total : 0)}</span>
              {critical && isSlow(label) && (
                <small className="chart-legend-description">Registros com baixa movimentação no período.</small>
              )}
            </div>
          ))
        ) : (
          <p>Sem registros na consulta.</p>
        )}
      </div>
      <ChartTooltip details={hover.tooltip} />
    </div>
  );
}
export default function Charts({ distribution }) {
  const hover = useChartTooltip();
  const titles = [
    'Itens por Faixa de Tempo sem Movimentação',
    'Valor em Estoque por Categoria',
    'Situação dos Itens',
  ];
  if (!distribution)
    return (
      <section className="charts" aria-label="Gráficos do banco de dados">
        {titles.map((title) => (
          <article className="panel" key={title}>
            <h2>{title}</h2>
            <p className="empty">Faça login para acessar os dados deste gráfico.</p>
          </article>
        ))}
      </section>
    );
  const labels = ['> 180 dias', '121 – 180 dias', '61 – 120 dias', '31 – 60 dias', 'Até 30 dias'];
  const statusEntries = groups(distribution.classificacoes);
  const statusColors = ['#42aa68', '#ffc45a', '#94a1b1', '#6d879c', '#a384d0'];
  const critical = statusEntries.some(([label, value]) => isSlow(label) && value > 0);
  const counts = distribution.faixas;
  const ceiling = Math.max(3, Math.ceil(Math.max(...counts) / 3) * 3);
  return (
    <section className="charts" aria-label="Gráficos calculados pela consulta ao banco">
      <article className="panel">
        <h2>{titles[0]}</h2>
        <div className="bar-chart">
          <div className="axis">
            {[ceiling, (ceiling * 2) / 3, ceiling / 3, 0].map((value) => (
              <span key={value}>{formatNumber(value)}</span>
            ))}
          </div>
          <div className="plot">
            <div className="gridlines" />
            {labels.map((label, index) => (
              <div className="bar-slot" key={label} tabIndex={0}
                aria-label={label + ': ' + formatNumber(counts[index]) + ' itens'}
                {...hover.target({ label, value: formatNumber(counts[index]) + ' itens' })}>
                <div className="bar" style={{ height: (counts[index] / ceiling) * 80 + '%' }}>
                  <b>{formatNumber(counts[index])}</b>
                </div>
                <small>{label}</small>
              </div>
            ))}
          </div>
        </div>
      </article>
      <article className="panel">
        <h2>{titles[1]}</h2>
        <Donut
          entries={groups(distribution.categorias)}
          colors={['#df1518', '#f03839', '#f76262', '#b66d75', '#9aa9ba']}
          center={'R$ ' + formatCompact(distribution.valorEstoque)}
          caption="na consulta"
          formatValue={formatMoney}
        />
      </article>
      <article className="panel chart-stock-status">
        <h2>{titles[2]}</h2>
        <Donut
          entries={statusEntries}
          colors={statusEntries.map(([label], index) => isSlow(label) ? '#a62537' : statusColors[index])}
          critical={critical}
          center={formatNumber(distribution.registros)}
          caption="por giro"
          formatValue={(value) => formatNumber(value) + ' itens'}
        />
      </article>
      <ChartTooltip details={hover.tooltip} />
    </section>
  );
}
