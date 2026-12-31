// Сеть: сообщения идут через микснет Nym, каталог имён лежит на открытых реле Nostr.
import * as db from './db.js';
import { eventToCard, eventToGroup, eventOk, groupTag, dtag, KIND, sign, cardEvent, LIST, listEvent, listCard, verifyCard } from './crypto.js';

export const RELAYS = TEST ? ['ws://127.0.0.1:8791'] : ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net', 'wss://offchain.pub', 'wss://nostr.mom'];
const API = TEST ? 'http://127.0.0.1:8794/api' : 'https://validator.nymtech.net/api';

/* ---------- входные ноды ---------- */
let cache, cacheAt = 0;
async function json(path, base = API) { const c = new AbortController(), t = setTimeout(() => c.abort(), 25000); try { const r = await fetch(base + path, { signal: c.signal, credentials: 'omit', cache: 'no-store' }); if (!r.ok) throw Error(r.status); return await r.json(); } finally { clearTimeout(t); } }
async function pages(path, pick) { const all = []; for (let page = 0; page < 20; page++) { const d = pick(await json(`${path}?page=${page}&per_page=100`)); all.push(...d.data); if (!d.data.length || all.length >= d.pagination.total) break; } return all; }
export async function loadNodes() {
  if (cache && Date.now() - cacheAt < 120000) return cache;
  const [raw, fams] = await Promise.all([pages('/v2/unstable/nym-nodes/skimmed/entry-gateways', r => r.nodes), pages('/v1/node-families', r => r).catch(() => [])]);
  const famOf = new Map(); for (const f of fams) for (const m of f.members) famOf.set(m.node_id, f);
  const seen = new Set(), nodes = [];
  for (const n of raw) {
    if (!n.entry?.wss_port || !n.entry.hostname || seen.has(n.ed25519_identity_pubkey)) continue; seen.add(n.ed25519_identity_pubkey);
    const f = famOf.get(n.node_id); nodes.push({ gid: n.ed25519_identity_pubkey, host: n.entry.hostname, port: n.entry.wss_port, q: Number(n.performance) || 0, fam: f?.id, famName: f?.name });
  }
  if (!nodes.length) throw Error('empty');
  nodes.sort((a, b) => b.q - a.q || a.host.localeCompare(b.host));
  const families = fams.map(f => { const m = nodes.filter(n => n.fam === f.id); return { id: f.id, name: f.name, about: f.description, count: m.length, total: f.members.length, q: m.reduce((s, n) => s + n.q, 0) / (m.length || 1) }; }).filter(f => f.total).sort((a, b) => b.count - a.count || b.total - a.total);
  cacheAt = Date.now(); return cache = { nodes, families };
}
// имена и страны нод публикует отдельный сервис Nym; список большой, поэтому храним его сутки
const NAMES = TEST ? 'http://127.0.0.1:8794' : 'https://mainnet-node-status-api.nymtech.cc';
let region; try { region = new Intl.DisplayNames(['ru'], { type: 'region' }); } catch {}
const country = c => { try { return /^[A-Z]{2}$/.test(c) ? region?.of(c) || c : ''; } catch { return c; } };
const dress = (nodes, map) => { for (const n of nodes) { const x = map[n.gid]; if (x) { n.name = x[0]; n.land = country(x[1]); } } };
export async function loadNames(nodes) {
  const old = await db.get('names').catch(() => null); if (old) dress(nodes, old.map);
  if (old && Date.now() - old.at < 86400000) return;
  const map = {}; let seen = 0;
  for (let page = 0; page < 15; page++) {
    const d = await json(`/explorer/v3/nym-nodes?page=${page}&size=200`, NAMES);
    for (const x of d.items) { const m = x.description?.moniker; map[x.identity_key] = [typeof m === 'string' ? m.replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, 60) : '', x.geoip?.country || '']; }
    seen += d.items.length; if (!d.items.length || seen >= d.total) break;
  }
  await db.put('names', { at: Date.now(), map }); dress(nodes, map);
}
const ping = n => new Promise(r => { const t0 = performance.now(); let ws; const end = v => { clearTimeout(t); try { ws.close(); } catch {} r(v); }; const t = setTimeout(() => end(null), 5000); try { ws = new WebSocket(`${TEST ? 'ws' : 'wss'}://${n.host}:${n.port}`); } catch { return end(null); } ws.onopen = () => end(Math.round(performance.now() - t0)); ws.onerror = () => end(null); });
const take = (list, weight) => { let r = Math.random() * list.reduce((s, x) => s + weight(x), 0); for (const x of list) if ((r -= weight(x)) <= 0) return x; return list.at(-1); };
// случайный выбор с перевесом в пользу лучших: качество из сети, затем замер скорости с этого устройства
export async function pickNode(fam, avoid = [], score = () => null) {
  const { nodes } = await loadNodes();
  let pool = nodes.filter(n => (fam == null || n.fam === fam) && !avoid.includes(n.gid)); const good = pool.filter(n => n.q >= 0.9); if (good.length) pool = good;
  if (!pool.length) pool = nodes.filter(n => fam == null || n.fam === fam); if (!pool.length) throw Error('В этом семействе нет доступных входных нод');
  const own = n => { const s = score(n.gid); return s == null ? 1 : (s / 55) ** 3; }, some = []; while (some.length < 8 && some.length < pool.length) { const x = take(pool.filter(n => !some.includes(n)), n => (n.q + 0.01) ** 4 * own(n) + 1e-6); some.push(x); }
  const timed = (await Promise.all(some.map(async n => ({ ...n, ms: await ping(n) })))).filter(n => n.ms != null).sort((a, b) => a.ms - b.ms);
  if (!timed.length) throw Error('Ни одна из проверенных нод не ответила');
  return take(timed.slice(0, 3), n => own(n) / (n.ms + 20) + 1e-9);
}

