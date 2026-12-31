let name = 'rhenym';
let shut = false; // после стирания запоздалая запись не должна создать хранилище заново
let db; // одно соединение на всех: обещание, а не готовая база, иначе одновременные обращения откроют две
const open = () => { if (shut) return Promise.reject(Error('wiped')); return new Promise((ok, no) => { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = () => no(r.error); }); };
const close = () => { db?.then(d => d.close(), () => {}); db = null; };
const tx = async (mode, f) => { const mine = db ||= open(); let d; try { d = await mine; } catch (e) { if (db === mine) db = null; throw e; } return new Promise((ok, no) => { const t = d.transaction('kv', mode), r = f(t.objectStore('kv')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
export const get = k => tx('readonly', s => s.get(k));
export const put = (k, v) => tx('readwrite', s => s.put(v, k));
export const del = k => tx('readwrite', s => s.delete(k));
/** Несколько записей разом: на диск попадут либо все, либо ни одной. */
export const batch = (puts, dels = []) => tx('readwrite', s => { for (const [k, v] of puts) s.put(v, k); for (const k of dels) s.delete(k); });
// у каждой фразы кошелька своё хранилище чата
export const use = n => { shut = false; close(); name = n; };
/** one: только открытое хранилище. end: стереть все и больше ничего не создавать. Возвращает, сколько хранилищ осталось. */
export async function wipe(one, end) {
  shut = !!(one || end); close();
  const all = one ? [name] : indexedDB.databases ? (await indexedDB.databases()).map(d => d.name).filter(n => /^(rhenym|anchor)(-|$)/.test(n)) : ['rhenym'];
  await Promise.all(all.map(n => new Promise(r => { const q = indexedDB.deleteDatabase(n); q.onsuccess = q.onerror = r; if (!shut) q.onblocked = r; })));
  return left();
}
export const left = async () => { try { return (await indexedDB.databases()).filter(d => /^(rhenym|anchor)-/.test(d.name)).length; } catch { return 0; } };
