import LoadingIndicator from '../components/LoadingIndicator.jsx';
import { useCallback, useState } from 'react';
import {
  Building2, ChevronDown, ChevronLeft, ChevronRight, ChevronsUpDown, ChevronUp,
  CircleDot, EllipsisVertical, Plus, RefreshCw, Search, Tag,
} from 'lucide-react';
import Modal from '../components/Modal.jsx';
import CategoryTag from '../components/CategoryTag.jsx';
import PendingTableRows from '../components/PendingTableRows.jsx';
import { api } from '../services/api.js';
import { formatDate, formatMoney, formatNumber, normalize } from '../services/format.js';
import useRemote from '../services/useRemote.js';
import './materiais.css';

const pageSize = 10;
const emptyRows = [];
const stockColumns = [
  ['codigo', 'Registro'],
  ['dataHora', 'Data do registro'],
  ['categoriaMaterial', 'Categoria'],
  ['turno', 'Turno'],
  ['estoqueAtualUnid', 'Qtd. em estoque'],
  ['precoUnitarioRs', 'Valor unitário'],
  ['valorEstoqueRs', 'Valor em estoque'],
  ['status', 'Status'],
];
const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });
const codeOf = (row) => row.codigo ?? row.idRegistro;
const statusOf = (row) => {
  if (row.estoqueAtualUnid == null) return '';
  const quantity = Number(row.estoqueAtualUnid);
  if (quantity <= 0) return 'Sem estoque';
  if (row.estoqueMinimo != null && quantity <= Number(row.estoqueMinimo)) return 'Estoque baixo';
  return 'Em estoque';
};
const valueOf = (row, key) => {
  if (key === 'codigo') return codeOf(row);
  if (key === 'status') return statusOf(row);
  return row[key];
};
const displayValue = (row, key) => {
  const value = valueOf(row, key);
  if (key === 'estoqueAtualUnid') return formatNumber(value);
  if (key === 'precoUnitarioRs' || key === 'valorEstoqueRs') return formatMoney(value);
  if (key === 'dataHora') return formatDate(value);
  return value || '—';
};

function Filter({ icon: Icon, label, all, options, value, onChange }) {
  return (
    <label className="materials-filter">
      <Icon size={17} aria-hidden="true" />
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{all}</option>
        {options.map((option) => <option key={option}>{option}</option>)}
      </select>
      <ChevronDown size={14} className="materials-chevron" aria-hidden="true" />
    </label>
  );
}

