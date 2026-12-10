import { useEffect, useRef, useState } from 'react';
import { Download, LoaderCircle } from 'lucide-react';

export default function ReportButton({ disabled, loadReport, notify, onExpired }) {
  const active = useRef(null);
  const [exporting, setExporting] = useState(false);
  useEffect(() => () => active.current?.abort(), []);

  async function exportReport() {
    if (disabled || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setExporting(true);
    try {
      const [report, { downloadBmaReport }] = await Promise.all([
        loadReport(controller.signal),
        import('../services/bmaReport.js'),
      ]);
      await downloadBmaReport(report, controller.signal);
      notify('Relatório do BMA gerado.');
    } catch (failure) {
      if (controller.signal.aborted) return;
      if (failure.sessionExpired) onExpired();
      else notify('Não foi possível gerar o relatório. ' + failure.message);
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setExporting(false);
    }
  }

  return (
    <button className="secondary report-download" type="button" disabled={disabled || exporting} onClick={exportReport}>
      {exporting ? <LoaderCircle size={16} className="spin" aria-hidden="true" /> : <Download size={16} aria-hidden="true" />}
      {exporting ? 'Gerando relatório…' : 'Baixar relatório'}
    </button>
  );
}
