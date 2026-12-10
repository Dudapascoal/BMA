import PendingTableRows from '../components/PendingTableRows.jsx';
import { MetricCards } from '../components/Cards.jsx';
import LoadingIndicator from '../components/LoadingIndicator.jsx';
import { useCallback, useDeferredValue, useEffect, useRef, useState } from 'react';
import { Pencil, Plus, Search, UserCheck, UsersRound, UserX } from 'lucide-react';
import { api } from '../services/api.js';
import useRemote from '../services/useRemote.js';
import { normalize, formatDate } from '../services/format.js';
import './administracao.css';
import UserForm from '../components/UserForm.jsx';
import Modal from '../components/Modal.jsx';
import Pagination from '../components/Pagination.jsx';
import Feedback from '../components/Feedback.jsx';

export default function Usuarios({ session, search, onExpired, notify, onBusy, onRequireLogin }) {
  const [pageState, setPageState] = useState({ index: 0, filters: null });
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState(null);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const lock = useRef(false);
  const roleCache = useRef(new Set());
  const size = 10;
  const searchText = [search, query].filter(Boolean).join(' ');
  const combined = useDeferredValue(searchText);

  const filterKey = JSON.stringify([combined, role, status]);
  const page = pageState.filters === filterKey ? pageState.index : 0;
  const setPage = useCallback((index) => setPageState({ index, filters: filterKey }), [filterKey]);
  const load = useCallback(
    async (signal) => {
      if (session.offline)
        return {
          page: { content: [], totalPages: 0, totalElements: 0 },
          summary: { total: null, ativos: null, inativos: null },
        };
      const [result, summary, cargos] = await Promise.all([
        api.usuarios(
          { page, size, busca: combined, cargo: role, ativo: status },
          session.token,
          signal
        ),
        api.resumoUsuarios(session.token, signal),
        api.cargos(session.token, signal),
      ]);
      cargos.forEach((value) => roleCache.current.add(value));
      return { page: result, summary };
    },
    [session, page, combined, role, status]
  );
  const { data, busy, error, reload } = useRemote(load, onExpired);
  useEffect(() => {
    onBusy(saving);
    return () => onBusy(false);
  }, [saving, onBusy]);
  const result = data?.page || { content: [], totalPages: 0, totalElements: 0 };
  const summary = data?.summary;
  useEffect(() => {
    const max = Math.max(result.totalPages - 1, 0);
    if (data && page > max) setPage(max);
  }, [data, page, result.totalPages, setPage]);

  async function create(body) {
    if (session.offline) throw new Error('Banco desconectado. Entre para cadastrar usuários.');
    if (lock.current) return;
    lock.current = true;
    setSaving(true);
    try {
      await api.cadastrar(body, session.token);
      setAdding(false);
      setPage(0);
      reload();
      notify(
        session.offline ? 'Usuário demonstrativo criado nesta sessão.' : 'Usuário cadastrado.'
      );
    } catch (failure) {
      if (failure.sessionExpired) onExpired();
      throw failure;
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  async function update(event) {
    if (session.offline) {
      event.preventDefault();
      return;
    }
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setSaving(true);
    setSaveError('');
    const body = Object.fromEntries(new FormData(event.currentTarget));
    body.ativo = body.ativo === 'on';
    try {
      await api.atualizarUsuario(editing.id, body, session.token);
      setEditing(null);
      reload();
      notify('Dados do usuário atualizados.');
    } catch (failure) {
      if (failure.sessionExpired) onExpired();
      else setSaveError(failure.message);
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  return (
    <div className="admin-page users-page">
      <LoadingIndicator active={busy && !session.offline} />
      <header className="heading">
        <div>
          <div className="breadcrumb">Usuários <span>›</span></div>
          <h1>Usuários</h1>
          <p>Gerencie quem tem acesso ao BMA, os cargos e o status de cada conta.</p>
        </div>
        <div className="dashboard-actions">
          <button type="button" className="primary" onClick={() => session.offline ? onRequireLogin() : setAdding(true)}>
            <Plus size={18} aria-hidden="true" /> Novo usuário
          </button>
        </div>
      </header>
      <MetricCards
        label="Resumo de usuários"
        loading={busy}
        values={[
          [UsersRound, 'Total de usuários', summary?.total ?? '—', undefined, 'total'],
          [UserCheck, 'Usuários ativos', summary?.ativos ?? '—', undefined, 'active'],
          [UserX, 'Usuários inativos', summary?.inativos ?? '—', undefined, 'inactive'],
        ]}
      />
      <section className="panel admin-directory" aria-labelledby="admin-directory-title">
        <div className="admin-panel-heading">
          <div><h2 id="admin-directory-title">Contas do BMA</h2>
            <p>Consulte usuários cadastrados e edite seus dados de acesso.</p>
          </div>
        </div>
        <div className="admin-toolbar">
          <label className="admin-search">
            <Search size={17} aria-hidden="true" />
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)}
              aria-label="Buscar usuário" placeholder="Buscar por nome, e-mail ou cargo…" />
          </label>
          <select value={role} onChange={(event) => setRole(event.target.value)} aria-label="Cargo">
            <option value="">Todos os cargos</option>
            {[...roleCache.current].sort().map((value) => <option key={value}>{value}</option>)}
          </select>
          <select aria-label="Status do usuário" value={status}
            onChange={(event) => setStatus(event.target.value)}>
            <option value="">Todos os status</option>
            <option value="true">Ativo</option>
            <option value="false">Inativo</option>
          </select>
          {(query || role || status) && <button className="secondary" type="button"
            onClick={() => { setQuery(''); setRole(''); setStatus(''); }}>Limpar filtros</button>}
        </div>
        <Feedback busy={busy} error={error} onRetry={reload} />
        {((busy && !session.offline) || result.content.length > 0) && (
          <>
            <div className="table-responsive" role="region" tabIndex="0" aria-label="Tabela de usuários">
              <table className="admin-table">
                <thead><tr>
                  {['Usuário', 'Cargo', 'Status', 'Último acesso', 'Ações'].map((label) => <th key={label} scope="col">{label}</th>)}
                </tr></thead>
                <tbody className={result.content.length ? 'data-rows-ready table-reveal' : undefined}>
                  {busy && !result.content.length ? <PendingTableRows columns={5} /> : result.content.map((user) => (
                    <tr key={user.id}>
                      <td><div className="admin-identity">
                        <span className="admin-avatar" aria-hidden="true">
                          {user.nomeCompleto.split(/\s+/).filter(Boolean).slice(0, 2)
                            .map((part) => part[0]).join('').toUpperCase()}
                        </span>
                        <div><strong>{user.nomeCompleto}</strong><small>{user.emailCorporativo}</small></div>
                      </div></td>
                      <td>{user.cargo || '—'}</td>
                      <td><span className="admin-status" data-active={user.ativo}>
                        <i aria-hidden="true" />{user.ativo ? 'Ativo' : 'Inativo'}
                      </span></td>
                      <td>{formatDate(user.ultimoAcesso)}</td>
                      <td><button type="button" className="admin-edit"
                        aria-label={'Editar usuário ' + user.nomeCompleto}
                        onClick={() => { setSaveError(''); setEditing(user); }}>
                        <Pencil size={16} aria-hidden="true" />
                      </button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={page} pages={result.totalPages} total={result.totalElements} busy={busy} onPage={setPage} />
          </>
        )}
        {!busy && !error && !result.content.length && (
          <div className="admin-empty">
            <span className="admin-icon"><UsersRound size={23} aria-hidden="true" /></span>
            <strong>{session.offline ? 'Acesse as contas do BMA' : 'Nenhum usuário encontrado'}</strong>
            {session.offline && <button type="button" className="primary" onClick={onRequireLogin}>Fazer login</button>}
          </div>
        )}
      </section>
      {adding && (
        <Modal className="admin-dialog" title="Novo usuário" busy={saving} onClose={() => setAdding(false)}>
          <UserForm onSubmit={create} busy={saving} onCancel={() => setAdding(false)} />
        </Modal>
      )}
      {editing && (
        <Modal className="admin-dialog" title="Editar usuário" busy={saving} onClose={() => setEditing(null)}>
          <form className="user-form" onSubmit={update}>
            <div className="form-grid">
              {[
                ['nomeCompleto', 'Nome completo', 150],
                ['emailCorporativo', 'E-mail corporativo', 150],
                ['departamento', 'Departamento', 100],
                ['cargo', 'Cargo', 100],
              ].map(([name, label, max]) => (
                <label key={name}>
                  {label}
                  <input
                    name={name}
                    type={name === 'emailCorporativo' ? 'email' : 'text'}
                    maxLength={max}
                    defaultValue={editing[name]}
                    required
                  />
                </label>
              ))}
              <label className="checkbox-label">
                <input name="ativo" type="checkbox" defaultChecked={editing.ativo} />
                Usuário ativo
              </label>
            </div>
            {saveError && (
              <p role="alert" className="error">
                {saveError}
              </p>
            )}
            <div className="form-actions">
              <button
                className="secondary"
                type="button"
                onClick={() => setEditing(null)}
                disabled={saving}
              >
                Cancelar
              </button>
              <button className="primary" type="submit" disabled={saving}>
                {saving ? 'Salvando…' : 'Salvar alterações'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
