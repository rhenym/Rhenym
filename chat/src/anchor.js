// Опорный участник для сервера: то же ядро чата без экрана. Управляет им server/anchor.py.
import * as C from './crypto.js';
import * as db from './db.js';
import { Core } from './core.js';
import { findGroup, findMine } from './net.js';
import { setLang } from './i18n.js';

const DAYS = 30 * 86400000, KEEP = 3000, DISK = 1500e6; let core, trust = [], wish = {}, busy = false, note = '';
const nameOk = n => { n = C.cleanName(String(n)); if (!C.NAME_RE.test(n)) throw Error('Имя выглядит так: babab-babab-11'); return n; };
const find = n => core.groups.find(g => g.gname === n || g.id === n);

/** Свой ли это. Имя уже сверено с ключом; при первом приглашении запоминаем и сам ключ, дальше под этим именем верим только ему. */
function mine(p, pin) { const n = core.nameOf(p), P = core.me.pins ||= {}; if (!trust.includes(n) || !core.proven(p) || (P[n] && P[n] !== p)) return false; if (pin && !P[n]) { P[n] = p; core.saveMe(); } return true; }
/** Раз в несколько секунд: принять приглашения от своих, стать опорным, убрать старое. */
async function care() {
  if (busy || !core) return; busy = true;
  try {
    for (const g of core.groups) {
      if (g.state === 'req') { if (mine(g.by || g.owner, true)) await core.accept(g.id); else if (Date.now() - (g.added || 0) > 86400000) await core.remove(g.id); continue; }
      const w = g.mesh && g.state === 'ok' && core.web(g.id); if (w && w.kid && w.has(core.id.pub) && (!w.anchor || w.val('h:' + core.id.pub)?.on !== 1)) await core.setAnchor(g, true);
    }
    // открытые группы: просим впустить, пока не впустят
    for (const [n, at] of Object.entries(wish)) { const g = find(n); if (g?.state === 'ok') { delete wish[n]; continue; } if (core.state !== 'online' || Date.now() < at) continue; wish[n] = Date.now() + (TEST ? 10000 : 600000); const l = await findGroup(n).catch(() => []); if (l.length === 1) { note = ''; await core.join(l[0]); } else note = 'Группа ' + n + ' в каталоге не найдена'; }
    for (const k of core.contacts) if (k.state === 'req') await core.remove(k.card.pub); // это не человек, личные сообщения ему ни к чему
    for (const [p, ms] of Object.entries(core.chats)) { const old = ms.filter((m, i) => m.ts < Date.now() - DAYS || i < ms.length - KEEP); if (!old.length) continue; for (const m of old) if (m.img || m.file) await core.wipe(m); core.chats[p] = ms.filter(m => !old.includes(m)); await core.saveChat(p); }
    // общий предел на диск: сначала уходят самые старые фото и файлы
    const big = Object.entries(core.chats).flatMap(([p, ms]) => ms.filter(m => (m.file || m.img) && !m.lost).map(m => [p, m, m.file?.size || m.im?.s || 300000])); let sum = big.reduce((n, x) => n + x[2], 0);
    if (sum > DISK) for (const [p, m, n] of big.sort((a, b) => a[1].ts - b[1].ts)) { if (sum <= DISK * .9) break; await core.wipe(m); if (m.file) delete m.file.ok; else if (m.im) delete m.im.ok; m.lost = 1; await core.saveChat(p, m); sum -= n; }
    for (const g of core.groups) g.unread = 0;
  } catch (e) { note = String(e?.message || e); } finally { busy = false; }
}
window.anchor = {
  phrase: () => C.newPhrase(),
  async start(phrase, names, o = {}) {
    if (core) return true; setLang('ru'); trust = names || []; C.checkPhrase(phrase); const id = C.identity(phrase); db.use('anchor-' + id.pub.slice(0, 16)); const old = await findMine(id.pub).catch(() => null);
    core = new Core(phrase, () => {}); core.trusted = p => mine(p); core.auto = true; await core.load({ name: await C.nameOf(id.pub, 0), variant: 0, nick: 'Опорный сервер', findable: true, lastAt: old?.at || 0 }); core.start(!o.full); setInterval(care, TEST ? 1000 : 15000); return true;
  },
  trust(names) { trust = names.map(nameOk); for (const n in core?.me.pins || {}) if (!trust.includes(n)) delete core.me.pins[n]; care(); return trust; },
  join(n) { n = nameOk(n); if (find(n)?.state === 'ok') return 'Уже в этой группе'; wish[n] = 0; setTimeout(care, 100); return 'Просьба отправлена'; },
  async leave(n) { const g = find(n) || find(nameOk(n)); delete wish[n]; if (!g) throw Error('Такой группы здесь нет'); await core.remove(g.id); return 'Вышли из группы'; },
  status() {
    if (!core) return { state: 'starting' }; const s = { name: core.me.name, state: core.state, health: core.health || '', node: core.me.node.name || core.me.node.host || '', wish: Object.keys(wish), trust, note, heap: performance.memory?.usedJSHeapSize || 0, groups: [] };
    for (const g of core.groups) { const w = g.mesh && core.web(g.id); s.groups.push({ title: g.name, name: g.gname || g.id, state: g.state, members: Math.max(g.members.length, g.count || 0), mesh: !!w, by: g.state === 'req' ? core.nameOf(g.by || g.owner) : '', ...(w && { near: w.nb.size, anchor: w.anchor, events: w.log.size }) }); } return s;
  },
  async stop() { await core?.stop(); return true; },
};
