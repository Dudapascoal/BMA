import LoadingIndicator from '../components/LoadingIndicator.jsx';
import { useCallback, useEffect, useState } from 'react';
import {
  Activity, ArrowDownToLine, ArrowUpFromLine, CalendarDays, ChartNoAxesCombined,
  CircleGauge, Clock3, Database, RefreshCw, Repeat2,
} from 'lucide-react';
import { api } from '../services/api.js';
import { ChartTooltip, useChartTooltip } from '../components/ChartTooltip.jsx';
import useRemote from '../services/useRemote.js';
import { formatNumber, formatPercent } from '../services/format.js';
import './indicadores.css';

const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const seriesOptions = [
  ['giro', 'Giro'],
  ['entradas', 'Entradas'],
  ['saidas', 'Saídas'],
];
const descriptions = {
  giro: 'Saídas em 30 dias ÷ estoque atual',
  entradas: 'Unidades recebidas conforme as medições de 30 dias',
  saidas: 'Unidades expedidas conforme as medições de 30 dias',
};
const percent = (value) => formatPercent(value == null ? null : value / 100);

function PeriodTrend({ data, offline, busy, error, year, onRequireLogin }) {
  const hover = useChartTooltip();
  const [metric, setMetric] = useState('giro');
  const [selected, setSelected] = useState(null);
  const label = seriesOptions.find(([key]) => key === metric)[1];
  const byMonth = new Map((data?.meses ?? []).map((item) => [Number(item.mes), item]));
  const values = months.map((_, index) => Number(byMonth.get(index + 1)?.[metric]) || 0);
  const maximum = Math.max(...values, 0);
  const magnitude = 10 ** Math.floor(Math.log10(maximum || 1));
  const step = [0.25, 0.5, 1, 2.5].find((multiple) => multiple * magnitude * 4 >= maximum) ?? 2.5;
  const ceiling = magnitude * step * 4;
  const available = !offline && !error && Boolean(data?.registros);
  const reading = selected == null ? null : values[selected];
  const format = (value) => new Intl.NumberFormat('pt-BR', {
    maximumFractionDigits: metric === 'giro' ? 3 : 1,
  }).format(value);

  return (
    <section className="panel kpi-chart" aria-labelledby="kpi-chart-title">
      <div className="kpi-panel-heading">
        <div>
          <h2 id="kpi-chart-title">Evolução mensal</h2>
          <p>{descriptions[metric]}</p>
        </div>
        <div className="kpi-switch" role="group" aria-label="Série do gráfico">
          {seriesOptions.map(([key, name]) => (
            <button type="button" key={key} aria-pressed={metric === key}
              onClick={() => { setMetric(key); setSelected(null); }}>{name}</button>
          ))}
        </div>
      </div>
      <div className="kpi-plot" aria-busy={busy}>
        <div className="kpi-axis" aria-hidden="true">
          {[4, 3, 2, 1, 0].map((tick) => <span key={tick}>{available ? format(ceiling * tick / 4) : '—'}</span>)}
        </div>
        <div className="kpi-bars" aria-label={label + ' por mês em ' + year}>
          {months.map((month, index) => available ? (
            <button key={month} type="button" className="kpi-bar" aria-pressed={selected === index}
              aria-label={month + ': ' + format(values[index])}
              {...hover.target({ label: month + ' · ' + year, value: label + ' ' + format(values[index]) })}
              onClick={() => setSelected(index)}>
              <span style={{ height: values[index] > 0 ? Math.max(1, values[index] / ceiling * 100) + '%' : 0 }} />
              <small aria-hidden="true">{month}</small>
            </button>
          ) : <div key={month} className="kpi-bar"><small>{month}</small></div>)}
        </div>
        {!available && !busy && (
          <div className="kpi-chart-empty">
            <span className="kpi-empty-icon"><ChartNoAxesCombined size={23} aria-hidden="true" /></span>
            <strong>{offline ? 'Acesse seus indicadores' : error ? 'Dados momentaneamente indisponíveis' : 'Sem medições neste período'}</strong>
            {offline && <button type="button" className="primary" onClick={onRequireLogin}>Fazer login</button>}
          </div>
        )}
      </div>
      <ChartTooltip details={hover.tooltip} />
      <div className="kpi-plot-footer" aria-live="polite">
        <span><i />{label} em {year}</span>
        <b>{available && reading != null ? months[selected] + ' · ' + format(reading) : ''}</b>
      </div>
    </section>
  );
}

