// Большие группы: связывает сетку (mesh.js) с ядром чата: ключи, хранение, приглашения, показ сообщений.
import * as C from './crypto.js';
import * as db from './db.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { schnorr } from '@noble/curves/secp256k1.js';
import { Mesh, cleanInfo } from './mesh.js';
import { imgFits } from './core.js';
import { loc } from './i18n.js';
import { findListed, groupEvents, publishAll } from './net.js';

export const MAX_MESH = 1000, meshAt = () => (TEST && globalThis.__meshAt) || 50, FILE_MESH = 1000000;
/** С какой версии протокола телефон может быть в большой группе: прежние иначе считают номера сообщений и не знают нынешних правил. */
export const MESH_SINCE = 21;
const WEEK = 7 * 86400000, PART = 48000, GID = /^[0-9a-f]{32}$/, nap = () => new Promise(r => setTimeout(r)), H = u => C.hex(sha256(u));
const banText = till => till > 0 ? `Вас заблокировали в этой группе до ${new Date(till).toLocaleString(loc(), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}` : 'Вас заблокировали в этой группе';
const pack = c => C.b64(C.packCard(c)), cardOf = c => ({ st: 1, name: c.name, nick: c.nick });

export const big = {
  web(id) { return this.webs?.[id]; },
  boss(g, p = this.id.pub) { return g.mesh ? !!this.web(g.id)?.admin(p) : g.owner === p; },
  // сначала имя из открытой группы; группам, куда мы ещё не вступили, не верим: их состав пишет незнакомый человек
  meshName(p) { const W = this.webs || {}, at = this.me.groups[this.open]?.state === 'req' ? this.open : null; for (const id of new Set([this.open, ...Object.keys(W)])) { const n = W[id] && (id === at || this.me.groups[id]?.state !== 'req') && W[id].name(p); if (n) return n; } return null; },
  /** Известно, что там старая версия. Если версию ещё не видели, сначала здороваемся: ответ её принесёт. */
  oldApp(p) { const v = this.me.vers[p]; return v > 0 && v < MESH_SINCE; },
  noRoom(e) { return /quota|full|space/i.test(`${e?.name} ${e?.message}`); },
  /** Участники большой группы, у которых старая версия: они сообщений не получают. */
  behind(g) { return g.mesh ? g.members.filter(p => p !== this.id.pub && this.oldApp(p)) : []; },
  meshKey(g, id = '') { return (id ? 'e' : 'r') + C.label(this.id, g + id); },
  meshEnv(g) {
    const id = g.id;
    return { beat: TEST ? 15000 : 0, me: this.id.pub, now: () => Date.now(), rnd: Math.random, hash: s => H(C.te.encode(s)), sign: h => C.hex(schnorr.sign(C.unhex(h), this.id.sk)), verify: (p, h, s) => { try { return schnorr.verify(C.unhex(s), C.unhex(h), C.unhex(p)); } catch { return false; } },
      seal: (k, o) => C.b64(C.box(C.unhex(k), o)), open: (k, s) => C.unbox(C.unhex(k), C.unb64(s)), newKey: () => C.hex(C.rnd(32)), pause: nap, b64: C.b64, unb64: C.unb64,
      send: (p, m) => this.state === 'online' ? this.push(p, m) : Promise.reject(Error('offline')), card: p => { const c = this.card(p); return c ? pack(c) : null; },
      old: p => this.oldApp(p), full: e => this.full(e), demoted: () => { const g = this.me.groups[id]; if (g) g.rekey = 1; }, // ключ записи в каталоге бывший администратор знает: сменим его
     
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
  async meshLoad(g) { const [b, o] = await Promise.all([db.get(this.meshKey(g.id)), db.get(this.meshKey(g.id) + '.o')]), s = b ? C.unbox(this.id.store, b) : {}; if (b && s.v === undefined) s.sure = true; /* вступили ещё в прошлой версии */ if (o) s.ops = C.unbox(this.id.store, o); const w = (this.webs ||= {})[g.id] = new Mesh(this.meshEnv(g), { id: g.id, owner: g.owner }, s); w.opsNew = !o; g.members = this.webs[g.id].members; },
  meshSave(id, nowait) { const w = this.webs?.[id], T = this.saves ||= {}; if (!w) return; const run = async () => { delete T[id]; if (this.webs?.[id] === w) { await this.commit('r' + id, async () => { const ops = w.opsNew, k = this.meshKey(id); w.opsNew = false; try { await db.batch([[k, C.box(this.id.store, w.rest())], ...(ops ? [[k + '.o', C.box(this.id.store, [...w.ops.values()])]] : [])]); } catch (e) { w.opsNew = true; throw e; } }); await this.saveMe(); } }; if (nowait) { clearTimeout(T[id]); return run(); } T[id] ||= setTimeout(run, 1500); },
  async meshStop() { for (const id of Object.keys(this.saves || {})) await this.meshSave(id, true); },
  async meshTick() {
    if (this.ticking || this.state !== 'online') return; this.ticking = true;
    try {
      for (const g of this.groups) {
        if (!g.mesh) { if (g.owner === this.id.pub && g.state === 'ok' && !g.ask && g.members.length > meshAt()) await this.toMesh(g); continue; } const w = this.web(g.id); if (!w) continue;
        if (g.state === 'ok') { if (w.up !== this.net.gen) { w.up = this.net.gen; w.wake(); } await w.tick(); await this.consent(g, w);
          if (g.owner === this.id.pub) { if (!g.rk) { g.rk = 1; if ([...w.ops.values()].some(o => o.o[0] === 'a' && !o.v.adm)) g.rekey = 1; } if (g.rekey) { delete g.rekey; await this.rekey(g); } }
          await this.meshDue(g.id); }
        else if (g.state === 'closed' && g.till && Date.now() > g.till + 2000 && !g.back) { g.back = 1; await this.askIn(g.id, [g.owner, ...w.admins]); }
      }
      if (Date.now() > (this.sweepAt || 0)) { this.sweepAt = Date.now() + 3600000; await this.sweep(); }
    } catch {} finally { this.ticking = false; }
  },
  // карточки бывших соседей не копим
  async sweep() { const keep = new Set(this.groups.flatMap(g => g.mesh ? [g.owner, ...this.web(g.id)?.admins || [], ...this.web(g.id)?.pool || [], ...this.web(g.id)?.nb.keys() || []] : [...g.members, ...Object.keys(g.bans || {})])); for (const p of Object.values(this.me.joins).flat()) keep.add(p); let n = 0; for (const p in this.me.people) if (!keep.has(p) && !this.me.outbox.some(o => o.to === p)) { delete this.me.people[p]; n++; }     // версии и отметки о картинках чужих людей не храним
    for (const T_ of [this.me.vers, this.me.faceSent, this.me.tries]) for (const p in T_) if (!this.me.contacts[p] && !keep.has(p)) { delete T_[p]; n++; }
    for (const p in this.me.faces) if (!this.me.contacts[p] && !keep.has(p)) { delete this.me.faces[p]; await this.putFace(p, ''); n++; }
    if (n) await this.saveMe();
  },

  /* ---------- переход и приглашения ---------- */
  /** Администратора открытой группы публикуем в каталоге рядом с ней, только если он сам есть в поиске. Согласие он ставит в свою запись. */
  async consent(g, w) { const me = this.id.pub, v = w.val('h:' + me), yes = !!this.me.findable && g.owner !== me && w.admin(me); if (yes !== (v?.pb === 1)) await this.meshApplyOwn(g, [['h:' + me, { on: w.anchor ? 1 : 0, ...(yes && { pb: 1 }) }]]); },
  /** Ключ записи в каталоге знал бывший администратор: выпускаем новый и раздаём оставшимся. */
  async rekey(g) {
    if (!g.key || g.owner !== this.id.pub) return; const w = this.web(g.id), was = { ...g };
    if (g.gs) { g.key = C.hex(C.rnd(32)); g.ka = C.signGroupKey(this.id, g, Math.max(Date.now(), (g.ka?.at || 0) + 1)); }
    else { // имя старой группы вычислено из этого ключа, поэтому сменить придётся и его
      Object.assign(g, await C.newGroupKey(this.id.pub)); delete g.ka; this.keyed(g); if (was.open && this.me.card) publishAll(groupEvents(was, { off: 1, owner: this.me.card }, Math.max(Math.floor(Date.now() / 1000), (was.at || 0) + 1))).catch(() => {});
      await w.set([['i', this.infoOf(g)]]); if (g.open) this.note(g.id, `Имя группы для поиска сменилось: ${g.gname}`); if (was.open) this.note(g.id, `Прежнее имя для поиска осталось у бывшего администратора. Не давайте его новым людям: ${was.gname}`);
    }
    g.out = 1; g.said = 0; for (const p of w.admins) if (p !== this.id.pub && this.card(p)) this.post(p, { t: 'mk', g: g.id, key: g.key, ...(g.gs && { ka: g.ka }) }, 'mk' + g.id, 40, MESH_SINCE); await this.saveChat(g.id); await this.saveMe();
  },
  infoOf(g) { return { name: g.name, slow: g.slow || 0, op: g.open ? 1 : 0, ...(g.gname && { nm: g.gname }), ...(g.gs && { gs: g.gs }) }; },
  /** Кому рано переходить на сетку: мы ещё не видели от них новой версии. Спрашиваем заодно: ответ на любое сообщение приносит версию. */
  meshOld(g) {
    const old = g.members.filter(p => p !== this.id.pub && (this.me.vers[p] || 0) < MESH_SINCE), asked = this.askedVer ||= {};
    if (old.length && !g.mesh && g.owner === this.id.pub && Date.now() - (asked[g.id] || 0) > 600000) { asked[g.id] = Date.now(); for (const p of old) if (this.card(p)) this.post(p, this.groupMsg(g), 'g' + g.id, 40); this.saveMe().then(() => this.flush()); } return old;
  },
  /** Переход по желанию создателя, не дожидаясь пятидесяти человек. */
  async meshNow(id) { const g = this.me.groups[id]; if (!g || g.mesh || g.owner !== this.id.pub || g.state !== 'ok') return; if (g.members.length < 3) throw Error('Для сетки нужно хотя бы 3 участника'); if (this.meshOld(g).length) throw Error('Сначала все участники должны обновить Rhenym'); await this.toMesh(g); this.announce(); },
  async toMesh(g) {
    if (g.mesh || g.owner !== this.id.pub || !this.me.card) return; const all = g.members.filter(p => p !== this.id.pub && this.card(p)), w = new Mesh(this.meshEnv(g), { id: g.id, owner: g.owner }, { since: Date.now() - 1000, pool: all }); w.env.state = () => {}; w.env.save = () => {};
    const b = g.face && await db.get('a' + C.label(this.id, g.id)), bans = Object.entries(g.bans || {}).filter(([p]) => !all.includes(p));
    await w.set([w.newKeyOp(), ['i', this.infoOf(g)], ['n:' + this.id.pub, { name: this.me.name, nick: this.me.nick || '' }], ...(b ? [['f', { img: C.unbox(this.id.store, b) }]] : []), ...all.map(p => ['m:' + p, cardOf(this.card(p))]), ...bans.map(([p, x]) => ['m:' + p, { st: 0, name: this.card(p)?.name || '', nick: this.card(p)?.nick || '', ban: x.till, ...(x.back && { back: 1 }) }]), ...bans.map(([p, x]) => ['b:' + p, { till: x.till, ...(x.back && { back: 1 }) }])]);
    // сначала состав на диск, потом признак сетки: если приложение закроют посередине, группа останется обычной и перейдёт в следующий раз
    w.opsNew = false; await db.batch([[this.meshKey(g.id), C.box(this.id.store, w.rest())], [this.meshKey(g.id) + '.o', C.box(this.id.store, [...w.ops.values()])]]);
    if (g.mesh || this.me.groups[g.id] !== g) return; w.env = this.meshEnv(g); (this.webs ||= {})[g.id] = w; g.mesh = 1; g.rk = 1;
    g.members = w.members; g.rev++; g.said = g.key && (g.open || g.out) ? 0 : 1; delete g.bans; this.note(g.id, 'Группа перешла на сетку: сообщения теперь передают друг другу телефоны участников');
    for (const p of all) { this.welcome(g, p); if ((this.me.vers[p] || 0) < MESH_SINCE) this.tellOld(g, p); }
    await this.meshSave(g.id, true); await this.saveChat(g.id); this.changed(); this.flush();
  },
  /** Прежняя версия большую группу уже не читает. Пишем об этом человеку: раз в неделю и только от создателя и администраторов. */
  tellOld(g, p) { const T_ = g.old ||= {}; if (Date.now() - (T_[p] || 0) < WEEK) return; T_[p] = Date.now(); const v = this.me.vers[p] || 0; this.post(p, { t: 'msg', g: g.id, ts: Date.now(), ...(v < 17 && { old: 1 }), body: 'Чтобы читать и писать в этой группе дальше, обновите Rhenym до последней версии. Старые версии большие группы больше не поддерживают.' }, 'old' + g.id, 20); },
  /** Приглашение в сетку: ключ, основные записи и адреса нескольких соседей. Остальной состав человек доберёт у них сам. */
  welcome(g, p) {
    const w = this.web(g.id), kid = w.kid, own = this.card(g.owner) || (g.owner === this.id.pub && this.me.card); if (!own || !this.me.card || !kid) return false; const near = [...w.nb.keys(), ...w.pool].filter(q => q !== p && this.card(q)), some = [...new Set([...w.anchors.filter(q => q !== p && this.card(q)).sort((a, b) => w.admin(b) - w.admin(a)).slice(0, 2), ...near.sort(() => Math.random() - .5)])].slice(0, 6);
    const o = ['i', 'k:' + kid, 'm:' + p, ...w.admins.map(q => 'a:' + q), ...w.admins.map(q => 'm:' + q)].map(k => w.ops.get(k)).filter(Boolean), one = some.map(q => w.ops.get('m:' + q)).filter(Boolean);
    this.post(p, { t: 'mj', g: g.id, own: pack(own), k: { [kid]: w.keys[kid] }, o: [...new Set([...o, ...one])], c: some.map(q => pack(this.card(q))), n: g.members.length }, 'g' + g.id, 40, this.me.vers[p] ? MESH_SINCE : 0); return true;
  },
  async onWelcome(from, card, msg) {
    if (!GID.test(msg.g) || !Array.isArray(msg.o) || msg.o.length > 400 || typeof msg.own !== 'string' || msg.own.length > 2000) return false; let own; try { own = C.unpackCard(C.unb64(msg.own)); } catch { return false; }
    const g = this.me.groups[msg.g], me = this.id.pub, pal = p => this.me.contacts[p]?.state === 'ok' || !!this.trusted?.(p), joined = this.asking(msg.g, from), gs = msg.o.find(o => o?.o === 'i' && o.by === own.pub)?.v?.gs;
    if (this.me.contacts[own.pub]?.state === 'blocked' || (g ? g.owner !== own.pub || (!g.mesh && from !== g.owner) : !this.roomForGroup(pal, from, joined) || !C.groupIdOk(msg.g, own.pub, gs))) return false; if (own.pub === me) return true;
    if (g?.mesh && g.state === 'ok' && this.web(g.id)?.has(me)) { await this.web(g.id).on(from, { z: 'e', o: msg.o, k: msg.k, s: 1 }); return true; }
    // имя создателя пересчитываем, только если такой карточки у нас ещё не было, и не чаще нескольких раз в минуту: это занимает память и время
    const k0 = this.card(own.pub); try { if (k0 && k0.name === own.name && k0.variant === own.variant) C.verifySig(own); else { C.verifySig(own); if (!this.seldomCheck(from, joined || pal(from) ? 10 : 3)) return false; await C.verifyCard(own); } } catch { return false; }
    const o = msg.o.find(o => o?.o === 'm:' + me), w = new Mesh(this.meshEnv({ id: msg.g }), { id: msg.g, owner: own.pub }, { since: Math.min(o?.at || Infinity, Date.now()), ...(g?.mesh && this.web(g.id) && { ...this.web(g.id).dump(), since: Math.min(o?.at || Infinity, Date.now()) }) });
    const st = w.env.state; w.env.state = () => {}; w.env.save = () => {}; await w.take(msg.o, from === own.pub); w.env.state = st; w.env.save = () => this.meshSave(msg.g); if (!w.has(me) || !w.admin(from)) return false; w.sure = from === own.pub; await w.learnKeys(msg.k); if (!w.kid) return false; (this.webs ||= {})[msg.g] = w;
    if (!this.card(own.pub)) this.me.people[own.pub] = own; if (!this.card(from)) this.me.people[from] = card; w.pool.add(from); w.pool.add(own.pub); const near = (Array.isArray(msg.c) ? msg.c : []).slice(0, 8).filter(s => typeof s === 'string' && s.length < 1000), far = !g && !pal(from) && !joined; if (!far) for (const c of near) { const p = await w.env.learn(c, q => w.has(q)); if (p) w.pool.add(p); }
    const i = cleanInfo(w.val('i') || {}), was = g?.state; delete this.me.joins[msg.g]; if (i.gname && !C.NAME_RE.test(i.gname)) delete i.gname; if (i.gname && i.gs && !(g?.gs === i.gs && g.gname === i.gname)) { g ? g.nm = [i.gname, i.gs] : i.nm = [i.gname, i.gs]; delete i.gname; } // имя для поиска проверим, когда человек согласится
    if (!g) { this.me.groups[msg.g] = { id: msg.g, ...i, owner: own.pub, by: from, members: w.members, rev: 1, mesh: 1, count: Number.isInteger(msg.n) ? Math.min(msg.n, 9999) : 0, state: joined ? 'ok' : 'req', unread: 1, added: Date.now(), ...(far && { raw: near }) }; this.chats[msg.g] = []; if (joined) { this.note(msg.g, 'Вы вступили в группу'); this.onInfo?.(`Вы вступили в группу: ${i.name}`); this.checkName(this.me.groups[msg.g]).catch(() => {}); } }
    else { const w0 = g.mesh; delete g.copy; delete g.ask; Object.assign(g, i, { mesh: 1, members: w.members, count: msg.n | 0 }); if (was === 'closed') { g.state = g.was || joined ? 'ok' : 'req'; if (g.state === 'ok') this.note(g.id, 'Вы снова в группе'); } else if (!w0) this.note(g.id, 'Группа перешла на сетку: сообщения теперь передают друг другу телефоны участников'); delete g.till; delete g.back; delete g.was; delete g.orphan; if (g.state === 'ok') this.checkName(g).catch(() => {}); }
    await this.saveChat(msg.g); await this.meshSave(msg.g, true); this.changed(); setTimeout(() => this.meshTick(), 300); return true;
  },
  /** Имя для поиска вычисляется из ключа создателя. Показываем его, только если оно сошлось: иначе группа могла бы назваться именем чужой. */
  async checkName(g) { if (!g?.nm) return; const [n, gs] = g.nm; delete g.nm; if (await C.groupName(g.owner, gs) === n) { g.gname = n; g.gs = gs; } await this.saveMe(); this.changed(); },
  /** Тяжёлые проверки по письмам: предел на человека и общий. */
  seldomCheck(p, max) { const t = Date.now(), R = this.heavy = (this.heavy || []).filter(x => t - x.t < 60000); if (R.length >= 40 || R.filter(x => x.p === p).length >= max) return false; R.push({ t, p }); return true; },
  async askIn(id, to, x) { const l = [...new Set(to)].filter(p => p !== this.id.pub && this.card(p)); this.me.joins[id] = l; this.me.joinAt[id] = Date.now(); for (const p of l) this.post(p, { t: 'gj', g: id, ...x }, 'gj' + id, 60); await this.saveMe(); this.flush(); },
  /** Приём не заверил создатель: человека принял администратор, которого потом сняли. Просимся снова и прикладываем прежнюю запись. */
  async askAgain(g) { const w = this.web(g.id), o = w?.ops.get('m:' + this.id.pub); delete g.orphan; await this.askIn(g.id, [g.owner, ...(w?.admins || [])], o && o.v.st === 1 ? { p: o } : {}); this.changed(); },
  /** Кого принял снятый администратор: решает создатель. */
  claims(g) { const w = g.mesh && g.owner === this.id.pub && this.web(g.id); return w ? w.claims.filter(c => !w.has(c.p) && !w.banned(c.p)) : []; },
  async settleClaim(g, p, yes) {
    const w = this.web(g.id); if (yes) { if (!this.card(p)) await w.env.seek(p, true).catch(() => {}); if (!this.card(p)) throw Error('Этого человека сейчас не найти. Он вернётся, когда сам попросится в группу.'); await this.meshSet(g, g.name, [...w.members, p], g.slow || 0, !!g.open); }
    w.settleClaim(p); await this.meshSave(g.id, true); this.changed();
  },
  /** Изменения состава и настроек большой группы. Возвращает true, если группа на сетке. */
  async meshSet(g, name, pubs, slow, open) {
    const w = this.web(g.id), me = this.id.pub, own = g.owner === me; if (!w.admin(me)) throw Error('Менять состав могут создатель и администраторы'); const now = new Set(w.members), next = new Set([g.owner, me, ...pubs]), ops = [];
    const add = [...next].filter(p => !now.has(p) && this.card(p)), del = [...now].filter(p => !next.has(p)); if (now.size + add.length - del.length > MAX_MESH) throw Error(`В группе может быть не больше ${MAX_MESH} человек`); const late = add.filter(p => this.oldApp(p)); if (late.length) throw Error(`Сначала попросите обновить Rhenym: ${late.slice(0, 5).map(p => this.who(p)).join(', ')}`); if (del.some(p => !own && w.admin(p))) throw Error('Удалить администратора может только создатель группы');
    const info = this.infoOf({ ...g, name, slow, open }); if (own && JSON.stringify(info) !== JSON.stringify(w.val('i'))) ops.push(['i', info]);
    for (const p of del) { if (w.val('a:' + p)?.adm) ops.push(['a:' + p, { adm: 0, r: 1 }]); ops.push(['m:' + p, { ...this.nameIn(w, p), st: 0 }]); } for (const p of add) { ops.push(['m:' + p, cardOf(this.card(p))]); if (w.val('b:' + p)?.off === undefined && w.ops.has('b:' + p)) ops.push(['b:' + p, { off: 1 }]); } if (del.length) ops.push(w.newKeyOp()); // ушедший не прочитает новое
    await this.meshApply(g, ops); for (const p of add) this.welcome(g, p); await this.saveMe(); this.flush();
  },
  nameIn(w, p) { const n = this.card(p) || w.name(p); return { name: n?.name || '', nick: n?.nick || '' }; },
  async meshApply(g, ops) {
    const w = this.web(g.id); if (!ops.length) return; const gone = ops.filter(([k, v]) => k[0] === 'm' && v.st === 0).map(([k]) => k.slice(2)); for (const [k, v] of ops) if (k[0] === 'a' && !v.adm) await w.vouch(k.slice(2)); const done = await w.set(ops); g.said = g.key && (g.open || g.out) ? 0 : 1;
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
  async setAdmin(g, p, on) { const w = this.web(g.id); if (g.owner !== this.id.pub) throw Error('Администраторов назначает создатель группы'); if (on && !w.has(p)) return; if (on && !(this.me.vers[p] >= MESH_SINCE)) { if (!this.me.vers[p] && this.card(p)) w.hello(p); throw Error(this.me.vers[p] ? 'У этого человека старая версия Rhenym. Пусть сначала обновит приложение.' : 'Версия приложения у этого человека пока неизвестна. Мы её спросили: попробуйте ещё раз, когда он будет в сети.'); } await this.meshApply(g, [on ? ['a:' + p, { adm: 1 }] : ['a:' + p, { adm: 0, r: 1 }]]); if (on) { if (!this.card(p)) await w.env.seek(p, true).catch(() => {}); if (this.card(p) && g.key) this.post(p, { t: 'mk', g: g.id, key: g.key, ...(g.gs && { ka: this.keyed(g).ka }) }, 'mk' + g.id, 40, MESH_SINCE); await this.saveMe(); this.flush(); } },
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
    if (o.o === 'blob') { this.changed(); return; } if (!g?.mesh) return; const w = this.web(g.id); if (o.o === 'gone') { if (w) g.members = w.members; this.changed(); return; } if (o.o === 'claims' || o.o === 'sure') { this.changed(); return; }
    if (o.o === 'orphan') { if (g.state === 'ok') { g.state = 'closed'; g.orphan = 1; this.note(g.id, 'Вас принял администратор, которого потом сняли, и создатель группы этот приём не подтвердил. Попроситесь в группу снова.'); await this.saveChat(g.id); await this.saveMe(); this.changed(); } return; }
    const me = this.id.pub; if (!w) return; g.members = w.members; if (w.members.length >= (g.count || 0)) g.count = 0; const had = this.chats[g.id].length;
    if (o.o === 'i') { const v = cleanInfo(o.v); if (v.gname && !C.NAME_RE.test(v.gname)) delete v.gname; if (v.gname && v.gs && g.owner !== me && !(g.gs === v.gs && g.gname === v.gname)) { g.nm = [v.gname, v.gs]; delete v.gname; if (g.state === 'ok') this.checkName(g).catch(() => {}); } if (was && o.by !== me) this.note(g.id, this.diff(g, v.name, g.members, v.slow, v.open)); else if (was) this.note(g.id, this.diff(g, v.name, g.members, v.slow, v.open)); Object.assign(g, v); }
    else if (o.o === 'x') { if (g.owner !== me) { this.note(g.id, 'Создатель распустил группу'); setTimeout(() => { g.state = 'closed'; this.changed(); this.saveMe(); }, 4000); } }
    else if (o.o === 'f') { if (g.owner !== me && await this.goodFace(o.v.img)) await this.putFace(g.id, o.v.img); }
    else if (o.o === 'm:' + me && g.owner !== me) { if (o.v.st === 0 && o.by !== me) { this.note(g.id, o.v.ban === undefined ? 'Вы больше не участник этой группы' : banText(o.v.ban)); g.was = o.v.ban !== undefined && g.state === 'ok'; g.till = o.v.ban || 0; delete g.back; g.state = 'closed'; } }
    else if (o.o === 'a:' + me && !!o.v.adm !== !!was?.adm) this.note(g.id, o.v.adm ? 'Вы теперь администратор группы' : 'Вы больше не администратор группы');
    else if (o.o[0] === 'm' && was && (o.v.st === 1) !== (was.st === 1) && o.at > w.since && Date.now() - o.at < 86400000) { const q = o.o.slice(2), x = C.hearsay(o.v.st ? o.v : was), n = this.card(q) || !x ? this.named(q) : `«${x.replace(/[«»]/g, '')}»`; this.note(g.id, o.v.st ? `Добавлены: ${n}` : `Больше не в группе: ${n}`); }
    else if (o.o[0] === 'h' && o.v.on === 1 && was?.on !== 1 && o.o !== 'h:' + me && o.at > w.since && Date.now() - o.at < 86400000) this.note(g.id, `Стал опорным участником: ${this.named(o.o.slice(2))}`);
    if (o.o[0] === 'h' && g.owner === me && g.open && w.admin(o.o.slice(2)) && (o.v.pb === 1) !== (was?.pb === 1)) g.said = 0; // администратор разрешил показывать себя в записи группы или передумал
    if (this.chats[g.id].length !== had) await this.saveChat(g.id); this.changed();
  },
  async onMesh(from, card, msg, ack) {
    const g = typeof msg.g === 'string' && Object.hasOwn(this.me.groups, msg.g) && this.me.groups[msg.g], w = g && g.mesh && this.web(g.id); if (!w) { if (g && !g.mesh) await this.meshMissed(g, from, msg); return msg.id && ack(); } if (g.state !== 'ok') return msg.id && g.state === 'closed' ? ack() : undefined;
    if (msg.e && this.packed()) return; // на диске нет места: возьмём позже
    if (this.oldApp(from) || (Number.isInteger(msg.v) && msg.v < MESH_SINCE)) { // в большой группе прежние версии не поддерживаются: берём только запись о выходе и то, что решил создатель
      w.nb.delete(from); if (Array.isArray(msg.o)) await w.take(msg.o.slice(0, 400).filter(o => o?.by === g.owner || (o?.by === from && o.o === 'm:' + from))); if (w.has(from) && w.admin(this.id.pub) && this.card(from)) { this.tellOld(g, from); this.flush(); } return msg.id && ack();
    }
    if (!this.card(from)) this.me.people[from] = card; await w.on(from, msg); if (!w.has(from) && !w.pool.has(from) && !this.me.contacts[from] && !this.groups.some(x => !x.mesh && x.members.includes(from))) delete this.me.people[from]; if (msg.id) ack();
  },
  /** Пишут из сетки, а у нас группа обычная: её состояние взяли из старой копии. Создателя просим прислать приглашение, не чаще раза в час. */
  async meshMissed(g, from, msg) {
    const me = this.id.pub, os = [msg.p, ...(Array.isArray(msg.o) ? msg.o.slice(0, 50) : [])].filter(o => o && typeof o === 'object'), t = Date.now(); if (g.state !== 'ok' || !g.members.includes(from)) return;
    if (g.owner !== me) { if (os.some(o => o.o === 'm:' + me && o.v?.st === 0) || t - (g.askAt || 0) < (TEST ? 1000 : 3600000)) return; g.askAt = t; await this.askIn(g.id, [g.owner]); return; }
    // сетку создавали мы сами: это видно по записи с нашей подписью. Заводим пустую и получаем состав сверкой, иначе вернули бы исключённых и сняли блокировки
    const env = this.meshEnv(g), w = new Mesh(env, { id: g.id, owner: me }, { since: t - WEEK, pool: g.members.filter(p => p !== me && this.card(p)) }); if (!os.some(o => o.by === me && w.form(o) && env.verify(me, w.opHash(w.bare(o)), o.s))) return;
    (this.webs ||= {})[g.id] = w; g.mesh = 1; g.rk = 1; delete g.ask; delete g.bans; w.old = { t, met: {} }; g.members = w.members; await this.meshSave(g.id, true); this.note(g.id, 'Эта группа уже перешла на сетку. Получаем её состав у участников'); await this.saveChat(g.id); this.changed(); await w.on(from, msg);
  },
  // отправитель есть в составе большой группы: предел для незнакомых на него не распространяется
  meshPal(c) { return Object.entries(this.webs || {}).some(([id, w]) => this.me.groups[id]?.state === 'ok' && w.has(c.pub)); },
  async meshEvent(g, e, b) {
    if (!g || !b || typeof b !== 'object' || this.me.contacts[e.a]?.state === 'blocked') return; const p = g.id, from = e.a, none = async () => {}, x = { ...b, g: p, id: e.i, ts: e.ts };
    if (from === this.id.pub) { if (b.t === 'msg' && !this.chats[p].some(m => m.id === e.i) && !this.me.gone.includes('*:' + e.i)) await this.onMsg(from, null, x, e.i, none); return; } // своё с другого устройства
    if (b.t === 'msg') { await this.onMsg(from, null, x, e.i, none); const m = this.chats[p].find(m => m.id === e.i); if (m && (this.web(p).anchor || ((m.im || m.file?.v) && this.open === p))) this.meshPull(p, m, from); const l = this.web(p).late[e.i]; if (l) { delete this.web(p).late[e.i]; for (const [e, b] of l) await this.meshEvent(g, e, b); } return; }
    const m = this.chats[p].find(m => m.id === b.m && !m.sys); if (b.t === 'del') { await this.onDel(from, x, none); return this.web(p)?.bury(b.m, e.i, from); }
    if (!m) { if (!this.me.gone.some(y => y.endsWith(':' + b.m)) && /^[0-9a-f]{24}$/.test(b.m)) { this.meshLate(this.web(p).late, e, b); } return; } // реакция обогнала сообщение
    if (b.t === 'rx') return this.onReact(from, x, none); if (['vote', 'pt', 'po', 'px'].includes(b.t)) return this.onPoll(from, x, none);
  },
  // держим только нужные поля, от одного участника не больше двадцати, всего не больше двухсот: место не должно зависеть от чужой щедрости
  meshLate(L, e, b) {
    if (!['rx', 'vote', 'pt', 'po', 'px'].includes(b.t)) return; const x = {}; for (const k of ['t', 'm', 'r', 'at', 'ch', 'o', 'c', 'n', 'q', 'qb']) if (b[k] !== undefined && (k[0] !== 'q' || b.t === 'px')) x[k] = b[k]; const all = Object.values(L).flat(); if (JSON.stringify(x).length > (b.t === 'px' && !all.some(([y, z]) => y.a === e.a && z.t === 'px') ? 22000 : 1500)) return; // в завершении опроса лежит список голосов
    if (all.length >= 200 || all.filter(([y]) => y.a === e.a).length >= 20) { for (const k in L) { L[k] = L[k].filter(([y]) => Date.now() - y.ts < 86400000); if (!L[k].length) delete L[k]; } const now = Object.values(L).flat(); if (now.length >= 200 || now.filter(([y]) => y.a === e.a).length >= 20) return; }
    (L[b.m] ||= []).push([{ i: e.i, a: e.a, ts: e.ts }, x]);
  },
  /** Скачать фото или файл у соседей. */
  meshPull(p, m, from) { const w = this.web(p); if (!w || m.out || m.dead || m.lost) return; if (m.file ? m.file.ok : !m.im || m.im.ok) return; const n = m.file ? m.file.n : Math.ceil(m.im.s / PART); w.fetch(m.id, n, from === undefined ? undefined : from); if (m.file && from === undefined) this.changed(); },

  /* ---------- отправка ---------- */
  /** Реакция, ответ или удаление. Пока сообщение, о котором речь, не ушло, у него нет номера: подождут вместе с ним. */
  async meshSay(p, body) {
    const t = this.chats[p]?.find(m => m.id === body.m && m.out && m.st === 0 && !m.to); if (t) { if (body.t !== 'del') { (t.next_ ||= []).push(body); if (t.next_.length > 50) t.next_.shift(); } return; }
    const w = this.web(p), e = w.forge(body); await w.emit(e); if (body.t === 'del') await w.bury(body.m, e.i, this.id.pub);
  },
  async meshDue(p) { for (const m of this.chats[p] || []) if (m.out && m.st === 0 && !m.to && !m.dead) await this.meshOut(p, m); },
  async meshOut(p, m) {
    const w = this.web(p); const B = this.outing ||= new Set(); if (B.has(m) || !w?.kid) return; B.add(m);
    try {
      let e = m.ev && await w.env.getEv(m.id); // номер уже выдан, а приложение закрыли до отправки: шлём то же самое, а не второе такое же
      if (!e) {
        const x = await this.letter(p, m); if (m.img) { delete x.img; const u = C.unb64(await this.image(m)); x.im = m.im ||= { s: u.length, h: H(u), ok: 1 }; } delete x.id; delete x.ts; delete x.g; e = w.forge(x, m.ts); if (m.dead) return;
        // номер сообщения считается от содержимого, поэтому до отправки был временный
        const was = m.id; await w.env.putEv(e); m.id = e.i; m.ev = 1; this.ids.add(this.tag(this.id.pub, e.i)); for (const y of this.chats[p]) if (y.re?.i === was) y.re.i = e.i; this.onRename?.(was, e.i); await this.saveChat(p);
      }
      if (m.dead) { await w.env.delEv(e.i); return; } if (!w.log.has(e.i)) await w.emit(e); m.st = 1; delete m.ev; const next = m.next_; delete m.next_; await this.saveChat(p, m); for (const b of next || []) await this.meshSay(p, { ...b, m: m.id }); this.changed();
    } finally { B.delete(m); }
  },
  meshExport() { return Object.fromEntries(Object.entries(this.webs || {}).map(([id, w]) => [id, { ...w.dump(), log: [], mine: {} }])); },
};
