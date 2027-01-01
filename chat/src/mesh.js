// Сетка большой группы. Телефон держит связь с несколькими соседями, а сообщения расходятся от соседа к соседу.
// Здесь только устройство сетки: шифрование, хранение и время приходят снаружи (env), поэтому этот же код проверяет модель на тысячу участников.
// Событие: подписано автором, текст зашифрован ключом группы. Номер события — начало его отпечатка, поэтому занять чужой номер или послать под одним номером разное нельзя. Состав, права, название и ключи — подписанные записи: по каждому ключу действует самая свежая.
export const D = 7, D_MAX = 12, D_ANCHOR = 60, EAGER = 3; // соседей держим, принимаем, у опорного; скольким шлём целиком сразу
const MIN = 60000, DAY = 1440 * MIN;
export const KEEP = 7 * DAY, KEEP_ANCHOR = 30 * DAY, LOG = 1500, LOG_ANCHOR = 6000, EV_MAX = 24000;
const FULL = 10000, NOTES = 6, LEAVE = 4 * 60 * MIN, TRUST = 2 * MIN, CLAIMS = 50, FORM_V = 2, FUTURE = 2 * MIN, AHEAD = 15 * MIN, PART = 48000, KEYS = 100, HOLD = 40, WANT = 800;
const HEX = n => new RegExp(`^[0-9a-f]{${n}}$`), ID = HEX(24), PUB = HEX(64), KID = HEX(16), SIG = HEX(128);
// Какие поля бывают в записях о составе. Лишнее поле, вложенный объект или слишком длинная строка — запись не берём.
const str = n => s => typeof s === 'string' && s.length <= n, bit = x => x === 0 || x === 1, one = x => x === 1, nat = x => Number.isSafeInteger(x) && x >= 0;
const FORM = {
  m: [{ st: bit, name: str(20), nick: str(32), ban: nat, back: one }, 'st', 'name', 'nick'], b: [{ till: nat, back: one, off: one }], n: [{ name: str(20), nick: str(32) }, 'name', 'nick'], h: [{ on: bit, pb: one }, 'on'],
  k: [{ n: one }], a: [{ adm: bit, r: one }, 'adm'], i: [{ name: str(200), slow: nat, op: bit, nm: str(20), gs: str(32) }, 'name'], f: [{ img: str(12999) }, 'img'], x: [{ n: one }],
};
const fits = (t, v) => { const [form, ...must] = FORM[t]; return Object.keys(v).every(k => Object.hasOwn(form, k) && form[k](v[k])) && must.every(k => Object.hasOwn(v, k)); };
const some = (list, n, rnd) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
const text = (s, n) => typeof s === 'string' ? s.replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, n) : '';

/**
 * env: me, now(), rnd(), hash(строка) -> hex, sign(hex) -> sig, verify(pub, hex, sig), seal(key, obj) -> строка, open(key, строка) -> obj, newKey(),
 *      send(pub, msg) -> Promise, card(pub) -> строка | null, old(pub) -> true, если там версия, с которой группа не работает, full(ошибка) -> true, если не хватило места, demoted(pub), learn(строка, свой?) -> Promise<pub | null>, seek(pub, сам ли человек попросил) -> Promise<bool>, later(мс, f),
 *      event(ev, body) -> Promise, state(что изменилось), save(), getEv(id), putEv(ev), delEv(id), blob(id) -> Promise<Uint8Array | null>, gotBlob(id, bytes) -> Promise<bool>, parts(id) -> число частей, b64, unb64, sent(id), pause()
 */
export class Mesh {
  constructor(env, g, s = {}) {
    Object.assign(this, { env, g, ops: new Map(), log: new Map(), keys: {}, nb: new Map(), pool: new Set(s.pool || []), want: new Map(), hold: [], ihave: new Map(), job: new Map(), acks: new Map(), rate: new Map(), src: new Map(), since: s.since || 0, anchor: !!s.anchor, thrifty: !!s.thrifty, beat: 0 });
    for (const o of s.ops || []) if (this.form(o)) this.ops.set(o.o, this.bare(o)); for (const [i, ts] of s.log || []) this.log.set(i, ts); Object.assign(this.keys, s.keys); this.mine = s.mine || {}; this.hold = s.hold || []; this.late = s.late || {}; this.quit = new Set(s.quit || []); this.nix = new Map(s.nix || []); this.by = new Map(s.by || []); this.dels = new Map(s.dels || []); this.off = s.off || {}; this.claims = s.claims || []; this.sure = !!s.sure; this.wait = s.wait || []; this.old = s.old || null; this.lostAt = s.lostAt || 0;
    if (s.v !== FORM_V) { this.junk = [...this.log.keys()]; this.log.clear(); this.nix.clear(); this.hold = []; this.mine = {}; this.late = {}; } // журнал прежних версий: номера в нём никто не заверял
    for (const [k, v] of Object.entries(this.keys)) if (!PUB.test(v)) delete this.keys[k]; this.stir(); this.tidy();
  }
  dump() { return { ops: [...this.ops.values()], ...this.rest() }; }
  rest() { return { v: FORM_V, log: [...this.log], by: [...this.by], dels: [...this.dels].slice(-2000), off: this.off, claims: this.claims, sure: this.sure, wait: this.wait, old: this.old, lostAt: this.lostAt, keys: this.keys, pool: [...this.pool].slice(-60), since: this.since, anchor: this.anchor, thrifty: this.thrifty, mine: this.mine, hold: this.hold.slice(-100), late: this.late, quit: [...this.quit].slice(-300), nix: [...this.nix] }; }
  stir() { this.opsNew = this.loose = true; this.cache = this.posts = null; this.dig = this.digOps = null; }
  /* ---------- кто есть кто ---------- */
  get owner() { return this.g.owner; }
  val(o) { return this.ops.get(o)?.v; }
  has(p) { return p === this.owner || this.val('m:' + p)?.st === 1; }
  admin(p) { return p === this.owner || (this.has(p) && this.val('a:' + p)?.adm === 1); }
  get members() { return this.cache ||= [this.owner, ...[...this.ops.values()].filter(o => o.o[0] === 'm' && o.v.st === 1 && o.o.slice(2) !== this.owner).map(o => o.o.slice(2))]; }
  get admins() { return this.members.filter(p => this.admin(p)); }
  /** Опорные участники: их устройства почти всегда в сети, поэтому они ещё и место встречи. Назначает себя каждый сам, поэтому особого доверия к ним нет: см. calm. */
  get anchors() { return this.posts ||= [...this.ops.values()].filter(o => o.o[0] === 'h' && o.v.on === 1 && this.has(o.o.slice(2))).map(o => o.o.slice(2)); }
  // подпись человек меняет сам, а уникальное имя вписал тот, кто его принял: из записи самого человека его не берём
  name(p) { const n = this.val('n:' + p), m = this.val('m:' + p); return m && p !== this.owner ? { name: m.name, nick: n ? n.nick : m.nick } : n || m || null; }
  /** Блокировка лежит отдельно: запись о выходе, которую человек подписал сам, её не сотрёт. Прежние версии пишут её прямо в m:. */
  jail(p) {
    const m = this.ops.get('m:' + p), b = this.ops.get('b:' + p); if (m?.v.st === 1 && (!b || m.at >= b.at)) return null;
    const old = m && m.by !== p && m.v.st === 0 && m.v.ban !== undefined ? m : null, o = !b || (old && old.at > b.at) ? old : b; return !o || o.v.off ? null : { till: (o === b ? o.v.till : o.v.ban) || 0, back: o.v.back === 1 };
  }
  banned(p) { const j = this.jail(p); return !!j && (!j.till || j.till > this.env.now()); }
  /** С какого времени человек в группе: более старое ему не отдаём, что бы он ни просил. */
  floor(p) { const m = this.ops.get('m:' + p); return p !== this.owner && m?.v.st === 1 ? Math.min(m.at, this.env.now()) - FUTURE : 0; }
  get kid() { let best; for (const o of this.ops.values()) if (o.o[0] === 'k' && this.keys[o.o.slice(2)] && (!best || o.at > best.at || (o.at === best.at && o.o > best.o))) best = o; return best?.o.slice(2); }

