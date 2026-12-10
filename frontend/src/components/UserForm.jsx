import { useRef, useState } from 'react';
import { Eye, EyeOff, LoaderCircle } from 'lucide-react';

export default function UserForm({
  onSubmit,
  busy,
  onCancel,
  submitLabel = 'Cadastrar usuário',
  hideCancel = false,
}) {
  const [error, setError] = useState('');
  const [show, setShow] = useState(false);
  const submitting = useRef(false);
  async function submit(event) {
    event.preventDefault();
    if (submitting.current) return;
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    if (body.senha !== body.confirmarSenha) return setError('As senhas não coincidem.');
    submitting.current = true;
    setError('');
    try {
      await onSubmit(body);
      form.reset();
    } catch (failure) {
      setError(failure.message || 'Não foi possível cadastrar o usuário.');
    } finally {
      submitting.current = false;
    }
  }
  return (
    <form className="user-form" onSubmit={submit}>
      <div className="form-grid">
        <label className="full-width">
          Nome completo
          <input name="nomeCompleto" autoComplete="name" maxLength={150} required />
        </label>
        <label className="full-width">
          E-mail corporativo
          <input
            type="email"
            name="emailCorporativo"
            autoComplete="email"
            maxLength={150}
            required
          />
        </label>
        <label>
          Matrícula
          <input name="matricula" maxLength={50} required />
        </label>
        <label>
          Departamento
          <input name="departamento" maxLength={100} required />
        </label>
        <label>
          Senha
          <div className="password-input">
            <input
              type={show ? 'text' : 'password'}
              name="senha"
              autoComplete="new-password"
              minLength={8}
              required
            />
            <button
              type="button"
              aria-label={show ? 'Ocultar senhas' : 'Mostrar senhas'}
              onClick={() => setShow(!show)}
            >
              {show ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          <small>Pelo menos 8 caracteres</small>
        </label>
        <label>
          Confirmar senha
          <input
            type={show ? 'text' : 'password'}
            name="confirmarSenha"
            autoComplete="new-password"
            minLength={8}
            required
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="form-actions">
        {!hideCancel && (
          <button type="button" className="secondary" disabled={busy} onClick={onCancel}>
            Cancelar
          </button>
        )}
        <button type="submit" className="primary" disabled={busy}>
          {busy && <LoaderCircle className="spin" size={17} />}
          {busy ? 'Cadastrando…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
