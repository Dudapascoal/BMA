import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import Sidebar, { navigation } from './components/Sidebar.jsx';
import SystemIntro, { shouldShowIntro } from './components/SystemIntro.jsx';
import Header from './components/Header.jsx';
import Modal from './components/Modal.jsx';
import { Bell, TriangleAlert } from 'lucide-react';
import './notifications.css';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Estoque from './pages/Estoque.jsx';
import MateriaisCriticos from './pages/MateriaisCriticos.jsx';
import SlowMoving from './pages/SlowMoving.jsx';
import Usuarios from './pages/Usuarios.jsx';
import PlanosAcao from './pages/PlanosAcao.jsx';
import Configuracoes from './pages/Configuracoes.jsx';
import { api, clearApiReads, readConfig } from './services/api.js';
import { setRoute } from './services/navigation.js';
import { defaultSettings } from './data/defaults.js';

const isAuthRoute = () => ['#login', '#cadastro'].includes(location.hash);
const themeKey = 'bma-theme';
function readTheme() {
  try {
    return localStorage.getItem(themeKey) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

const offlineSession = { offline: true, name: 'Visitante', email: '' };
const validPages = new Set([...navigation.map((item) => item.id), 'criticos']);
const fromHash = () =>
  validPages.has(location.hash.slice(1)) ? location.hash.slice(1) : 'dashboard';
const pages = {
  dashboard: Dashboard,
  estoque: Estoque,
  criticos: MateriaisCriticos,
  slow: SlowMoving,
  usuarios: Usuarios,
  planos: PlanosAcao,
  configuracoes: Configuracoes,
};
export default function App() {
  const [theme, setTheme] = useState(readTheme);
  const [intro, setIntro] = useState(shouldShowIntro);
  const [config, setConfig] = useState(null);
  const [configError, setConfigError] = useState('');
  const [session, setSession] = useState(() => location.protocol === 'file:' ? offlineSession : null);
  const [page, setPage] = useState(fromHash);
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState(null);
  const [toast, setToast] = useState('');

  const [preferences, setPreferences] = useState(defaultSettings);
  const [busy, setBusy] = useState(false);
  const [newPlan, setNewPlan] = useState(null);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem(themeKey, theme); } catch {}
  }, [theme]);

  const finishIntro = useCallback(() => {
    setIntro(false);
  }, []);
  const notify = useCallback((message) => setToast(message), []);
  const planHandled = useCallback(() => setNewPlan(null), []);
  const expired = useCallback(() => {
    clearApiReads();
    setSession(null);
    setBusy(false);
    setSearch('');
    setNotice({
      title: 'Sessão encerrada',
      message: 'Entre novamente para continuar consultando o estoque.',
    });
  }, []);
  async function loadConfig() {
    setConfigError('');
    try {
      const result = await readConfig();
      setConfig(result);
    } catch {
      setConfigError('Não foi possível verificar a conexão com o BMA.');
    }
  }
  useEffect(() => {
    if (location.protocol !== 'file:' && !isAuthRoute()) setRoute('login');
    loadConfig();
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 4500);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    function change() {
      const route = location.hash.slice(1);
      if (!busy && (validPages.has(route) || !route)) {
        setPage(fromHash());
        setSearch('');
      }
    }
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, [busy]);
  useEffect(() => {
    if (!session || session.offline) return;
    const controller = new AbortController();
    api
      .configuracoes(session.token, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setPreferences({ ...defaultSettings, ...result.dados });
      })
      .catch((failure) => {
        if (!controller.signal.aborted && [401, 403].includes(failure.status)) expired();
      });
    return () => controller.abort();
  }, [session, expired]);
  function navigate(value) {
    if (busy) return;
    setPage(value);
    setSearch('');
    setRoute(value);
  }
  function openAuth(register = false) {
    const route = register ? 'cadastro' : 'login';
    if (location.protocol === 'file:') {
      location.assign('http://127.0.0.1:4175/#' + route);
      return;
    }
    setNotice(null);
    setRoute(route);
    clearApiReads();
    setSession(null);
  }
  function login(value) {
    setSession(value);
    navigate(page);
    notify('Login realizado com sucesso.');
  }
  function showOfflinePanel() {
    setSession(offlineSession);
    navigate('dashboard');
  }
  function logout() {
    if (busy) return;
    clearApiReads();
    setSession(null);
    setSearch('');

    setPreferences(defaultSettings);
    navigate('dashboard');
    notify('Sessão encerrada.');
  }
  async function showNotice() {
    const showNotification = (notification) => setNotice({ ...notification, notification: true });
    if (config?.databasePaused) {
      showNotification({
        title: 'Consulta à API indisponível',
        tone: 'warning',
        message:
          location.protocol === 'file:'
            ? 'Abra o Iniciar-BMA.cmd na pasta do projeto. Ele inicia a API, conecta ao banco configurado e abre o painel automaticamente. Depois, realize o login. O arquivo HTML sozinho permite apenas visualizar as telas.'
            : 'As consultas à API estão desabilitadas na configuração local do BMA. Isso não confirma que o banco está pausado na AWS. Os gráficos serão preenchidos quando a API estiver acessível e você realizar o login.',
      });
      return;
    }
    if (!session || session.offline) {
      showNotification({
        title: 'Conexão com o BMA',
        message: session?.offline
          ? 'Entre com sua conta para consultar os dados do banco.'
          : 'A API está disponível para autenticação.',
      });
      return;
    }
    if (!preferences.notificarCriticos) {
      showNotification({
        title: 'Notificações',
        message: 'Os alertas de materiais críticos estão desativados nas suas preferências.',
      });
      return;
    }
    try {
      const response = await api.criticos({ page: 0, size: 1 }, session.token);
      showNotification({
        title: 'Materiais críticos',
        tone: response.totalElements > 0 ? 'warning' : 'neutral',
        count: response.totalElements,
        message: response.totalElements > 0
          ? 'Consulte a lista completa de materiais críticos na tela Slow Moving.'
          : 'Nenhum registro atende aos critérios de atenção.',
      });
    } catch (failure) {
      if ([401, 403].includes(failure.status)) expired();
      else showNotification({ title: 'Consulta indisponível', tone: 'warning', message: failure.message });
    }
  }
  const common = {
    session,
    search,
    onExpired: expired,
    notify,
    preferences,
    setPreferences,
    theme,
    onThemeChange: setTheme,
    onBusy: setBusy,
    onLogout: logout,
    newPlan,
    onPlanHandled: planHandled,
    onNavigate: navigate,
    onRequireLogin: () => openAuth(),
    onCreatePlan: (row) => {
      setNewPlan(row);
      navigate('planos');
    },
  };
  const Page = pages[page];
  const secondaryPage = page !== 'dashboard' && page !== 'estoque' && page !== 'slow';
  return (
    <>
      {intro ? (
        <SystemIntro onFinish={finishIntro} />
      ) : !config && !configError ? (
        <main className="boot" aria-busy="true">
          <h1>BMA</h1>
          <p role="status">Conectando ao estoque…</p>
        </main>
      ) : !config ? (
        <main className="boot">
          <p role="alert">{configError}</p>
          <button className="primary" onClick={loadConfig}>
            Tentar novamente
          </button>
          <button className="secondary" onClick={() => { setConfig({ databasePaused: true }); showOfflinePanel(); }}>
            Abrir painel
          </button>
        </main>
      ) : !session ? (
        <Login
          config={config}
          onLogin={login}
          onBackToPanel={showOfflinePanel}
          onNotice={showNotice}
        />
      ) : (
        <>
          <Sidebar
            page={page}
            offline={session.offline}
            busy={busy}
            onNavigate={navigate}
            onLogout={logout}
          />
          <div className={'shell dashboard-shell' + (secondaryPage ? ' standard-page' : '')}>
            <Header
              session={session}
              reference
              search={search}
              onSearch={setSearch}
              onLogin={() => openAuth(false)}
              onRegister={() => openAuth(true)}
              onNotice={showNotice}
              onAccount={() =>
                setNotice({
                  title: 'Sua conta',
                  message:
                    session.name +
                    ' · ' +
                    session.email +
                    (session.offline ? ' · Banco desconectado.' : ' · Sessão autenticada.'),
                })
              }
            />
            <main key={page} className="workspace" data-mode={session.offline ? 'offline' : 'api'}>
              <Page {...common} />
            </main>
          </div>
        </>
      )}
      {!intro && notice && (
        <Modal
          title={notice.notification ? (
            <>
              <span className="notification-symbol" aria-hidden="true"><Bell size={22} /></span>
              Notificações
            </>
          ) : notice.title}
          className={notice.notification ? 'notification-dialog' : ''}
          onClose={() => setNotice(null)}
        >
          {notice.notification ? (
            <div className="notification-item" data-tone={notice.tone}>
              {notice.tone === 'warning' && <TriangleAlert size={18} aria-hidden="true" />}
              <div>
                <h3>{notice.title}</h3>
                {notice.count > 0 && (
                  <div className="notification-count">
                    <strong>{notice.count.toLocaleString('pt-BR')}</strong>
                    {notice.count === 1 ? 'registro requer atenção' : 'registros requerem atenção'}
                  </div>
                )}
                <p>{notice.message}</p>
              </div>
            </div>
          ) : <p>{notice.message}</p>}
          <button className="primary" type="button" onClick={() => setNotice(null)}>
            Entendi
          </button>
        </Modal>
      )}
      {toast && (
        <div id="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
