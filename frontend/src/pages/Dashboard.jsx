import ReportButton from '../components/ReportButton.jsx';
import { useCallback, useEffect } from 'react';
import {
  ArrowDownToLine, ArrowRight, Box, CalendarDays, CircleDollarSign, Clock3, Coins, Gauge, Hash, Layers3, Package, RefreshCw, Tag,
} from 'lucide-react';
import { api } from '../services/api.js';
import { formatDate, formatMoney, formatNumber, formatPercent } from '../services/format.js';
import useRemote from '../services/useRemote.js';
import { ChartTooltip, useChartTooltip } from '../components/ChartTooltip.jsx';
import LoadingIndicator from '../components/LoadingIndicator.jsx';
import { MetricCards } from '../components/Cards.jsx';
import CategoryTag from '../components/CategoryTag.jsx';
import PendingTableRows from '../components/PendingTableRows.jsx';
import './dashboard-overview.css';

function CategoryChart({ categories, loading }) {
  const hover = useChartTooltip();
  const entries = Object.entries(categories ?? {}).sort((first, second) => second[1] - first[1]);
  const largest = Math.max(0, ...entries.map(([, value]) => Number(value)));
  return (
    <section className="panel overview-panel">
      <header><h2>Valor por categoria</h2><p>Distribuição financeira de todo o estoque.</p></header>
      {entries.length ? (
        <ul className="overview-categories">
          {entries.map(([label, value], index) => (
            <li key={label} tabIndex={0} aria-label={label + ': ' + formatMoney(value)}
              {...hover.target({ label, value: formatMoney(value) })}>
              <div><span>{label}</span><strong>{formatMoney(value)}</strong></div>
              <span className="overview-track" aria-hidden="true"
                style={{ '--category-lightness': (34 + 24 * index / Math.max(1, entries.length - 1)) + '%' }}>
                <i style={{ width: (largest ? Math.max(0, value) / largest * 100 : 0) + '%' }} />
              </span>
            </li>
          ))}
        </ul>
      ) : <p className="overview-empty">{loading ? 'Carregando categorias…' : 'Nenhuma categoria para exibir.'}</p>}
      <ChartTooltip details={hover.tooltip} />
    </section>
  );
}

