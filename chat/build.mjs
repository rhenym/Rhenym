import { build } from 'esbuild'; import fs from 'node:fs'; import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
// движок речи кладём сжатым: страница меньше на полтора мегабайта
const packed = { name: 'gz', setup: b => b.onLoad({ filter: /\.wasm$/ }, a => ({ contents: gzipSync(fs.readFileSync(a.path), { level: 9 }), loader: 'binary' })) };
const ver = JSON.parse(fs.readFileSync('package.json', 'utf8')).version.replace(/\.0$/, '');
const html = fs.readFileSync('src/index.html', 'utf8').replace('/*STICKERS*/', () => fs.readFileSync('src/stickers.css', 'utf8'));
// Встроенный код разрешаем только свой, по отпечатку: чужой скрипт, попавший в страницу, браузер не выполнит
const own = (h, js) => { const s = "script-src 'self' "; if (h.split(s).length !== 2) throw Error('нет script-src'); return h.replace(s, () => `${s}'sha256-${createHash('sha256').update(js).digest('base64')}' `); };
for (const [dir, TEST] of [['dist', false], ['dist-test', true]]) {
  await build({ entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'iife', target: 'chrome90', charset: 'utf8', plugins: [packed], loader: { '.txt': 'text', '.sh': 'text' }, legalComments: 'none', define: { TEST: String(TEST), VERSION: JSON.stringify(ver), 'import.meta.url': '""' }, outfile: dir + '/app.js', logLevel: 'error' });
  const h = TEST ? html : html.replace(' ws://127.0.0.1:8791 http://127.0.0.1:8794', '');
  fs.writeFileSync(dir + '/index.html', h.replace('<!--JS-->', '<script src="app.js"></script>'));
  const js = fs.readFileSync(dir + '/app.js', 'utf8').replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
  fs.writeFileSync(dir + '/Rhenym.html', own(h, js).replace('<!--JS-->', () => '<script>' + js + '</script>'));
  // опорный участник для сервера: одно ядро, без экрана
  await build({ entryPoints: ['src/anchor.js'], bundle: true, minify: true, format: 'iife', target: 'chrome90', charset: 'utf8', loader: { '.txt': 'text', '.sh': 'text' }, legalComments: 'none', define: { TEST: String(TEST), VERSION: JSON.stringify(ver), 'import.meta.url': '""' }, outfile: dir + '/anchor.js', logLevel: 'error' });
  const a = fs.readFileSync(dir + '/anchor.js', 'utf8').replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--'), csp = own(h.match(/<meta http-equiv[^>]*>/)[0], a); fs.writeFileSync(dir + '/anchor.html', '<!doctype html><html lang="ru"><head><meta charset="utf-8">' + csp + '<title>Rhenym</title></head><body><script>' + a + '</script></body></html>');
}
