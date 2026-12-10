import { useCallback, useState } from 'react';
import { Download } from 'lucide-react';
import { api } from '../services/api.js';
import { readPlans } from '../services/localPlans.js';
import useRemote from '../services/useRemote.js';
import { csv, downloadFile } from '../services/download.js';
import YearSelect from '../components/YearSelect.jsx';
import Feedback from '../components/Feedback.jsx';
import { Evolution, CategoriesDonut, Ranking } from '../components/AnalyticsCharts.jsx';

export default function Relatorios({ session, onExpired, notify }) {
  const [year, setYear] = useState(new Date().getFullYear());
  const [tab, setTab] = useState('Estoque');
  const [exporting, setExporting] = useState(false);
  const plansReport = tab === 'Planos de Ação';
  const load = useCallback(async (signal) => {
    if (plansReport) return { plans: readPlans() };
    if (session.offline) return null;
    return api.analise(year, session.token, signal, tab === 'Slow Moving' ? 'slow_moving' : '');
  }, [session, year, tab, plansReport]);
  const { data, busy, error, reload } = useRemote(load, onExpired);
  async function exportReport() {
    if (exporting || (!plansReport && session.offline)) return;
    setExporting(true);
    try {
      let rows;
      if (tab === 'Movimentação')
        rows = [
          ['Mês', 'Entradas 30d', 'Saídas 30d'],
          ...data.meses.map((item) => [item.mes, item.entradas, item.saidas]),
        ];
      else if (tab === 'Planos de Ação') {
        const plans = readPlans();
        rows = [
          ['Material', 'Descrição', 'Responsável', 'Prazo', 'Status'],
          ...plans
            .filter((item) => Number(item.dados.prazo?.slice(0, 4)) === year)
            .map((item) => [
              item.dados.material,
              item.dados.descricao,
              item.dados.responsavel,
              item.dados.prazo,
              item.dados.status,
            ]),
        ];
      } else {
        let items = [];
        {
          let page = 0,
            pages = 1;
          while (page < pages) {
            const result = await api.estoque(
              { page, size: 200, ...(tab === 'Slow Moving' ? { giro: 'slow_moving' } : {}) },
              session.token
            );
            items.push(
              ...result.content.filter((item) => Number(item.dataHora?.slice(0, 4)) === year)
            );
            pages = result.totalPages;
            page++;
          }
        }
        rows = [
          [
            'Registro',
            'Categoria',
            'Turno',
            'Classificação',
            'Quantidade',
            'Valor unitário',
            'Valor em estoque',
            'Dias sem movimento',
            'Data do registro',
          ],
          ...items.map((item) => [
            item.idRegistro,
            item.categoriaMaterial,
            item.turno,
            item.classificacaoGiro,
            item.estoqueAtualUnid,
            item.precoUnitarioRs,
            item.valorEstoqueRs,
            item.diasSemMovimento,
            item.dataHora,
          ]),
        ];
      }
      downloadFile(
        'BMA-' + tab.replaceAll(' ', '-') + '-' + year + '.csv',
        csv(rows),
        'text/csv;charset=utf-8'
      );
      notify('Relatório exportado.');
    } catch (failure) {
      if ([401, 403].includes(failure.status)) onExpired();
      else notify('Falha ao exportar. ' + failure.message);
    } finally {
      setExporting(false);
    }
  }
  return (
    <>
      <div className="heading">
        <div>
          <h1>Relatórios</h1>
          <p>Visualize e exporte relatórios personalizados</p>
        </div>
        <div className="report-actions">
          <YearSelect year={year} onChange={setYear} />
          <button
            className="primary"
            type="button"
            onClick={exportReport}
            disabled={busy || exporting || (plansReport ? !data?.plans : !data?.meses)}
          >
            <Download size={17} />
            {exporting ? 'Exportando…' : 'Exportar'}
          </button>
        </div>
      </div>
      <div className="report-tabs" role="tablist" aria-label="Tipo de relatório">
        {['Estoque', 'Movimentação', 'Slow Moving', 'Planos de Ação'].map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            className={tab === value ? 'active' : ''}
            onClick={() => setTab(value)}
            disabled={exporting}
          >
            {value}
          </button>
        ))}
      </div>
      <Feedback busy={busy} error={error} onRetry={reload} />
      {!plansReport && data?.meses && (
        <div className="report-grid">
          <Evolution
            title={
              tab === 'Movimentação' ? 'Entradas e saídas do estoque' : 'Movimentação de Estoque'
            }
            series={data.meses}
            metric={tab === 'Movimentação' ? 'entradas' : 'saidas'}
          />
          <CategoriesDonut categories={data.categorias} />
          <Ranking
            items={
              tab === 'Slow Moving'
                ? data.topDias.map((item) => ({ ...item, valor: item.dias }))
                : data.topValor
            }
          />
          <Ranking items={data.topDias} days />
        </div>
      )}
      <p className="scope-note">
        {tab === 'Planos de Ação'
          ? 'A exportação usa os planos salvos neste navegador com prazo no ano selecionado.'
          : session.offline
            ? 'Banco desconectado. Entre com sua conta para gerar os gráficos a partir da base de dados.'
            : 'Os gráficos agrupam as medições pelo mês do registro. Entradas e saídas representam os campos de 30 dias da API.'}
      </p>
    </>
  );
}
