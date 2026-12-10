import PendingTableRows from './PendingTableRows.jsx';
import { useEffect, useRef, useState } from 'react';
import { assets } from '../data/assets.js';
import CategoryTag from './CategoryTag.jsx';
import { formatDate, formatMoney, formatNumber, normalize } from '../services/format.js';

export function Badge({ children }) {
  const text = normalize(children);
  const color = /estoque baixo|pendente|analise/.test(text)
    ? 'amber'
    : /prima|execucao|andamento/.test(text)
      ? 'blue'
      : /manutencao/.test(text)
        ? 'purple'
        : /normal|concluido|em estoque|ativo/.test(text) && text !== 'inativo'
          ? 'green'
          : /eletric/.test(text)
            ? 'orange'
            : /fixacao/.test(text)
              ? 'gray'
              : /hidraulic/.test(text)
                ? 'cyan'
                : '';
  return <span className={'pill ' + color}>{children || '—'}</span>;
}
export default function StockTable({ items, demo, onDetails, loading, mode }) {
  const dashboard = mode === 'dashboard';
  const material = mode === 'estoque';
  const [selected, setSelected] = useState([]);
  const all = useRef(null);
  useEffect(() => setSelected([]), [items.map((item) => item.idRegistro).join(',')]);
  useEffect(() => {
    if (all.current)
      all.current.indeterminate = selected.length > 0 && selected.length < items.length;
  }, [selected, items.length]);
  const titles = dashboard
    ? [
        'Código',
        'Descrição',
        'Categoria',
        'Unidade',
        'Qtd. em Estoque',
        'Valor Unitário',
        'Valor em Estoque',
        demo ? 'Última movimentação' : 'Data do registro',
        'Dias sem Mov.',
        'Situação',
      ]
    : [
        'Código',
        'Descrição',
        'Categoria',
        'Unidades',
        'Qtd. em estoque',
        material ? 'Valor Unitário' : demo ? 'Última movimentação' : 'Data do registro',
        'Status',
        'Ações',
      ];
  return (
    <div
      className="table-responsive"
      tabIndex="0"
      role="region"
      aria-label="Tabela de estoque com rolagem horizontal"
      aria-busy={loading}
    >
      <table className={dashboard ? 'dashboard-table' : 'materials-table'}>
        <thead>
          <tr>
            <th scope="col" className="checkbox-cell">
              <input
                ref={all}
                type="checkbox"
                aria-label="Selecionar todos os registros da página"
                checked={items.length > 0 && selected.length === items.length}
                onChange={(event) =>
                  setSelected(event.target.checked ? items.map((item) => item.idRegistro) : [])
                }
              />
            </th>
            {titles.map((title) => (
              <th scope="col" key={title}>
                {title}
              </th>
            ))}
            {dashboard && <th scope="col">Ações</th>}
          </tr>
        </thead>
        <tbody className={items.length ? 'data-rows-ready' : undefined}>
          {items.length ? (
            items.map((item) => {
              const code = item.codigo || item.idRegistro;
              const description = item.descricao || 'Registro ' + item.idRegistro;
              let status = item.situacao;
              if (material) {
                if (item.estoqueAtualUnid == null) status = '—';
                else if (Number(item.estoqueAtualUnid) === 0) status = 'Sem estoque';
                else if (demo && Number(item.estoqueAtualUnid) < 100) status = 'Estoque baixo';
                else status = 'Em estoque';
              }
              return (
                <tr key={item.idRegistro}>
                  <td className="checkbox-cell">
                    <input
                      type="checkbox"
                      checked={selected.includes(item.idRegistro)}
                      aria-label={'Selecionar registro ' + item.idRegistro}
                      onChange={(event) =>
                        setSelected((current) =>
                          event.target.checked
                            ? [...current, item.idRegistro]
                            : current.filter((value) => value !== item.idRegistro)
                        )
                      }
                    />
                  </td>
                  <td>{code}</td>
                  <td>{description}</td>
                  <td>
                    {dashboard
                      ? <CategoryTag category={item.categoriaMaterial} />
                      : <Badge>{item.categoriaMaterial}</Badge>}
                  </td>
                  <td>{item.unidade || '—'}</td>
                  <td>{formatNumber(item.estoqueAtualUnid)}</td>
                  {dashboard ? (
                    <>
                      <td>{formatMoney(item.precoUnitarioRs)}</td>
                      <td>{formatMoney(item.valorEstoqueRs)}</td>
                      <td>{formatDate(item.dataHora)}</td>
                      <td className={Number(item.diasSemMovimento) >= 90 ? 'days' : ''}>
                        {formatNumber(item.diasSemMovimento)}
                      </td>
                    </>
                  ) : (
                    <td>
                      {material ? formatMoney(item.precoUnitarioRs) : formatDate(item.dataHora)}
                    </td>
                  )}
                  <td>
                    {dashboard
                      ? <span className="stock-status-tag" data-status={status}>{status || '—'}</span>
                      : <Badge>{status}</Badge>}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="row-action"
                      aria-label={'Detalhes do registro ' + item.idRegistro}
                      onClick={() => onDetails(item)}
                    >
                      <img src={assets.imgTresPontos11} width="15" height="15" alt="" />
                    </button>
                  </td>
                </tr>
              );
            })
          ) : loading ? <PendingTableRows columns={titles.length + (dashboard ? 2 : 1)} /> : (
            <tr>
              <td className="empty" colSpan={dashboard ? 12 : 9}>
                Nenhum registro encontrado com esses filtros.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {selected.length > 0 && (
        <p className="selection-note">{selected.length} registros selecionados nesta página.</p>
      )}
    </div>
  );
}
