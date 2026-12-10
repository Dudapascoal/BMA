import LoadingIndicator from '../components/LoadingIndicator.jsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell, Building2, CalendarDays, ChevronRight, CloudDownload, Coins, FileText, Globe2,
  Check, Languages, Moon, Package, Plug, Save, Settings2, ShieldCheck, Sun, TriangleAlert,
} from 'lucide-react';
import { api, clearApiReads } from '../services/api.js';
import useRemote from '../services/useRemote.js';
import { defaultSettings } from '../data/defaults.js';
import { downloadFile } from '../services/download.js';
import { formatDate } from '../services/format.js';
import './administracao.css';
import './configuracoes.css';
import Feedback from '../components/Feedback.jsx';

const themes = [
  ['dark', 'Escuro', Moon],
  ['light', 'Claro', Sun],
];

const tabs = [
  ['Geral', Settings2, 'Empresa e estoque'],
  ['Notificações', Bell, 'Alertas do painel'],
  ['Integrações', Plug, 'Conexão com a API'],
  ['Segurança', ShieldCheck, 'Sessão conectada'],
  ['Backup', CloudDownload, 'Exportação de preferências'],
];
const tabInfo = {
  Geral: 'Identificação, formatos e preferências de estoque.',
  Notificações: 'Escolha quais avisos aparecem no cabeçalho.',
  Integrações: 'Verifique a comunicação com os serviços do BMA.',
  Segurança: 'Confira a conta utilizada nesta sessão.',
  Backup: 'Baixe uma cópia das preferências do sistema.',
};

