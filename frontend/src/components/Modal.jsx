import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export default function Modal({ title, children, onClose, busy = false, className = '' }) {
  const ref = useRef(null);
  const initialClose = useRef(onClose);
  const busyRef = useRef(busy);
  busyRef.current = busy;
  initialClose.current = onClose;
  useEffect(() => {
    const dialog = ref.current;
    const focused = document.activeElement;
    const cancel = (event) => {
      event.preventDefault();
      if (!busyRef.current) initialClose.current();
    };
    dialog.addEventListener('cancel', cancel);
    dialog.showModal();
    return () => {
      dialog.removeEventListener('cancel', cancel);
      dialog.close();
      focused?.focus();
    };
  }, []);
  return (
    <dialog ref={ref} className={className} aria-labelledby="modal-heading">
      <button type="button" className="close" aria-label="Fechar" disabled={busy} onClick={onClose}>
        <X size={20} />
      </button>
      <h2 id="modal-heading">{title}</h2>
      {children}
    </dialog>
  );
}
