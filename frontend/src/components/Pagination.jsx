export default function Pagination({ page, pages, total, busy, onPage }) {
  return (
    <div className="pager">
      <span>
        {total.toLocaleString('pt-BR')} registros · Página {pages ? page + 1 : 0} de {pages}
      </span>
      <button type="button" disabled={busy || page === 0} onClick={() => onPage(page - 1)}>
        Anterior
      </button>
      <button type="button" disabled={busy || page + 1 >= pages} onClick={() => onPage(page + 1)}>
        Próxima
      </button>
    </div>
  );
}