export default function Configuracoes({
  session,
  onExpired,
  notify,
  onBusy,
  setPreferences,
  onLogout,
  theme,
  onThemeChange,
}) {
  const load = useCallback(
    (signal) =>
      session.offline
        ? Promise.resolve({ versao: null, dados: defaultSettings })
        : api.configuracoes(session.token, signal),
    [session]
  );
  const { data, busy, error, reload } = useRemote(load, onExpired);
  const [form, setForm] = useState(defaultSettings);
  const [saved, setSaved] = useState(null);
  const [tab, setTab] = useState('Geral');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [testing, setTesting] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    if (data) {
      const values = { ...defaultSettings, ...data.dados };
      setForm(values);
      setSaved(data);
      setPreferences(values);
    }
  }, [data, setPreferences]);
  useEffect(() => {
    onBusy(saving);
    return () => onBusy(false);
  }, [saving, onBusy]);
  function change(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }
  async function save(event) {
    event.preventDefault();
    if (session.offline) {
      setSaveError('Banco desconectado. Entre para salvar configurações.');
      return;
    }
    if (lock.current) return;
    lock.current = true;
    setSaving(true);
    setSaveError('');
    try {
      const body = { versao: saved?.versao ?? null, dados: form };
      const result = await api.salvarConfiguracoes(body, session.token);
      setSaved(result);
      setPreferences(form);
      notify(
        session.offline
          ? 'Preferências demonstrativas salvas nesta sessão.'
          : 'Configurações salvas.'
      );
    } catch (failure) {
      if (failure.sessionExpired) onExpired();
      else setSaveError(failure.message);
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  async function testConnection() {
    setTesting(true);
    try {
      if (session.offline) notify('Entre com uma conta para testar a conexão com a API.');
      else {
        clearApiReads();
        await api.resumo(session.token);
        notify('Conexão com a API e o banco confirmada.');
      }
    } catch (failure) {
      if (failure.sessionExpired) onExpired();
      else notify(failure.message);
    } finally {
      setTesting(false);
    }
  }
  const checkbox = (key, label) => (
    <label className="admin-switch">
      <input
        type="checkbox"
        checked={form[key]}
        onChange={(event) => change(key, event.target.checked)}
      />
      {label}
    </label>
  );
  const changed = saved && Object.keys(defaultSettings).some(
    (key) => form[key] !== (saved.dados?.[key] ?? defaultSettings[key])
  );
  const TabIcon = tabs.find(([label]) => label === tab)[1];
  return (
    <div className="admin-page settings-page">
      <LoadingIndicator active={!session.offline && (busy || saving || testing)} />
      <header className="admin-hero">
        <div>
          <div className="breadcrumb">BMA <span aria-hidden="true">›</span> Configurações</div>
          <h1>Configurações</h1>
          <p>Ajuste a identidade da empresa, os alertas e as preferências do BMA.</p>
        </div>
        <span className="admin-hero-icon"><Settings2 size={30} aria-hidden="true" /></span>
      </header>
      <section className="panel settings-appearance" aria-labelledby="settings-appearance-title">
        <div>
          <h2 id="settings-appearance-title">Aparência</h2>
          <p>Escolha o tema do BMA neste navegador.</p>
        </div>
        <fieldset aria-labelledby="settings-appearance-title">
          {themes.map(([value, label, Icon]) => (
            <label key={value} className="settings-theme-option" data-preview={value} data-selected={theme === value}>
              <input type="radio" name="bma-theme" value={value} checked={theme === value}
                onChange={() => onThemeChange(value)} />
              <span className="settings-theme-preview" aria-hidden="true"><i /><i /><i /></span>
              <span className="settings-theme-label">
                <Icon size={16} aria-hidden="true" /> {label}
                {theme === value && <Check className="settings-theme-check" size={17} aria-hidden="true" />}
              </span>
            </label>
          ))}
        </fieldset>
      </section>
      <Feedback busy={busy} error={error} onRetry={reload} />
      <div className="admin-settings-layout">
        <nav className="panel admin-settings-nav" aria-label="Seções de configurações">
          {tabs.map(([label, Icon, detail]) => (
            <button key={label} type="button" aria-current={tab === label ? 'true' : undefined}
              onClick={() => setTab(label)} disabled={saving}>
              <span className="settings-nav-icon"><Icon size={18} aria-hidden="true" /></span>
              <span><strong>{label}</strong><small>{detail}</small></span>
              <ChevronRight className="admin-nav-arrow" size={15} aria-hidden="true" />
            </button>
          ))}
        </nav>
        <section className="panel admin-settings-content" aria-labelledby="admin-settings-title">
          <div className="admin-panel-heading">
            <span className="settings-section-icon"><TabIcon size={21} aria-hidden="true" /></span>
            <div><h2 id="admin-settings-title">{tab}</h2><p>{tabInfo[tab]}</p></div>
          </div>
          {['Geral', 'Notificações'].includes(tab) ? (
            <form className="admin-settings-form" onSubmit={save}>
              {tab === 'Geral' ? (
                <>
                  <fieldset className="admin-fields">
                    <legend>Identificação e formatos</legend>
                    <label>
                      Nome da empresa
                      <span>
                        <Building2 size={17} aria-hidden="true" />
                        <input
                          value={form.nomeEmpresa}
                          maxLength={150}
                          onChange={(event) => change('nomeEmpresa', event.target.value)}
                          required
                        />
                      </span>
                    </label>
                    <label>
                      CNPJ
                      <span>
                        <FileText size={17} aria-hidden="true" />
                        <input
                          value={form.cnpj}
                          maxLength={18}
                          onChange={(event) => change('cnpj', event.target.value)}
                        />
                      </span>
                    </label>
                    <label>
                      Fuso horário
                      <span>
                        <Globe2 size={17} aria-hidden="true" />
                        <select
                          value={form.fuso}
                          onChange={(event) => change('fuso', event.target.value)}
                        >
                          <option value="America/Sao_Paulo">(UTC-03:00) Brasília</option>
                        </select>
                      </span>
                    </label>
                    <label>
                      Idioma
                      <span>
                        <Languages size={17} aria-hidden="true" />
                        <select
                          value={form.idioma}
                          onChange={(event) => change('idioma', event.target.value)}
                        >
                          <option value="pt-BR">Português (Brasil)</option>
                        </select>
                      </span>
                    </label>
                    <label>
                      Moeda
                      <span>
                        <Coins size={17} aria-hidden="true" />
                        <select
                          value={form.moeda}
                          onChange={(event) => change('moeda', event.target.value)}
                        >
                          <option value="BRL">Real brasileiro (BRL - R$)</option>
                        </select>
                      </span>
                    </label>
                    <label>
                      Formato de data
                      <span>
                        <CalendarDays size={17} aria-hidden="true" />
                        <select
                          value={form.formatoData}
                          onChange={(event) => change('formatoData', event.target.value)}
                        >
                          <option>DD/MM/AAAA</option>
                        </select>
                      </span>
                    </label>
                    <label>
                      Unidade padrão
                      <span>
                        <Package size={17} aria-hidden="true" />
                        <select
                          value={form.unidade}
                          onChange={(event) => change('unidade', event.target.value)}
                        >
                          {['Peças', 'UN', 'KG', 'M'].map((value) => (
                            <option key={value}>{value}</option>
                          ))}
                        </select>
                      </span>
                    </label>
                  </fieldset>
                  <div className="admin-preferences">
                    <h3>
                      <Settings2 size={17} aria-hidden="true" />
                      Preferências do estoque
                    </h3>
                    <div className="admin-preferences-grid">
                      <label>
                        Alerta de estoque baixo
                        <span>
                          <TriangleAlert size={17} aria-hidden="true" />
                          <select
                            value={form.limiteBaixo}
                            onChange={(event) => change('limiteBaixo', Number(event.target.value))}
                          >
                            {[...new Set([5, 10, 15, 20, 25, 30, form.limiteBaixo])]
                              .sort((a, b) => a - b)
                              .map((value) => (
                                <option key={value} value={value}>
                                  Abaixo de {value}% do mínimo
                                </option>
                              ))}
                          </select>
                        </span>
                      </label>
                      <div>
                        {checkbox('confirmarExclusao', 'Confirmar antes de excluir registros')}
                        {checkbox('atualizarIndicadores', 'Atualizar indicadores automaticamente')}
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="admin-preferences">
                  {checkbox('notificarCriticos', 'Exibir alertas de materiais críticos')}
                  <p>
                    Os avisos ficam disponíveis no sino do cabeçalho. A atualização dos indicadores
                    pode ser ativada na seção Geral.
                  </p>
                </div>
              )}
              {saveError && (
                <p className="error" role="alert">
                  {saveError}
                </p>
              )}
              <footer className="admin-settings-footer">
                <small>{changed ? 'Alterações pendentes' : saved?.atualizadoEm ? 'Última atualização: ' + formatDate(saved.atualizadoEm) : 'Configurações do BMA'}</small>
                <div>
                  <button className="primary" type="submit" disabled={saving || busy || (!changed && !session.offline)}>
                    <Save size={16} aria-hidden="true" />
                    {saving ? 'Salvando…' : 'Salvar alterações'}
                  </button>
                  <button
                    className="secondary"
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      setForm({ ...defaultSettings, ...saved?.dados });
                      setSaveError('');
                    }}
                  >
                    Cancelar
                  </button>
                </div>
              </footer>
            </form>
          ) : tab === 'Integrações' ? (
            <div className="admin-settings-info">
              <h3>API BMA</h3>
              <p>
                {session.offline
                  ? 'Entre com uma conta para consultar a API.'
                  : 'O painel consulta a API BMA e o banco de dados pelo servidor do projeto.'}
              </p>
              <button className="primary" type="button" onClick={testConnection} disabled={testing}>
                {testing ? 'Testando…' : 'Testar conexão'}
              </button>
            </div>
          ) : tab === 'Segurança' ? (
            <div className="admin-settings-info">
              <h3>Conta conectada</h3>
              <p>
                {session.name}
                <br />
                {session.email}
              </p>
              <button className="secondary" type="button" onClick={onLogout}>
                Encerrar sessão
              </button>
            </div>
          ) : (
            <div className="admin-settings-info">
              <h3>Cópia das preferências</h3>
              <p>Exporte as configurações atualmente salvas no BMA.</p>
              <button
                className="primary"
                type="button"
                disabled={!saved}
                onClick={() =>
                  downloadFile(
                    'BMA-configuracoes.json',
                    JSON.stringify(saved, null, 2),
                    'application/json'
                  )
                }
              >
                Exportar configurações
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
