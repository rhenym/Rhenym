// Большие группы: связывает сетку (mesh.js) с ядром чата: ключи, хранение, приглашения, показ сообщений.
import * as C from './crypto.js';
import * as db from './db.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { schnorr } from '@noble/curves/secp256k1.js';
import { Mesh, cleanInfo } from './mesh.js';
import { imgFits } from './core.js';
import { loc } from './i18n.js';
import { findListed, publish } from './net.js';

export const MAX_MESH = 1000, meshAt = () => (TEST && globalThis.__meshAt) || 50, FILE_MESH = 1000000;
const PART = 48000, GID = /^[0-9a-f]{32}$/, nap = () => new Promise(r => setTimeout(r)), H = u => C.hex(sha256(u));
const banText = till => till > 0 ? `Вас заблокировали в этой группе до ${new Date(till).toLocaleString(loc(), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}` : 'Вас заблокировали в этой группе';
const pack = c => C.b64(C.packCard(c)), cardOf = c => ({ st: 1, name: c.name, nick: c.nick });

export const big = {
  web(id) { return this.webs?.[id]; },
  boss(g, p = this.id.pub) { return g.mesh ? !!this.web(g.id)?.admin(p) : g.owner === p; },
  // сначала имя из открытой группы; группам, куда мы ещё не вступили, не верим: их состав пишет незнакомый человек
  meshName(p) { const W = this.webs || {}, at = this.me.groups[this.open]?.state === 'req' ? this.open : null; for (const id of new Set([this.open, ...Object.keys(W)])) { const n = W[id] && (id === at || this.me.groups[id]?.state !== 'req') && W[id].name(p); if (n) return n; } return null; },
  meshKey(g, id = '') { return (id ? 'e' : 'r') + C.label(this.id, g + id); },
  meshEnv(g) {
    const id = g.id;
    return { beat: TEST ? 15000 : 0, me: this.id.pub, now: () => Date.now(), rnd: Math.random, hash: s => H(C.te.encode(s)), sign: h => C.hex(schnorr.sign(C.unhex(h), this.id.sk)), verify: (p, h, s) => { try { return schnorr.verify(C.unhex(s), C.unhex(h), C.unhex(p)); } catch { return false; } },
      seal: (k, o) => C.b64(C.box(C.unhex(k), o)), open: (k, s) => C.unbox(C.unhex(k), C.unb64(s)), newKey: () => C.hex(C.rnd(32)), pause: nap, b64: C.b64, unb64: C.unb64,
      send: (p, m) => this.state === 'online' ? this.push(p, m) : Promise.reject(Error('offline')), card: p => { const c = this.card(p); return c ? pack(c) : null; },
      old: p => (this.me.vers[p] || 0) < 18,
      // карточку участника передал кто-то третий: имя сверяем с ключом, как у любого нового человека
      learn: async (s, mine) => { try { const c = C.unpackCard(C.unb64(s)); if (c.pub === this.id.pub || !mine(c.pub)) return null; const k = this.card(c.pub); if (k && k.at >= c.at) return c.pub; if (k && k.name === c.name && k.variant === c.variant) C.verifySig(c); else { const t = Date.now(), L = this.learns = (this.learns || []).filter(x => t - x < 60000); if (L.length >= 60) return null; L.push(t); await C.verifyCard(c); } if (k) await this.setCard(c); else this.me.people[c.pub] = c; return c.pub; } catch { return null; } },
      // hand: человек сам попросил; иначе спрашиваем только знакомых по группам, каталогу о составе группы не сообщаем
      seek: async (p, hand) => { if (!hand) { const T_ = this.asked ||= {}; if (Date.now() - (T_[p] || 0) >= (TEST ? 1000 : 60000)) { T_[p] = Date.now(); await this.askAround(p); } if (!this.auto) return false; } const c = await findListed(p, this.auto ? 600000 : 60000); if (!c) return false; if (!this.card(p)) this.me.people[p] = c; else if (c.at > this.card(p).at) await this.setCard(c); return true; },
      later: (ms, f) => setTimeout(() => { if (this.webs?.[id] && this.state === 'online') f(); }, ms), event: (e, b, from) => this.meshEvent(this.me.groups[id], e, b, from), state: (o, was) => this.meshState(this.me.groups[id], o, was), save: () => this.meshSave(id),
      sent: i => { const m = this.chats[id]?.find(m => m.id === i); if (m && m.st !== 2) { m.st = 2; this.saveChat(id, m); this.changed(); } },
      getEv: async i => { const b = await db.get(this.meshKey(id, i)); return b && C.unbox(this.id.store, b); }, putEv: e => db.put(this.meshKey(id, e.i), C.box(this.id.store, e)), delEv: i => db.del(this.meshKey(id, i)),
      blob: async i => { const m = this.chats[id]?.find(m => m.id === i); if (!m || !(m.img || m.file?.ok)) return null; const b = await this.image(m); return b ? C.unb64(b) : null; },
      parts: i => { const m = this.chats[id]?.find(m => m.id === i); return m?.lost ? 0 : m?.file ? m.file.n : m?.im ? Math.ceil(m.im.s / PART) : 0; },
      gotBlob: async (i, u, last) => {
        const m = this.chats[id]?.find(m => m.id === i), want = m?.file ? m.file.h : m?.im?.h; if (!want || H(u) !== want || (m.im && !imgFits(u))) { if (m?.file && last) m.file.bad = 1; return false; }
        await db.put(this.picKey(m), C.box(this.id.store, C.b64(u))); if (m.file) { m.file.ok = 1; delete m.file.bad; } else m.im.ok = 1; await this.saveChat(id, m); return true;
      } };
  },
  // состав хранится отдельно от журнала: он большой, а меняется редко
  async meshLoad(g) { const [b, o] = await Promise.all([db.get(this.meshKey(g.id)), db.get(this.meshKey(g.id) + '.o')]), s = b ? C.unbox(this.id.store, b) : {}; if (o) s.ops = C.unbox(this.id.store, o); const w = (this.webs ||= {})[g.id] = new Mesh(this.meshEnv(g), { id: g.id, owner: g.owner }, s); w.opsNew = !o; g.members = this.webs[g.id].members; },
  meshSave(id, nowait) { const w = this.webs?.[id], T = this.saves ||= {}; if (!w) return; const run = async () => { delete T[id]; if (this.webs?.[id] === w) { await this.commit('r' + id, async () => { const ops = w.opsNew, k = this.meshKey(id); w.opsNew = false; try { await db.batch([[k, C.box(this.id.store, w.rest())], ...(ops ? [[k + '.o', C.box(this.id.store, [...w.ops.values()])]] : [])]); } catch (e) { w.opsNew = true; throw e; } }); await this.saveMe(); } }; if (nowait) { clearTimeout(T[id]); return run(); } T[id] ||= setTimeout(run, 1500); },
  async meshStop() { for (const id of Object.keys(this.saves || {})) await this.meshSave(id, true); },
  async meshTick() {
    if (this.ticking || this.state !== 'online') return; this.ticking = true;
    try {
      for (const g of this.groups) {
        if (!g.mesh) { if (g.owner === this.id.pub && g.state === 'ok' && g.members.length > meshAt()) await this.toMesh(g); continue; } const w = this.web(g.id); if (!w) continue;
        if (g.state === 'ok') { if (w.up !== this.net.gen) { w.up = this.net.gen; w.wake(); } await w.tick(); await this.consent(g, w); await this.meshDue(g.id); }
        else if (g.state === 'closed' && g.till && Date.now() > g.till + 2000 && !g.back) { g.back = 1; await this.askIn(g.id, [g.owner, ...w.admins]); }
      }
      if (Date.now() > (this.sweepAt || 0)) { this.sweepAt = Date.now() + 3600000; await this.sweep(); }
    } catch {} finally { this.ticking = false; }
  },
  // карточки бывших соседей не копим
  async sweep() { const keep = new Set(this.groups.flatMap(g => g.mesh ? [g.owner, ...this.web(g.id)?.admins || [], ...this.web(g.id)?.pool || [], ...this.web(g.id)?.nb.keys() || []] : g.members)); for (const p of Object.values(this.me.joins).flat()) keep.add(p); let n = 0; for (const p in this.me.people) if (!keep.has(p) && !this.me.outbox.some(o => o.to === p)) { delete this.me.people[p]; n++; } if (n) await this.saveMe(); },

  /* ---------- переход и приглашения ---------- */
  /** Администратора открытой группы публикуем в каталоге рядом с ней, только если он сам есть в поиске. Согласие он ставит в свою запись. */
  async consent(g, w) { const me = this.id.pub, v = w.val('h:' + me), yes = !!this.me.findable && g.owner !== me && w.admin(me); if (yes !== (v?.pb === 1)) await this.meshApplyOwn(g, [['h:' + me, { on: w.anchor ? 1 : 0, ...(yes && { pb: 1 }) }]]); },
  /** Ключ записи в каталоге знал бывший администратор: выпускаем новый и раздаём оставшимся. */
  async rekey(g) {
    if (!g.key || g.owner !== this.id.pub) return; const w = this.web(g.id), was = { ...g };
    if (g.gs) { g.key = C.hex(C.rnd(32)); g.ka = C.signGroupKey(this.id, g, Math.max(Date.now(), (g.ka?.at || 0) + 1)); }
    else { // имя старой группы вычислено из этого ключа, поэтому сменить придётся и его
      Object.assign(g, await C.newGroupKey(this.id.pub)); delete g.ka; this.keyed(g); if (was.open && this.me.card) publish(C.groupEvent(was, { off: 1, owner: this.me.card }, Math.max(Math.floor(Date.now() / 1000), (was.at || 0) + 1))).catch(() => {});
      await w.set([['i', this.infoOf(g)]]); if (g.open) this.note(g.id, `Имя группы для поиска сменилось: ${g.gname}`);
    }
    g.said = g.open ? 0 : 1; for (const p of w.admins) if (p !== this.id.pub && this.card(p)) this.post(p, { t: 'mk', g: g.id, key: g.key, ...(g.gs && { ka: g.ka }) }, 'mk' + g.id, 40); await this.saveChat(g.id); await this.saveMe();
  },
  infoOf(g) { return { name: g.name, slow: g.slow || 0, op: g.open ? 1 : 0, ...(g.gname && { nm: g.gname }), ...(g.gs && { gs: g.gs }) }; },
  /** Кому рано переходить на сетку: мы ещё не видели от них новой версии. Спрашиваем заодно: ответ на любое сообщение приносит версию. */
  meshOld(g) {
    const old = g.members.filter(p => p !== this.id.pub && (this.me.vers[p] || 0) < 17), asked = this.askedVer ||= {};
    if (old.length && !g.mesh && g.owner === this.id.pub && Date.now() - (asked[g.id] || 0) > 600000) { asked[g.id] = Date.now(); for (const p of old) if (this.card(p)) this.post(p, this.groupMsg(g), 'g' + g.id, 40); this.saveMe().then(() => this.flush()); } return old;
  },
  /** Переход по желанию создателя, не дожидаясь пятидесяти человек. */
  async meshNow(id) { const g = this.me.groups[id]; if (!g || g.mesh || g.owner !== this.id.pub || g.state !== 'ok') return; if (g.members.length < 3) throw Error('Для сетки нужно хотя бы 3 участника'); if (this.meshOld(g).length) throw Error('Сначала все участники должны обновить Rhenym'); await this.toMesh(g); this.announce(); },
  async toMesh(g) {
    if (g.mesh || g.owner !== this.id.pub || !this.me.card) return; const all = g.members.filter(p => p !== this.id.pub && this.card(p)), w = new Mesh(this.meshEnv(g), { id: g.id, owner: g.owner }, { since: Date.now() - 1000, pool: all }); (this.webs ||= {})[g.id] = w; g.mesh = 1;
    const b = g.face && await db.get('a' + C.label(this.id, g.id)), bans = Object.entries(g.bans || {}).filter(([p]) => !all.includes(p));
    await w.set([w.newKeyOp(), ['i', this.infoOf(g)], ['n:' + this.id.pub, { name: this.me.name, nick: this.me.nick || '' }], ...(b ? [['f', { img: C.unbox(this.id.store, b) }]] : []), ...all.map(p => ['m:' + p, cardOf(this.card(p))]), ...bans.map(([p, x]) => ['m:' + p, { st: 0, name: this.card(p)?.name || '', nick: this.card(p)?.nick || '', ban: x.till, ...(x.back && { back: 1 }) }]), ...bans.map(([p, x]) => ['b:' + p, { till: x.till, ...(x.back && { back: 1 }) }])]);
    g.members = w.members; g.rev++; g.said = 0; delete g.bans; this.note(g.id, 'Группа перешла на сетку: сообщения теперь передают друг другу телефоны участников');
    for (const p of all) { this.welcome(g, p); if ((this.me.vers[p] || 0) < 17) this.post(p, { t: 'msg', g: g.id, ts: Date.now(), old: 1, body: 'Группа стала большой и перешла на сетку. Чтобы читать и писать в ней дальше, обновите Rhenym.' }, 'old' + g.id, 20); }
    await this.meshSave(g.id, true); await this.saveChat(g.id); this.changed(); this.flush();
  },
  /** Приглашение в сетку: ключ, основные записи и адреса нескольких соседей. Остальной состав человек доберёт у них сам. */
  welcome(g, p) {
    const w = this.web(g.id), kid = w.kid, own = this.card(g.owner) || (g.owner === this.id.pub && this.me.card); if (!own || !this.me.card || !kid) return false; const near = [...w.nb.keys(), ...w.pool].filter(q => q !== p && this.card(q)), some = [...new Set([...w.anchors.filter(q => q !== p && this.card(q)).sort((a, b) => w.admin(b) - w.admin(a)).slice(0, 2), ...near.sort(() => Math.random() - .5)])].slice(0, 6);
    const o = ['i', 'k:' + kid, 'm:' + p, ...w.admins.map(q => 'a:' + q), ...w.admins.map(q => 'm:' + q)].map(k => w.ops.get(k)).filter(Boolean), one = some.map(q => w.ops.get('m:' + q)).filter(Boolean);
    this.post(p, { t: 'mj', g: g.id, own: pack(own), k: { [kid]: w.keys[kid] }, o: [...new Set([...o, ...one])], c: some.map(q => pack(this.card(q))), n: g.members.length }, 'g' + g.id, 40); this.me.outbox.at(-1).need = this.me.vers[p] ? 17 : 0; return true;
  },
  async onWelcome(from, card, msg) {
    if (!GID.test(msg.g) || !Array.isArray(msg.o) || msg.o.length > 400) return false; let own; try { own = C.unpackCard(C.unb64(msg.own)); if (own.pub !== this.id.pub) await C.verifyCard(own); } catch { return false; }
    const g = this.me.groups[msg.g], me = this.id.pub, pal = p => this.me.contacts[p]?.state === 'ok' || !!this.trusted?.(p), joined = [].concat(this.me.joins[msg.g] || []).includes(from);
    if (g ? g.owner !== own.pub || (!g.mesh && from !== g.owner) : !this.roomForGroup(pal, from, joined) || !C.groupIdOk(msg.g, own.pub, msg.o.find(o => o?.o === 'i' && o.by === own.pub)?.v?.gs)) return false; if (own.pub === me) return true;
    if (g?.mesh && g.state === 'ok' && this.web(g.id)?.has(me)) { await this.web(g.id).on(from, { z: 'e', o: msg.o, k: msg.k, s: 1 }); return true; }
    const o = msg.o.find(o => o?.o === 'm:' + me), w = new Mesh(this.meshEnv({ id: msg.g }), { id: msg.g, owner: own.pub }, { since: Math.min(o?.at || Infinity, Date.now()), ...(g?.mesh && this.web(g.id) && { ...this.web(g.id).dump(), since: Math.min(o?.at || Infinity, Date.now()) }) });
    const st = w.env.state; w.env.state = () => {}; w.env.save = () => {}; await w.take(msg.o, from === own.pub); w.env.state = st; w.env.save = () => this.meshSave(msg.g); if (!w.has(me) || !w.admin(from)) return false; (this.webs ||= {})[msg.g] = w; await w.learnKeys(msg.k); if (!w.kid) return false;
    if (!this.card(own.pub)) this.me.people[own.pub] = own; if (!this.card(from)) this.me.people[from] = card; w.pool.add(from); w.pool.add(own.pub); const near = (Array.isArray(msg.c) ? msg.c : []).slice(0, 8).filter(s => typeof s === 'string' && s.length < 1000), far = !g && !pal(from) && !joined; if (!far) for (const c of near) { const p = await w.env.learn(c, q => w.has(q)); if (p) w.pool.add(p); }
    const i = cleanInfo(w.val('i') || {}), was = g?.state; delete this.me.joins[msg.g]; if (i.gname && !C.NAME_RE.test(i.gname)) delete i.gname;
    if (!g) { this.me.groups[msg.g] = { id: msg.g, ...i, owner: own.pub, by: from, members: w.members, rev: 1, mesh: 1, count: Number.isInteger(msg.n) ? Math.min(msg.n, 9999) : 0, state: joined ? 'ok' : 'req', unread: 1, added: Date.now(), ...(far && { raw: near }) }; this.chats[msg.g] = []; if (joined) { this.note(msg.g, 'Вы вступили в группу'); this.onInfo?.(`Вы вступили в группу: ${i.name}`); } }
    else { Object.assign(g, i, { mesh: 1, members: w.members, count: msg.n | 0 }); if (was === 'closed') { g.state = g.was || joined ? 'ok' : 'req'; if (g.state === 'ok') this.note(g.id, 'Вы снова в группе'); } else this.note(g.id, 'Группа перешла на сетку: сообщения теперь передают друг другу телефоны участников'); delete g.till; delete g.back; delete g.was; }
    await this.saveChat(msg.g); await this.meshSave(msg.g, true); this.changed(); setTimeout(() => this.meshTick(), 300); return true;
  },
  async askIn(id, to) { const l = [...new Set(to)].filter(p => p !== this.id.pub && this.card(p)); this.me.joins[id] = l; for (const p of l) this.post(p, { t: 'gj', g: id }, 'gj' + id, 60); await this.saveMe(); this.flush(); },
  /** Изменения состава и настроек большой группы. Возвращает true, если группа на сетке. */
  async meshSet(g, name, pubs, slow, open) {
    const w = this.web(g.id), me = this.id.pub, own = g.owner === me; if (!w.admin(me)) throw Error('Менять состав могут создатель и администраторы'); const now = new Set(w.members), next = new Set([g.owner, me, ...pubs]), ops = [];
    const add = [...next].filter(p => !now.has(p) && this.card(p)), del = [...now].filter(p => !next.has(p)); if (now.size + add.length - del.length > MAX_MESH) throw Error(`В группе может быть не больше ${MAX_MESH} человек`); if (del.some(p => !own && w.admin(p))) throw Error('Удалить администратора может только создатель группы');
    const info = this.infoOf({ ...g, name, slow, open }); if (own && JSON.stringify(info) !== JSON.stringify(w.val('i'))) ops.push(['i', info]);
    for (const p of del) { if (w.val('a:' + p)?.adm) ops.push(['a:' + p, { adm: 0, r: 1 }]); ops.push(['m:' + p, { ...this.nameIn(w, p), st: 0 }]); } for (const p of add) { ops.push(['m:' + p, cardOf(this.card(p))]); if (w.val('b:' + p)?.off === undefined && w.ops.has('b:' + p)) ops.push(['b:' + p, { off: 1 }]); } if (del.length) ops.push(w.newKeyOp()); // ушедший не прочитает новое
    await this.meshApply(g, ops); for (const p of add) this.welcome(g, p); await this.saveMe(); this.flush();
  },
  nameIn(w, p) { const n = this.card(p) || w.name(p); return { name: n?.name || '', nick: n?.nick || '' }; },
  async meshApply(g, ops) {
    const w = this.web(g.id); if (!ops.length) return; const gone = ops.filter(([k, v]) => k[0] === 'm' && v.st === 0).map(([k]) => k.slice(2)), done = await w.set(ops); g.said = 0;
    if (g.owner === this.id.pub) { await w.adopt(); if (ops.some(([k, v]) => k[0] === 'a' && !v.adm)) await this.rekey(g); } // записи снятого администратора заверяем заново, новичкам они нужны
    for (const p of gone) { const o = done.filter(o => o.o === 'm:' + p || o.o === 'b:' + p); if (o.length && this.card(p)) this.post(p, { t: 'mz', g: g.id, z: 'e', o, s: 1 }, 'g' + g.id, 20); } // чтобы человек узнал сразу, а не когда-нибудь
    g.members = w.members; g.rev++; await this.meshSave(g.id, true); this.changed(); this.announce(); this.flush();
  },
  async meshBan(g, p, till) { const w = this.web(g.id); if (!w.admin(this.id.pub) || p === g.owner || (w.admin(p) && g.owner !== this.id.pub)) throw Error('Администратора может заблокировать только создатель группы'); await this.meshApply(g, [...(w.val('a:' + p)?.adm ? [['a:' + p, { adm: 0, r: 1 }]] : []), ['b:' + p, { till: Number.isFinite(till) ? till : 0, ...(w.has(p) && { back: 1 }) }], ['m:' + p, { ...this.nameIn(w, p), st: 0, ban: Number.isFinite(till) ? till : 0, ...(w.has(p) && { back: 1 }) }], w.newKeyOp()]); },
  async meshUnban(g, p) {
    const w = this.web(g.id), v = w.val('m:' + p), back = w.jail(p)?.back; if (!v || v.st) return; if (!this.card(p) && back) await w.env.seek(p, true).catch(() => {});
    if (back && this.card(p)) { await this.meshApply(g, [['m:' + p, cardOf(this.card(p))], ['b:' + p, { off: 1 }]]); this.welcome(g, p); }
    else await this.meshApply(g, [['m:' + p, { ...this.nameIn(w, p), st: 0, ...(back && { back: 1 }) }], ['b:' + p, back ? { till: 1, back: 1 } : { off: 1 }]]); // адреса нет: вернётся сам, когда попросится
    await this.saveMe(); this.flush();
  },
  /** Кто заблокирован: одинаково для обычной группы и для сетки. */
  jail(g) { if (!g.mesh) return Object.entries(g.bans || {}); const w = this.web(g.id); return [...new Set([...w?.ops.keys() || []].filter(k => k[0] === 'm' || k[0] === 'b').map(k => k.slice(2)))].filter(p => w.banned(p)).map(p => [p, { till: w.jail(p).till }]); },
  async setAdmin(g, p, on) { const w = this.web(g.id); if (g.owner !== this.id.pub) throw Error('Администраторов назначает создатель группы'); if (on && !w.has(p)) return; await this.meshApply(g, [on ? ['a:' + p, { adm: 1 }] : ['a:' + p, { adm: 0, r: 1 }]]); if (on) { if (!this.card(p)) await w.env.seek(p, true).catch(() => {}); if (this.card(p) && g.key) this.post(p, { t: 'mk', g: g.id, key: g.key, ...(g.gs && { ka: this.keyed(g).ka }) }, 'mk' + g.id, 40); await this.saveMe(); this.flush(); } },
  async setAnchor(g, on) { const w = this.web(g.id); w.anchor = !!on; await this.meshApplyOwn(g, [['h:' + this.id.pub, { on: on ? 1 : 0, ...(w.val('h:' + this.id.pub)?.pb && { pb: 1 }) }]]); if (on) for (const m of this.chats[g.id]) this.meshPull(g.id, m, null); },
  /** Растеряли всех соседей и сами их не находим. */
  meshAlone(g) { const w = g?.mesh && g.state === 'ok' && this.state === 'online' && this.web(g.id); return !!w && w.members.length > 1 && w.aloneFor() > (TEST ? 3000 : 180000); },
  /** По нажатию: ищем в каталоге опорных участников, администраторов и нескольких случайных людей. */
  async meshFind(g) { const w = this.web(g.id), l = w.scouts().slice(0, 8), r = await Promise.all(l.map(p => w.env.seek(p, true).then(ok => { if (ok) this.back(p); return ok; }, () => false))); await this.saveMe(); if (this.webs?.[g.id] === w) await w.tick(); return r.filter(Boolean).length; },
  async setThrifty(g, on) { const w = this.web(g.id); w.thrifty = !!on; w.beat = 0; await this.meshSave(g.id, true); },
  async meshApplyOwn(g, ops) { await this.web(g.id).set(ops); await this.meshSave(g.id, true); this.changed(); },
  async meshLeave(g) {
    const w = this.web(g.id); if (w && g.state !== 'closed') { const own = g.owner === this.id.pub, o = await w.set([own ? ['x', { n: 1 }] : ['m:' + this.id.pub, { name: this.me.name, nick: this.me.nick || '', st: 0 }]]); for (const p of [...new Set([...w.nb.keys(), ...w.pool, g.owner])].filter(p => p !== this.id.pub && this.card(p)).slice(0, own ? 12 : 4)) this.post(p, { t: 'mz', g: g.id, z: 'e', o, ...(w.ops.get('m:' + this.id.pub) && { p: w.ops.get('m:' + this.id.pub) }) }, 'g' + g.id, 20); }
    if (w) for (const i of w.log.keys()) await db.del(this.meshKey(g.id, i)); clearTimeout(this.saves?.[g.id]); if (this.saves) delete this.saves[g.id]; if (this.webs) delete this.webs[g.id]; await this.line?.['r' + g.id]?.busy; await db.batch([], [this.meshKey(g.id), this.meshKey(g.id) + '.o']);
  },

  /* ---------- приём ---------- */
  async meshState(g, o, was) {
    if (o.o === 'blob') { this.changed(); return; } if (!g?.mesh) return; const w = this.web(g.id); if (o.o === 'gone') { if (w) g.members = w.members; this.changed(); return; } const me = this.id.pub; if (!w) return; g.members = w.members; if (w.members.length >= (g.count || 0)) g.count = 0; const had = this.chats[g.id].length;
    if (o.o === 'i') { const v = cleanInfo(o.v); if (v.gname && !C.NAME_RE.test(v.gname)) delete v.gname; if (was && o.by !== me) this.note(g.id, this.diff(g, v.name, g.members, v.slow, v.open)); else if (was) this.note(g.id, this.diff(g, v.name, g.members, v.slow, v.open)); Object.assign(g, v); }
    else if (o.o === 'x') { if (g.owner !== me) { this.note(g.id, 'Создатель распустил группу'); setTimeout(() => { g.state = 'closed'; this.changed(); this.saveMe(); }, 4000); } }
    else if (o.o === 'f') { if (g.owner !== me && await this.goodFace(o.v.img)) await this.putFace(g.id, o.v.img); }
    else if (o.o === 'm:' + me && g.owner !== me) { if (o.v.st === 0 && o.by !== me) { this.note(g.id, o.v.ban === undefined ? 'Вы больше не участник этой группы' : banText(o.v.ban)); g.was = o.v.ban !== undefined && g.state === 'ok'; g.till = o.v.ban || 0; delete g.back; g.state = 'closed'; } }
    else if (o.o === 'a:' + me && !!o.v.adm !== !!was?.adm) this.note(g.id, o.v.adm ? 'Вы теперь администратор группы' : 'Вы больше не администратор группы');
    else if (o.o[0] === 'm' && was && (o.v.st === 1) !== (was.st === 1) && o.at > w.since && Date.now() - o.at < 86400000) { const x = o.v.st ? o.v : was, n = C.nickOf(this.card(o.o.slice(2))) || C.nickOf(x) || x.name; this.note(g.id, o.v.st ? `Добавлены: ${n}` : `Больше не в группе: ${n}`); }
    else if (o.o[0] === 'h' && o.v.on === 1 && !was && o.o !== 'h:' + me && o.at > w.since && Date.now() - o.at < 86400000) this.note(g.id, `Стал опорным участником: ${this.who(o.o.slice(2))}`);
    if (o.o[0] === 'h' && g.owner === me && g.open && w.admin(o.o.slice(2)) && (o.v.pb === 1) !== (was?.pb === 1)) g.said = 0; // администратор разрешил показывать себя в записи группы или передумал
    if (this.chats[g.id].length !== had) await this.saveChat(g.id); this.changed();
  },
  async onMesh(from, card, msg, ack) {
    const g = typeof msg.g === 'string' && Object.hasOwn(this.me.groups, msg.g) && this.me.groups[msg.g], w = g && g.mesh && this.web(g.id); if (!w) return msg.id && ack(); if (g.state !== 'ok') return msg.id && g.state === 'closed' ? ack() : undefined;
    if (!this.card(from)) this.me.people[from] = card; await w.on(from, msg); if (!w.has(from) && !w.pool.has(from) && !this.me.contacts[from] && !this.groups.some(x => !x.mesh && x.members.includes(from))) delete this.me.people[from]; if (msg.id) ack();
  },
  // отправитель есть в составе большой группы: предел для незнакомых на него не распространяется
  meshPal(c) { return Object.entries(this.webs || {}).some(([id, w]) => this.me.groups[id]?.state === 'ok' && w.has(c.pub)); },
  async meshEvent(g, e, b) {
    if (!g || !b || typeof b !== 'object' || this.me.contacts[e.a]?.state === 'blocked') return; const p = g.id, from = e.a, none = async () => {}, x = { ...b, g: p, id: e.i, ts: e.ts };
    if (from === this.id.pub) { if (b.t === 'msg' && !this.chats[p].some(m => m.id === e.i) && !this.me.gone.includes('*:' + e.i)) await this.onMsg(from, null, x, e.i, none); return; } // своё с другого устройства
    if (b.t === 'msg') { await this.onMsg(from, null, x, e.i, none); const m = this.chats[p].find(m => m.id === e.i); if (m && (this.web(p).anchor || (m.im && this.open === p))) this.meshPull(p, m, from); const l = this.web(p).late[e.i]; if (l) { delete this.web(p).late[e.i]; for (const [e, b] of l) await this.meshEvent(g, e, b); } return; }
    const m = this.chats[p].find(m => m.id === b.m && !m.sys); if (b.t === 'del') return this.onDel(from, x, none);
    if (!m) { if (!this.me.gone.some(y => y.endsWith(':' + b.m)) && /^[0-9a-f]{24}$/.test(b.m)) { this.meshLate(this.web(p).late, e, b); } return; } // реакция обогнала сообщение
    if (b.t === 'rx') return this.onReact(from, x, none); if (['vote', 'pt', 'po', 'px'].includes(b.t)) return this.onPoll(from, x, none);
  },
  // держим только нужные поля, от одного участника не больше двадцати, всего не больше двухсот: место не должно зависеть от чужой щедрости
  meshLate(L, e, b) {
    if (!['rx', 'vote', 'pt', 'po', 'px'].includes(b.t)) return; const x = {}; for (const k of ['t', 'm', 'r', 'at', 'ch', 'o', 'c', 'n', 'q']) if (b[k] !== undefined && (k !== 'q' || b.t === 'px')) x[k] = b[k]; const all = Object.values(L).flat(); if (JSON.stringify(x).length > (b.t === 'px' && !all.some(([y, z]) => y.a === e.a && z.t === 'px') ? 22000 : 1500)) return; // в завершении опроса лежит список голосов
    if (all.length >= 200 || all.filter(([y]) => y.a === e.a).length >= 20) { for (const k in L) { L[k] = L[k].filter(([y]) => Date.now() - y.ts < 86400000); if (!L[k].length) delete L[k]; } const now = Object.values(L).flat(); if (now.length >= 200 || now.filter(([y]) => y.a === e.a).length >= 20) return; }
    (L[b.m] ||= []).push([{ i: e.i, a: e.a, ts: e.ts }, x]);
  },
  /** Скачать фото или файл у соседей. */
  meshPull(p, m, from) { const w = this.web(p); if (!w || m.out || m.dead || m.lost) return; if (m.file ? m.file.ok : !m.im || m.im.ok) return; const n = m.file ? m.file.n : Math.ceil(m.im.s / PART); w.fetch(m.id, n, from === undefined ? undefined : from); if (m.file && from === undefined) this.changed(); },

  /* ---------- отправка ---------- */
  async meshSay(p, body, id = C.hex(C.rnd(12))) { await this.web(p).emit(id, body); },
  async meshDue(p) { for (const m of this.chats[p] || []) if (m.out && m.st === 0 && !m.to && !m.dead) await this.meshOut(p, m); },
  async meshOut(p, m) {
    const w = this.web(p); const B = this.outing ||= new Set(); if (B.has(m.id) || !w?.kid || w.log.has(m.id)) return; B.add(m.id);
    try { const x = await this.letter(p, m); if (m.img) { delete x.img; const u = C.unb64(await this.image(m)); x.im = m.im ||= { s: u.length, h: H(u), ok: 1 }; } delete x.id; delete x.ts; delete x.g; await w.emit(m.id, x, m.ts); m.st = 1; await this.saveChat(p, m); this.changed(); } finally { B.delete(m.id); }
  },
  meshExport() { return Object.fromEntries(Object.entries(this.webs || {}).map(([id, w]) => [id, { ...w.dump(), log: [], mine: {} }])); },
};
