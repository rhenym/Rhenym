// Распознавание речи прямо на устройстве: TinyASR в отдельном потоке. В сеть выходим один раз, за моделью.
import WASM from './asr/tinyasr.wasm'; import FAST from './asr/tinyasr-relaxed.wasm'; // второй быстрее, но его команды знает не каждый браузер
import { sha256 } from '@noble/hashes/sha2.js';
import * as C from './crypto.js';

const AT = 'https://huggingface.co/TelegramMessenger/TinyASR/resolve/a0af25f631486ab93cc7dcc692123e968d31830d/models/';
// имя файла, размер и отпечаток: чужой или испорченный файл не примем
const PACKS = {
  'en-ru-uk.tzf.gz': [33400935, '5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53'], 'en-es-it-pt.tzf.gz': [32201841, '7f2dcfcf16abd076769291aff538afa48ae08697c1ec69b90c7b9896f28b2e20'],
  'fr-de.tzf.gz': [32274593, 'bad824503ae2250abab9004e36e863746e540209e01200a2294314e185a6b226'], 'ar.tzf.gz': [31288180, 'ab77dcb6a17fd2b4b0d0ecf1534f6b1147ab28dbabcd6e5a4c4340bdd5eeb4e3'], 'zh.tzf.gz': [37248428, '533cd1ccf30fc6f4e0308dfa81f80f0323bacc51a927c1850a24e7a8e176bb59'],
};
const VAD = ['silero_vad.onnx.gz', 1936861, '4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13'];
// язык: [как называется сам, код у модели, файл]
export const SPEECH = { ru: ['Русский', 'ru', 'en-ru-uk.tzf.gz'], uk: ['Українська', 'uk', 'en-ru-uk.tzf.gz'], en: ['English', 'en', 'en-ru-uk.tzf.gz'], es: ['Español', 'es', 'en-es-it-pt.tzf.gz'], it: ['Italiano', 'it', 'en-es-it-pt.tzf.gz'], pt: ['Português', 'pt', 'en-es-it-pt.tzf.gz'], de: ['Deutsch', 'de', 'fr-de.tzf.gz'], fr: ['Français', 'fr', 'fr-de.tzf.gz'], ar: ['العربية', 'ar', 'ar.tzf.gz'], zh: ['中文', 'zh', 'zh.tzf.gz'] };
const LONGEST = 900, SMALL = 60000; // в файле до 60 КБ опасно длинной записи не спрятать, её длину заранее не узнаём
export const canHear = () => !!(globalThis.Worker && globalThis.WebAssembly && globalThis.DecompressionStream && globalThis.OfflineAudioContext && WebAssembly.validate(C.unb64(SIMD)));
const SIMD = 'AGFzbQEAAAABBQFgAAF7AwIBAAoKAQgAQQD9D_1iCw'; // крошечная программа с командами SIMD: примет ли её браузер

