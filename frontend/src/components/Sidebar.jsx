import { LogOut } from 'lucide-react';
import {
  Home,
  Box,
  Power,
  ClipboardList,
  UserRound,
  Settings,
} from 'lucide-react';

export const navigation = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'estoque', label: 'Materiais' },
  { id: 'slow', label: 'Slow Moving' },
  { id: 'planos', label: 'Planos de Ação' },
  { id: 'usuarios', label: 'Usuários' },
  { id: 'configuracoes', label: 'Configurações' },
];
const referenceIcons = {
  dashboard: Home,
  estoque: Box,
  slow: Power,
  planos: ClipboardList,
  usuarios: UserRound,
  configuracoes: Settings,
};
export default function Sidebar({ page, busy, onNavigate, onLogout, offline }) {
  return (
    <aside className="sidebar reference-sidebar">
      <a
        className="logo-link"
        href="#dashboard"
        onClick={(event) => {
          event.preventDefault();
          if (!busy) onNavigate('dashboard');
        }}
      >
        <img
          className="logo"
          src="./dashboard/logo-sidebar.png"
          alt="BMA — Indústria em movimento"
        />
      </a>
      <nav aria-label="Menu principal">
        {navigation.map(({ id, label }) => {
          const Icon = referenceIcons[id];
          return (
            <button
              key={id}
              type="button"
              disabled={busy}
              aria-label={label}
              aria-current={page === id ? 'page' : undefined}
              className={page === id ? 'active' : ''}
              onClick={() => onNavigate(id)}
            >
              <Icon size={19} aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
      <div className="reference-brand">
        TECNOLOGIA
        <br />E QUALIDADE
        <br />
        PARA UM FUTURO
        <br />
        <strong>EM MOVIMENTO</strong>
      </div>
      {!offline && (
        <button
          type="button"
          className="logout"
          aria-label="Sair"
          disabled={busy}
          onClick={onLogout}
        >
          <LogOut size={17} />
          <span>Sair</span>
        </button>
      )}
    </aside>
  );
}