  /* ---------- записи о составе и правах ---------- */
  opHash(o) { return this.env.hash(JSON.stringify(['rhenym/op', this.g.id, o.o, o.v, o.at, o.by])); }
  bare(o) { return { o: o.o, v: o.v, at: o.at, by: o.by, s: o.s }; } // поля вне подписи не храним и не передаём
  form(o) {
    if (!o || typeof o.o !== 'string' || !Number.isSafeInteger(o.at) || o.at < 1 || !PUB.test(o.by) || !SIG.test(o.s) || !o.v || typeof o.v !== 'object' || Array.isArray(o.v)) return false;
    const [t, k] = [o.o[0], o.o.slice(2)], v = o.v, own = o.by === this.owner; if (!Object.hasOwn(FORM, t) || (t === 'i' || t === 'f' || t === 'x' ? o.o !== t : o.o[1] !== ':' || !(t === 'k' ? KID : PUB).test(k)) || !fits(t, v)) return false;
    if (t === 'm') return own || (k !== this.owner && (o.by !== k || (v.st === 0 && v.back === undefined && v.ban === undefined))); // о себе можно сказать только «я вышел»
    if (t === 'b') return k !== this.owner && o.by !== k; if (t === 'n' || t === 'h') return o.by === k; return t === 'k' || own;
  }
  // часы у людей спешат: из-за нескольких минут состав от создателя и сообщения терять нельзя
  shape(o) { return this.form(o) && o.at <= this.env.now() + AHEAD; }
  // право подписавшего: создатель может всё, администратор меняет состав и ключ, но не трогает других администраторов; участник может только выйти.
  // Смотрим на права сейчас: время в записи ставит сам подписавший, поэтому бывшему администратору не верим и задним числом
  right(o) {
    const t = o.o[0], k = o.o.slice(2); if (o.by === this.owner) return true; if (t === 'n' || t === 'h') return o.by === k && this.has(k); if (t === 'm' && o.by === k) return o.v.st === 0 && this.ops.has(o.o);
    const a = this.ops.get('a:' + o.by); if (!this.admin(o.by) || o.at < a.at) return false; return t === 'k' || ((t === 'm' || t === 'b') && this.val('a:' + k)?.adm !== 1);
  }
  /** Подпись и личные отметки храним, только пока человек в группе. */
  tidy() { for (const o of [...this.ops.keys()]) if ((o[0] === 'n' || o[0] === 'h') && !this.has(o.slice(2))) this.ops.delete(o); this.cache = this.posts = null; }
  newer(o) { const h = this.ops.get(o.o); if (!h && o.o[0] === 'k') { const ks = this.keyOps(); if (ks.length >= KEYS && o.at <= ks[KEYS - 1].at) return false; } return !h || o.at > h.at || (o.at === h.at && o.s > h.s); }
  /** Принимаем записи. trust: пришли прямо от создателя, подпись каждой можно не проверять. Возвращает те, что были новыми. */
  async take(list, trust) {
    const fresh = [], rank = o => o?.o?.[0] === 'a' ? 0 : o?.o?.[0] === 'm' ? o.by === this.owner ? 1 : 3 : o?.o?.[0] === 'k' ? 2 : 4; let n = 0; const best = new Map(); for (const x of list) { const k = x?.o + '|' + x?.by, h = best.get(k); if (typeof x?.o === 'string' && (!h || x.at > h.at)) best.set(k, x); } // сотни версий одной записи в письме не нужны
    let todo = [...best.values()].sort((a, b) => rank(a) - rank(b));
    // право подписавшего может подтвердить запись из этого же письма, поэтому отложенное пробуем ещё раз
    for (let turn = 0, more = true; more && turn < 4; turn++) {
      const rest = []; more = false;
      for (const x of todo) {
        if (!this.shape(x) || !this.newer(x)) continue; if (!this.right(x)) { rest.push(x); continue; } const o = this.bare(x); if (!trust) { if (++n % 20 === 0) await this.env.pause(); if (!this.env.verify(o.by, this.opHash(o), o.s)) continue; if (this.later(o)) { this.wait.push(o); if (this.wait.length > 400) this.wait.shift(); continue; } if (!this.seldom(o)) continue; }
        const was = this.ops.get(o.o)?.v; this.ops.set(o.o, o); fresh.push(o); more = true;
        if (o.o[0] === 'm') { const p = o.o.slice(2); if (o.v.st || o.v.ban !== undefined) this.quit.delete(p); else if (o.by === p && was?.st === 1) this.quit.add(p); } if (o.o[0] === 'b' && !o.v.off) this.quit.delete(o.o.slice(2)); // вышел сам: его последние слова ещё могут быть в пути
        if (o.o[0] === 'm' && o.v.st === 0) { const p = o.o.slice(2), near = this.nb.delete(p); this.pool.delete(p); this.ops.delete('n:' + p); this.ops.delete('h:' + p); if (near) this.tell(p, { z: 'e', o: [o] }); } // сначала забываем соседа: ключи группы ему больше не положены
        if (o.o[0] === 'k') for (const old of this.keyOps().slice(KEYS)) this.ops.delete(old.o);
        this.stir(); this.env.state(o, was);
      }
      todo = rest;
    }
    if (!trust && this.env.me === this.owner) for (const x of todo) if (this.shape(x)) this.claim(this.bare(x));
    if (fresh.length) this.env.save(); return fresh;
  }
  /** Подпись и отметку о себе человек меняет сам, и каждая расходится по всей группе. Чаще нескольких раз за десять минут не берём. */
  seldom(o) {
    if ((o.o[0] !== 'n' && o.o[0] !== 'h') || o.by === this.env.me) return true; const t = this.env.now(), R = this.notes ||= new Map(), l = (R.get(o.o) || []).filter(x => t - x < 10 * MIN); if (l.length >= NOTES) return false; l.push(t); R.set(o.o, l); if (R.size > 2000) R.delete(R.keys().next().value); return true;
  }
  /**
   * Создатель загрузил старую копию и может не знать, что администратора уже сняли. Записи администраторов откладываем, пока не сверимся с двумя людьми, которых принял он сам.
   */
  later(o) { return !!this.old && o.by !== this.owner && o.by !== o.o.slice(2) && 'kmb'.includes(o.o[0]); }
  fromCopy() { if (this.env.me === this.owner && this.admins.length > 1) { this.old = { t: this.env.now(), met: {} }; this.wait = []; this.env.save(); } }
  async recheck() {
    if (!this.old) return; const t = this.env.now(), l = Object.entries(this.old.met).filter(([p, x]) => t - x > TRUST && this.has(p)); if (l.length < 2 && t - this.old.t < DAY) return;
    const sure = l.length >= 2, w = this.wait; this.old = null; this.wait = []; if (sure) await this.take(w); else for (const o of w) this.claim(o, true); this.loose = true; this.env.state({ o: 'claims' }); this.env.save();
  }
  /** Запись о приёме от бывшего администратора. Без создателя она силы не имеет: может, человека приняли честно, но узнали мы об этом поздно. */
  claim(o, any) {
    const p = o.o.slice(2), a = this.ops.get('a:' + o.by); if (o.o[0] !== 'm' || o.v.st !== 1 || o.by === p || this.has(p) || this.banned(p) || !(any || a) || this.claims.length >= CLAIMS || this.claims.some(c => c.p === p) || !this.env.verify(o.by, this.opHash(o), o.s)) return;
    const m = this.ops.get('m:' + p); if (m && m.at > o.at) return; this.claims.push({ p, by: o.by, at: o.at, name: o.v.name, nick: o.v.nick }); this.env.state({ o: 'claims' }); this.env.save();
  }
  settleClaim(p) { const n = this.claims.length; this.claims = this.claims.filter(c => c.p !== p); if (n !== this.claims.length) this.env.save(); }
  keyOps() { return [...this.ops.values()].filter(o => o.o[0] === 'k').sort((a, b) => b.at - a.at || (a.o < b.o ? 1 : -1)); }
  // новый ключ всегда новее прежних, даже если прежний выпустили с временем из будущего
  make(o, v, at = Math.max(this.env.now(), (this.ops.get(o)?.at || 0) + 1, o[0] === 'k' ? (this.keyOps()[0]?.at || 0) + 1 : 0, this.ops.get('a:' + this.env.me)?.at || 0)) { const x = { o, v, at, by: this.env.me }; x.s = this.env.sign(this.opHash(x)); return x; }
  /** Часы спешили, и свои записи получили время из будущего: остальные их не берут. Подписываем заново нынешним. */
  async rewind() { const t = this.env.now(), l = [...this.ops.values()].filter(o => o.by === this.env.me && o.at > t + AHEAD); if (!l.length) return; for (const o of l) this.ops.delete(o.o); const ok = await this.take(l.map(o => this.make(o.o, o.v)), true); this.spread([], ok); }
  async set(list) { const os = list.map(([o, v]) => this.make(o, v)), ok = await this.take(os, true); this.spread([], ok); return ok; }
  /**
   * Создатель переподписывает то, что подписали люди без нынешних прав: снятый или вышедший администратор и те, кто вышел сам. Иначе новички этих записей не примут.
   * Время записи почти не меняем, чтобы не перебить более новую, о которой мы ещё не знаем. Администраторы так закрывают только давние выходы.
   */
  async adopt() {
    const me = this.env.me, own = me === this.owner; if (!this.loose || !this.admin(me) || this.old) return []; this.loose = false; const t = this.env.now(), kid = this.kid, out = []; let left = false; const again = (o, v = o.v) => out.push(this.make(o.o, v, o.at + 1));
    for (const o of this.ops.values()) {
      const c = o.o[0], k = o.o.slice(2); if (o.by === this.owner) { if (own && c === 'a' && ((o.v.adm === 0 && !o.v.r) || (o.v.adm === 1 && !this.has(k)))) { if (o.v.adm === 1) this.env.demoted?.(k); again(o, { adm: 0, r: 1 }); } continue; }
      if (c === 'm' && o.by === k) { if (own || this.val('a:' + k)?.adm !== 1) { if (t - o.at > LEAVE) { again(o); if (own) left = true; } else this.loose = true; } } // не сразу: по собственной записи ушедшего отставшие ещё примут его последние сообщения
      else if (own && (c === 'k' || c === 'm' || c === 'b') && (!this.admin(o.by) || this.val('a:' + k)?.adm === 1)) again(o);
    }
    // блокировки прежних версий лежали только в записи о составе, и выход через второй аккаунт их снимал
    if (own) for (const o of this.ops.values()) if (o.o[0] === 'm' && o.v.st === 0 && o.v.ban !== undefined && o.by !== o.o.slice(2) && !this.ops.has('b:' + o.o.slice(2)) && !(o.v.ban && o.v.ban <= t)) out.push(this.make('b:' + o.o.slice(2), { till: o.v.ban, ...(o.v.back && { back: 1 }) }, o.at));
    const loose = this.loose; let ok = await this.take(out, true); this.loose = loose; if (own && kid && (left || this.kid !== kid)) ok = [...ok, ...await this.take([this.make(...this.newKeyOp())], true)]; if (ok.length) this.spread([], ok); return ok;
  }
  /** Создатель снимает администратора: сначала заверяет всё, что тот подписал, и рассылает. Записи о снятии пойдут следом, иначе у отставших честные участники остались бы без заверения. */
  async vouch(p) {
    if (this.env.me !== this.owner) return; const out = [...this.ops.values()].filter(o => o.by === p && o.o.slice(2) !== p && 'kmb'.includes(o.o[0])).map(o => this.make(o.o, o.v, o.at + 1)), ok = await this.take(out, true);
    for (let i = 0; i < ok.length; i += 300) this.spread([], ok.slice(i, i + 300));
  }
  /**
   * Записи снятого администратора, которые создатель не переподписал: он сделал их уже без прав. Ждём десять минут на связи: заверенные записи могли ещё не дойти.
   * Запись о себе не стираем: может, нас приняли честно. Если за сутки её не заверили, группа закроется с объяснением.
   */
  purge(dt = 0) {
    const t = this.env.now(), me = this.env.me, loose = o => 'kmb'.includes(o.o[0]) && o.by !== this.owner && o.by !== o.o.slice(2) && !this.admin(o.by) && this.val('a:' + o.by)?.adm === 0, all = [...this.ops.values()].filter(loose), by = new Set(all.map(o => o.by));
    for (const p in this.off) if (!by.has(p)) delete this.off[p]; for (const p of by) this.off[p] = (this.off[p] || 0) + dt;
    const mine = all.find(o => o.o === 'm:' + me); if (!mine) this.lostAt = 0; else if (!this.lostAt) { this.lostAt = t; this.env.save(); } else if (t - this.lostAt > DAY && this.off[mine.by] > 10 * MIN) { this.lostAt = 0; this.env.state({ o: 'orphan' }); }
    if (this.old) return; const bad = all.filter(o => o !== mine && this.off[o.by] > 10 * MIN); if (!bad.length) return;
    if (me === this.owner) for (const o of bad) this.claims.length < CLAIMS && o.o[0] === 'm' && o.v.st === 1 && this.claims.push({ p: o.o.slice(2), by: o.by, at: o.at, name: o.v.name, nick: o.v.nick });
    for (const o of bad) this.ops.delete(o.o); this.stir(); this.tidy(); this.env.state({ o: 'gone' }); this.env.save();
  }
  newKeyOp() { const k = this.env.newKey(), kid = this.env.hash(k).slice(0, 16); this.keys[kid] = k; return ['k:' + kid, { n: 1 }]; }
  async learnKeys(k) { let n = 0; for (const [kid, key] of Object.entries(k || {}).slice(0, 30)) if (KID.test(kid) && !this.keys[kid] && typeof key === 'string' && PUB.test(key) && this.env.hash(key).slice(0, 16) === kid && this.ops.has('k:' + kid)) { this.keys[kid] = key; n++; } if (n) { this.trimKeys(); this.env.save(); const h = this.hold; this.hold = []; for (const x of h) await this.accept(x.e, x.f); } }
  trimKeys() { const ks = Object.keys(this.keys).sort((a, b) => (this.ops.get('k:' + b)?.at || 0) - (this.ops.get('k:' + a)?.at || 0)); for (const k of ks.slice(25)) { delete this.keys[k]; } }

