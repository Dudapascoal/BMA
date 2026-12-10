import { aggregateStock, distributeStock } from './stockAnalytics.js';

let extendedApi = false;

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.sessionExpired = status === 401 || (status === 403 && !extendedApi);
  }
}

const pendingReads = new Map();
const maxReads = 64;
let cacheToken;

export function clearApiReads() {
  pendingReads.clear();
  cacheToken = undefined;
}

async function request(path, options = {}) {
  const { token, signal, body, method } = options;
  signal?.throwIfAborted();

  if (!token || body || (method && method !== 'GET')) {
    const data = await fetchResponse(path, options);
    if (body || (method && method !== 'GET')) clearApiReads();
    return data;
  }

  if (cacheToken !== token) {
    clearApiReads();
    cacheToken = token;
  }

  let pending = pendingReads.get(path);
  if (!pending) {
    pending = fetchResponse(path, { token }).finally(() => {
      if (pendingReads.get(path) === pending) pendingReads.delete(path);
    });
    pendingReads.set(path, pending);
    if (pendingReads.size > maxReads) pendingReads.delete(pendingReads.keys().next().value);
  }

  const data = await pending;
  signal?.throwIfAborted();
  return data;
}

async function fetchResponse(path, { token, body, signal, method } = {}) {
  const route = path.split('?')[0];
  const extended =
    route === '/usuarios' ||
    route === '/usuarios/me' ||
    route === '/usuarios/resumo' ||
    route === '/usuarios/cargos' ||
    /^\/usuarios\/\d+$/.test(route) ||
    route.startsWith('/planos') ||
    route === '/configuracoes' ||
    route === '/estoque/filtros';
  if (extended && !extendedApi) {
    throw new ApiError('Esta função ainda não é fornecida pela API original do ZIP.', 501);
  }
  const response = await fetch('/api' + path, {
    method: method || (body ? 'POST' : 'GET'),
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(15000)])
      : AbortSignal.timeout(15000),
    redirect: 'error',
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const fallback = [401, 403].includes(response.status)
      ? 'Sua sessão expirou. Entre novamente.'
      : 'Não foi possível concluir a operação. Tente novamente.';
    throw new ApiError(data?.erro || fallback, response.status);
  }
  return data;
}

function pageQuery(filters) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== '' && value != null) params.set(key, String(value));
  });
  return params.toString();
}

export const api = {
  login: (body) => request('/usuarios/login', { body }),
  conta: (token) => request('/usuarios/me', { token }),
  cadastrar: (body, token) => request('/usuarios/cadastro', { body, token }),
  usuarios: (filters, token, signal) =>
    request('/usuarios?' + pageQuery(filters), { token, signal }),
  resumoUsuarios: (token, signal) => request('/usuarios/resumo', { token, signal }),
  cargos: (token, signal) => request('/usuarios/cargos', { token, signal }),
  atualizarUsuario: (id, body, token) => request('/usuarios/' + id, { method: 'PUT', body, token }),
  estoque: (filters, token, signal) => request('/estoque?' + pageQuery(filters), { token, signal }),
  estoquePorAno: async ({ ano, page = 0, size = 6, ...filters }, token, signal) => {
    if (!ano) return api.estoque({ ...filters, page, size }, token, signal);
    try {
      return await request('/estoque/por-ano?' + pageQuery({ ...filters, ano, page, size }), { token, signal });
    } catch (failure) {
      if (![400, 404, 405].includes(failure.status)) throw failure;
    }
    const all = await api.estoqueTodos(filters, token, signal, { concurrency: 4 });
    const rows = all.filter((row) => Number(row.dataHora?.slice(0, 4)) === Number(ano));
    return {
      content: rows.slice(page * size, (page + 1) * size),
      totalElements: rows.length,
      totalPages: Math.ceil(rows.length / size),
    };
  },
  criticos: (filters, token, signal) =>
    request('/estoque/criticos?' + pageQuery(filters), { token, signal }),
  ultimasEntradas: async (token, signal) => {
    try {
      return await request('/estoque/ultimas-entradas', { token, signal });
    } catch (failure) {
      if (![400, 404, 405].includes(failure.status)) throw failure;
      const rows = await api.estoqueTodos({}, token, signal, { concurrency: 4 });
      return rows.filter((row) => row.dataHora && Number(row.entradas30d) > 0)
        .sort((first, second) => second.dataHora.localeCompare(first.dataHora) || second.idRegistro - first.idRegistro)
        .slice(0, 5);
    }
  },
  resumo: (token, signal) => request('/estoque/resumo', { token, signal }),
  filtros: (token, signal) => request('/estoque/filtros', { token, signal }),
  registro: (id, token, signal) => request('/estoque/' + encodeURIComponent(id), { token, signal }),
  analise: async (ano, token, signal, giro = '') => {
    try {
      return await request('/estoque/analise?' + pageQuery({ ano, giro }), { token, signal });
    } catch (failure) {
      if (![400, 403, 404, 405].includes(failure.status)) throw failure;
      return aggregateStock(await api.estoqueTodos({ giro }, token, signal), ano);
    }
  },
  estoqueTodos: async (filters, token, signal, { concurrency = 1, onFirstPage } = {}) => {
    const records = new Map();
    const loadPage = async (page) => {
      const result = await api.estoque({ ...filters, page, size: 500 }, token, signal);
      if (!Array.isArray(result.content) || !Number.isInteger(result.totalPages) || result.totalPages < 0)
        throw new Error('A API retornou uma página de estoque inválida.');
      return result;
    };
    const append = ({ content }) => {
      content.forEach((row) => records.set(row.idRegistro, row));
    };

    const first = await loadPage(0);
    append(first);
    if (first.totalPages > 1 && !signal?.aborted) onFirstPage?.([...records.values()]);
    for (let page = 1; page < first.totalPages; page += concurrency) {
      const count = Math.min(concurrency, first.totalPages - page);
      const batch = await Promise.all(Array.from({ length: count }, (_, index) => loadPage(page + index)));
      batch.forEach(append);
    }
    return [...records.values()];
  },
  distribuicao: async (filters, token, signal) => {
    const { ano, ...query } = filters;
    const path = ano ? '/estoque/distribuicao/por-ano' : '/estoque/distribuicao';
    try {
      return await request(path + '?' + pageQuery(filters), { token, signal });
    } catch (failure) {
      if (![400, 403, 404, 405].includes(failure.status)) throw failure;
      return distributeStock(await api.estoqueTodos(query, token, signal, { concurrency: 4 }), ano);
    }
  },
  planos: (token, signal) => request('/planos', { token, signal }),
  salvarPlano: (id, body, token) =>
    request('/planos/' + id.replace('plano:', ''), { method: 'PUT', body, token }),
  configuracoes: (token, signal) => request('/configuracoes', { token, signal }),
  salvarConfiguracoes: (body, token) => request('/configuracoes', { method: 'PUT', body, token }),
};

let pendingConfig;

async function waitForConfig() {
  const deadline = Date.now() + 120_000;
  do {
    const response = await fetch('/config.json', {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error('Não foi possível verificar a conexão.');
    const config = await response.json();
    if (config.databasePaused || config.apiReady !== false) {
      extendedApi = config.extendedApi === true;
      return config;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  } while (Date.now() < deadline);

  throw new Error('A API do BMA ainda não está disponível.');
}

export async function readConfig() {
  if (location.protocol === 'file:') return { databasePaused: true };
  pendingConfig ??= waitForConfig().finally(() => { pendingConfig = undefined; });
  return pendingConfig;
}