/* модели лежат отдельно от переписки: они одни на всех и ничего о человеке не говорят */
const tx = async (mode, f) => { const d = await new Promise((ok, no) => { const r = indexedDB.open('speech', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); try { return await new Promise((ok, no) => { const t = d.transaction('kv', mode), r = f(t.objectStore('kv')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };
const need = lang => [[SPEECH[lang][2], ...PACKS[SPEECH[lang][2]]], VAD];
// в приложении для Android русская, английская и украинская речь вложены в APK
const inside = (() => { try { return (globalThis.RhenymAndroid?.speech?.() || '').split(' ').filter(Boolean).map(n => n.replace(/\.bin$/, '')); } catch { return []; } })();
const own = () => tx('readonly', s => s.getAllKeys()), have = async () => [...inside, ...await own().catch(() => [])];
const pull = async (n, h) => {
  if (inside.includes(n)) return new Uint8Array(await (await fetch('/speech/' + n)).arrayBuffer());
  const u = await tx('readonly', s => s.get(n)); if (!u || await print(u) !== h) { await tx('readwrite', s => s.delete(n)); throw Object.assign(Error('Модель повреждена. Скачайте её ещё раз'), { told: 1 }); } return u;
};
export const ready = async lang => { const k = await have().catch(() => []); return need(lang).every(([n]) => k.includes(n)); };
export const missing = async lang => { const k = await have().catch(() => []); return need(lang).filter(([n]) => !k.includes(n)).reduce((s, x) => s + x[1], 0); };
export const taken = async () => (await own().catch(() => [])).reduce((s, n) => s + (PACKS[n]?.[0] || VAD[1]), 0);
export const forget = async () => { rest(); await tx('readwrite', s => s.clear()); };
const print = async u => C.hex(globalThis.crypto?.subtle ? new Uint8Array(await crypto.subtle.digest('SHA-256', u)) : sha256(u));

// Качаем из потока data:, у него нет адреса страницы: в запросе не будет имени приложения
const DEN = `onmessage=async e=>{const[u,n]=e.data;try{const r=await fetch(u,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});if(!r.ok)throw 0;const o=new Uint8Array(n),s=r.body.getReader();let i=0;for(;;){const{done,value}=await s.read();if(done)break;if(i+value.length>n)throw 0;o.set(value,i);i+=value.length;postMessage(i)}if(i!==n)throw 0;postMessage(o,[o.buffer])}catch{postMessage(null)}}`;
const load = (url, size, step, sig) => new Promise((ok, no) => { const w = new Worker('data:text/javascript,' + encodeURIComponent(DEN)), end = (f, x) => { w.terminate(); f(x); }; w.onmessage = e => typeof e.data === 'number' ? step(e.data) : e.data ? end(ok, e.data) : end(no, Error('Не удалось скачать. Проверьте интернет и попробуйте ещё раз')); w.onerror = () => end(no, Error('Не удалось скачать. Проверьте интернет и попробуйте ещё раз')); sig.addEventListener('abort', () => end(no, Error('abort'))); w.postMessage([url, size]); });
/** Скачать недостающее. step(доля), sig: отмена. */
export async function fetchPack(lang, step, sig) {
  const k = await have(), l = need(lang).filter(([n]) => !k.includes(n)), all = l.reduce((s, x) => s + x[1], 0); let past = 0;
  for (const [n, size, h] of l) { const u = await load(AT + n, size, i => step((past + i) / all), sig); if (await print(u) !== h) throw Error('Скачанный файл не совпал с ожидаемым. Попробуйте позже'); await tx('readwrite', s => s.put(u, n)); past += size; }
}

function work() { // выполняется в отдельном потоке
  let x, M = 0, is = ''; const te = new TextEncoder(), td = new TextDecoder(), mem = () => new Uint8Array(x.memory.buffer), put = b => { const p = x.tinyasr_alloc(b.length); mem().set(b, p); return p; }, str = p => { const m = mem(); let e = p; while (m[e]) e++; return td.decode(m.slice(p, e)); };
  const open = async u => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  onmessage = async e => {
    const { wasm, name, asr, vad, lang, pcm } = e.data;
    try {
      if (!x) { let b = await open(wasm[0]); if (!WebAssembly.validate(b)) b = await open(wasm[1]); x = (await WebAssembly.instantiate(b, { env: { now: () => performance.now() / 1000 } })).instance.exports; } const err = x.tinyasr_alloc(512); mem()[err] = 0;
      if (asr) { if (M) x.tinyasr_free(M); M = 0; const a = await open(asr), v = await open(vad), p = put(a), q = put(v); M = x.tinyasr_load(p, a.length, q, v.length, err, 512); x.tinyasr_dealloc(p, a.length); x.tinyasr_dealloc(q, v.length); if (!M) throw Error(str(err)); }
      const code = te.encode(lang + '\0'), l = put(code), f = x.tinyasr_file_new(M, l, 4, err, 512); x.tinyasr_dealloc(l, code.length); if (!f) throw Error(str(err)); x.tinyasr_dealloc(err, 512);
      let out = ''; const drain = () => { for (let r; r = x.tinyasr_file_next(f);) for (const w of JSON.parse(str(r))) out += (w.join || !out ? '' : ' ') + w.text; }, N = 80000;
      for (let i = 0; i < pcm.length; i += N) { const c = pcm.subarray(i, i + N), p = x.tinyasr_alloc(c.length * 4); new Float32Array(x.memory.buffer, p, c.length).set(c); x.tinyasr_file_push(f, p, c.length); x.tinyasr_dealloc(p, c.length * 4); drain(); postMessage({ at: Math.min(1, (i + N) / pcm.length) }); }
      x.tinyasr_file_finish(f); drain(); x.tinyasr_file_free(f); postMessage({ out });
    } catch (er) { postMessage({ bad: String(er?.message || er) }); }
  };
}
let w, loaded = '', idle, line = Promise.resolve();
// модель занимает около ста мегабайт памяти: через минуту без дела отпускаем
function rest() { clearTimeout(idle); w?.terminate(); w = null; loaded = ''; }
async function hear(pcm, lang, step) {
  clearTimeout(idle); const [, code, name] = SPEECH[lang], msg = { lang: code, pcm }; if (loaded !== name) { const l = need(lang), fs = []; for (const [n, , h] of l) fs.push(await pull(n, h)); [msg.asr, msg.vad] = fs; }
  if (!w) { const u = URL.createObjectURL(new Blob([`(${work})()`], { type: 'text/javascript' })); w = new Worker(u); URL.revokeObjectURL(u); msg.wasm = [FAST, WASM]; }
  try { const r = await new Promise((ok, no) => { w.onmessage = e => e.data.at ? step?.(e.data.at) : e.data.bad ? no(Error(e.data.bad)) : ok(e.data.out); w.onerror = e => no(Error(e.message || 'worker')); w.postMessage(msg, [pcm.buffer, ...(msg.asr ? [msg.asr.buffer, msg.vad.buffer] : [])]); }); loaded = name; idle = setTimeout(rest, 60000); return r.trim(); }
  catch (e) { rest(); throw Error('Не удалось распознать речь'); }
}
/** Запись в любом из наших видов -> текст. length(): настоящая длина, её узнаёт проигрыватель: сжатый файл может оказаться огромным. */
export async function transcribe(u, length, lang, step) {
  const far = () => Error('Запись слишком длинная, чтобы её расшифровать');
  if (u.length > SMALL) { const sec = await length(); if (!(sec > 0)) throw Error('Не удалось открыть запись'); if (sec > LONGEST) throw far(); }
  let a; try { a = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(u.slice().buffer); } catch { throw Error('Не удалось открыть запись'); }
  if (a.duration > LONGEST + 1) throw far();
  const pcm = new Float32Array(a.length); for (let c = 0; c < a.numberOfChannels; c++) { const d = a.getChannelData(c); for (let i = 0; i < d.length; i++) pcm[i] += d[i] / a.numberOfChannels; }
  const job = line.then(() => hear(pcm, lang, step)); line = job.catch(() => {}); return job;
}