  /* ---------- события ---------- */
  // текст входит в отпечаток своим отпечатком: от стёртого сообщения остаётся запись, которую всё ещё можно проверить
  evHash(e) { return this.env.hash(JSON.stringify(['rhenym/ev2', this.g.id, e.a, e.ts, e.k, e.c === undefined ? e.h : this.env.hash(e.c)])); }
  /** Готовим событие заранее: его номер нужен раньше, чем оно уйдёт. */
  forge(body, ts = this.env.now()) {
    const k = this.kid; if (!k) throw Error('Список участников ещё загружается'); const e = { a: this.env.me, ts, k, c: this.env.seal(this.keys[k], body) }; if (e.c.length > EV_MAX) throw Error('Сообщение слишком большое для группы');
    const h = this.evHash(e); return { i: h.slice(0, 24), ...e, s: this.env.sign(h) };
  }
  async emit(e) { await this.env.putEv(e); this.log.set(e.i, e.ts); this.by.set(e.i, e.a.slice(0, 16)); this.dig = null; this.mine[e.i] = { n: 0, next: 0, ts: e.ts }; this.env.save(); this.spread([e], []); return e; }
  /** Сообщение удалили у всех: текст стираем и здесь, а отставшим вместо него отдаём подписанное удаление. by — кто удалил. */
  async bury(id, del, by) {
    const o = this.dels.get(id); if (o && o[1] === by) return; this.dels.set(id, [del, by]); if (this.dels.size > 2500) for (const k of [...this.dels.keys()].slice(0, 500)) this.dels.delete(k);
    if (!this.log.has(id)) return; const e = await this.env.getEv(id); if (e?.c !== undefined && this.mayErase(e.a, by)) { const { c, ...x } = e; await this.env.putEv({ ...x, h: this.env.hash(c) }); } this.env.save();
  }
  mayErase(author, by) { return by === author || this.admin(by); }
  cutoff() { return Math.max(this.since, this.env.now() - (this.anchor ? KEEP_ANCHOR : KEEP)); }
  /** Новое событие: проверить, сохранить, показать, передать дальше. */
  async accept(x, from) {
    if (!x || !ID.test(x.i) || !PUB.test(x.a) || !Number.isInteger(x.ts) || !KID.test(x.k) || !SIG.test(x.s) || !(x.c === undefined ? PUB.test(x.h) : typeof x.c === 'string' && x.c.length <= EV_MAX)) return false;
    const e = { i: x.i, a: x.a, ts: x.ts, k: x.k, ...(x.c === undefined ? { h: x.h } : { c: x.c }), s: x.s }; // дальше идёт только то, что покрыто подписью
    if (this.log.has(e.i)) return false; if (e.ts < this.cutoff() || e.ts > this.env.now() + AHEAD) return false; const h = this.evHash(e); if (h.slice(0, 24) !== e.i) return false; this.want.delete(e.i);
    const m = this.ops.get('m:' + e.a), out = !this.has(e.a) && !(m && this.quit.has(e.a) && e.ts < m.at && this.env.now() - m.at < DAY); if (out && !m) { this.keep(e, from, h); return false; } // состав ещё не догрузился: подождём
    if (!this.env.verify(e.a, h, e.s)) return false; const key = this.keys[e.k]; if (!key && !out && e.c !== undefined) { this.keep(e, from, h); return false; }
    const t = this.env.now(), r = (this.rate.get(e.a) || []).filter(x => t - x < MIN); if (r.length >= 60) return false; r.push(t); this.rate.set(e.a, r); // один участник не завалит всех
    // человека исключили, а его сообщение пришло после этого. Время в нём ставил он сам, поэтому не верим и прежнему. Номер запоминаем, чтобы соседи не присылали его снова и снова
    if (out) { this.log.set(e.i, e.ts); this.nix.set(e.i, e.a); if (this.nix.size > 500) { const i = this.nix.keys().next().value; this.nix.delete(i); this.log.delete(i); } this.dig = null; this.env.save(); return false; }
    const del = this.dels.get(e.i), dead = del && this.mayErase(e.a, del[1]); if (e.c === undefined && !dead) return false; // текста нет, а удаления мы не видели: сосед мог стереть его сам
    let body; if (!dead) try { body = this.env.open(key, e.c); } catch { return false; }
    await this.env.putEv(dead && e.c !== undefined ? { i: e.i, a: e.a, ts: e.ts, k: e.k, h: this.env.hash(e.c), s: e.s } : e); this.log.set(e.i, e.ts); this.by.set(e.i, e.a.slice(0, 16)); this.dig = null; this.src.set(e.i, from); if (this.src.size > 500) this.src.delete(this.src.keys().next().value);
    // сообщение не записалось: забываем его, чтобы соседи прислали ещё раз
    if (!dead) try { await this.env.event(e, body, from); } catch (err) { if (this.env.full?.(err)) { this.log.delete(e.i); this.by.delete(e.i); this.dig = null; await this.env.delEv(e.i).catch(() => {}); return false; } }
    this.env.save(); this.spread([e], [], from); return true;
  }
  keep(e, f, h) { if (!this.env.verify(e.a, h, e.s)) return; if (!this.hold.some(x => x.e.i === e.i) && this.hold.filter(x => x.f === f).length < HOLD) { this.hold.push({ e, f }); if (this.hold.length > 200) this.hold.shift(); this.beatSoon(f); } }
  async retryHold() { const h = this.hold.filter(x => x.e.ts > this.env.now() - DAY); this.hold = []; for (const x of h) await this.accept(x.e, x.f); }

