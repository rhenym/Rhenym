// Опросы. Голоса с именами уходят всем участникам, без имён — только создателю опроса, а он рассылает итоги.
import * as C from './crypto.js';
import { sha256 } from '@noble/hashes/sha2.js';

export const OPTIONS = 12;
const text = (s, n) => typeof s === 'string' ? s.replace(/[\p{Cc}\p{Cf}]/gu, ' ').trim().slice(0, n) : '', OID = /^[0-9a-f]{6}$/;
const opts = a => { const seen = new Set(); return (Array.isArray(a) ? a : []).slice(0, OPTIONS).map(o => ({ i: String(o?.i), t: text(o?.t, 100) })).filter(o => OID.test(o.i) && o.t && !seen.has(o.i) && seen.add(o.i)); };
// f: n имена, m несколько ответов, a добавление, c изменение, s случайный порядок; r правильные; e срок
export function cleanPoll(p) {
  if (!p || typeof p !== 'object') return null; const o = opts(p.o), q = text(p.q, 255), f = {}; if (!q || o.length < 2) return null;
  for (const k of ['n', 'm', 'a', 'c', 's']) f[k] = p.f?.[k] ? 1 : 0; const r = Array.isArray(p.r) ? p.r.filter(i => o.some(x => x.i === i)) : [];
  if (r.length) f.a = f.c = 0; return { q, d: text(p.d, 500), o, f, ...(r.length && { r }), e: Number.isFinite(p.e) && p.e > 0 ? p.e : 0, v: {} };
}
export const newOption = t => ({ i: C.hex(C.rnd(3)), t: text(t, 100) });
export const pollBody = p => `Опрос: ${p.q}\n${p.o.map((o, i) => `${i + 1}. ${o.t}`).join('\n')}\nЧтобы голосовать, нужна версия 0.14.`;

// отпечаток учтённого голоса: по нему участники сверяются со списком создателя
const mark = (m, q, x) => C.hex(sha256(new TextEncoder().encode(JSON.stringify(['rhenym/vote', m.id, q, x.at, x.v])))).slice(0, 16), GRACE = TEST ? 300 : 120000, CATCH = TEST ? 1500 : 600000, HASH = /^[0-9a-f]{16}$/;

