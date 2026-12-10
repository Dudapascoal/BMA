import { useState } from 'react';
import { createPortal } from 'react-dom';
import { ChartColumn } from 'lucide-react';

export function useChartTooltip() {
  const [tooltip, setTooltip] = useState(null);
  const hide = () => setTooltip(null);
  function follow(event, details) {
    if (!details) return hide();
    setTooltip({ ...details, x: event.clientX, y: event.clientY });
  }
  function target(details) {
    return {
      onPointerMove: (event) => follow(event, details),
      onPointerLeave: hide,
      onFocus: (event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        setTooltip({ ...details, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
      },
      onBlur: hide,
    };
  }
  return { tooltip, follow, hide, target };
}

export function ChartTooltip({ details }) {
  if (!details) return null;
  const left = Math.max(8, Math.min(details.x + 13, window.innerWidth - 214));
  const top = Math.max(8, details.y > window.innerHeight - 94 ? details.y - 86 : details.y + 13);
  return createPortal(
    <div className="chart-tooltip" role="tooltip" style={{ left, top }}>
      <ChartColumn size={16} strokeWidth={1.8} aria-hidden="true" style={{ color: details.color }} />
      <div><strong>{details.label}</strong><span>{details.value}</span></div>
    </div>,
    document.body
  );
}
