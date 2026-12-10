import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays, CheckCircle2, ClipboardList, Clock3, ListTodo, Pencil, Plus, Search,
} from 'lucide-react';
import { formatDate, formatPlanCode, formatNumber, normalize } from '../services/format.js';
import { plansStorageKey, readPlans, savePlan } from '../services/localPlans.js';
import Modal from '../components/Modal.jsx';
import { MetricCards } from '../components/Cards.jsx';
import Pagination from '../components/Pagination.jsx';
import './planos-acao.css';

const statuses = ['Pendente', 'Em andamento', 'Concluído'];
const metrics = [
  ['Total de planos', ClipboardList, 'total'],
  ['Pendentes', Clock3, 'pending'],
  ['Em andamento', ListTodo, 'progress'],
  ['Concluídos', CheckCircle2, 'done'],
];
const statusStyle = { Pendente: 'pending', 'Em andamento': 'progress', Concluído: 'done' };
const pageSize = 10;

export default function PlanosAcao({ search, notify, newPlan, onPlanHandled }) {
  const [all, setAll] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [unit, setUnit] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState(null);
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    function refresh() {
      try {
        setAll(readPlans());
        setLoadError('');
      } catch {
        setLoadError('Não foi possível acessar os planos salvos neste navegador.');
      }
    }
    function sync(event) {
      if (event.key === plansStorageKey || event.key === null) refresh();
    }
    refresh();
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  useEffect(() => {
    if (!newPlan) return;
    setSaveError('');
    setEditing({
      dados: {
        registroId: newPlan.idRegistro,
        material: newPlan.descricao || 'Registro ' + newPlan.idRegistro,
        categoria: newPlan.categoriaMaterial,
        unidade: newPlan.unidade || '',
        status: 'Pendente',
      },
    });
    onPlanHandled();
  }, [newPlan, onPlanHandled]);

  useEffect(() => setPage(0), [status, category, unit, search, query]);

  const counts = useMemo(() => {
    const totals = { total: all.length, pending: 0, progress: 0, done: 0 };
    all.forEach(({ dados }) => {
      const key = statusStyle[dados.status];
      if (key) totals[key]++;
    });
    return totals;
  }, [all]);

  const terms = [search, query].map((term) => normalize(term).trim()).filter(Boolean);
  const rows = all.filter(({ id, dados }) => (
    (!status || dados.status === status) &&
    (!category || dados.categoria === category) &&
    (!unit || dados.unidade === unit) &&
    terms.every(
      (term) =>
        [formatPlanCode({ id }), dados.material, dados.descricao, dados.responsavel, dados.categoria]
          .some((value) => normalize(value).includes(term))
    )
  ));
  const pages = Math.ceil(rows.length / pageSize);
  const currentPage = Math.min(page, Math.max(0, pages - 1));
  const options = (field) => [...new Set(all.map(({ dados }) => dados[field]).filter(Boolean))]
    .sort((first, second) => first.localeCompare(second, 'pt-BR'));
  const hasFilters = Boolean(status || category || unit || search || query);

  function open(record) {
    setSaveError('');
    setEditing(record || { dados: { status: 'Pendente' } });
  }

  function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(
      [...new FormData(event.currentTarget)].map(([key, value]) => [key, value.trim()])
    );
    if (!fields.material || !fields.descricao || !fields.responsavel) {
      setSaveError('Preencha o material, a descrição e o responsável.');
      return;
    }
    try {
      const id = editing.id ?? Array.from(crypto.getRandomValues(new Uint8Array(16)),
        (byte) => byte.toString(16).padStart(2, '0')).join('');
      setAll(savePlan({
        id,
        dados: { ...fields, registroId: fields.registroId ? Number(fields.registroId) : null },
      }));
      setLoadError('');
      setEditing(null);
      setPage(0);
      notify(editing.id ? 'Plano atualizado.' : 'Plano de ação adicionado.');
    } catch {
      setSaveError('Não foi possível salvar neste navegador. Confira se o armazenamento local está disponível.');
    }
  }

  return (
    <div className="action-plans">
      <div className="heading">
        <div>
          <h1>Planos de Ação</h1>
          <p>Registre ações para os materiais e acompanhe responsáveis, prazos e status.</p>
        </div>
        <div className="dashboard-actions">
          <button type="button" className="primary" onClick={() => open()}>
            <Plus size={18} aria-hidden="true" /> Novo plano
          </button>
        </div>
      </div>
      <MetricCards
        label="Resumo dos planos"
        values={metrics.map(([label, Icon, key]) => [
          Icon, label, loadError ? '—' : formatNumber(counts[key]), undefined, key,
        ])}
      />
      {loadError && <p role="alert" className="error-banner">{loadError}</p>}
      <section className="panel plan-list" aria-labelledby="plan-list-heading">
        <div className="plan-list-header">
          <div>
            <h2 id="plan-list-heading">Ações registradas</h2>
            <p>Os planos ficam salvos neste navegador.</p>
          </div>
          <label className="plan-search">
            <Search size={17} aria-hidden="true" />
            <input type="search" aria-label="Buscar plano" placeholder="Buscar por material ou ação…"
              value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
        </div>
        {all.length > 0 && (
          <div className="plan-filters" aria-label="Filtros de planos" role="group">
            <label>Status
              <select value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="">Todos</option>
                {statuses.map((value) => <option key={value}>{value}</option>)}
              </select>
            </label>
            <label>Categoria
              <select value={category} onChange={(event) => setCategory(event.target.value)}>
                <option value="">Todas</option>
                {options('categoria').map((value) => <option key={value}>{value}</option>)}
              </select>
            </label>
            <label>Unidade
              <select value={unit} onChange={(event) => setUnit(event.target.value)}>
                <option value="">Todas</option>
                {options('unidade').map((value) => <option key={value}>{value}</option>)}
              </select>
            </label>
          </div>
        )}
        {rows.length ? (
          <>
            <div className="table-responsive" tabIndex="0" role="region" aria-label="Tabela de planos">
              <table className="plan-table">
                <thead><tr>{['Material', 'Ação', 'Responsável', 'Prazo', 'Status', 'Ações']
                  .map((title) => <th key={title} scope="col">{title}</th>)}</tr></thead>
                <tbody>
                  {rows.slice(currentPage * pageSize, (currentPage + 1) * pageSize).map((row) => {
                    const { dados } = row;
                    return (
                      <tr key={row.id}>
                        <td><strong>{dados.material}</strong><small>{formatPlanCode(row)}</small></td>
                        <td className="plan-description">{dados.descricao}</td>
                        <td>{dados.responsavel}</td>
                        <td><span className="plan-date"><CalendarDays size={15} aria-hidden="true" />{formatDate(dados.prazo)}</span></td>
                        <td><span className="plan-status" data-tone={statusStyle[dados.status]}>{dados.status}</span></td>
                        <td><button type="button" className="plan-edit"
                          aria-label={'Editar plano de ' + dados.material} onClick={() => open(row)}>
                          <Pencil size={16} aria-hidden="true" />
                        </button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {pages > 1 && <Pagination page={currentPage} pages={pages} total={rows.length} onPage={setPage} />}
          </>
        ) : !loadError && (
          <div className="plan-empty">
            <span className="plan-empty-icon"><ClipboardList size={26} aria-hidden="true" /></span>
            <h3>{hasFilters ? 'Nenhum plano encontrado' : 'Nenhum plano registrado'}</h3>
            <p>{hasFilters ? 'Ajuste a busca ou os filtros.' : 'Adicione uma ação para começar a acompanhar seus prazos.'}</p>
            {!hasFilters && (
              <button type="button" className="primary" onClick={() => open()}>
                <Plus size={17} aria-hidden="true" /> Adicionar plano
              </button>
            )}
          </div>
        )}
      </section>
      {editing && (
        <Modal title={editing.id ? 'Editar plano de ação' : 'Novo plano de ação'}
          className="plan-dialog" onClose={() => setEditing(null)}>
          <form className="user-form" onSubmit={submit}>
            <div className="form-grid">
              <label>Material
                <input name="material" maxLength={150} defaultValue={editing.dados.material || ''} required />
              </label>
              <label>Responsável
                <input name="responsavel" maxLength={150} defaultValue={editing.dados.responsavel || ''} required />
              </label>
              <label className="full-width">Descrição da ação
                <textarea name="descricao" rows={3} maxLength={500} defaultValue={editing.dados.descricao || ''} required />
              </label>
              <label>Prazo
                <input name="prazo" type="date" defaultValue={editing.dados.prazo || ''} required />
              </label>
              <label>Status
                <select name="status" defaultValue={editing.dados.status}>
                  {statuses.map((value) => <option key={value}>{value}</option>)}
                </select>
              </label>
              <label>Categoria
                <input name="categoria" maxLength={100} defaultValue={editing.dados.categoria || ''} />
              </label>
              <label>Unidade
                <input name="unidade" maxLength={30} defaultValue={editing.dados.unidade || ''} />
              </label>
              <label>Registro do material
                <input name="registroId" type="number" min="1" step="1" defaultValue={editing.dados.registroId || ''} />
              </label>
            </div>
            {saveError && <p role="alert" className="error">{saveError}</p>}
            <div className="form-actions">
              <button type="button" className="secondary" onClick={() => setEditing(null)}>Cancelar</button>
              <button type="submit" className="primary">Salvar plano</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
