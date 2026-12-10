import ReportButton from './ReportButton.jsx';
import { distributeStock } from '../services/stockAnalytics.js';
import LoadingIndicator from './LoadingIndicator.jsx';
import { useEffect, useRef, useState } from 'react';
import {
  RefreshCw,
  LoaderCircle,
  TriangleAlert,
  CalendarDays,
  Plus,
  Building2,
  Tag,
  List,
  ChevronDown,
  Hourglass,
  Search,
} from 'lucide-react';
import { api, clearApiReads } from '../services/api.js';
import { readPlans } from '../services/localPlans.js';
import {
  formatDate,
  formatMoney,
  formatNumber,
  formatPercent,
  isCritical,
  normalize,
} from '../services/format.js';
import Cards from './Cards.jsx';
import Charts from './Charts.jsx';
import StockTable from './StockTable.jsx';
import Pagination from './Pagination.jsx';
import Modal from './Modal.jsx';
import { assets } from '../data/assets.js';

function assignPlanStatuses(rows) {
  let plans;
  try {
    plans = readPlans();
  } catch {
    return rows.map((row) => ({ ...row, situacao: '—' }));
  }
  const statuses = new Map();
  for (const { dados } of plans) {
    if (dados.registroId == null) continue;
    const id = String(dados.registroId);
    if (!statuses.has(id)) statuses.set(id, dados.status);
  }
  return rows.map((row) => ({ ...row, situacao: statuses.get(String(row.idRegistro)) || 'Sem plano' }));
}