  /* ---------- рассылка ---------- */
  // вместе с письмом сосед получает ключи группы, которых у него ещё не было: новичок — только нынешний
  tell(p, msg) {
    const n = this.nb.get(p), kid = this.kid;
    if (n && kid && n.k !== kid && (msg.e || msg.o || msg.hi)) { const from = Math.max(n.s || 0, this.floor(p)), ks = Object.keys(this.keys).filter(k => k === kid || (this.ops.get('k:' + k)?.at || 0) >= from); msg = { ...msg, k: Object.fromEntries(ks.map(k => [k, this.keys[k]])), o: [...new Set([...(msg.o || []), ...ks.map(k => this.ops.get('k:' + k)).filter(Boolean)])] }; n.k = kid; }
    this.stat = (this.stat || 0) + 1; const no = () => { if (n) n.k = null; }; try { return Promise.resolve(this.env.send(p, { t: 'mz', g: this.g.id, ...msg })).catch(no); } catch { no(); return Promise.resolve(); } // сбой на одном соседе не прерывает рассылку остальным
  }
  /** Сколько знаков отдаём одному соседу за десять минут: короткая просьба не должна выкачивать мегабайты снова и снова. */
  spend(p, n, max = 6e6) { const t = this.env.now(), k = (max > 6e6 ? 'f' : '') + p, M = this.paid_ ||= new Map(); let x = M.get(k); if (!x || t - x.t > 10 * MIN) { if (M.size > 200) for (const [q, y] of M) if (t - y.t > 10 * MIN) M.delete(q); M.set(k, x = { t, n: 0 }); } if (x.n > max) return false; x.n += n; return true; }
  // часть соседей получает сразу целиком, остальным уходит короткая отметка «у меня это есть»
  spread(ev, ops, from) {
    if (this.thrifty && from) return; const own = !from, ns = [...this.nb].filter(([p]) => p !== from), sure = ([, n]) => !n.miss, eager = ns.filter(([, n]) => !n.lazy);
    // молчащий сосед мог уйти из сети: вместо него берём того, кто отвечал недавно
    const need = own ? EAGER + 1 : 2, now = eager; let ok = eager.filter(x => sure(x)).length; if (ok < need) for (const x of ns.filter(x => x[1].lazy && sure(x)).sort((a, b) => b[1].at - a[1].at)) { if (ok >= need) break; now.push(x); ok++; } for (const [p] of now) this.tell(p, { z: 'e', ...(ev.length && { e: ev }), ...(ops.length && { o: ops }) });
    const got = new Set(now.map(x => x[0])); for (const [p] of ns) if (!got.has(p)) { const h = this.ihave.get(p) || { e: [], o: [] }; for (const e of ev) h.e.push(e.i); h.o.push(...ops); this.ihave.set(p, h); }
    if (this.ihave.size && !this.soon) { this.soon = 1; this.env.later(2000, () => { this.soon = 0; for (const [p, h] of this.ihave) if (this.nb.has(p)) this.tell(p, h.o.length ? { z: 'e', h: h.e, o: h.o } : { z: 'h', h: h.e }); this.ihave.clear(); }); }
  }
  heard(from, ids) {
    let n = 0, mine = 0; for (const w of this.want.values()) if (w.from[0] === from) mine++; for (const i of (Array.isArray(ids) ? ids : []).slice(0, 400)) { if (!ID.test(i) || this.log.has(i)) continue; let w = this.want.get(i); if (!w) { if (mine++ >= WANT) continue; w = { from: [], n: 0 }; } if (!w.from.includes(from)) w.from.push(from); this.want.set(i, w); n++; }
    if (n) this.env.later(7000, () => this.ask());
  }
  // отметка пришла, а само сообщение нет: просим его и дальше берём у этого соседа сразу целиком
  ask() {
    const by = new Map(), t = this.env.now(); for (const [i, w] of this.want) { if (this.log.has(i) || w.n > 6) { this.want.delete(i); continue; } if (w.at && t - w.at < 10000) continue; const p = w.from[w.n % w.from.length]; w.n++; w.at = t; if (!by.has(p)) by.set(p, []); by.get(p).push(i); }
    for (const [p, w] of by) { const n = this.nb.get(p); if (n) n.lazy = false; this.tell(p, { z: 'w', w }); } if (this.want.size && by.size) this.env.later(10500, () => this.ask());
  }
  async serve(p, ids) {
    const low = this.floor(p); ids = [...new Set(ids)].filter(i => this.log.get(i) >= low); if (this.thrifty) ids = ids.filter(i => this.mine[i]); let e = [], size = 0; for (const i of ids.slice(0, 400)) { if (!this.log.has(i)) continue; const x = await this.env.getEv(i); if (!x) continue; const z = x.c === undefined && this.dels.get(i), d = z && await this.env.getEv(z[0]); if (x.c === undefined && !d?.c) continue; if (d) { if (!e.some(y => y.i === d.i)) { e.push(d); size += d.c.length + 300; } e.push(x); size += 300; continue; } if (!this.spend(p, x.c.length + 300)) break; if (size && size + x.c.length > FULL) { await this.tell(p, { z: 'e', e, s: 1 }); e = []; size = 0; } e.push(x); size += x.c.length + 300; } if (e.length) await this.tell(p, { z: 'e', e, s: 1 });
  }

