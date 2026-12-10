import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { api } from '../services/api.js';
import { setRoute } from '../services/navigation.js';
import './acesso.css';
import UserForm from '../components/UserForm.jsx';
import LoadingIndicator from '../components/LoadingIndicator.jsx';

export default function Login({ config, onLogin, onBackToPanel, onNotice }) {
  const [register, setRegister] = useState(location.hash === '#cadastro');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const lock = useRef(false);
  const [email] = useState(() => {
    try {
      return localStorage.getItem('bma-email') || '';
    } catch {
      return '';
    }
  });
  function switchPage(value) {
    setRegister(value);
    setError('');
    setSuccess('');
    setShowPassword(false);
    setRoute(value ? 'cadastro' : 'login');
  }
  async function submit(event) {
    event.preventDefault();
    if (lock.current) return;
    if (config.databasePaused) {
      onNotice();
      return;
    }
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await api.login({
        emailCorporativo: body.emailCorporativo,
        senha: body.senha,
      });
      if (!result.token) throw new Error('A API não retornou uma sessão válida.');
      const profile = {
        emailCorporativo: result.email || body.emailCorporativo,
        nomeCompleto: result.email || body.emailCorporativo,
      };
      try {
        if (body.lembrar) localStorage.setItem('bma-email', body.emailCorporativo);
        else localStorage.removeItem('bma-email');
      } catch {}
      onLogin({
        token: result.token,
        email: profile.emailCorporativo,
        name: profile.nomeCompleto,
        cargo: profile.cargo,
        offline: false,
      });
    } catch (failure) {
      setError(failure.message);
    } finally {
      form.elements.senha.value = '';
      setBusy(false);
      lock.current = false;
    }
  }
  async function cadastrar(body) {
    if (config.databasePaused)
      throw new Error('O cadastro está indisponível enquanto a API estiver desconectada.');
    setBusy(true);
    try {
      await api.cadastrar(body);
      switchPage(false);
      setSuccess('Conta criada. Entre com seu e-mail e senha.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="access-screen" data-authenticating={(!register && busy) || undefined}>
      <LoadingIndicator active={register && busy} />
      <aside className="access-visual" aria-label="BMA Gestão de Materiais">
        <div className="access-mark">
          <img src="./dashboard/logo-sidebar.png" alt="BMA" width="1536" height="1024" />
        </div>
        <div className="access-caption"><p>Gestão de materiais</p></div>
      </aside>
      <div className="access-area">
        <button type="button" className="access-back" onClick={onBackToPanel} disabled={busy}>
          <ArrowLeft size={17} aria-hidden="true" /> Voltar ao painel
        </button>
        <section className="access-panel" data-register={register} aria-labelledby="access-title">
          <div className="access-modes" role="group" aria-label="Acesso à conta">
            <button type="button" aria-pressed={!register} disabled={busy}
              onClick={() => switchPage(false)}>Login</button>
            <button type="button" aria-pressed={register} disabled={busy}
              onClick={() => switchPage(true)}>Cadastro</button>
          </div>
          <div className="access-intro" key={register}>
            <h1 id="access-title">{register ? 'Crie sua conta' : 'Entre no BMA'}</h1>
            <p>{register ? 'Preencha seus dados para acessar o painel.' : 'Entre com seu e-mail corporativo para acessar o painel.'}</p>
          </div>
          {register ? (
            <UserForm onSubmit={cadastrar} busy={busy} hideCancel submitLabel="Criar conta" />
          ) : (
            <form className="access-login" onSubmit={submit}>
              <label>E-mail corporativo
                <input name="emailCorporativo" type="email" defaultValue={email}
                  autoComplete="username" required />
              </label>
              <label>Senha
                <span className="password-input">
                  <input name="senha" type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password" required />
                  <button type="button" aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    onClick={() => setShowPassword((value) => !value)}>
                    {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                  </button>
                </span>
              </label>
              <label className="access-remember">
                <input name="lembrar" type="checkbox" defaultChecked={Boolean(email)} />
                Lembrar meu e-mail
              </label>
              {error && <p className="access-feedback" role="alert">{error}</p>}
              {success && !error && <p className="access-feedback" data-success="true" role="status">{success}</p>}
              <button type="submit" className="primary" disabled={busy}>
                {busy && <LoaderCircle size={17} className="spin" aria-hidden="true" />}
                {busy ? 'Entrando…' : 'Entrar'}
                {!busy && <ArrowRight size={17} aria-hidden="true" />}
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
