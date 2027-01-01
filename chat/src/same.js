// Письмо в обычную группу уходит каждому участнику отдельно, поэтому отправитель мог бы послать его одному человеку или разным людям разное.
// Участники сверяют между собой номера и отпечатки сообщений. Самого сообщения в сверке нет: номер идёт не целиком, и по отпечатку текст не подобрать.
import * as C from './crypto.js';
import { sha256 } from '@noble/hashes/sha2.js';

const SINCE = 21, MIN = TEST ? 300 : 60000, WAIT = 3, AGAIN = [7, 20, 60, 240], DAY = 86400000, LIST = 20;
const some = l => l[Math.floor(Math.random() * l.length)];
/** Отпечаток того, что видит человек. Поля повторной отправки и варианты опроса, которые добавляют позже, в него не входят. */
export const print = m => (m.poll ? 'p' : '') + C.hex(sha256(C.te.encode(JSON.stringify([m.id, m.ts, m.body, m.img ? C.hex(sha256(C.te.encode(m.img))) : 0, m.file?.h || 0, m.file?.a || 0, m.poll ? [m.poll.q, m.poll.d, m.poll.o, m.poll.r || 0, m.poll.e || 0, m.poll.f] : 0, m.sk || 0, m.pay ? [m.pay.k, m.pay.a, m.pay.to, m.pay.n, m.pay.h] : 0, m.re ? [m.re.i, m.re.x] : 0, m.fw ? 1 : 0])))).slice(0, 16);

export const same = {
  /** С кем можно сверить сообщение: не с собой и не с автором. */
  jury(g, m) { return g.members.filter(q => q !== this.id.pub && q !== m.from && (this.me.vers[q] || 0) >= SINCE && this.card(q) && this.me.contacts[q]?.state !== 'blocked'); },
  async compare() {
    const t = Date.now(); if (this.state !== 'online' || t < (this.sameAt || 0)) return; this.sameAt = t + MIN / 2;
    for (const g of this.groups) {
      if (g.mesh || g.state !== 'ok') continue; const by = new Map(), ms = (this.chats[g.id] || []).slice(-200).filter(m => m.hx && !m.sm?.y && t - m.ts < DAY && t - (m.rt || m.ts) >= WAIT * MIN && (m.sm?.n || 0) <= AGAIN.length && (m.sm?.next || 0) <= t); if (!ms.length) continue;
      for (const m of ms) {
        const all = this.jury(g, m), q = some(all.filter(q => !m.sm?.no?.includes(q) && !m.sm?.ys?.includes(q))) || some(all); if (!q) continue; const l = by.get(q) || []; if (l.length >= LIST) continue;
        l.push(m); by.set(q, l); m.sm = { ...m.sm, n: (m.sm?.n || 0) + 1, next: t + AGAIN[Math.min(m.sm?.n || 0, AGAIN.length - 1)] * MIN };
      }
      for (const [q, l] of by) { const A = this.sameAsked ||= new Map(), had = A.get(q); A.set(q, { t, ids: new Set([...(had && t - had.t < DAY ? had.ids : []), ...l.map(m => m.id)].slice(-200)) }); await this.push(q, { t: 'gq', id: C.hex(C.rnd(12)), g: g.id, l: l.map(m => [m.id.slice(0, 10), m.hx, m.ts]) }).catch(() => {}); }
      if (by.size) await this.saveChat(g.id);
    }
  },
  /** Нас спросили. Молчим о том, чего можем не знать по своей вине: пришли в группу позже, стёрли сообщение, заблокировали кого-то. */
  async onSame(from, msg) {
    const g = typeof msg.g === 'string' && Object.hasOwn(this.me.groups, msg.g) && this.me.groups[msg.g]; if (!g || g.mesh || g.state !== 'ok' || !g.members.includes(from) || !Array.isArray(msg.l)) return;
    const t = Date.now(), R = this.sameRate ||= new Map(), l = (R.get(from) || []).filter(x => t - x < 60000); if (l.length >= 6) return; l.push(t); R.set(from, l);
    const shy = g.members.some(q => this.me.contacts[q]?.state === 'blocked'), out = []; let hit = 0;
    for (const x of msg.l.slice(0, LIST)) {
      const [i, h, ts] = Array.isArray(x) ? x : []; if (typeof i !== 'string' || !/^[0-9a-f]{10}$/.test(i) || typeof h !== 'string' || !(ts > 0)) continue; const m = this.chats[g.id].find(m => !m.sys && m.id.startsWith(i));
      if (m) { if (m.out || !m.hx || m.from === from) continue; if (m.poll && (m.hx[0] === 'p') !== (h[0] === 'p')) continue; /* прежняя версия считала опросы иначе */ const ok = m.hx === h; out.push([i, ok ? 1 : 3]); if (!ok && this.differs(m, from)) hit = 1; continue; }
      if (shy || ts < (g.added || 0) + 60000 || t - ts > DAY || this.me.gone.some(y => y.slice(y.lastIndexOf(':') + 1).startsWith(i))) continue; out.push([i, 2]);
    }
    if (hit) { await this.saveChat(g.id); this.changed(); } if (out.length) await this.push(from, { t: 'ga', id: C.hex(C.rnd(12)), g: g.id, l: out }).catch(() => {});
  },
  differs(m, q) { const d = m.sm?.df || []; if (d.includes(q) || d.length >= 3) return false; m.sm = { ...m.sm, df: [...d, q] }; return true; },
  async onSameTold(from, msg) {
    const g = typeof msg.g === 'string' && Object.hasOwn(this.me.groups, msg.g) && this.me.groups[msg.g], A = this.sameAsked?.get(from); if (!g || g.mesh || !A || !g.members.includes(from) || !Array.isArray(msg.l)) return; let hit = 0;
    for (const x of msg.l.slice(0, LIST)) {
      const [i, r] = Array.isArray(x) ? x : [], m = typeof i === 'string' && i.length === 10 && this.chats[g.id].find(m => m.hx && m.id.startsWith(i)); if (!m || !A.ids.has(m.id)) continue;
      if (r === 1) { const ys = [...new Set([...(m.sm?.ys || []), from])].slice(0, 2); if (ys.length < Math.min(2, this.jury(g, m).length)) { m.sm = { ...m.sm, ys }; hit = 1; continue; } const { lone, no, next, ys: _, ...s } = m.sm || {}; m.sm = { ...s, y: 1 }; hit = 1; } // одного подтверждения мало: этот участник мог быть заодно с отправителем
      else if (r === 3) hit = this.differs(m, from) || hit;
      else if (r === 2 && !m.sm?.y) { const no = [...new Set([...(m.sm.no || []), from])].slice(0, 5); m.sm.no = no; if (m.sm.n > 1 && no.length >= Math.min(2, this.jury(g, m).length)) m.sm.lone = 1; hit = 1; } // с первого раза не пугаем: письма могли ещё идти
    }
    if (hit) { await this.saveChat(g.id); this.changed(); }
  },
};
