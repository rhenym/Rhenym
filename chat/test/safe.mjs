// Проверки защиты: размеры картинок из заголовка, чужой ключ в карточке, повтор старого письма, наплыв незнакомцев
import assert from 'node:assert'; import { build } from 'esbuild'; import { pathToFileURL } from 'node:url'; import { execFileSync } from 'node:child_process'; import fs from 'node:fs';
await build({ entryPoints: ['test/safe-in.mjs'], bundle: true, format: 'esm', platform: 'node', outfile: '/tmp/safe.mjs', define: { TEST: 'true', VERSION: '"t"', 'import.meta.url': '""' }, loader: { '.txt': 'text' }, logLevel: 'error' });
execFileSync('node', ['/tmp/safe.mjs'], { stdio: 'inherit' });