// SDK не закрывает свой фоновый поток, поэтому запоминаем его и останавливаем сами: иначе память утекает при каждом переподключении
async function newClient(id) {
  if (TEST) return { nym: window.__testNym(id) };
  const { createNymMixnetClient } = await import('@nymproject/sdk-full-fat'), W = self.Worker; let worker;
  self.Worker = class extends W { constructor(...a) { super(...a); worker = this; } };
  try { const p = createNymMixnetClient({ autoConvertStringMimeTypes: [] }); return { nym: await p, worker }; } finally { self.Worker = W; }
}
const endClient = async c => { if (!c) return; await Promise.race([Promise.resolve().then(() => c.nym.client.stop()).catch(() => {}), new Promise(r => setTimeout(r, 2000))]); c.worker?.terminate(); };


// в фоне без постоянного потока пустых пакетов: меньше трафика и расход батареи, слабее маскировка времени
const ECO = { traffic: { disableMainPoissonPacketDistribution: true }, coverTraffic: { loopCoverTrafficAverageDelayMs: 5000 }, topology: { topologyRefreshRateMs: 900000 } };
export class Mixnet {
  // route(prevFailed) -> { cid, gid } : каким клиентом и к какой ноде подключаться
  constructor(id, route, onData, onState) { Object.assign(this, { id, route, onData, onState, gen: 0, wait: 3000, fails: 0 }); }
  async start() {
    const g = ++this.gen; clearTimeout(this.timer); this.address = null; this.onState('connecting');
    let late;
    try {
      const { cid, gid } = await this.route(this.fails);
      await this.kill(); const made = await newClient(this.id), nym = made.nym;
      if (g !== this.gen) { endClient(made); return; }
      this.made = made; this.nym = nym;
      nym.events.subscribeToRawMessageReceivedEvent(e => { if (g === this.gen) this.onData(Uint8Array.from(e.args.payload)); });
      const up = new Promise(r => nym.events.subscribeToConnected(async e => r(e.args.address || await nym.client.selfAddress())));
      const fail = new Promise((_, r) => { const n = this.fails ? 75 : 35; late = setTimeout(() => r(Error(`Нода не ответила за ${n} секунд`)), n * 1000); });
      const started = Promise.resolve(nym.client.start({ clientId: cid, nymApiUrl: API, forceTls: true, storagePassphrase: this.id.nymPass, ...(gid && { preferredGateway: gid }), ...(this.eco && { clientOverride: ECO }) }));
      const addr = await Promise.race([started.then(() => up), fail]);
      if (g !== this.gen) return;
      if (gid && addr.split('@')[1] !== gid) { this.mismatch = true; throw Error('Сеть подключила другую ноду, пробуем ещё раз'); }
      this.address = addr; this.wait = 3000; this.fails = 0; await this.onState('online', addr);
    } catch (e) {
      if (g !== this.gen) return;
      this.fails++; this.onState('offline', String(e?.message || e));
      this.timer = setTimeout(() => this.start(), this.wait); this.wait = Math.min(this.wait * 2, 60000);
    } finally { clearTimeout(late); }
  }
  setEco(on) { if (!!this.eco === on) return; this.eco = on; this.start(); }
  async kill() { const m = this.made; this.made = this.nym = null; this.cut?.(); await endClient(m); }
  async stop() { this.gen++; clearTimeout(this.timer); this.address = null; await this.kill(); }
  // Вызов SDK, прерванный остановкой фонового потока, не завершается никогда. Ждать его вечно нельзя: встанет вся очередь.
  async send(to, bytes) {
    if (!this.address) throw Error('offline'); const g = this.gen; let t;
    this.dead ||= new Promise((_, no) => { this.cut = () => { this.cut = this.dead = null; no(Error('offline')); }; }); this.dead.catch(() => {});
    try { await Promise.race([this.nym.client.rawSend({ payload: bytes, recipient: to, replySurbs: 0 }), this.dead, new Promise((_, no) => { t = setTimeout(() => no(Error('stuck')), TEST ? 2000 : 25000); })]); }
    catch (e) { if (e.message === 'stuck' && g === this.gen) this.start(); throw e; } finally { clearTimeout(t); }
  }
}

