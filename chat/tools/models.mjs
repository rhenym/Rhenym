// Русская, английская и украинская речь для APK: скачивает модели TinyASR в chat/models и сверяет отпечатки
import fs from 'node:fs'; import { createHash } from 'node:crypto';
const src = fs.readFileSync('src/asr.js', 'utf8'), at = /const AT = '([^']+)'/.exec(src)[1];
fs.mkdirSync('models', { recursive: true });
for (const n of ['en-ru-uk.tzf.gz', 'silero_vad.onnx.gz']) {
  const h = new RegExp(`'${n.replace(/\./g, '\\.')}'[:,] ?\\[?\\d+, '([0-9a-f]{64})'`).exec(src)[1], f = 'models/' + n, ok = u => createHash('sha256').update(u).digest('hex') === h; if (fs.existsSync(f) && ok(fs.readFileSync(f))) continue;
  const r = await fetch(at + n); if (!r.ok) throw Error(`${n}: ${r.status}`); const u = new Uint8Array(await r.arrayBuffer()); if (!ok(u)) throw Error('отпечаток не совпал: ' + n); fs.writeFileSync(f, u);
}
console.log('модели речи на месте');
