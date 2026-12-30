import { build } from 'esbuild';
import fs from 'node:fs';
const { outputFiles } = await build({
  entryPoints: ['src/games/solar/main.jsx'],
  bundle: true,
  write: false,
  outdir: 'tmp/offline',
  minify: true,
  loader: { '.webp': 'dataurl' },
  jsx: 'automatic',
  format: 'iife',
  define: { 'process.env.NODE_ENV': '"production"' },
});
const css = outputFiles.find((f) => f.path.endsWith('.css')).text;
const js = outputFiles.find((f) => f.path.endsWith('.js')).text;
const html = fs
  .readFileSync('solar/index.html', 'utf8')
  .replace('</head>', () => '<style>' + css + '</style></head>')
  .replace(
    /<script type="module".*?<\/script>/,
    () => '<script>' + js.replace(/<\/script/gi, '<\\/script') + '</script>',
  );
fs.writeFileSync('../Solar-System-Run.html', html);
console.log(html.length);
