// Хранение переписки: страницами по 200 сообщений. Новое сообщение меняет одну страницу, а не всю историю.
import * as C from './crypto.js';
import * as db from './db.js';

const PAGE = 200, SEEN = 250, RING = 20;
// отпечаток страницы: нужен только чтобы не писать то, что не изменилось
const mark = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return s.length + '.' + (a >>> 0) + '.' + (b >>> 0); };

export const store = {
  /** Общая запись: пока предыдущая идёт, все новые просьбы ждут одной следующей. Она возьмёт самое свежее состояние. */
  commit(key, run) {
    const q = (this.line ||= {})[key] ||= {};
    return q.next ||= (q.busy || Promise.resolve()).then(() => { q.next = null; const job = run(); q.busy = job.catch(() => {}); return job; });
  },
  // состав большой группы хранится вместе с её сеткой, номера виденных писем — отдельно
  saveMe() { return this.commit('meta', () => db.put('meta', C.box(this.id.store, { ...this.me, seen: undefined, ...(this.groups.some(g => g.mesh) && { groups: Object.fromEntries(Object.entries(this.me.groups).map(([k, g]) => [k, g.mesh ? { ...g, members: [] } : g])) }) }))); },

  /** ms: какие сообщения изменились или добавились. Если не указать, проверим все страницы. */
  saveChat(p, ...ms) {
    const w = (this.dirty ||= {})[p] ||= { all: false, ms: new Set() }; if (ms.length) for (const m of ms) w.ms.add(m); else w.all = true;
    return this.commit('c' + p, async () => { const { all, ms } = w; w.all = false; w.ms = new Set(); try { await this.writeChat(p, all, ms); } catch (e) { w.all = true; throw e; } });
  },
  async writeChat(p, all, hint) {
    const ms = this.chats[p]; if (!ms) return; const S = (this.disk ||= {})[p] ||= { n: 0, len: -1, h: [] }, key = 'c' + C.label(this.id, p), n = Math.max(1, Math.ceil(ms.length / PAGE)), at = new Set();
    if (!S.n) all = true; if (!all) { let low = n; for (const m of hint) { const i = ms.lastIndexOf(m); if (i < 0) { all = true; break; } const k = Math.floor(i / PAGE); at.add(k); low = Math.min(low, k); } if (S.len !== ms.length) for (let i = low; i < n; i++) at.add(i); }
    const puts = [], fresh = []; for (let i = 0; i < n; i++) { const first = i === 0 && S.n !== n; if (!all && !at.has(i) && !first) continue; const s = JSON.stringify(ms.slice(i * PAGE, (i + 1) * PAGE)), h = mark(s); if (S.h[i] === h && !first) continue; puts.push([i ? key + '.' + i : key, C.boxText(this.id.store, i ? s : `{"n":${n},"m":${s}}`)]); fresh.push([i, h]); }
    const dels = []; for (let i = n; i < S.n; i++) dels.push(key + '.' + i); const len = ms.length; if (puts.length || dels.length) await db.batch(puts, dels); for (const [i, h] of fresh) S.h[i] = h; S.h.length = n; S.n = n; S.len = len;
  },
  async loadChat(p) {
    const key = 'c' + C.label(this.id, p), b = await db.get(key); if (!b) return []; const t = C.unboxText(this.id.store, b), x = JSON.parse(t); if (Array.isArray(x)) return x; // так хранили до 0.26
    const rest = await Promise.all(Array.from({ length: x.n - 1 }, (_, i) => db.get(key + '.' + (i + 1)))); const more = rest.map(b => b ? C.unboxText(this.id.store, b) : '[]'), all = x.m.concat(...more.map(s => JSON.parse(s)));
    (this.disk ||= {})[p] = { n: x.n, len: all.length, h: [mark(t.slice(t.indexOf('"m":') + 4, -1)), ...more.map(mark)] }; return all;
  },
  async dropChat(p) { const q = this.line?.['c' + p], S = this.disk?.[p], key = 'c' + C.label(this.id, p); delete this.chats[p]; await q?.next?.catch(() => {}); await q?.busy; await db.batch([], [key, ...Array.from({ length: S?.n || 0 }, (_, i) => key + '.' + i)]); delete this.disk?.[p]; delete this.dirty?.[p]; delete this.line?.['c' + p]; },

  /* ---------- номера полученных писем: по ним узнаём присланное повторно ---------- */
  seenKey(i) { return 'z' + C.label(this.id, 'seen' + i % RING); },
  async loadSeen() {
    const pages = (await Promise.all(Array.from({ length: RING }, (_, i) => db.get(this.seenKey(i))))).filter(Boolean).map(b => C.unbox(this.id.store, b)).sort((a, b) => a.b - b.b); this.ids = new Set(pages.flatMap(x => x.l)); this.page = pages.at(-1) || { b: 0, l: [] };
    const old = this.me.seen || []; delete this.me.seen; if (old.length) { const puts = []; for (let i = 0; i < old.length; i += SEEN) { const x = { b: this.page.b + 1, l: old.slice(i, i + SEEN) }; this.page = x; puts.push([this.seenKey(x.b), C.box(this.id.store, x)]); for (const y of x.l) this.ids.add(y); } await db.batch(puts); }
    for (const [p, ms] of Object.entries(this.chats)) for (const m of ms) this.ids.add(this.tag(this.author(p, m), m.id));
  },
  unsee(id) { this.ids.delete(id); this.page.l = this.page.l.filter(x => x !== id); },
  /** Забыть номера всех писем одного человека. */
  async forget(pub) {
    const at = pub.slice(0, 16) + ':', cut = l => l.filter(x => !x.startsWith(at)); for (const x of [...this.ids]) if (x.startsWith(at)) this.ids.delete(x);
    for (let i = 0; i < RING; i++) { if (i === this.page.b % RING) { this.page.l = cut(this.page.l); const x = this.page; await this.commit('seen' + x.b, () => db.put(this.seenKey(x.b), C.box(this.id.store, x))); continue; } const b = await db.get(this.seenKey(i)); if (!b) continue; const x = C.unbox(this.id.store, b), l = cut(x.l); if (l.length !== x.l.length) await db.put(this.seenKey(i), C.box(this.id.store, { ...x, l })); }
  },
  markSeen(id) { this.ids.add(id); if (this.page.l.length >= SEEN) this.page = { b: this.page.b + 1, l: [] }; this.page.l.push(id); const x = this.page; return this.commit('seen' + x.b, () => db.put(this.seenKey(x.b), C.box(this.id.store, x))); },
};
