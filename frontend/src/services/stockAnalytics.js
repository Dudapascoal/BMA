export function aggregateStock(rows, year = null) {
  const filtered =
    year == null ? rows : rows.filter((row) => Number(row.dataHora?.slice(0, 4)) === year);
  const months = Array.from({ length: 12 }, (_, index) => ({
    mes: index + 1,
    entradas: 0,
    saidas: 0,
    estoque: 0,
  }));
  const categorias = {};
  let totalStock = 0,
    totalOut = 0,
    occupation = 0,
    withOccupation = 0;
  for (const row of filtered) {
    const stock = Number(row.estoqueAtualUnid) || 0;
    const out = Number(row.saidas30d) || 0;
    totalStock += stock;
    totalOut += out;
    if (row.ocupacaoEstoquePct != null) {
      occupation += Number(row.ocupacaoEstoquePct);
      withOccupation++;
    }
    const category = row.categoriaMaterial || 'Sem categoria';
    categorias[category] = (categorias[category] || 0) + (Number(row.valorEstoqueRs) || 0);
    const month = Number(row.dataHora?.slice(5, 7)) - 1;
    if (month >= 0 && month < 12) {
      months[month].entradas += Number(row.entradas30d) || 0;
      months[month].saidas += out;
      months[month].estoque += stock;
    }
  }
  const items = filtered.map((row) => ({
    id: row.idRegistro,
    nome: row.descricao || 'Registro ' + row.idRegistro,
    valor: Number(row.valorEstoqueRs) || 0,
    dias: Number(row.diasSemMovimento) || 0,
  }));
  return {
    ano: year,
    registros: filtered.length,
    giro: totalStock > 0 ? totalOut / totalStock : null,
    cobertura: totalOut > 0 ? totalStock / (totalOut / 30) : null,
    ocupacao: withOccupation > 0 ? occupation / withOccupation : null,
    meses: months.map(({ estoque, ...row }) => ({
      ...row,
      giro: estoque > 0 ? row.saidas / estoque : 0,
    })),
    categorias,
    topValor: [...items].sort((a, b) => b.valor - a.valor).slice(0, 5),
    topDias: [...items].sort((a, b) => b.dias - a.dias).slice(0, 5),
  };
}

export function distributeStock(source, year = null) {
  const rows = year
    ? source.filter((row) => Number(row.dataHora?.slice(0, 4)) === Number(year))
    : source;
  const summary = aggregateStock(rows);
  const faixas = [0, 0, 0, 0, 0];
  const classificacoes = {};
  let daysSum = 0;
  let daysCount = 0;
  rows.forEach((row) => {
    if (row.diasSemMovimento != null) {
      const days = Number(row.diasSemMovimento);
      const index = days > 180 ? 0 : days >= 121 ? 1 : days >= 61 ? 2 : days >= 31 ? 3 : 4;
      faixas[index]++;
      daysSum += days;
      daysCount++;
    }
    const label = row.classificacaoGiro || 'Sem classificação';
    classificacoes[label] = (classificacoes[label] || 0) + 1;
  });
  return {
    registros: rows.length,
    valorEstoque: Object.values(summary.categorias).reduce((sum, value) => sum + value, 0),
    mediaDias: daysCount ? daysSum / daysCount : null,
    faixas,
    categorias: summary.categorias,
    classificacoes,
  };
}