  /* ---------- сверка: у кого чего не хватает ---------- */
  digest(since) { const c = Math.max(since || 0, Math.floor(this.env.now() / 3600000) * 3600000 - 2 * DAY), h = this.env.hash([...this.log].filter(x => x[1] >= c).map(x => x[0].slice(0, 10)).sort().join('')).slice(0, 12); return h; }
  opsDigest() { return this.digOps ||= this.env.hash([...this.ops.values()].map(o => o.o + o.at + o.s.slice(0, 8)).sort().join()).slice(0, 12); }
  short(o) { return this.env.hash(o).slice(0, 10); }
  listLog(since) { const l = [...this.log].filter(x => x[1] >= Math.max(since || 0, this.cutoff())).sort((a, b) => a[1] - b[1]).slice(-400); return { l: l.map(x => x[0].slice(0, 10)).join(''), b: l.length < 400 ? 0 : l[0][1] }; }
  // длинный список уходит частями: op — первый знак номеров, которые в этой части
  listOps() { const l = [...this.ops.values()].map(o => this.short(o.o) + o.at.toString(16).padStart(12, '0')); return l.length < 9000 ? [{ os: l.join('') }] : [...'0123456789abcdef'].map(c => ({ op: c, os: l.filter(s => s[0] === c).join('') })); }
  hello(p, x = {}) {
    const m = this.ops.get('m:' + this.env.me), n = this.nb.get(p); if (n) { n.asked = this.env.now(); n.miss = (n.miss || 0) + 1; }
    const live = [...this.nb].filter(([q, n]) => q !== p && this.env.card(q) && !n.miss).map(([q]) => q);
    return this.tell(p, { z: 'i', hi: 1, d: this.digest(Math.max(this.since, n?.s || 0)), q: this.opsDigest(), s: this.since, n: this.nb.size, ...(this.anchor && { a: 1 }), ...(this.thrifty && { f: 1 }), c: some(live, 4, this.env.rnd).map(q => this.env.card(q)), ...(m && { p: m }), ...x });
  }
  beatSoon(p) { if (this.beating) return; this.beating = 1; this.env.later(4000, () => { this.beating = 0; const q = p && this.nb.has(p) ? p : some(this.nb.keys(), 1, this.env.rnd)[0]; if (q) this.hello(q); }); }
  scouts() { const e = this.env; return [...new Set([...some(this.anchors, 2, e.rnd), ...some(this.admins, 2, e.rnd), ...some(this.members, 4, e.rnd)])].filter(p => p !== e.me && !this.nb.has(p)); }
  /** Сколько времени рядом нет ни одного отвечающего соседа. */
  aloneFor() { return this.lost && ![...this.nb.values()].some(n => !n.miss || n.miss < 2) ? this.env.now() - this.lost : 0; }
  /** Раз в несколько секунд: найти соседей, проверить живых, добить своё неотправленное. */
  async tick() {
    const t = this.env.now(), e = this.env; if (this.val('x') || !this.has(e.me)) { this.nb.clear(); return; }
    await this.recheck(); await this.adopt(); this.purge(this.last && [...this.nb.values()].some(n => !n.miss) ? Math.min(t - this.last, 90000) : 0);
    if (this.last && t - this.last > 90000) this.wake(); this.last = t; // телефон спал
    if (!this.sure && e.me !== this.owner && t > (this.sureAt || 0)) { this.sureAt = t + 10 * MIN; if (e.card(this.owner) && !this.nb.has(this.owner)) this.hello(this.owner); } // пригласить могли и в чужую копию группы: ждём слова создателя
    for (const [p, n] of this.nb) if (n.miss >= 4) { this.nb.delete(p); (this.tired ||= new Map()).set(p, t); }
    for (const [p, at] of this.tired || []) if (t - at > 30 * MIN) this.tired.delete(p);
    if ([...this.nb.values()].some(n => !(n.miss > 1))) this.lost = 0; else this.lost ||= t;
    const strong = [...this.nb.values()].filter(n => !n.leaf && !(n.miss > 1)).length, goal = Math.min(D, this.members.length - 1);
    const posts = this.anchors.filter(p => p !== e.me), lone = posts.length && !posts.some(p => this.nb.has(p)); // хотя бы один опорный среди соседей
    if ((strong < goal || lone) && t >= (this.seekAt || 0)) {
      this.seekAt = t + (strong > 1 ? 15000 : 8000); const fit = p => p !== e.me && !e.old?.(p) && this.has(p) && !this.nb.has(p) && !this.tired?.has(p) && e.card(p), pool = [...this.pool].filter(fit), pick = [];
      const add = list => { for (const p of list) if (!pick.includes(p)) pick.push(p); }; if (lone) add(some(posts.filter(fit), 1, e.rnd));
      if (strong < goal) { add(some(pool.slice(-12), goal - strong + 1, e.rnd)); if (pick.length < goal - strong + 2) add(some([...pool, ...this.members.filter(fit)], goal - strong + 2 - pick.length, e.rnd)); } // сначала те, кого соседи недавно видели в сети
      if (!pick.length && !strong && t > (this.againAt || 0)) { this.againAt = t + 30000; this.tired?.clear(); this.seekAt = t + 1000; } // остались одни: обходим всех заново
      for (const p of pick) { (this.trying ||= new Map()).set(p, t); this.hello(p, { r: 1 }); (this.tired ||= new Map()).set(p, t - (posts.includes(p) ? 29 : 26) * MIN); }
      // знакомых адресов мало: спрашиваем, где теперь опорные участники, администраторы и несколько случайных людей
      if ((pick.length < 2 || (lone && !posts.some(p => e.card(p)))) && t >= (this.findAt || 0)) { this.findAt = t + 2 * MIN; for (const p of this.scouts()) e.seek(p).then(ok => { if (ok) { this.tired?.delete(p); this.pool.add(p); this.seekAt = 0; } }).catch(() => {}); }
    }
    if (t >= this.beat && this.nb.size) { this.beat = t + (1 + e.rnd() / 4) * (e.beat || 4 * MIN); for (const p of this.nb.keys()) this.hello(p); }
    for (const [p, n] of this.nb) if (n.miss && n.miss < 4 && t - n.asked > (n.miss > 1 ? 60000 : 25000)) this.hello(p);
    // своё сообщение: соседи должны подтвердить, что взяли его
    for (const [i, m] of Object.entries(this.mine)) { if (t - m.ts > DAY) { delete this.mine[i]; e.save(); continue; } if (m.next > t || !this.nb.size) continue; m.next = t + [20000, 45000, 2 * MIN, 10 * MIN, 60 * MIN][Math.min(m.n, 4)]; if (m.n++) { const x = await e.getEv(i), got = this.acks.get(i) || new Set(); if (x) for (const p of some([...this.nb.keys()].filter(p => !got.has(p)), 3, e.rnd)) this.tell(p, { z: 'e', e: [x], y: 1 }); } }
    this.jobs(t); if (this.hold.length && t > (this.holdAt || 0)) { this.holdAt = t + 30000; await this.retryHold(); } if (t > (this.trimAt || 0)) { this.trimAt = t + 60 * MIN; await this.trim(); }
  }
  /** Места не хватает: первым теряет старое тот, кто занял больше всех. Иначе один участник вытеснил бы чужую переписку. */
  async trim() {
    for (const i of (this.junk || []).splice(0)) await this.env.delEv(i); const c = this.env.now() - (this.anchor ? KEEP_ANCHOR : KEEP), max = this.anchor ? LOG_ANCHOR : LOG, by = new Map(), drop = [], who = i => this.nix.has(i) ? '' : this.by.get(i) || '';
    for (const [i, ts] of [...this.log].sort((a, b) => a[1] - b[1])) if (ts < c) drop.push(i); else { const k = who(i); if (!by.has(k)) by.set(k, []); by.get(k).push([i, ts]); }
    let over = this.log.size - drop.length - max; while (over-- > 0) { const all = [...by.values()].filter(l => l.length), top = all.reduce((a, b) => b.length > a.length ? b : a), l = top.length > max / 10 ? top : all.reduce((a, b) => b[0][1] < a[0][1] ? b : a); drop.push(l.shift()[0]); }
    for (const i of drop) { this.log.delete(i); this.nix.delete(i); this.by.delete(i); this.dels.delete(i); await this.env.delEv(i); } if (drop.length) { this.dig = null; this.env.save(); }
  }
  /** Связь появилась снова: соседей и их сведения проверяем сразу. */
  wake() { this.beat = this.seekAt = this.findAt = this.lost = 0; this.tired?.clear(); for (const n of this.nb.values()) { n.miss = 0; n.k = null; } }
  isLate(p) { const n = this.nb.get(p); if (n) { n.miss = 0; n.at = this.env.now(); } }

