import { formatMoney, formatNumber, formatPercent } from '../services/format.js';

const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
export function Evolution({ series, metric = 'giro', title }) {
  const ceiling = Math.max(
    metric === 'giro' ? 8 : 1000,
    ...series.map((row) => Number(row[metric]) || 0)
  );
  const points = series.map((row, index) => [
    42 + index * 62,
    218 - ((Number(row[metric]) || 0) / ceiling) * 190,
  ]);
  return (
    <article className="panel evolution">
      <h2>{title}</h2>
      {metric === 'giro' ? (
        <div className="evolution-bars">
          {series.map((row, index) => (
            <div key={row.mes}>
              <span
                className="vertical-bar"
                style={{ height: Math.max(0, (row.giro / ceiling) * 100) + '%' }}
                title={formatNumber(row.giro)}
              />
              <small>{months[index]}</small>
            </div>
          ))}
        </div>
      ) : (
        <div className="line-plot">
          <svg viewBox="0 0 760 260" role="img" aria-label={title}>
            <defs>
              <linearGradient id="line-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#df2626" stopOpacity=".6" />
                <stop offset="1" stopColor="#df2626" stopOpacity=".04" />
              </linearGradient>
            </defs>
            {[0, 1, 2, 3, 4].map((i) => (
              <g key={i}>
                <line
                  x1="42"
                  y1={218 - i * 47.5}
                  x2="730"
                  y2={218 - i * 47.5}
                  stroke="#666"
                  strokeDasharray="3 4"
                />
                <text x="32" y={223 - i * 47.5} textAnchor="end" fill="#ddd" fontSize="13">
                  {formatNumber((ceiling * i) / 4)}
                </text>
              </g>
            ))}
            <polygon
              points={'42,218 ' + points.map((point) => point.join(',')).join(' ') + ' 724,218'}
              fill="url(#line-fill)"
            />
            <polyline
              points={points.map((point) => point.join(',')).join(' ')}
              fill="none"
              stroke="#ff3030"
              strokeWidth="3"
            />
            {points.map(([x, y], index) => (
              <g key={index}>
                <circle cx={x} cy={y} r="4" fill="#ff3030" />
                <text x={x} y="247" textAnchor="middle" fill="white" fontSize="12">
                  {months[index]}
                </text>
              </g>
            ))}
          </svg>
        </div>
      )}
    </article>
  );
}
export function CategoriesDonut({ categories }) {
  const rows = Object.entries(categories);
  const total = rows.reduce((sum, [, value]) => sum + value, 0);
  const colors = ['#a9221c', '#ed6b26', '#ffe34a', '#32932b', '#89939a'];
  let end = 0;
  const slices = rows.map(([, value], index) => {
    const start = end;
    end += total ? (value / total) * 100 : 0;
    return colors[index % colors.length] + ' ' + start + '% ' + end + '%';
  });
  return (
    <article className="panel report-donut">
      <div
        className="large-donut"
        style={{ background: total ? 'conic-gradient(' + slices.join(',') + ')' : '#444' }}
        aria-label="Distribuição do valor em estoque por categoria"
      >
        <span />
      </div>
      <div className="report-legend">
        {rows.map(([label, value], index) => (
          <span key={label}>
            <i style={{ background: colors[index % colors.length] }} />
            {label} — {formatMoney(value)}
          </span>
        ))}
      </div>
    </article>
  );
}
export function Ranking({ items, days = false }) {
  const largest = Math.max(1, ...items.map((item) => (days ? item.dias : item.valor)));
  const total = items.reduce((sum, item) => sum + item.valor, 0);
  return (
    <article className="panel ranking">
      <h2>{days ? 'Top 5 Materiais Sem Movimentação' : 'Top 5 Materiais por Valor em Estoque'}</h2>
      <div className="ranking-rows">
        {items.length ? (
          items.map((item) => (
            <div key={item.id}>
              <span>{item.nome}</span>
              <div className="ranking-track">
                <b
                  style={{
                    width: Math.max(3, ((days ? item.dias : item.valor) / largest) * 100) + '%',
                  }}
                >
                  {days
                    ? formatNumber(item.dias) + ' dias'
                    : formatPercent(total ? item.valor / total : 0)}
                </b>
              </div>
            </div>
          ))
        ) : (
          <p className="empty">Sem registros no período selecionado.</p>
        )}
      </div>
    </article>
  );
}
