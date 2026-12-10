import { Database } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

export default function LoadingIndicator({ active, veil = true, inline = false }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!active) {
      setVisible(false);
      return;
    }
    const timer = setTimeout(() => setVisible(true), 5000);
    return () => clearTimeout(timer);
  }, [active]);

  if (!active || !visible) return null;

  const card = (
    <div className="data-progress" data-inline={inline || undefined} role="status">
      <div className="data-progress-card">
        <span className="data-progress-icon" aria-hidden="true"><Database size={17} /></span>
        <span>Carregando dados</span>
        <div className="data-progress-track" aria-hidden="true"><i /></div>
      </div>
    </div>
  );

  return inline ? card : (
    <>
      {veil && <span className="data-progress-veil" hidden />}
      {createPortal(card, document.body)}
    </>
  );
}