export default function Estoque({ session, search, onExpired, onRequireLogin, onCreatePlan }) {
  const [preview, setPreview] = useState(emptyRows);
  const load = useCallback((signal) => {
    setPreview(emptyRows);
    if (session.offline) return Promise.resolve(emptyRows);
    return api.estoqueTodos({}, session.token, signal, {
      concurrency: 4,
      onFirstPage: setPreview,
    });
  }, [session.offline, session.token]);
  const { data, busy, error, reload } = useRemote(load, onExpired);
  const partial = !data && busy && preview.length > 0;
  const rows = data ?? (partial ? preview : emptyRows);
  const [category, setCategory] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState(null);
  const [pageState, setPageState] = useState({ index: 0, search });
  const [selected, setSelected] = useState(new Set());
  const [details, setDetails] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const hasDescriptions = rows.some((row) => Boolean(row.descricao));
  const hasCodes = rows.some((row) => Boolean(row.codigo));
  const hasUnits = rows.some((row) => Boolean(row.unidade));
  const locationKey = hasUnits ? 'unidade' : 'turno';
  const columns = stockColumns.map(([key, title]) => {
    if (key === 'codigo' && hasCodes) return [key, 'Código'];
    if (key === 'dataHora' && hasDescriptions) return ['descricao', 'Descrição'];
    if (key === 'turno' && hasUnits) return ['unidade', 'Unidade'];
    return [key, title];
  });

  const options = (key) => [...new Set(rows.map((row) => valueOf(row, key)).filter(Boolean))]
    .sort(collator.compare);
  const categories = options('categoriaMaterial');
  const globalTerm = normalize(search).trim();
  const localTerm = normalize(query).trim();
  const matches = rows.filter((row) => {
    const code = normalize(codeOf(row));
    const description = normalize(row.descricao);
    return (!category || row.categoriaMaterial === category)
      && (!locationFilter || row[locationKey] === locationFilter)
      && (!status || statusOf(row) === status)
      && (!localTerm || code.includes(localTerm) || description.includes(localTerm))
      && (!globalTerm || code.includes(globalTerm) || description.includes(globalTerm)
        || normalize(row.categoriaMaterial).includes(globalTerm));
  });
  if (sort) {
    matches.sort((first, second) => {
      const a = valueOf(first, sort.key);
      const b = valueOf(second, sort.key);
      if (a == null) return b == null ? 0 : 1;
      if (b == null) return -1;
      const order = ['estoqueAtualUnid', 'precoUnitarioRs', 'valorEstoqueRs'].includes(sort.key)
        ? Number(a) - Number(b)
        : collator.compare(a, b);
      return order * sort.direction;
    });
  }
  const pages = Math.ceil(matches.length / pageSize);
  const page = Math.min(pageState.search === search ? pageState.index : 0, Math.max(0, pages - 1));
  const start = page * pageSize;
  const visible = matches.slice(start, start + pageSize);
  const allSelected = visible.length > 0 && visible.every((row) => selected.has(row.idRegistro));

  function setPage(index) {
    setPageState({ index, search });
  }
  function filter(setValue, value) {
    setValue(value);
    setPage(0);
  }
  function toggleSelection(items, checked) {
    setSelected((current) => {
      const next = new Set(current);
      items.forEach(({ idRegistro }) => checked ? next.add(idRegistro) : next.delete(idRegistro));
      return next;
    });
  }
  function sortBy(key) {
    setSort((current) => ({ key, direction: current?.key === key ? -current.direction : 1 }));
    setPage(0);
  }

  return (
    <div className="materials">
      <LoadingIndicator active={busy && !partial && !session.offline} />
      <div className="heading">
        <div>
          <div className="breadcrumb">Materiais <span>›</span></div>
          <h1>Materiais</h1>
          <p>Consulte os registros de materiais da base de estoque.</p>
        </div>
        <div className="dashboard-actions">
          {!session.offline && (
            <button className="secondary" type="button" disabled={busy} onClick={reload}>
              <RefreshCw size={16} aria-hidden="true" /> {busy ? 'Atualizando…' : 'Atualizar dados'}
            </button>
          )}
          <button className="primary" type="button" onClick={() => session.offline ? onRequireLogin() : setShowCreate(true)}>
            <Plus size={18} /> Novo material
          </button>
        </div>
      </div>
      <div className="materials-filters" aria-label="Filtros de materiais" role="group">
        <Filter icon={Tag} label="Categoria" all="Todas" options={categories}
          value={category} onChange={(value) => filter(setCategory, value)} />
        <Filter icon={Building2} label={hasUnits ? 'Unidade' : 'Turno'} all={hasUnits ? 'Todas' : 'Todos'} options={options(locationKey)}
          value={locationFilter} onChange={(value) => filter(setLocationFilter, value)} />
        <Filter icon={CircleDot} label="Status" all="Todos" options={options('status')}
          value={status} onChange={(value) => filter(setStatus, value)} />
        <label className="materials-search">
          <Search size={17} aria-hidden="true" />
          <input type="search" aria-label="Buscar registro de material"
            placeholder={hasDescriptions ? 'Buscar por código ou descrição...' : 'Buscar por registro...'} value={query}
            onChange={(event) => filter(setQuery, event.target.value)} />
        </label>
      </div>
      <section className="panel inventory materials-inventory" aria-label="Lista de materiais" aria-busy={busy}>
        <div className="table-responsive">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th className="checkbox-cell" scope="col">
                  <input type="checkbox" aria-label="Selecionar materiais desta página"
                    disabled={!visible.length} checked={allSelected}
                    onChange={(event) => toggleSelection(visible, event.target.checked)} />
                </th>
                {columns.map(([key, label]) => {
                  const direction = sort?.key === key ? sort.direction : 0;
                  const Icon = direction === 1 ? ChevronUp : direction === -1 ? ChevronDown : ChevronsUpDown;
                  return (
                    <th key={key} scope="col" aria-sort={direction === 1 ? 'ascending' : direction === -1 ? 'descending' : undefined}>
                      <button className="materials-sort" type="button" onClick={() => sortBy(key)}>
                        {label} <Icon size={12} aria-hidden="true" />
                      </button>
                    </th>
                  );
                })}
                <th scope="col">Ações</th>
              </tr>
            </thead>
            <tbody className={visible.length ? 'data-rows-ready table-reveal' : undefined}>
              {visible.map((row) => (
                <tr key={row.idRegistro}>
                  <td className="checkbox-cell">
                    <input type="checkbox" aria-label={'Selecionar material ' + codeOf(row)}
                      checked={selected.has(row.idRegistro)}
                      onChange={(event) => toggleSelection([row], event.target.checked)} />
                  </td>
                  {columns.map(([key]) => (
                    <td key={key}>
                      {key === 'categoriaMaterial' && row.categoriaMaterial ? (
                        <CategoryTag category={row.categoriaMaterial} />
                      ) : key === 'status' && statusOf(row) ? (
                        <span className="stock-status-tag" data-status={statusOf(row)}>{statusOf(row)}</span>
                      ) : displayValue(row, key)}
                    </td>
                  ))}
                  <td><button className="materials-row-action" type="button"
                    aria-label={'Ver detalhes do material ' + codeOf(row)} onClick={() => setDetails(row)}>
                    <EllipsisVertical size={17} aria-hidden="true" />
                  </button></td>
                </tr>
              ))}
              {!visible.length && (busy ? <PendingTableRows columns={columns.length + 2} /> : (
                <tr><td colSpan={columns.length + 2} className="empty">
                  {session.offline ? 'Entre com sua conta para consultar os materiais.'

                    : error ? <span role="alert">{error} <button type="button" className="text-button" onClick={reload}>Tentar novamente</button></span>
                    : 'Nenhum material encontrado.'}
                </td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="materials-footer">
          <span role="status">
            {partial ? 'Carregando os demais registros…' : matches.length
              ? `Mostrando ${formatNumber(start + 1)} a ${formatNumber(start + visible.length)} de ${formatNumber(matches.length)} itens`
              : '0 itens'}
            {selected.size > 0 && ` · ${formatNumber(selected.size)} selecionados`}
          </span>
          {pages > 0 && (
            <nav className="materials-pages" aria-label="Páginas de materiais">
              <button type="button" aria-label="Página anterior" disabled={page === 0} onClick={() => setPage(page - 1)}>
                <ChevronLeft size={15} />
              </button>
              {[...new Set([0, page - 1, page, page + 1, pages - 1])]
                .filter((index) => index >= 0 && index < pages).sort((a, b) => a - b)
                .map((index, position, indices) => (
                  <span key={index}>
                    {index > indices[position - 1] + 1 && <span aria-hidden="true">…</span>}
                    <button type="button" aria-label={'Página ' + (index + 1)}
                      aria-current={index === page ? 'page' : undefined}
                      onClick={() => setPage(index)}>{index + 1}</button>
                  </span>
                ))}
              <button type="button" aria-label="Próxima página" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>
                <ChevronRight size={15} />
              </button>
            </nav>
          )}
        </div>
      </section>
      {details && (
        <Modal title="Detalhes do material" onClose={() => setDetails(null)}>
          <dl>{columns.map(([key, label]) => (
            <div className="detail-field" key={key}><dt>{label}</dt><dd>{displayValue(details, key)}</dd></div>
          ))}</dl>
          <div className="form-actions">
            <button className="primary" type="button" onClick={() => onCreatePlan(details)}>Criar plano de ação</button>
          </div>
        </Modal>
      )}
      {showCreate && (
        <Modal title="Novo material" onClose={() => setShowCreate(false)}>
          <p>O cadastro de materiais está indisponível nesta versão da API de estoque.</p>
        </Modal>
      )}
    </div>
  );
}
