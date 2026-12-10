import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, sep, extname } from 'node:path';

const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || '127.0.0.1';
const paused = process.env.BMA_DB_PAUSED === 'true';
const upstream = new URL(process.env.BMA_API_ORIGIN || 'http://127.0.0.1:8080');
if (!['http:', 'https:'].includes(upstream.protocol)) throw new Error('Origem da API inválida');

const routes = new Map([
  ['/api/usuarios/login', 'POST'],
  ['/api/estoque', 'GET'],
  ['/api/estoque/por-ano', 'GET'],
  ['/api/estoque/distribuicao/por-ano', 'GET'],
  ['/api/estoque/criticos', 'GET'],
  ['/api/estoque/resumo', 'GET'],
  ['/api/estoque/ultimas-entradas', 'GET'],
  ['/api/usuarios/cadastro', 'POST'],
  ['/api/usuarios', 'GET'],
  ['/api/estoque/filtros', 'GET'],
  ['/api/estoque/analise', 'GET'],
  ['/api/estoque/distribuicao', 'GET'],
  ['/api/usuarios/me', 'GET'],
  ['/api/usuarios/resumo', 'GET'],
  ['/api/planos', 'GET'],
  ['/api/configuracoes', ['GET', 'PUT']],
  ['/api/usuarios/cargos', 'GET'],
]);
const root = fileURLToPath(new URL('./frontend/dist', import.meta.url));
const types = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
  ['.ico', 'image/x-icon'],
  ['.woff2', 'font/woff2'],
  ['.ttf', 'font/ttf'],
]);
const reply = (res, status, payload) => {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(payload));
};

async function proxy(req, res, url, method) {
  const methods = Array.isArray(method) ? method : [method];
  if (!methods.includes(req.method)) return reply(res, 405, { erro: 'Método não permitido.' });
  if (paused) return reply(res, 503, { erro: 'Consultas à API desabilitadas na configuração local. O estado do banco na AWS não foi verificado.' });
  const headers = { Accept: 'application/json' };
  if (req.headers.authorization) headers.Authorization = req.headers.authorization;
  let body;
  if (['POST', 'PUT'].includes(req.method)) {
    headers['Content-Type'] = 'application/json';
    const chunks = [];
    let length = 0;
    for await (const chunk of req) {
      length += chunk.length;
      if (length > 8192) {
        reply(res, 413, { erro: 'Corpo da requisição muito grande.' });
        return;
      }
      chunks.push(chunk);
    }
    body = Buffer.concat(chunks);
  }
  try {
    const response = await fetch(new URL(url.pathname + url.search, upstream), {
      method: req.method,
      headers,
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok)
      return reply(res, response.status, {
        erro:
          [400, 403, 409].includes(response.status) && payload?.erro
            ? payload.erro
            : [401, 403].includes(response.status)
              ? 'Verifique seu acesso ou entre novamente.'
              : 'Não foi possível concluir a operação na API.',
      });
    if (payload == null) return reply(res, 502, { erro: 'A API retornou uma resposta inválida.' });
    reply(res, response.status, payload);
  } catch {
    reply(res, 502, { erro: 'Não foi possível conectar à API BMA.' });
  }
}

async function isApiReady() {
  try {
    const response = await fetch(new URL('/api/estoque', upstream), {
      redirect: 'error',
      signal: AbortSignal.timeout(1200),
    });
    await response.body?.cancel();
    return response.ok || response.status === 401 || response.status === 403;
  } catch {
    return false;
  }
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const method =
      routes.get(url.pathname) ||
      (/^\/api\/estoque\/\d+$/.test(url.pathname) ? 'GET' : null) ||
      (/^\/api\/usuarios\/\d+$/.test(url.pathname) ? 'PUT' : null) ||
      (/^\/api\/planos\/[0-9a-f-]{36}$/.test(url.pathname) ? 'PUT' : null);
    if (method) return await proxy(req, res, url, method);
    if (!['GET', 'HEAD'].includes(req.method))
      return reply(res, 405, { erro: 'Método não permitido.' });
    if (url.pathname === '/config.json')
      return reply(res, 200, {
        databasePaused: paused,
        apiReady: !paused && await isApiReady(),
        extendedApi: process.env.BMA_API_EXTENDED === 'true',
      });
    const relative = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
    const path = resolve(root, relative);
    if (!path.startsWith(root + sep) || !types.has(extname(path)))
      return reply(res, 404, { erro: 'Página não encontrada.' });
    try {
      if (!(await stat(path)).isFile()) return reply(res, 404, { erro: 'Arquivo não encontrado.' });
      const bytes = await readFile(path);
      res.writeHead(200, {
        'Content-Type': types.get(extname(path)),
        'Cache-Control': extname(path) === '.html' ? 'no-cache' : 'public, max-age=3600',
      });
      res.end(req.method === 'HEAD' ? undefined : bytes);
    } catch {
      reply(res, 404, { erro: 'Arquivo não encontrado. Compile o frontend antes de iniciar.' });
    }
  } catch {
    if (!res.headersSent) reply(res, 500, { erro: 'Falha ao processar a requisição.' });
  }
}).listen(port, host, () => console.log('Painel BMA em http://' + host + ':' + port));