// Браузер сам сообщает серверу адрес страницы, и по нему видно, что человек пользуется Rhenym. У потока из data: своего адреса нет, реле получает «null».
const DEN = 'const S={};onmessage=e=>{const{i,u,d,x}=e.data;if(x){if(S[i])S[i].close();delete S[i];return}if(d){if(S[i])S[i].send(d);return}const p=(k,v)=>postMessage({i,k,v});let w;try{w=S[i]=new WebSocket(u)}catch(e){return p("onerror")}w.onopen=()=>p("onopen");w.onmessage=m=>p("onmessage",m.data);w.onerror=w.onclose=()=>{delete S[i];p("onclose")}}';
let den, socks = new Map(), last = 0;
/** То же, что WebSocket, но без адреса страницы. Если поток не запустился, соединяемся обычным способом: иначе каталог не работал бы вовсе. */
function quiet(url) {
  if (den === undefined) try { den = new Worker('data:text/javascript,' + encodeURIComponent(DEN)); den.onmessage = e => { const { i, k, v } = e.data; socks.get(i)?.[k]?.({ data: v }); }; den.onerror = () => { den = null; for (const s of [...socks.values()]) s.onerror?.({}); socks.clear(); }; } catch { den = null; }
  if (!den) return new WebSocket(url); const i = ++last, s = { send: d => den?.postMessage({ i, d }), close: () => { if (socks.delete(i)) den?.postMessage({ i, x: 1 }); } }; socks.set(i, s); den.postMessage({ i, u: url }); return s;
}
function relay(url, first, onMsg, ms = 8000) {
  return new Promise(done => {
    let ws; const end = v => { clearTimeout(t); try { ws.close(); } catch {} done(v); };
    const t = setTimeout(() => end(false), ms);
    try { ws = quiet(url); } catch { return end(false); }
    ws.onopen = () => ws.send(JSON.stringify(first));
    ws.onerror = () => end(false); ws.onclose = () => end(false);
    ws.onmessage = m => { try { const r = onMsg(JSON.parse(m.data)); if (r !== undefined) end(r); } catch {} };
  });
}
/** Серверы, которые запись не приняли. */
const refused = async (e, urls = RELAYS) => { const ok = await Promise.all(urls.map(u => relay(u, ['EVENT', e], m => m[0] === 'OK' && m[1] === e.id ? !!m[2] : undefined))); return urls.filter((_, i) => !ok[i]); };
export const publish = async e => RELAYS.length - (await refused(e)).length;
const mix = l => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** one: спросить только одно случайное реле, чтобы не показывать всем пяти, кого мы ищем. */
async function query(filter, read = eventToCard, one = false) {
  const got = [], ask = u => { let n = 0; return relay(u, ['REQ', 'q', filter], m => { if (m[0] === 'EVENT') { if (n++ < 200) got.push(m[2]); } else if (m[0] === 'EOSE' || m[0] === 'CLOSED') return m[0] === 'EOSE'; }); };
  let ok = false; if (one) { for (const u of mix(RELAYS)) if (ok = await ask(u)) break; } else ok = (await Promise.all(RELAYS.map(ask))).some(Boolean);
  if (!ok) throw Error('Каталог имён не отвечает. Проверьте интернет.');
  // сначала подпись, потом свежесть: запись без подписи не должна вытеснить настоящую. От каждого ключа берём самую свежую; пустая значит «скрыт»
  const last = new Map(), seen = new Set(), end = Date.now() + 40000; let n = 0;
  for (const e of got) {
    const d = e?.tags?.[0]?.[1]; if (seen.has(e?.sig) || !filter.kinds.includes(e?.kind) || (filter['#d'] && !filter['#d'].includes(d)) || (filter.authors && !filter.authors.includes(e.pubkey)) || !eventOk(e)) continue; seen.add(e.sig); if (++n % 20 === 0) await new Promise(r => setTimeout(r));
    const k = e.pubkey + d, o = last.get(k); if (!o || e.created_at > o.created_at) last.set(k, e);
  }
  // чужих записей с этим именем может быть сколько угодно: считаем только те, где имя сошлось с ключом
  const cards = []; for (const e of mix(last.values())) { if (cards.length >= 20 || Date.now() > end) break; if (!e.content) continue; try { cards.push(await read(e)); } catch {} }
  return cards;
}
export const findName = async name => (await query({ kinds: [KIND], '#d': [dtag(name)], limit: 200 })).filter(c => c.name === name);
export const findGroup = async name => { const l = (await query({ kinds: [KIND], '#d': [groupTag(name)], limit: 200 }, eventToGroup)).filter(g => g.name === name).sort((a, b) => b.rank[0] - a.rank[0] || b.rank[1] - a.rank[1]), own = new Map(); for (const g of l) if (!own.has(g.id)) own.set(g.id, g); return [...own.values()].filter(g => !g.off); };
export const findMine = async (pub, one) => (await query({ kinds: [KIND], authors: [pub], limit: 20 }, eventToCard, one)).filter(c => c.pub === pub).sort((a, b) => b.at - a.at)[0];
/** Весь общий список с одного случайного реле. Сколько страниц скачали, не зависит от того, кого ищем. */
let book, bookAt = 0, booking;
async function roster(ttl = 60000) {
  if (book && Date.now() - bookAt < (TEST ? 500 : ttl)) return book;
  return booking ||= (async () => {
    for (const u of mix(RELAYS)) {
      const all = new Map(); let until, done = false;
      for (let page = 0; page < 8; page++) {
        let n = 0, low = Infinity, fresh = 0; const ok = await relay(u, ['REQ', 'q', { kinds: [KIND], '#d': [LIST], limit: 500, ...(until && { until }) }], m => {
          if (m[0] === 'EVENT') { const e = m[2]; if (n++ > 600 || e?.kind !== KIND || !Number.isInteger(e.created_at) || typeof e.content !== 'string' || e.content.length > 3000 || !/^[0-9a-f]{64}$/.test(e.pubkey)) return; low = Math.min(low, e.created_at); if (!all.has(e.id)) { all.set(e.id, e); fresh++; } }
          else if (m[0] === 'EOSE' || m[0] === 'CLOSED') return m[0] === 'EOSE'; }, 20000);
        if (!ok) break; done = true; if (!n || low === Infinity || (!fresh && low === until - 1)) break; until = fresh ? low : low - 1;
      }
      if (done) { book = [...all.values()]; bookAt = Date.now(); return book; }
    }
    throw Error('Каталог имён не отвечает. Проверьте интернет.');
  })().finally(() => { booking = null; });
}
const newest = async (l, fit) => { for (const e of l.filter(e => e.content).sort((a, b) => b.created_at - a.created_at)) try { const c = listCard(e); if (fit(c) && eventOk(e)) return await verifyCard(c); } catch {} };
export const findListed = async (pub, ttl) => { const l = (await roster(ttl)).filter(e => e.pubkey === pub), c = await newest(l, () => true); return c && !l.some(e => !e.content && e.created_at > c.at && eventOk(e)) ? c : undefined; };
export const findNamed = async name => { const c = await newest(await roster(), c => c.name === name); return c && await findListed(c.pub); };
/** Кроме записи под именем, кладём карточку в общий список. */
export const publishCard = async (c, id) => { const n = await Promise.all([publish(cardEvent(c)), publish(listEvent(id, c, c.at))]); return Math.min(...n); };
export const hideCard = async (id, name, at, urls) => [...new Set((await Promise.all([refused(sign(id, name, '', at), urls), refused(listEvent(id, null, at), urls)])).flat())];