export default function Dashboard({ session, onExpired, onNavigate, onRequireLogin, preferences, notify }) {
  const loadEntries = useCallback(async (signal) => {
    if (session.offline) return [];
    return api.ultimasEntradas(session.token, signal);
  }, [session.offline, session.token]);
  const { data: entryData, busy: entriesBusy, error: entriesError, reload: reloadEntries } =
    useRemote(loadEntries, onExpired);
  const loadSummary = useCallback((signal) =>
    session.offline ? Promise.resolve(null) : api.resumo(session.token, signal),
  [session.offline, session.token]);
  const loadDistribution = useCallback((signal) =>
    session.offline
      ? Promise.resolve(null)
      : api.distribuicao({ detalhes: false }, session.token, signal),
  [session.offline, session.token]);
  const summary = useRemote(loadSummary, onExpired);
  const distribution = useRemote(loadDistribution, onExpired);
  const { data: resumo } = summary;
  const { data: distribuicao } = distribution;
  const busy = summary.busy || distribution.busy;
  const error = summary.error || distribution.error;

  const reloadMetrics = useCallback(() => {
    summary.reload();
    distribution.reload();
  }, [summary.reload, distribution.reload]);

  function refreshDashboard() {
    reloadMetrics();
    reloadEntries();
  }
  useEffect(() => {
    if (session.offline || !preferences?.atualizarIndicadores) return;
    const timer = setInterval(reloadMetrics, 60000);
    return () => clearInterval(timer);
  }, [session.offline, preferences?.atualizarIndicadores, reloadMetrics]);

  if (session.offline) {
    return (
      <section className="panel overview-signin">
        <div><h2>Dados do estoque</h2><p>Entre com sua conta para consultar o estoque do BMA.</p></div>
        <button className="primary" type="button" onClick={onRequireLogin}>Fazer login</button>
      </section>
    );
  }

  const materiais = entryData ?? [];
  const entriesPending = entriesBusy && entryData === null;
  const counts = resumo?.totalRegistros ?? distribuicao?.registros;
  const slowCount = resumo?.totalSlowMoving;
  const slowShare = slowCount != null && counts > 0 ? slowCount / counts : null;
  const metrics = [
    [Box, 'Registros de estoque', formatNumber(counts), 'em todo o estoque'],
    [Coins, 'Valor total em estoque', formatMoney(resumo?.valorTotalEstoque ?? distribuicao?.valorEstoque), 'soma dos valores registrados'],
    [Layers3, 'Categorias cadastradas', formatNumber(distribuicao ? Object.keys(distribuicao.categorias).length : null), 'com registros na base'],
    [CalendarDays, 'Média sem movimentação', distribuicao?.mediaDias == null ? '—' : formatNumber(distribuicao.mediaDias) + ' dias', 'entre os registros com medição'],
  ];

  function loadReport() {
    return {
      filename: 'dashboard-estoque',
      title: 'Visão geral do estoque',
      scope: ['Estoque completo e últimas entradas registradas no sistema.'],
      metrics: metrics.map(([, label, value]) => [label, value]),
      tables: [
        {
          title: 'Resumo de Slow Moving',
          columns: ['Registros', 'Valor em estoque parado', 'Participação no estoque'],
          rows: [[formatNumber(slowCount), formatMoney(resumo?.valorEstoqueParado), formatPercent(slowShare)]],
          numeric: [0, 1, 2],
        },
        {
          title: 'Valor por categoria',
          columns: ['Categoria', 'Valor em estoque'],
          rows: Object.entries(distribuicao?.categorias ?? {}).sort((a, b) => b[1] - a[1])
            .map(([category, value]) => [category, formatMoney(value)]),
          numeric: [1],
        },
        {
          title: 'Últimas entradas no estoque',
          columns: ['Registro', 'Categoria', 'Turno', 'Entradas em 30 dias', 'Valor em estoque', 'Data'],
          rows: materiais.map((entry) => [
            entry.codigo ?? entry.idRegistro, entry.categoriaMaterial, entry.turno,
            formatNumber(entry.entradas30d), formatMoney(entry.valorEstoqueRs), formatDate(entry.dataHora),
          ]),
          numeric: [3, 4],
        },
      ],
    };
  }

  return (
    <div className="overview-page">
      <LoadingIndicator active={entriesBusy} />
      <header className="heading">
        <div>
          <div className="breadcrumb">Dashboard <span>›</span></div>
          <h1>Visão geral do estoque</h1>
          <p>Acompanhe os materiais, o valor em estoque e o recorte de Slow Moving.</p>
        </div>
        <div className="dashboard-actions">
          <ReportButton disabled={busy || entriesBusy || !resumo || !distribuicao || entryData === null}
            loadReport={loadReport} notify={notify} onExpired={onExpired} />
          <button className="secondary" type="button" disabled={busy || entriesBusy} onClick={refreshDashboard}>
            <RefreshCw size={16} aria-hidden="true" /> Atualizar
          </button>
          <button className="primary" type="button" onClick={() => onNavigate('estoque')}>
            <Package size={17} aria-hidden="true" /> Ver materiais
          </button>
        </div>
      </header>
      {error && <div className="error-banner" role="alert">
        <span>{error}</span><button type="button" className="text-button" onClick={reloadMetrics}>Tentar novamente</button>
      </div>}
      <MetricCards values={metrics} loading={busy} label="Indicadores gerais" />
      <div className="overview-grid">
        <CategoryChart categories={distribuicao?.categorias} loading={distribution.busy} />
        <section className="panel overview-panel overview-slow" aria-labelledby="overview-slow-title">
          <header>
            <div>
              <h2 id="overview-slow-title">Slow Moving</h2>
              <p>Registros com baixa movimentação no estoque.</p>
            </div>
            <span className="overview-icon"><Gauge size={19} aria-hidden="true" /></span>
          </header>
          <div className="overview-slow-value">
            <span className="overview-icon"><CircleDollarSign size={23} strokeWidth={1.7} aria-hidden="true" /></span>
            <div>
              <span>Valor em estoque parado</span>
              <strong>{formatMoney(resumo?.valorEstoqueParado)}</strong>
            </div>
          </div>
          <div className="overview-slow-stats">
            <div className="overview-slow-stat">
              <span>Registros Slow Moving</span>
              <strong>{formatNumber(slowCount)}</strong>
            </div>
            <div className="overview-slow-stat">
              <span>Participação no estoque</span>
              <strong>{formatPercent(slowShare)}</strong>
              {slowShare != null && <span className="overview-track" aria-hidden="true">
                <i style={{ width: (Math.max(0, Math.min(1, slowShare)) * 100) + '%' }} />
              </span>}
            </div>
          </div>
          <button className="overview-slow-link" type="button" onClick={() => onNavigate('slow')}>
            Ver análise de Slow Moving <ArrowRight size={16} aria-hidden="true" />
          </button>
        </section>
      </div>
      <section className="panel overview-panel overview-materials" aria-busy={entriesBusy}>
        <header>
          <div><h2>Últimas entradas no estoque</h2><p>Registros mais recentes com entradas nos últimos 30 dias.</p></div>
          <button className="text-button overview-link" type="button" onClick={() => onNavigate('estoque')}>
            Ver todos os materiais <ArrowRight size={16} aria-hidden="true" />
          </button>
        </header>
        {(entriesPending || materiais.length > 0) && (
          <div className="table-responsive" tabIndex={0} role="region" aria-label="Últimas entradas no estoque">
            <table>
              <thead>
                <tr>{[
                  ['Registro', Hash], ['Categoria', Tag], ['Turno', Clock3],
                  ['Entradas em 30 dias', ArrowDownToLine], ['Valor em estoque', Coins],
                  ['Data do registro', CalendarDays],
                ].map(([title, Icon]) => (
                  <th scope="col" key={title}>
                    <span className="overview-column-label"><Icon size={14} aria-hidden="true" />{title}</span>
                  </th>
                ))}</tr>
              </thead>
              <tbody className={materiais.length ? 'data-rows-ready' : undefined}>{entriesPending ? <PendingTableRows columns={6} /> : materiais.map((item) => (
                <tr key={item.idRegistro}>
                  <td>{item.codigo ?? item.idRegistro}</td>
                  <td><CategoryTag category={item.categoriaMaterial} /></td>
                  <td>{item.turno ?? '—'}</td>
                  <td><span className="overview-entry-quantity">
                    <ArrowDownToLine size={14} aria-hidden="true" />{formatNumber(item.entradas30d)}
                  </span></td>
                  <td>{formatMoney(item.valorEstoqueRs)}</td>
                  <td>{formatDate(item.dataHora)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
        {entriesError && (
          <div className="error-banner" role="alert">
            <span>{entriesError}</span>
            <button className="text-button" type="button" onClick={reloadEntries}>Tentar novamente</button>
          </div>
        )}
        {!entriesPending && !entriesError && !materiais.length &&
          <p className="overview-empty">Nenhum registro de entrada encontrado.</p>}
      </section>
    </div>
  );
}