export const polls = {
  pollHead: m => { const { q, d, o, f, r, e } = m.poll; return { q, d, o, f, ...(r && { r }), e }; },
  pollOwner(p, m) { return m.out ? this.id.pub : m.from || p; },
  pollEnd: m => m.poll.x || m.poll.e || Infinity,
  toAll(p, msg, key) { const k = this.thread(p); if (k.mesh) { this.meshSay(p, msg).catch(() => {}); return; } const o = this.chats[p].find(x => x.id === msg.m && x.poll), a = o && this.author(p, o); for (const q of k.members || [p]) if (q !== this.id.pub && this.card(q)) this.post(q, { ...msg, ...(a && { a }), ...(k.members && { g: p }) }, key, 40); },
  async vote(p, m, ids) {
    const me = this.id.pub, P = m.poll, had = P.v[me]; if (Date.now() >= this.pollEnd(m)) throw Error('Опрос уже завершён'); if (had && !P.f.c) throw Error('В этом опросе ответ изменить нельзя');
    if (this.thread(p)?.state !== 'ok') throw Error('Сначала примите приглашение');
    const v = P.o.map(o => o.i).filter(i => ids.includes(i)); if (!v.length && !had) return; if (v.length > 1 && !P.f.m) v.length = 1;
    const at = Math.max(Date.now(), (had?.at || 0) + 1); P.v[me] = { v, at, ...(had && { p: { v: had.v, at: had.at } }) }; const msg = { t: 'vote', m: m.id, ch: v, at }, own = this.pollOwner(p, m);
    if (P.f.n) this.toAll(p, msg, 'v' + m.id); else if (own === me) this.tally(p, m); else this.post(own, { ...msg, a: own, ...(this.me.groups[p] && { g: p }) }, 'v' + m.id, 40);
    await this.saveChat(p); await this.saveMe(); this.changed(); this.flush();
  },
  counts(m) { const c = {}; let n = 0; if (!m.poll.f.n && !m.poll.mine) { return m.poll.t || { c, n }; } for (const x of Object.values(m.poll.v)) if (x.v.length) { n++; for (const i of x.v) c[i] = (c[i] || 0) + 1; } return { c, n }; },
  /** Итоги анонимного опроса рассылает создатель. Не чаще раза в пять секунд: в большой группе на каждого автора есть предел сообщений, и частая смена одного ответа съела бы его. */
  tally(p, m, last) {
    const L = this.tallies ||= new Map(), t = Date.now(), at = L.get(m) || 0, gap = TEST ? 300 : 5000; if (!last && t - at < gap) { if (at !== Infinity) { L.set(m, Infinity); setTimeout(() => { L.delete(m); if (!m.dead && !m.poll.fin && this.thread(p)) { this.tally(p, m); this.flush(); } }, gap); } return; } L.set(m, t);
    m.poll.mine = 1; const { c, n } = this.counts(m); this.toAll(p, { t: 'pt', m: m.id, c, n, at: Date.now() }, 'pt' + m.id); 
  },
  async addOption(p, m, t) {
    const P = m.poll, o = newOption(t); if (!P.f.a || Date.now() >= this.pollEnd(m)) throw Error('Добавлять варианты нельзя'); if (!o.t) return; if (P.o.length >= OPTIONS) throw Error(`Вариантов может быть не больше ${OPTIONS}`); if (P.o.some(x => x.t.toLowerCase() === o.t.toLowerCase())) throw Error('Такой вариант уже есть');
    P.o.push(o); this.toAll(p, { t: 'po', m: m.id, o }, 'po' + o.i); await this.saveChat(p); await this.saveMe(); this.changed(); this.flush();
  },
  /** Время в голосе ставит голосующий, поэтому после завершения считаются только голоса, которые успел получить создатель. Их отпечатки он рассылает, и итог у всех одинаковый. */
  seal(p, m) {
    const P = m.poll; P.x ||= P.e && P.e < Date.now() ? P.e : Date.now(); P.fin = 1; if (P.f.n) P.vs = Object.entries(P.v).map(([q, x]) => mark(m, q, x)); else this.tally(p, m, true);
    const mesh = this.me.groups[p]?.mesh; // в большой группе голосов много: отпечатки пишем плотно, иначе итог не поместится в сообщение
    this.toAll(p, { t: 'px', m: m.id, at: P.x, o: P.o.map(o => o.i), ...(P.vs && (mesh ? { qb: C.b64(C.unhex(P.vs.join(''))) } : { q: P.vs })) }, 'px' + m.id);
  },
  sift(m) { const P = m.poll, ok = new Set(P.vs), me = this.id.pub; for (const [q, x] of Object.entries(P.v)) if (!ok.has(mark(m, q, x))) { if (x.p && ok.has(mark(m, q, x.p))) P.v[q] = x.p; else { delete P.v[q]; if (q === me) P.lost = 1; } } },
  // телефон спал или был без связи: голоса, отправленные вовремя, ещё в пути
  pollsAwake() { const t = Date.now(); if (!this.awake || t - this.beatAt > (TEST ? 1200 : 90000)) this.awake = t; this.beatAt = t; return this.awake; },
  /** Срок вышел: создатель подводит итог сам. Если в это время он был в сети, сразу, иначе после того, как придут накопившиеся голоса. */
  async pollsDue() {
    const t = Date.now(), up = this.pollsAwake(); if (this.sealing) return; this.sealing = true;
    try { for (const [p, ms] of Object.entries(this.chats)) for (const m of ms) if (m.out && m.poll?.e && !m.poll.fin && !m.poll.x && t > m.poll.e + GRACE && (up < m.poll.e || t - up > CATCH) && this.thread(p)?.state === 'ok') { this.seal(p, m); await this.saveChat(p); await this.saveMe(); this.changed(); } } finally { this.sealing = false; }
  },
  async closePoll(p, m) { if (m.poll.fin) return; this.seal(p, m); await this.saveChat(p); await this.saveMe(); this.changed(); this.flush(); },
  async onPoll(from, msg, ack) {
    const p = msg.g === undefined ? from : msg.g; if (typeof p !== 'string' || !Object.hasOwn(this.chats, p)) return; const k = this.thread(p); if (k.members ? !k.members.includes(from) : msg.g !== undefined) return;
    const m = this.target(p, msg); if (m === 0) return ack(); if (!m) return this.me.gone.some(x => x.endsWith(':' + msg.m)) ? ack() : undefined; // опрос ещё не дошёл: пусть пришлют позже
    if (!m.poll) return ack(); const P = m.poll, own = this.pollOwner(p, m), me = this.id.pub, end = this.pollEnd(m), at = Number(msg.at); if (!P) return ack();
    const now = Date.now(), up = this.pollsAwake(), shut = own === me && (P.fin || (now > end + GRACE && up < end)); // создатель судит по своим часам
    if (msg.t === 'vote' && Array.isArray(msg.ch) && at > 0 && at < end && now < end + 86400000 && at < now + 120000 && !shut && (P.f.n || own === me)) {
      const had = P.v[from], v = [...new Set(msg.ch.filter(i => typeof i === 'string' && OID.test(i)))].slice(0, P.f.m ? OPTIONS : 1);
      if ((!had || (P.f.c && at > had.at)) && (!P.vs || P.vs.includes(mark(m, from, { v, at })))) { P.v[from] = { v, at, ...(!P.vs && now > end + GRACE && { l: 1 }), ...(had && !P.vs && { p: { v: had.v, at: had.at } }) }; if (!P.f.n) this.tally(p, m); }
    } else if (msg.t === 'pt' && from === own && !P.f.n && at > (P.t?.at || 0) && msg.c && typeof msg.c === 'object') { const c = {}; for (const o of P.o) { const n = msg.c[o.i]; if (Number.isInteger(n) && n > 0) c[o.i] = n; } P.t = { c, n: Number.isInteger(msg.n) ? msg.n : 0, at }; }
    else if (msg.t === 'po' && P.f.a) { const [o] = opts([msg.o]); if (o && P.o.length < OPTIONS * 2 && Date.now() < end && !P.o.some(x => x.i === o.i)) P.o.push(o); }
    else if (msg.t === 'px' && from === own && at > 0 && !P.x) {
      P.x = Math.min(at, Date.now()); const l = Array.isArray(msg.o) && P.o.filter(o => msg.o.includes(o.i)); // вариант, добавленный после закрытия, у создателя не значится: убираем и его, и голоса за него
      if (l && l.length > 1 && l.length < P.o.length) { P.o = l; }
      if (P.f.n && typeof msg.qb === 'string' && msg.qb.length < 40000) try { msg.q = C.hex(C.unb64(msg.qb)).match(/.{16}/g) || []; } catch {} if (P.f.n && Array.isArray(msg.q) && msg.q.length <= 1500) { P.vs = msg.q.filter(x => typeof x === 'string' && HASH.test(x)); this.sift(m); }
      if (l && l.length > 1) for (const x of Object.values(P.v)) x.v = x.v.filter(i => P.o.some(o => o.i === i));
    }
    await this.saveChat(p); await this.saveMe(); this.changed(); if (k.state === 'ok') ack(); if (own === me) this.flush();
  },
};