  /** Письмо от участника. Оно пришло лично от from: это уже проверено снаружи. */
  async on(from, m) {
    // от неучастника берём только подписанное создателем и администраторами: сам о себе он ничего добавить не может
    const inside = this.has(from), mine = o => typeof o?.o === 'string' && o.by === o.o.slice(2);
    if (!inside && m.p && m.p.o === 'm:' + from && !mine(m.p)) { const f = await this.take([m.p]); if (f.length) this.spread([], f, from); }
    if (m.o || m.k) { const f = await this.take((Array.isArray(m.o) ? m.o : []).slice(0, 400).filter(o => inside || this.has(from) || !mine(o)), from === this.owner); if (f.length && !m.s) this.spread([], f, from); if (this.has(from)) await this.learnKeys(m.k); if (f.length) await this.retryHold(); }
    const gone = o => o && o.by !== this.owner && !this.admin(o.by) ? [this.ops.get('a:' + o.by), this.ops.get('m:' + o.by)].filter(Boolean) : []; // человека принял бывший администратор: говорим ему об этом
    if (!this.has(from) && m.z === 'i' && !this.ops.get('m:' + from) && this.form(m.p) && m.p.o === 'm:' + from && m.p.v.st === 1) { const o = gone(m.p); if (o.length) this.tell(from, { z: 'e', o }); }
    if (!this.has(from)) { const o = this.ops.get('m:' + from); if (o && m.z === 'i') this.tell(from, { z: 'e', o: [o, this.ops.get('b:' + from), this.ops.get('a:' + o.by), this.ops.get('m:' + o.by)].filter(Boolean) }); return; }
    if (!this.has(this.env.me)) return; this.isLate(from); const n = this.nb.get(from);
    if (from === this.owner && !this.sure && (m.z === 'i' || m.z === 'd')) { this.sure = true; this.env.state({ o: 'sure' }); this.env.save(); } // создатель отвечает нам как участнику
    if (this.old && m.z !== 'd' && !this.old.met[from] && from !== this.owner && !this.admin(from) && this.ops.get('m:' + from)?.by === this.owner) { this.old.met[from] = this.env.now(); this.env.save(); }
    if (m.z === 'e') {
      let dup = 0, fresh = 0; const ids = []; for (const e of (Array.isArray(m.e) ? m.e : []).slice(0, 100)) { if (e && this.log.has(e.i)) dup++; else if (await this.accept(e, from)) fresh++; if (e && this.log.has(e.i)) ids.push(e.i); }
      if (m.h) this.heard(from, m.h); if (ids.length) { if (m.y || m.e.some(e => e?.a === from)) this.tell(from, { z: 'a', a: ids }); }
      if (n && !m.s) { if (dup && !fresh && !m.y) { if ([...this.nb.values()].filter(x => !x.lazy).length > 1) { n.lazy = true; this.tell(from, { z: 'u' }); } } else if (fresh) n.lazy = false; }
    } else if (m.z === 'h') this.heard(from, m.h);
    else if (m.z === 'w') { if (n) n.lazy = false; if (Array.isArray(m.w)) await this.serve(from, m.w.filter(i => ID.test(i))); }
    else if (m.z === 'u') { if (n) n.lazy = true; }
    else if (m.z === 'a') { for (const i of (Array.isArray(m.a) ? m.a : []).slice(0, 100)) if (this.mine[i]) { const s = this.acks.get(i) || new Set(); s.add(from); this.acks.set(i, s); if (s.size >= Math.min(2, this.nb.size)) { delete this.mine[i]; this.acks.delete(i); this.env.sent(i); this.env.save(); } } }
    else if (m.z === 'd') { this.nb.delete(from); }
    else if (m.z === 'i') await this.onHello(from, m);
    else if (m.z === 'l') await this.onList(from, m);
    else if (m.z === 'b') await this.onWantBlob(from, m);
    else if (m.z === 'p') await this.onPart(from, m);
  }
  /** Кого из соседей не отпускаем: не больше трёх опорных, сначала администраторов. Иначе самозваные опорные заняли бы все места и отрезали бы телефон от остальных. */
  calm() { return new Set([...this.nb].filter(([, x]) => x.anchor).map(([q]) => q).sort((a, b) => this.admin(b) - this.admin(a)).slice(0, 3)); }
  async onHello(from, m) {
    for (const c of (Array.isArray(m.c) ? m.c : []).slice(0, 5)) { const p = await this.env.learn(c, q => this.has(q)); if (p && p !== this.env.me) { this.pool.delete(p); this.pool.add(p); this.tired?.delete(p); } } if (this.pool.size > 80) for (const p of [...this.pool].slice(0, this.pool.size - 80)) this.pool.delete(p);
    let n = this.nb.get(from); const mine = this.trying?.has(from);
    if (!n && m.no) { this.trying?.delete(from); return; }
    if (!n) {
      const max = this.anchor ? D_ANCHOR : D_MAX, busy = this.nb.size >= max;
      if (busy && !((m.n || 0) < 2 && this.nb.size < max + 4)) { this.tell(from, { z: 'i', no: 1, c: some([...this.nb.keys()].filter(q => this.env.card(q)), 5, this.env.rnd).map(q => this.env.card(q)) }); return; }
      if (!m.r && !mine) { this.tell(from, { z: 'd' }); return; } n = { at: this.env.now(), miss: 0, lazy: [...this.nb.values()].filter(x => !x.lazy).length >= EAGER }; this.nb.set(from, n); this.trying?.delete(from); this.pool.add(from); this.tired?.delete(from);
    }
    n.leaf = !!m.f; n.anchor = !!m.a && this.anchors.includes(from); n.s = Number(m.s) || 0;
    if (m.q !== undefined && m.q !== this.opsDigest()) n.k = null; // отстал от нас: прошлая отправка ключа могла пропасть, пока его не было в сети
    if (m.r || !m.re) this.hello(from, { re: 1 }).then(() => { n.miss = 0; });
    const d = m.d !== undefined && m.d !== this.digest(Math.max(n.s, this.since)), q = m.q !== undefined && m.q !== this.opsDigest();
    if ((d || q) && this.env.now() - (n.listed || 0) > 8000) { n.listed = this.env.now(); const os = q ? this.listOps() : [{}]; this.tell(from, { z: 'l', ...(d && this.listLog(Math.max(n.s, this.floor(from)))), ...os[0], s: this.since }); for (const x of os.slice(1)) this.tell(from, { z: 'l', ...x }); }
    // лишних соседей отпускаем, начиная с тех, у кого их и так много
    if (this.nb.size > (this.anchor ? D_ANCHOR : D_MAX) + 3) { const kept = this.calm(), [p] = [...this.nb].filter(([q]) => q !== from && !kept.has(q)).sort((a, b) => b[1].at - a[1].at)[0] || []; if (p) { this.tell(p, { z: 'd' }); this.nb.delete(p); } }
  }
  async onList(from, m) {
    if (typeof m.l === 'string' && m.l.length <= LOG_ANCHOR * 10) {
      const has = new Set(m.l.match(/.{10}/g) || []), my = new Map([...this.log].map(x => [x[0].slice(0, 10), x])), since = Math.max(Number(m.s) || 0, Number(m.b) || 0, this.env.now() - KEEP, this.floor(from));
      const give = [...my].filter(([s, x]) => !has.has(s) && x[1] >= since).map(([, x]) => x[0]), need = [...has].filter(s => !my.has(s)); await this.serve(from, give); if (need.length) this.tell(from, { z: 'l', w: need.slice(0, 400).join('') });
    }
    if (typeof m.w === 'string') { const w = new Set(m.w.match(/.{10}/g) || []); await this.serve(from, [...this.log.keys()].filter(i => w.has(i.slice(0, 10)))); }
    if (typeof m.os === 'string' && m.os.length < 400000) {
      const his = new Map((m.os.match(/.{22}/g) || []).map(s => [s.slice(0, 10), parseInt(s.slice(10), 16)])), give = [], need = [], mine = new Set(); for (const o of this.ops.values()) { const s = this.short(o.o); if (typeof m.op === 'string' && !s.startsWith(m.op)) continue; const at = his.get(s); mine.add(s); if (at === undefined || at < o.at) give.push(o); else if (at > o.at) need.push(s); } for (const s of his.keys()) if (!mine.has(s)) need.push(s);
      await this.giveOps(from, give); if (need.length) this.tell(from, { z: 'l', y: need.slice(0, 4000).join('') });
    }
    if (typeof m.y === 'string') { const w = new Set(m.y.match(/.{10}/g) || []); await this.giveOps(from, [...this.ops.values()].filter(o => w.has(this.short(o.o)))); }
  }
  async giveOps(p, list) { const r = o => o.o[0] === 'a' ? 0 : o.o[0] === 'm' && o.by === this.owner && this.val('a:' + o.o.slice(2)) ? 1 : 'ki'.includes(o.o[0]) ? 2 : 3; list = [...list].sort((a, b) => r(a) - r(b)); for (let i = 0; i < list.length;) { const o = []; let n = 0; while (i < list.length && n < 30000) { n += JSON.stringify(list[i]).length; o.push(list[i++]); } if (!this.spend(p, n)) return; await this.tell(p, { z: 'e', o, s: 1 }); await this.env.pause(); } }

