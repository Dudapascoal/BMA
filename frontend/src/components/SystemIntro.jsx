import { useEffect } from 'react';
import { Cog } from 'lucide-react';
import './system-intro.css';

export function shouldShowIntro() {
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export default function SystemIntro({ onFinish }) {
  useEffect(() => {
    const timer = setTimeout(onFinish, 1660);
    return () => clearTimeout(timer);
  }, [onFinish]);

  return (
    <main className="system-intro" aria-label="Abertura do BMA">
      <div className="system-intro-grid" aria-hidden="true" />
      <div className="system-intro-light" aria-hidden="true" />
      <div className="system-intro-center">
        <div className="system-intro-rotor" aria-hidden="true">
          <Cog size={156} strokeWidth={1.15} />
        </div>
        <div className="system-intro-logo">
          <img src="./dashboard/logo-sidebar.png" alt="BMA" width="1536" height="1024" />
        </div>
        <p>Gestão de Materiais</p>
        <div className="system-intro-line" aria-hidden="true"><span /></div>
      </div>
    </main>
  );
}