export default function Indicadores({ session, onExpired, preferences, onRequireLogin }) {
  const occupancyHover = useChartTooltip();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const load = useCallback(
    (signal) => session.offline ? Promise.resolve(null) : api.analise(year, session.token, signal),
    [session, year]
  );
  const { data, busy, error, reload } = useRemote(load, onExpired);
  useEffect(() => {
    if (session.offline || !preferences?.atualizarIndicadores) return;
    const timer = setInterval(reload, 60000);
    return () => clearInterval(timer);
  }, [session.offline, preferences?.atualizarIndicadores, reload]);

  const period = data?.ano != null && Number(data.ano) !== year ? null : data;
  const occupation = period?.ocupacao;
  const stats = [
    ['Giro de estoque', period?.giro, '×', Repeat2, 'movement', 'Saídas em 30 dias por unidade em estoque'],
    ['Cobertura de estoque', period?.cobertura, 'dias', Clock3, 'coverage', 'Dias de estoque ao ritmo médio de saída'],
    ['Ocupação média', occupation, '', CircleGauge, 'occupation', 'Média das medições de ocupação'],
  ];

  return (
    <div className="kpi-page">
      <LoadingIndicator active={busy && !session.offline} />
      <header className="heading">
        <div>
          <div className="breadcrumb">Indicadores <span>›</span></div>
          <h1>Indicadores</h1>
          <p>Giro, cobertura e ocupação do estoque em uma só visão.</p>
        </div>
        <div className="kpi-controls">
          <label className="kpi-year">
            <CalendarDays size={18} aria-hidden="true" />
            <select aria-label="Ano dos indicadores" value={year}
              onChange={(event) => setYear(Number(event.target.value))}>
              {Array.from({ length: 6 }, (_, index) => currentYear - index).map((value) => (
                <option key={value} value={value}>Jan–Dez {value}</option>
              ))}
            </select>
          </label>
          {!session.offline && (
            <button className="kpi-refresh secondary" type="button" onClick={reload}
              aria-label="Atualizar indicadores" title="Atualizar indicadores" disabled={busy}>
              <RefreshCw size={16} className={busy ? 'spin' : undefined} aria-hidden="true" />
            </button>
          )}
        </div>
      </header>
      {error && <div className="error-banner" role="alert">
        <span>{error}</span>
        <button type="button" className="text-button" onClick={reload}>Tentar novamente</button>
      </div>}
      <section className="kpi-metrics" aria-label="Indicadores do período" aria-busy={busy}>
        {stats.map(([title, value, unit, Icon, tone, detail]) => (
          <article className="panel kpi-metric" key={tone} data-tone={tone}>
            <div className="kpi-metric-top">
              <h2>{title}</h2>
              <span className="kpi-metric-icon"><Icon size={19} aria-hidden="true" /></span>
            </div>
            <div className="kpi-value">
              <strong>{value == null ? '—'
                : tone === 'occupation' ? percent(value) : formatNumber(value)}</strong>
              {value != null && unit && <span>{unit}</span>}
            </div>
            <p>{detail}</p>
          </article>
        ))}
      </section>
      <div className="kpi-details">
        <PeriodTrend key={year} data={period} offline={session.offline} busy={busy} error={error}
          year={year} onRequireLogin={onRequireLogin} />
        <section className="panel kpi-occupancy" aria-labelledby="kpi-occupancy-title">
          <div className="kpi-panel-heading">
            <div><h2 id="kpi-occupancy-title">Ocupação do estoque</h2><p>Média do período selecionado</p></div>
            <Activity size={18} aria-hidden="true" />
          </div>
          <div className="kpi-gauge" tabIndex={occupation == null ? undefined : 0}
            aria-label={occupation == null ? undefined : 'Ocupação média: ' + percent(occupation)}
            {...(occupation == null ? {} : occupancyHover.target({ label: 'Ocupação média', value: percent(occupation), color: '#87dfd4' }))}
            style={{
            '--occupancy': occupation == null ? '0%' : Math.max(0, Math.min(100, occupation)) + '%',
          }}>
            <div><strong>{percent(occupation)}</strong><span>ocupação média</span></div>
          </div>
          <ChartTooltip details={occupancyHover.tooltip} />
          <div className="kpi-occupancy-meta">
            <span><Database size={15} aria-hidden="true" /> Registros analisados</span>
            <strong>{formatNumber(period?.registros)}</strong>
          </div>
        </section>
      </div>
      {period?.registros > 0 && (
        <section className="panel kpi-movement" aria-label="Movimentação acumulada das medições">
          {[
            ['Entradas registradas', 'entradas', ArrowDownToLine],
            ['Saídas registradas', 'saidas', ArrowUpFromLine],
          ].map(([title, key, Icon]) => (
            <div key={key}>
              <Icon size={18} aria-hidden="true" />
              <span>{title}</span>
              <strong>{formatNumber((period.meses ?? []).reduce((sum, item) => sum + (Number(item[key]) || 0), 0))}</strong>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