const emptyPage = { content: [], totalElements: 0, totalPages: 0 };
export default function StockView({
  mode,
  session,
  search,
  onExpired,
  notify,
  preferences,
  onNavigate,
  onCreatePlan,
}) {
  const dashboard = mode === 'dashboard';
  const critical = mode === 'criticos';
  const [filters, setFilters] = useState({
    categoria: '',
    giro: dashboard || mode === 'slow' ? 'slow_moving' : '',
    dias: '',
    ...(dashboard ? { ano: new Date().getFullYear() } : {}),
  });
  const [page, setPage] = useState(0);
  const [result, setResult] = useState(emptyPage);
  const [summary, setSummary] = useState(null);
  const [distribution, setDistribution] = useState(null);
  const [loading, setLoading] = useState(!session.offline);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [details, setDetails] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [localQuery, setLocalQuery] = useState('');
  const [unit, setUnit] = useState('');
  const [situation, setSituation] = useState('');
  const detailController = useRef(null);
  const cache = useRef(new Set());
  const [classifications, setClassifications] = useState(['slow_moving', 'normal']);
  const pageSize = dashboard ? 6 : 10;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    async function load() {
      try {
        if (session.offline) {
          setResult(emptyPage);
          setSummary(null);
          setDistribution(null);
        } else {
          const request = critical ? api.criticos : dashboard ? api.estoquePorAno : api.estoque;
          const stock = await request({ ...filters, page, size: pageSize }, session.token, controller.signal);
          if (controller.signal.aborted) return;
          if (
            !Array.isArray(stock.content) ||
            !Number.isFinite(stock.totalElements) ||
            !Number.isFinite(stock.totalPages)
          )
            throw new Error('Resposta de estoque inválida.');
          const content = assignPlanStatuses(stock.content);
          const lastPage = Math.max(stock.totalPages - 1, 0);
          if (page > lastPage) {
            setPage(lastPage);
            return;
          }
          content.forEach((row) => {
            if (row.categoriaMaterial) cache.current.add(row.categoriaMaterial);
          });
          setResult({ ...stock, content });
        }
      } catch (failure) {
        if (controller.signal.aborted) return;
        setResult(emptyPage);
        if ([401, 403].includes(failure.status)) onExpired();
        else setError(failure.message || 'Não foi possível consultar o estoque.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [session, filters, page, pageSize, dashboard, critical, refresh, onExpired]);
  useEffect(() => {
    if (session.offline) return;
    const controller = new AbortController();
    const { signal } = controller;
    function handleFailure(failure) {
      if (signal.aborted) return;
      if ([401, 403].includes(failure.status)) onExpired();
      else setError(failure.message || 'Não foi possível consultar o estoque.');
    }
    api.resumo(session.token, signal).then((total) => {
      if (!signal.aborted) setSummary(total);
    }).catch(handleFailure);
    api.filtros(session.token, signal).then((options) => {
      if (signal.aborted) return;
      options.categorias?.forEach((value) => cache.current.add(value));
      if (Array.isArray(options.classificacoes)) setClassifications(options.classificacoes);
    }).catch((failure) => {
      if (![400, 404, 405, 501].includes(failure.status)) handleFailure(failure);
    });
    return () => controller.abort();
  }, [session.offline, session.token, refresh, onExpired]);

  useEffect(() => () => detailController.current?.abort(), []);
  useEffect(() => {
    if (!dashboard || session.offline) {
      setDistribution(null);
      return;
    }
    const controller = new AbortController();
    api
      .distribuicao(filters, session.token, controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) {
          Object.keys(rows.categorias).forEach((value) => cache.current.add(value));
          setDistribution(rows);
        }
      })
      .catch((failure) => {
        if (controller.signal.aborted) return;
        if ([401, 403].includes(failure.status)) onExpired();
        else setError('Não foi possível gerar os gráficos. ' + failure.message);
      });
    return () => controller.abort();
  }, [dashboard, session, filters, refresh, onExpired]);

  useEffect(() => {
    if (!preferences?.atualizarIndicadores) return;
    const timer = setInterval(refreshStock, 60000);
    return () => clearInterval(timer);
  }, [preferences?.atualizarIndicadores]);

  function refreshStock() {
    clearApiReads();
    setRefresh((value) => value + 1);
  }

  function changeFilter(key, value) {
    setPage(0);
    setFilters((current) => ({ ...current, [key]: value }));
  }
  function clear() {
    setPage(0);
    setFilters({
      categoria: '',
      giro: dashboard || mode === 'slow' ? 'slow_moving' : '',
      dias: '',
      ...(dashboard ? { ano: new Date().getFullYear() } : {}),
    });
    setLocalQuery('');
    setUnit('');
    setSituation('');
  }
  async function showDetails(row) {
    detailController.current?.abort();
    setDetails(row);
    setDetailError('');
    if (session.offline) return;
    const controller = new AbortController();
    detailController.current = controller;
    setDetailLoading(true);
    try {
      const item = await api.registro(row.idRegistro, session.token, controller.signal);
      if (controller.signal.aborted) return;
      if (!item) throw new Error('Registro não encontrado.');
      setDetails(item);
    } catch (failure) {
      if (controller.signal.aborted) return;
      if ([401, 403].includes(failure.status)) onExpired();
      else setDetailError(failure.message);
    } finally {
      if (!controller.signal.aborted) setDetailLoading(false);
    }
  }
  function closeDetails() {
    detailController.current?.abort();
    setDetailLoading(false);
    setDetails(null);
  }
  const matchesLocalFilters = (row) =>
      (!unit || row.unidade === unit) &&
      (!situation || row.situacao === situation) &&
      [search, localQuery].every(
        (term) =>
          !term ||
          [
            row.idRegistro,
            row.codigo,
            row.descricao,
            row.categoriaMaterial,
            row.turno,
            row.classificacaoGiro,
          ].some((value) => normalize(value).includes(normalize(term)))
      );
  const items = result.content.filter(matchesLocalFilters);
  const title = dashboard
    ? 'Slow Moving'
    : critical
      ? 'Materiais Críticos'
      : mode === 'slow'
        ? 'Slow Moving'
        : 'Materiais';
  const subtitle = dashboard
    ? 'Acompanhe os materiais com baixa ou nenhuma movimentação e identifique ações para reduzir o estoque parado.'
    : critical
      ? 'Identifique materiais com baixo giro, longos períodos sem movimentação ou risco de obsolescência.'
      : mode === 'slow'
        ? 'Acompanhe os materiais com baixa ou nenhuma movimentação e identifique ações para reduzir o estoque parado'
        : 'Consulte, filtre e gerencie todos os materiais cadastrados no sistema.';
  async function loadReport(signal) {
    const { ano, ...query } = filters;
    const stock = await api.estoqueTodos(query, session.token, signal, { concurrency: 4 });
    const filtered = stock.filter((row) => !ano || Number(row.dataHora?.slice(0, 4)) === Number(ano));
    const records = assignPlanStatuses(filtered).filter(matchesLocalFilters);
    const { categorias, registros, valorEstoque, mediaDias, faixas } = distributeStock(records);
    return {
      filename: 'slow-moving',
      title: 'Relatório de Slow Moving',
      landscape: true,
      scope: [
        ano ? 'Período: jan a dez de ' + ano : 'Período: todo o histórico',
        'Categoria: ' + (query.categoria || 'Todas') + '  |  Classificação: ' + (query.giro || 'Todas') +
          '  |  Unidade: ' + (unit || 'Todas') + '  |  Situação: ' + (situation || 'Todas'),
        ...(query.dias ? ['Dias sem movimento: a partir de ' + query.dias] : []),
        ...(search || localQuery ? ['Busca: ' + [search, localQuery].filter(Boolean).join(' / ')] : []),
      ],
      metrics: [
        ['Registros no relatório', formatNumber(registros)],
        ['Valor em estoque', formatMoney(valorEstoque)],
        ['Média sem movimentação', mediaDias == null ? '-' : formatNumber(mediaDias) + ' dias'],
        ['Acima de 180 dias', formatNumber(faixas[0])],
      ],
      tables: [
        {
          title: 'Valor por categoria',
          columns: ['Categoria', 'Valor em estoque'],
          rows: Object.entries(categorias).sort((a, b) => b[1] - a[1])
            .map(([category, value]) => [category, formatMoney(value)]),
          numeric: [1],
        },
        {
          title: 'Registros do período com os filtros aplicados',
          columns: ['Registro', 'Descrição', 'Categoria', 'Unidade', 'Qtd. em estoque', 'Valor unitário',
            'Valor em estoque', 'Data do registro', 'Dias sem mov.', 'Situação'],
          rows: records.map((row) => [
            row.codigo ?? row.idRegistro, row.descricao ?? 'Registro ' + row.idRegistro,
            row.categoriaMaterial, row.unidade, formatNumber(row.estoqueAtualUnid),
            formatMoney(row.precoUnitarioRs), formatMoney(row.valorEstoqueRs),
            formatDate(row.dataHora), formatNumber(row.diasSemMovimento), row.situacao,
          ]),
          numeric: [4, 5, 6, 8],
        },
      ],
    };
  }

  const detailsFields = details
    ? [
        ['Registro', details.idRegistro],
        ['Categoria', details.categoriaMaterial],
        ['Turno', details.turno || '—'],
        ['Classificação', details.classificacaoGiro],
        ['Quantidade em estoque', formatNumber(details.estoqueAtualUnid)],
        ['Valor unitário', formatMoney(details.precoUnitarioRs)],
        ['Valor em estoque', formatMoney(details.valorEstoqueRs)],
        ['Dias sem movimento', formatNumber(details.diasSemMovimento)],
        ['Data do registro', formatDate(details.dataHora)],
        [
          'Obsolescência',
          formatPercent(
            details.nivelObsolescenciaPct == null ? null : details.nivelObsolescenciaPct / 100
          ),
        ],
        ['Entradas em 30 dias', formatNumber(details.entradas30d)],
        ['Saídas em 30 dias', formatNumber(details.saidas30d)],
      ]
    : [];

  return (
    <>
      <LoadingIndicator active={!session.offline && loading} />
      <div className="heading">
        <div>
          {(dashboard || mode === 'estoque') && (
            <div className="breadcrumb">
              {dashboard ? (
                <>
                  Estoque <span>›</span> <b>Slow Moving</b>
                </>
              ) : (
                <>
                  Materiais <span>›</span>
                </>
              )}
            </div>
          )}
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        {dashboard ? (
          <div className="dashboard-actions">
            <ReportButton disabled={session.offline} loadReport={loadReport} notify={notify} onExpired={onExpired} />
            <label className="period-select">
              <CalendarDays size={19} />
              <select
                aria-label="Período do painel"
                value={filters.ano}
                onChange={(event) => changeFilter('ano', event.target.value)}
              >
                {Array.from({ length: 6 }, (_, i) => new Date().getFullYear() - i).map((year) => (
                  <option key={year} value={year}>
                    Jan/{year} - Dez/{year}
                  </option>
                ))}
                <option value="">Todo o período</option>
              </select>
            </label>
            <button
              type="button"
              className="primary"
              onClick={() => onNavigate('planos')}
            >
              <Plus size={18} />
              Novo plano de ação
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="primary"
            disabled={loading}
            onClick={() => {
              refreshStock();
              notify(
                session.offline
                  ? 'Entre com sua conta para consultar a base de dados.'
                  : 'Atualizando a consulta.'
              );
            }}
          >
            {loading ? <LoaderCircle className="spin" size={16} /> : <RefreshCw size={16} />}
            {loading ? 'Consultando…' : 'Atualizar'}
          </button>
        )}
      </div>
      {error && (
        <div className="error-banner" role="alert">
          <TriangleAlert size={18} />
          <span>{error}</span>
          <button
            type="button"
            className="text-button"
            onClick={refreshStock}
          >
            Tentar novamente
          </button>
        </div>
      )}
      {critical && (
        <div className="criteria">
          <TriangleAlert size={17} />
          <span>
            Critérios de atenção — Slow moving, 90 dias ou mais sem movimento ou obsolescência a
            partir de 50%.
          </span>
        </div>
      )}
      {dashboard && (
        <Cards
          summary={
            summary
              ? {
                  ...summary,
                  totalSlowMoving: distribution?.registros,
                  valorEstoqueParado: distribution?.valorEstoque,
                  mediaDiasSlowMoving: distribution?.mediaDias,
                }
              : null
          }
          items={items}
          loading={loading}
          demo={false}
        />
      )}
      {dashboard && (
        <>
          <Charts distribution={distribution} />
        </>
      )}
      {dashboard ? (
        <form className="reference-filters" onSubmit={(event) => event.preventDefault()}>
          <label>
            <span>Unidade</span>
            <div>
              <Building2 size={17} />
              <select
                aria-label="Unidade"
                value={unit}
                onChange={(event) => setUnit(event.target.value)}
              >
                <option value="">Todas</option>
                {[...new Set(result.content.map((row) => row.unidade).filter(Boolean))].map(
                  (value) => (
                    <option key={value}>{value}</option>
                  )
                )}
              </select>
            </div>
          </label>
          <label>
            <span>Categoria</span>
            <div>
              <Tag size={17} />
              <select
                aria-label="Categoria"
                value={filters.categoria}
                onChange={(event) => changeFilter('categoria', event.target.value)}
              >
                <option value="">Todas</option>
                {[...cache.current].sort().map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </div>
          </label>
          <label>
            <span>Situação</span>
            <div>
              <List size={17} />
              <select
                aria-label="Situação"
                value={situation}
                onChange={(event) => setSituation(event.target.value)}
              >
                <option value="">Todas</option>
                {[
                  ...new Set(
                    result.content
                      .map((row) => row.situacao)
                      .filter((value) => value && value !== '—')
                  ),
                ].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </div>
          </label>
          <button className="text-button" type="button" onClick={clear}>
            <RefreshCw size={14} />
            Limpar
          </button>
        </form>
      ) : (
        <>
          {mode === 'slow' ? (
            <div className="materials-filters slow-filters" role="group" aria-label="Filtros de Slow Moving">
              <label className="materials-filter">
                <Tag size={17} aria-hidden="true" />
                <span>Categoria</span>
                <select aria-label="Categoria" value={filters.categoria}
                  onChange={(event) => changeFilter('categoria', event.target.value)}>
                  <option value="">Todas</option>
                  {[...cache.current].sort().map((value) => <option key={value}>{value}</option>)}
                </select>
                <ChevronDown size={14} className="materials-chevron" aria-hidden="true" />
              </label>
              <label className="materials-filter">
                <Building2 size={17} aria-hidden="true" />
                <span>Unidade</span>
                <select aria-label="Unidade" value={unit} onChange={(event) => setUnit(event.target.value)}>
                  <option value="">Todas</option>
                  {[...new Set(result.content.map((row) => row.unidade).filter(Boolean))]
                    .map((value) => <option key={value}>{value}</option>)}
                </select>
                <ChevronDown size={14} className="materials-chevron" aria-hidden="true" />
              </label>
              <div className="materials-filter slow-classification">
                <Hourglass size={17} aria-hidden="true" />
                <span>Status</span>
                <strong>Slow Moving</strong>
              </div>
              <label className="materials-search">
                <Search size={17} aria-hidden="true" />
                <input type="search" aria-label="Buscar material"
                  placeholder="Buscar por código ou descrição" value={localQuery}
                  onChange={(event) => setLocalQuery(event.target.value)} />
              </label>
            </div>
          ) : (
            <form
              className={'figma-filters ' + (dashboard ? 'dashboard-filters' : '')}
              onReset={(event) => {
                event.preventDefault();
                clear();
              }}
            >
              <label>
                <img src={assets.imgEtiquetaDePreco1} width="30" height="30" alt="" />
                <span>
                  <b>Categoria</b>
                  <select
                    aria-label="Categoria"
                    value={filters.categoria}
                    onChange={(event) => changeFilter('categoria', event.target.value)}
                  >
                    <option value="">Todas</option>
                    {[...cache.current].sort().map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </span>
              </label>
              <label>
                <img src={assets.imgLocalizacao1} width="35" height="35" alt="" />
                <span>
                  <b>Unidade</b>
                  <select
                    aria-label="Unidade"
                    value={unit}
                    onChange={(event) => setUnit(event.target.value)}
                  >
                    <option value="">Todas</option>
                    {[...new Set(result.content.map((row) => row.unidade).filter(Boolean))].map(
                      (value) => (
                        <option key={value}>{value}</option>
                      )
                    )}
                  </select>
                </span>
              </label>
              <label>
                <img src={assets.imgAlvo1} width="25" height="25" alt="" />
                <span>
                  <b>Status</b>
                  <select
                    aria-label="Classificação"
                    value={filters.giro}
                    onChange={(event) => changeFilter('giro', event.target.value)}
                    disabled={dashboard || mode === 'slow'}
                  >
                    <option value="">Todas</option>
                    {[
                      ...new Set([
                        'slow_moving',
                        ...classifications,
                        ...result.content.map((row) => row.classificacaoGiro).filter(Boolean),
                      ]),
                    ].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </span>
              </label>
              {!dashboard && (
                <label className="inline-search">
                  <img src={assets.imgLupa1} width="25" height="25" alt="" />
                  <input
                    type="search"
                    aria-label="Buscar material"
                    placeholder="Buscar por código ou descrição"
                    value={localQuery}
                    onChange={(event) => setLocalQuery(event.target.value)}
                  />
                </label>
              )}
            </form>
          )}
          <div className="stock-tools">
            <label>
              Dias sem movimentação{' '}
              <select
                aria-label="Dias sem movimentação"
                value={filters.dias}
                onChange={(event) => changeFilter('dias', event.target.value)}
              >
                <option value="">Todos</option>
                <option value="30">30 ou mais</option>
                <option value="60">60 ou mais</option>
                <option value="90">90 ou mais</option>
                <option value="180">180 ou mais</option>
              </select>
            </label>
            <button className="text-button" type="button" onClick={clear}>
              Limpar filtros
            </button>
            {mode === 'slow' && (
              <button className="text-button" type="button" onClick={() => onNavigate('criticos')}>
                Ver materiais críticos
              </button>
            )}
          </div>
        </>
      )}
      <section className={'panel inventory ' + (dashboard ? 'dashboard-inventory' : 'list-panel') + (mode === 'slow' ? ' slow-inventory' : '')}>
        <div className="table-title">
          <h2>
            {critical
              ? 'Registros críticos'
              : dashboard
                ? 'Itens Slow Moving'
                : 'Materiais em estoque'}
          </h2>
          <p>
            {dashboard
              ? `Mostrando ${items.length ? page * pageSize + 1 : 0} a ${page * pageSize + items.length} de ${result.totalElements} itens`
              : items.length + ' registros nesta página'}
          </p>
        </div>
        <StockTable
          items={items}
          demo={false}
          loading={loading}
          onDetails={showDetails}
          mode={mode}
        />
        <Pagination
          page={page}
          pages={result.totalPages}
          total={result.totalElements}
          busy={loading}
          onPage={setPage}
        />
      </section>
      {details && (
        <Modal title="Detalhes do material" onClose={closeDetails}>
          {detailLoading ? (
            <LoadingIndicator active inline veil={false} />
          ) : detailError ? (
            <p role="alert" className="error">
              {detailError}
            </p>
          ) : (
            <>
              <dl>
                {detailsFields.map(([key, value]) => (
                  <div className="detail-field" key={key}>
                    <dt>{key}</dt>
                    <dd>{value ?? '—'}</dd>
                  </div>
                ))}
              </dl>
              <div className="form-actions">
                <button
                  type="button"
                  className="primary"
                  onClick={() => {
                    closeDetails();
                    onCreatePlan(details);
                  }}
                >
                  Criar plano de ação
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
