import { assets } from '../data/assets.js';
import { Search, Bell, ChevronDown } from 'lucide-react';

export default function Header({
  session,
  search,
  onSearch,
  onNotice,
  onAccount,
  onLogin,
  onRegister,
  reference = false,
}) {
  return (
    <header className="topbar">
      <label className="search">
        {reference ? (
          <Search size={17} aria-hidden="true" />
        ) : (
          <img src={assets.imgLupa1} width="25" height="25" alt="" />
        )}
        <input
          type="search"
          aria-label="Buscar na página atual"
          placeholder={
            reference
              ? 'Buscar por código, descrição ou categoria...'
              : 'Buscar por material, código, descrição ou categoria'
          }
          value={search}
          onChange={(event) => onSearch(event.target.value)}
        />
      </label>
      <div className="top-actions">
        {session.offline ? (
          <>
            <button type="button" className="secondary" onClick={onLogin}>
              Login
            </button>
            <button type="button" className="primary" onClick={onRegister}>
              Cadastro
            </button>
          </>
        ) : (
          <>
            <button type="button" className="icon-button" aria-label="Avisos" onClick={onNotice}>
              {reference ? (
                <>
                  <Bell size={21} />
                  <span className="notification-dot" />
                </>
              ) : (
                <img src={assets.imgNotificacao1} width="24" height="24" alt="" />
              )}
            </button>
            <button type="button" className="account" aria-label="Ver conta" onClick={onAccount}>
              {reference ? (
                <>
                  <span className="profile-initials">
                    {(session.name || session.email || '')
                      .split(/[ .@]+/)
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((part) => part[0])
                      .join('')
                      .toUpperCase()}
                  </span>
                  <span className="profile-copy">
                    <strong>{session.name || session.email}</strong>
                    <small>{session.cargo || 'Conta BMA'}</small>
                  </span>
                  <ChevronDown size={14} />
                </>
              ) : (
                <>
                  <img src={assets.imgEllipse1} width="32" height="32" alt="" />
                  <strong>{session.name || session.email}</strong>
                </>
              )}
            </button>
          </>
        )}
      </div>
    </header>
  );
}
