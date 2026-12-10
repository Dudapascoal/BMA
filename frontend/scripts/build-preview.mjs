import { build } from 'esbuild';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const directory = fileURLToPath(new URL('..', import.meta.url));
const result = await build({
  entryPoints: [resolve(directory, 'src/main.jsx')],
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  jsx: 'automatic',
  minify: true,
  loader: { '.css': 'empty' },
  define: { 'process.env.NODE_ENV': '"production"' },
});
const assets = resolve(directory, 'dist/assets');
const styles = (await readdir(assets)).filter((name) => name.endsWith('.css'));
const css = (await Promise.all(styles.map((name) => readFile(resolve(assets, name), 'utf8'))))
  .join('\n')
  .replace(/url\((["']?)\/(figma|fonts|dashboard)\//g, 'url($1./$2/');
const inlineCss = css.replace(/url\((["']?)\.\.\/(figma|fonts|dashboard)\//g, 'url($1./$2/');
const javascript = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<base href="./dist/">
<title>BMA | Gestão de Materiais</title>
<style>${inlineCss}</style>
</head>
<body>
<div id="root"><main class="boot"><h1>BMA</h1><p>Inicializando o painel...</p><a href="http://127.0.0.1:4175/#dashboard">Abrir pelo servidor local</a></main></div>
<script>${javascript}</script>
</body>
</html>`;
await writeFile(resolve(directory, 'abrir.html'), html);
console.log('Telas prontas em frontend/abrir.html. Para consultar a base, abra o servidor HTTP.');