  /* ---------- фото и файлы: по просьбе, частями, от соседа к соседу до того, у кого они есть ---------- */
  fetch(id, n, first) { const j = this.job.get(id); if (j) { if (first !== null) j.show = true; return; } this.job.set(id, { n, have: {}, by: {}, asked: new Set(), bad: new Set(), from: first || this.src.get(id), ask: [], at: 0, tries: 0, show: first !== null, t0: this.env.now() }); this.jobs(this.env.now()); }
  jobs(t) {
    for (const [id, j] of this.job) {
      if (t - j.t0 > 20 * MIN) { this.job.delete(id); this.env.state({ o: 'blob', id }); continue; } if (t - j.at < (j.tries > 2 ? 25000 : 12000) || !this.nb.size) continue; const all = [...this.nb.keys()].filter(p => !j.ask.includes(p) && !j.bad.has(p) && !this.nb.get(p).leaf), up = all.filter(p => !this.nb.get(p).miss), wait = j.bad.size ? (all.includes(j.only) && j.tries < 4 ? [j.only] : [(j.only = some(up.length ? up : all, 1, this.env.rnd)[0])].filter(Boolean)) : up.length ? up : all; if (!wait.length) continue; if (j.bad.size && j.solo !== wait[0]) { j.solo = wait[0]; j.have = {}; j.by = {}; j.asked = new Set(); j.tries = 1; } // просьбу переслали, но ответа нет: спрашиваем следующего
      const p = j.tries++ === 0 && j.from && wait.includes(j.from) ? j.from : some(wait, 1, this.env.rnd)[0], need = []; for (let i = 0; i < j.n && need.length < 6; i++) if (!j.have[i]) need.push(i); j.at = t; j.asked.add(p); this.tell(p, { z: 'b', m: id, i: need, n: j.n, h: 0 });
    }
  }
  async onWantBlob(p, m) {
    if (!this.log.has(m.m) || this.thrifty || !Array.isArray(m.i)) return; if (this.log.get(m.m) < this.floor(p)) return; const u = await this.env.blob(m.m);
    if (u) { const n = Math.ceil(u.length / PART), t = this.env.now(), R = this.gave ||= new Map(); if (R.size > 3000) R.clear(); for (const i of new Set(m.i.slice(0, 6))) if (Number.isInteger(i) && i >= 0 && i < n) { const k = p + m.m + i, l = (R.get(k) || []).filter(x => t - x < 10 * MIN); if (l.length >= 4 || !this.spend(p, 70000, 4e7) || !this.spend('', 70000, this.anchor ? 6e8 : 8e7)) continue; l.push(t); R.set(k, l); await this.tell(p, { z: 'p', m: m.m, i, n, d: this.env.b64(u.subarray(i * PART, (i + 1) * PART)) }); } return; }
    const n = this.env.parts(m.m); if (!n) return; this.fetch(m.m, n, null); const j = this.job.get(m.m); if (j && !j.ask.includes(p) && j.ask.length < 20) j.ask.push(p);
  }
  async onPart(p, m) {
    const j = this.job.get(m.m); if (!j || !Number.isInteger(m.i) || m.i < 0 || m.i >= j.n || typeof m.d !== 'string' || m.d.length > PART * 1.4 || j.have[m.i] || !j.asked.has(p) || j.bad.has(p) || (j.bad.size && p !== j.solo)) return; j.have[m.i] = m.d; j.by[m.i] = p; const c = Object.keys(j.have).length; this.env.state({ o: 'blob', id: m.m, part: c / j.n });
    if (c < j.n) { if (c % 6 === 0) { j.at = 0; j.from = p; j.tries = 0; this.jobs(this.env.now()); } else j.at = this.env.now(); return; }
    this.job.delete(m.m); let parts = []; try { parts = Array.from({ length: j.n }, (_, i) => this.env.unb64(j.have[i])); } catch {} const u = new Uint8Array(parts.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of parts) { u.set(x, o); o += x.length; }
    const ok = parts.length === j.n && await this.env.gotBlob(m.m, u, j.bad.size >= 3);
    if (!ok && j.bad.size < 3) { // файл не сошёлся. Чьи части испорчены, не видно, поэтому дальше берём его целиком у одного соседа: тогда ясно, кто виноват
      const who = Object.values(j.by), one_ = [...new Set(who)]; j.bad.add(j.solo || (one_.length === 1 ? one_[0] : '')); Object.assign(j, { solo: null, only: null, have: {}, by: {}, asked: new Set(), from: null, at: 0, tries: 1 }); this.job.set(m.m, j); this.jobs(this.env.now()); return;
    }
    if (ok) for (const q of j.ask) for (let i = 0; i < Math.min(6, j.n); i++) await this.tell(q, { z: 'p', m: m.m, i, n: j.n, d: j.have[i] });
    this.env.state({ o: 'blob', id: m.m });
  }
  progress(id) { const j = this.job.get(id); return j ? Object.keys(j.have).length / j.n : null; }
}
export const cleanInfo = v => ({ name: text(v.name, 40) || 'Группа', slow: Number.isInteger(v.slow) && v.slow > 0 && v.slow <= 86400 ? v.slow : 0, open: v.op === 1, ...(typeof v.nm === 'string' && { gname: v.nm }), ...(typeof v.gs === 'string' && { gs: v.gs }) });
