// Состояние аккаунта, контакты, группы, доставка и повторная отправка.
import * as C from './crypto.js';
import * as db from './db.js';
import { files, cleanFile } from './files.js';
import { polls, cleanPoll, pollBody } from './polls.js';
import { pays, cleanPay, payBody, payText } from './pay.js';
import { big, MAX_MESH, MESH_SINCE, meshAt } from './big.js';
import { Mesh } from './mesh.js';
import { store } from './store.js';
import { isSticker, stickerName, REACTIONS } from './stickers.js';
import { loc } from './i18n.js';
import { same, print } from './same.js';
import { RELAYS, netTime, loadNames, Mixnet, publishAll, groupEvents, nameOff, publishCard, hideCard, findName, findListed, pickNode, loadNodes } from './net.js';

const now = () => Math.floor(Date.now() / 1000), RETRY = [TEST ? 3 : 45, 300, 1800, 10800, 43200], RETRY_PART = TEST ? [3, 3, 3, 3, 3] : [90, 300, 900, 3600, 10800], RETRY_IMG = [300, 900, 3600, 10800, 43200];
const PING = TEST ? [0, 300, 600] : [0, 7000, 14000, 21000], PING_WAIT = TEST ? 1500 : 40000;
export const away = () => document.hidden || !!globalThis.__away;
export const MAX = 4000, MAX_GROUP = MAX_MESH, IMG_MAX = 120000, IMG_MAX_GROUP = 60000, FACE_MAX = 9000;
const banText = till => Number.isFinite(till) && till > 0 ? `Вас заблокировали в этой группе до ${new Date(till).toLocaleString(loc(), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}` : 'Вас заблокировали в этой группе';
const VER = 21; // версия протокола: по ней видно, что собеседник обновился
const HOPS = 4, NOSPACE = 'На устройстве нет места: новые сообщения не сохраняются. Освободите память.';
const ID = /^[0-9a-f]{24}$/, GID = /^[0-9a-f]{32}$/, REQS = 50, SMALL = 100, ROAM = 12, nap = () => new Promise(r => setTimeout(r));
const line = (s, n) => typeof s === 'string' ? s.replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, n) : '';
const SLOW = { 10: '10 секунд', 30: '30 секунд', 60: 'минуту', 300: '5 минут', 900: '15 минут', 3600: 'час' };
export const PACE = [0, ...Object.keys(SLOW).map(Number)], paceText = n => n ? 'Не чаще раза в ' + (SLOW[n] || n + ' с') : 'Без ограничений';
export const imgType = b => b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45 ? 'image/webp' : null;

// размеры из заголовка, до раскодирования: маленький файл может развернуться в картинку на гигабайты и уронить чат
export function imgSize(b) {
  const t = imgType(b), n = (i, k, le) => { let v = 0; for (let j = 0; j < k; j++) v = v * 256 + (b[i + (le ? k - 1 - j : j)] ?? 0); return v; };
  if (t === 'image/jpeg') for (let i = 2; i + 9 < b.length;) { if (b[i] !== 0xff) return null; const c = b[i + 1]; if (c === 0xff) { i++; continue; } if (c >= 0xc0 && c <= 0xcf && c !== 0xc4 && c !== 0xc8 && c !== 0xcc) return [n(i + 7, 2), n(i + 5, 2)]; i += c === 1 || (c >= 0xd0 && c <= 0xd8) ? 2 : 2 + n(i + 2, 2); }
  if (t === 'image/webp') { const k = String.fromCharCode(...b.slice(12, 16)); if (k === 'VP8X') return [n(24, 3, 1) + 1, n(27, 3, 1) + 1]; if (k === 'VP8L') { const v = n(21, 4, 1); return [(v & 16383) + 1, (Math.floor(v / 16384) & 16383) + 1]; } if (k === 'VP8 ') return [n(26, 2, 1) & 16383, n(28, 2, 1) & 16383]; }
  return null;
}
export const imgFits = (b, max = 5000) => { const s = imgSize(b); return !!s && s[0] > 0 && s[1] > 0 && s[0] <= max && s[1] <= max && s[0] * s[1] <= 16e6; };

export class Core {
  constructor(phrase, changed) { this.id = C.identity(phrase); this.changed = changed; this.state = 'connecting'; this.chats = {}; this.queue = Promise.resolve(); }
  async load(fresh) {
    const m = await db.get('meta');
    this.me = m ? C.unbox(this.id.store, m) : { ...fresh, node: { mode: 'auto' } };
    for (const [k, v] of [['rate', {}], ['faces', {}], ['faceSent', {}], ['vers', {}], ['gone', []], ['stk', []], ['readSent', {}], ['tries', {}], ['hist', []], ['contacts', {}], ['groups', {}], ['people', {}], ['nodes', {}], ['outbox', []], ['joins', {}], ['joinAt', {}]]) this.me[k] ||= v; for (const id in this.me.joins) this.me.joinAt[id] ||= Date.now();
    this.me.node ||= { mode: 'first', gid: this.me.card?.addr.split('@')[1] }; // обновление с 0.1: остаёмся на прежней ноде
    await Promise.all([...Object.keys(this.me.contacts), ...Object.keys(this.me.groups)].map(async p => { this.chats[p] = await this.loadChat(p); })); await this.loadSeen();
    for (const g of this.groups) if (g.mesh) await this.meshLoad(g);
    for (const g of Object.keys(this.me.groups)) this.settle(g);
    this.pics = {}; for (const p of [...Object.keys(this.me.faces), this.id.pub, ...Object.keys(this.me.groups)]) await this.showFace(p);
    await this.saveMe(); this.vet().catch(() => {}); for (const g of this.groups) if (g.raw && g.state === 'ok') this.meet(g).catch(() => {});
  }
  /** Карточки, сохранённые до 0.32, могли попасть сюда без сверки имени с ключом. Сверяем один раз, в фоне. */
  async vet() {
    if (this.me.vet) return;
    for (const c of [...this.contacts.map(k => k.card), ...Object.values(this.me.people)]) {
      try { await C.verifyCard(c); } catch { if (this.me.contacts[c.pub]?.card === c) this.me.contacts[c.pub].card = { ...c, name: await C.nameOf(c.pub, c.variant).catch(() => c.name) }; else if (this.me.people[c.pub] === c) delete this.me.people[c.pub]; }
      await nap();
    }
    this.me.vet = 1; await this.saveMe(); this.changed();
  }
  /* ---------- своя картинка: видят только контакты и участники общих групп, в открытый каталог она не попадает ---------- */
  async showFace(p) {
    const b = await db.get('a' + C.label(this.id, p)).catch(() => null); if (this.pics[p]) URL.revokeObjectURL(this.pics[p]); delete this.pics[p];
    if (b) { const u = C.unb64(C.unbox(this.id.store, b)); this.pics[p] = URL.createObjectURL(new Blob([u], { type: imgType(u) })); }
  }
  async putFace(p, b64) { const k = 'a' + C.label(this.id, p); if (b64) await db.put(k, C.box(this.id.store, b64)); else await db.del(k); await this.showFace(p); }
  async setMyFace(b64) { this.me.face = b64 ? C.hex(C.rnd(4)) : ''; await this.putFace(this.id.pub, b64); await this.saveMe(); this.changed(); this.flush(); }
  async shareFace() {
    const mine = this.me.face || ''; let n = 0; for (const p of this.peers()) { if ((this.me.faceSent[p] || '') === mine) continue; const b = mine && await db.get('a' + C.label(this.id, this.id.pub)); this.post(p, { t: 'av', img: b ? C.unbox(this.id.store, b) : '' }, 'av', 8); this.me.faceSent[p] = mine; n++; }
    for (const g of this.groups) if (!g.mesh && g.owner === this.id.pub && g.state === 'ok') for (const p of g.members) { // картинку группы рассылает её создатель
      const f = g.face || ''; g.faceSent ||= {}; if (p === this.id.pub || !this.card(p) || (g.faceSent[p] || '') === f) continue;
      const b = f && await db.get('a' + C.label(this.id, g.id)); this.post(p, { t: 'gp', g: g.id, img: b ? C.unbox(this.id.store, b) : '' }, 'gp' + g.id, 8); g.faceSent[p] = f; n++;
    }
    if (n) await this.saveMe();
  }
  async setGroupFace(id, b64) { const g = this.me.groups[id]; g.face = b64 ? C.hex(C.rnd(4)) : ''; await this.putFace(id, b64); if (g.mesh) await this.meshApplyOwn(g, [['f', { img: b64 || '' }]]); await this.saveMe(); this.changed(); this.flush(); }
  forgetFaces(p) { delete this.me.faceSent[p]; for (const g of this.groups) if (g.faceSent) delete g.faceSent[p]; } // отправим картинки заново
  async goodFace(img) {
    if (typeof img !== 'string' || img.length > FACE_MAX * 1.4) return false; if (!img) return true;
    try { const u = C.unb64(img), t = imgType(u); if (!t || !imgFits(u, 256)) return false; const m = await createImageBitmap(new Blob([u], { type: t })), ok = m.width <= 256 && m.height <= 256; m.close(); return ok; } catch { return false; }
  }
  async onFace(from, img) {
    if (!await this.goodFace(img)) return;
    if (img) this.me.faces[from] = 1; else delete this.me.faces[from]; await this.putFace(from, img); await this.saveMe(); this.changed();
  }
  saveMe() { return db.put('meta', C.box(this.id.store, this.groups.some(g => g.mesh) ? { ...this.me, groups: Object.fromEntries(Object.entries(this.me.groups).map(([k, g]) => [k, g.mesh ? { ...g, members: [] } : g])) } : this.me)); }
  get contacts() { return Object.values(this.me.contacts); }
  get groups() { return Object.values(this.me.groups); }
  thread(p) { return this.me.contacts[p] || this.me.groups[p]; }
  card(p) { return this.me.contacts[p]?.card || this.me.people[p]; }
  // «~» перед именем: его сообщил тот, кто принял человека в группу, а карточки с подписью у нас ещё нет
  who(p) { if (p === this.id.pub) return 'Вы'; const c = this.card(p); if (c) return C.nickOf(c) || c.name; return C.hearsay(this.meshName(p)) || 'Участник'; }
  // имя для служебной строки: в кавычках, иначе подпись вида «Яна. Больше не в группе: Иван» сошла бы за слова приложения
  named(p) { const s = this.who(p); return p === this.id.pub || s === 'Участник' ? s : `«${s.replace(/[«»]/g, '')}»`; }
  /** Подпись в переписке. Если в группе так же подписан кто-то ещё, добавляем уникальное имя. */
  label(p, g) {
    const s = this.who(p); if (!g?.members || p === this.id.pub) return s; const t = Date.now(), L = this.labels ||= new Map(); let x = L.get(g.id);
    if (!x || x.l !== g.members || t - x.t > 5000) { const n = new Map(); for (const q of g.members) { const k = C.lookKey(q === this.id.pub ? this.me.nick || '' : this.who(q)); n.set(k, (n.get(k) || 0) + 1); } L.set(g.id, x = { l: g.members, t, n }); }
    const u = this.nameOf(p); return u && !s.endsWith(u) && x.n.get(C.lookKey(s)) > 1 ? `${s} (${u})` : s;
  }
  /** Кому уйдут деньги: уникальное имя видно всегда, а не только подпись, которую человек придумал сам. */
  payee(p) { const n = this.nameOf(p), s = this.who(p).replace(/^~/, ''), sure = this.proven(p); return (s && s !== n && s !== 'Участник' ? `${s} (${n || '?'})` : n || '?') + (sure ? '' : ', имя не подтверждено'); }
  proven(p) { return p === this.id.pub || !!this.card(p); }
  nameOf(p) { return p === this.id.pub ? this.me.name : (this.card(p) || this.meshName(p))?.name || ''; }
  peers() { return new Set([...this.contacts.filter(k => k.state === 'ok').map(k => k.card.pub), ...this.groups.filter(g => g.state === 'ok' && !g.mesh).flatMap(g => g.members)].filter(p => p !== this.id.pub && this.card(p) && this.me.contacts[p]?.state !== 'blocked')); }

  /** still: чат закрыт, открыты только настройки. К Nym не подключаемся и ничего не отправляем. */
  start(eco, still) {
    this.net = new Mixnet(this.id, f => this.route(f), b => { this.queue = this.queue.then(() => this.receive(b)).catch(() => {}); }, async (s, info) => {
      this.info = info; if (s === 'offline' && this.me.node.gid && navigator.onLine !== false && /секунд|другую ноду/.test(info)) this.rate(this.me.node.gid, false, 0, 'не подключилась');
      if (s === 'online') {
        const gid = info.split('@')[1], n = this.me.node; this.me.nodes[gid] = { cid: this.cid, ok: true };
        if (n.gid !== gid) { n.gid = gid; n.host = n.name = undefined; } await this.saveMe();
        if (!n.name || !n.host) loadNodes().then(async l => { const x = l.nodes.find(x => x.gid === gid); if (!x) return; const put = () => { if (n.gid === gid) { n.host = x.host; n.name = x.name; this.saveMe(); this.changed(); } }; put(); await loadNames(l.nodes); put(); }).catch(() => {});
        // новый адрес объявляем друзьям только после проверки, что нода действительно пропускает сообщения
        if (this.me.card?.addr === info) await this.refreshCard(info);
      }
      this.state = s; if (s === 'online') { if (!TEST && Date.now() - Math.max(this.lastIn || 0, this.me.hist.at(-1)?.b || 0) > 600000) { this.holdAt = Date.now() + 12000; setTimeout(() => this.flush(), 12500); } this.wake(); this.renew(); this.flush(); this.check(); this.meshTick(); } this.changed();
    });
    this.net.eco = !!eco; if (still) { this.net.start = () => {}; return; } this.net.start(); this.tick = setInterval(() => { this.trace(); this.flush(); this.rove(); this.unban(); this.announce(); this.payTell(); this.askCrew().catch(() => {}); this.retire().catch(() => {}); this.relist().catch(() => {}); this.meshTick(); this.compare().catch(() => {}); if ((this.health === 'ok' && (Date.now() - Math.max(this.lastIn || 0, this.checked || 0) > 120000 || this.silent())) || (this.health === 'bad' && Date.now() - this.checked > 300000)) this.check(); }, TEST ? 1000 : 15000);
  }
  // Проверка связи: письмо самому себе через весь микснет. «Подключено» ещё не значит, что нода пропускает сообщения.
  async check() {
    this.clock().catch(() => {});
    const run = this.run = {}, addr = this.net.address, live = () => this.run === run && this.net.address === addr && addr; if (!addr) return;
    this.checked = Date.now(); if (this.health !== 'ok') this.health = 'checking';
    const t0 = Date.now(), ids = new Set(), timers = []; let ok = await new Promise(r => {
      this.pong = { ids, r };
      for (const d of PING) timers.push(setTimeout(() => { const id = C.hex(C.rnd(12)); ids.add(id); this.net.send(addr, C.encrypt(this.id, C.hex(this.id.x), { t: 'ping', id })).catch(() => {}); }, d));
      timers.push(setTimeout(r, PING_WAIT, false));
    });
    timers.forEach(clearTimeout); if (!live()) return;
    const trip = Date.now() - t0; if (!ok && this.lastIn > t0) ok = true; else if (ok) this.trip = trip;
    const gid = addr.split('@')[1], pinned = this.pinned;
    this.rate(gid, ok, this.trip, 'не пропускает сообщения'); this.saveMe();
    if (ok) { this.health = 'ok'; this.bad = 0; this.good = Date.now(); this.trace(); if (this.me.badNodes) delete this.me.badNodes[gid]; }
    else { this.health = 'bad'; this.bad = (this.bad || 0) + 1; (this.me.badNodes ||= {})[gid] = Date.now(); }
    if (ok || pinned || this.bad > 4) { await this.refreshCard(addr); this.flush(); }
    this.changed(); if (ok) return;
    if (this.bad > (pinned ? 1 : 4)) return; // не перебираем ноды бесконечно: возможно, дело в самой сети
    this.net.fails = pinned ? 0 : 2; this.net.start();
  }
  /** Верны ли часы телефона: сверяем со временем, которое публикует сеть Nym. Неверные часы портят порядок записей о составе группы и срок карточки. */
  async clock() {
    const t = Date.now(); if (t < (this.clockAt || 0)) return; this.clockAt = t + 3600000; const d = await netTime().catch(() => null); if (!d) return; const was = this.skew; this.skew = d.skew; if (Math.abs(d.skew) > 600000) { if (was !== d.skew) this.changed(); return; } if (was) this.changed();
    // часы верны: время, сохранённое, пока они спешили, возвращаем
    if ((this.me.lastAt || 0) > now() + 86400) { this.me.lastAt = now(); await this.refreshCard(this.me.card?.addr, true); } for (const g of this.groups) { if (g.mesh && g.state === 'ok') await this.web(g.id)?.rewind(); else if (g.rev > now() + 86400 && g.owner === this.id.pub) g.rev = now(); }
  }
  // отправили больше 40 секунд назад, а в ответ тишина: проверяем связь раньше обычного
  silent() { const t = Date.now(); return t - this.checked > 120000 && t - this.lastIn > 40000 && Object.values(this.chats).some(ms => ms.slice(-20).some(m => m.out && m.st === 1 && [m, ...Object.values(m.to || {})].some(o => !o.ok && o.last > this.lastIn && t - o.last > 40000 && t - o.last < 300000))); }
  async stop() { clearInterval(this.tick); await this.meshStop(); await this.net?.stop(); }

  /* ---------- рейтинг нод: только собственные проверки этого устройства ---------- */
  rate(gid, ok, ms, why, w = 1) {
    const r = this.me.rate[gid] ||= { n: 0, ok: 0, all: 0, good: 0 }; const k = 1 - .1 * w; r.n = r.n * k + w; r.ok = r.ok * k + (ok ? w : 0); r.all++; if (ok) r.good++; // свежие проверки важнее старых
    if (ok && ms) r.ms = r.ms ? Math.round(r.ms * .6 + ms * .4) : ms; r.why = ok ? undefined : why; r.at = Date.now();
    const ks = Object.keys(this.me.rate); if (ks.length > 400) delete this.me.rate[ks.sort((a, b) => this.me.rate[a].at - this.me.rate[b].at)[0]];
  }
  score(gid) { const r = this.me.rate[gid]; if (!r) return null; const slow = r.ms ? Math.min(1, Math.max(0, (r.ms - 1000) / 9000)) : 0; return Math.round(100 * (r.ok + .5) / (r.n + 1) * (1 - .35 * slow)); }

  /* ---------- смена ноды, если сообщения не доходят ---------- */
  // журнал: на какой ноде мы были на связи и когда
  trace() {
    const g = this.net?.address?.split('@')[1], h = this.me.hist, l = h.at(-1), t = Date.now(); if (!g || this.state !== 'online' || this.health !== 'ok') return;
    if (l?.g === g && t - l.b < 100000) l.b = t; else { h.push({ g, a: t, b: t }); if (h.length > 40) h.splice(0, 10); }
  }
  nodeAt(t) { return this.me.hist.find(x => x.a <= t && x.b >= t + (TEST ? 300 : 15000))?.g; }
  fault(gid, id, from) { const s = this.faults ||= new Set(), k = gid + id; if (!gid || s.has(k)) return; const t = Date.now(), F = this.blames ||= new Map(), l = (F.get(from) || []).filter(x => t - x < 86400000); if (l.length >= 3) return; l.push(t); F.set(from, l); /* один человек не испортит оценку ноды: не больше трёх раз в сутки */ s.add(k); this.rate(gid, false, 0, 'теряла сообщения', .5); }
  // собеседники, до которых сообщение не дошло за отведённое время; группу считаем, только если не получил никто
  stuck() {
    const t = Date.now(), out = new Set(); if (this.health !== 'ok') return out;
    for (const [p, ms] of Object.entries(this.chats)) {
      const k = this.thread(p); if (k?.state !== 'ok' || k.mesh) continue;
      for (const m of ms.slice(-50)) {
        if (!m.out || m.st !== 1 || t - m.ts > 86400000) continue; const wait = TEST ? 2500 : m.img ? 240000 : 90000, os = m.to ? Object.entries(m.to).filter(([q]) => k.members.includes(q)) : [[p, m]];
        if (os.some(([, o]) => o.ok)) continue; for (const [q, o] of os) if (o.first && t - Math.max(o.first, this.good || 0) > wait) out.add(q);
      }
    }
    return out;
  }
  // по очереди: нода, которой ещё не пользовались, затем проверенная с высокой оценкой, и так до четырёх раз на одного собеседника
  async rove() {
    if (this.pinned || this.roving || this.testing || this.state !== 'online' || this.health !== 'ok' || navigator.onLine === false) return;
    const T = this.me.tries, now_ = Date.now(), who = [...this.stuck()].filter(q => { const x = T[q]; if (x && now_ - x.at > 43200000) delete T[q]; return (T[q]?.n || 0) < HOPS; }); if (!who.length) { this.hop = 0; return; }
    // предел и на сутки: иначе собеседник, который то молчит, то отвечает, провёл бы нас по множеству нод и мог бы дождаться своей
    const log = this.me.roam = (this.me.roam || []).filter(t => now_ - t < 86400000); if (log.length >= ROAM || log.filter(t => now_ - t < 3600000).length >= 10) return; log.push(now_);
    this.roving = true; const n = Math.max(...who.map(q => T[q]?.n || 0));
    try {
      const x = await this.nextNode(n % 2 === 0); if (!x || this.pinned) { for (const q of who) T[q] = { n: HOPS, at: now_ }; return; }
      for (const q of who) T[q] = { n: n + 1, at: now_ }; this.hop = n + 1;
      const o = this.me.node; if (o.mode === 'first') o.mode = 'auto'; Object.assign(o, { gid: x.gid, host: x.host, name: x.name, ms: x.ms }); await this.saveMe();
      this.net.fails = 0; this.net.wait = 3000; this.bad = 0; this.health = null; this.net.start(); this.changed();
    } catch {} finally { this.roving = false; }
  }
  // ручная смена с кнопки: сначала проверенная с высокой оценкой, при следующем нажатии новая. Закрепление остаётся
  async swap() {
    this.swaps = (this.swaps || 0) + 1; const x = await this.nextNode(this.swaps % 2 === 0); if (!x) throw Error(this.me.node.mode === 'family' ? 'В этом семействе нет другой подходящей ноды' : 'Другой подходящей ноды не нашлось');
    const n = this.me.node; this.me.lock = this.pinned; if (n.mode === 'node' || n.mode === 'first') n.mode = 'auto'; Object.assign(n, { gid: x.gid, host: x.host, name: x.name, ms: x.ms }); await this.saveMe();
    this.hop = 0; this.net.fails = 0; this.net.wait = 3000; this.bad = 0; this.health = null; this.net.start(); this.changed();
  }
  async nextNode(fresh) {
    const n = this.me.node, fam = n.mode === 'family' ? n.fam : null, avoid = new Set(this.avoid(n.gid)), pool = (await loadNodes()).nodes.filter(x => (fam == null || x.fam === fam) && x.q >= .9 && !avoid.has(x.gid));
    const best = () => pool.filter(x => this.score(x.gid) >= 65).sort((a, b) => this.score(b.gid) - this.score(a.gid))[0];
    const novel = () => pool.some(x => !this.me.rate[x.gid]) ? pickNode(fam, [...avoid, ...Object.keys(this.me.rate)], g => this.score(g)) : null;
    return fresh ? await novel() || best() : best() || await novel();
  }

  /* ---------- нода ---------- */
  async route(fails) {
    const n = this.me.node;
    if (this.me.lock === undefined) this.me.lock = n.mode !== 'auto';
    if (n.mode === 'first' && !this.me.lock && fails >= 3 && navigator.onLine !== false) n.mode = 'auto';
    if (n.mode === 'first') { this.cid = this.me.nodes[n.gid]?.cid || this.id.nymId; return { cid: this.cid, gid: n.gid }; }
    if (n.mode !== 'node' && (!n.gid || (!this.pinned && fails >= 2 && navigator.onLine !== false))) {
      try { const x = await pickNode(n.mode === 'family' ? n.fam : null, this.avoid(n.gid), g => this.score(g)); Object.assign(n, { gid: x.gid, host: x.host, name: x.name, ms: x.ms }); await this.saveMe(); this.changed(); if (this.net) this.net.fails = 0; fails = 0; }
      catch (e) { if (!n.gid) { if (n.mode === 'family') throw e; this.cid = this.id.nymId; return { cid: this.cid }; } }
    }
    if (this.net?.mismatch) { this.net.mismatch = false; delete this.me.nodes[n.gid]; }
    const known = this.me.nodes[n.gid];
    // пока регистрация на ноде не удалась, каждая новая попытка начинается с чистого клиента
    this.cid = known?.cid || `${this.id.nymId}-${n.gid.slice(0, 10)}${fails ? '-' + C.hex(C.rnd(3)) : ''}`;
    // Ноду указываем при каждом запуске. Без неё SDK регистрируется на новой случайной ноде, и адрес меняется.
    return { cid: this.cid, gid: n.gid };
  }
  avoid(...more) { const bad = this.me.badNodes ||= {}; for (const g in bad) if (Date.now() - bad[g] > 43200000) delete bad[g]; return [...Object.keys(bad), ...more]; }
  // закреплённую ноду приложение не меняет само, даже если она недоступна
  get pinned() { return this.me.node.mode === 'node' || (this.me.lock ?? this.me.node.mode !== 'auto'); }
  async setNode(mode, x) {
    const was = this.me.node.mode;
    if (mode === 'auto' || mode === 'family') { const y = await pickNode(mode === 'family' ? x.id : null, this.avoid(x?.retry && this.me.node.gid), g => this.score(g)); this.me.node = { mode, fam: x?.id, famName: x?.name, gid: y.gid, host: y.host, name: y.name, ms: y.ms }; }
    else this.me.node = { mode, gid: x.gid, host: x.host, name: x.name };
    if (was !== mode) this.me.lock = mode !== 'auto';
    await this.saveMe(); this.net.fails = 0; this.net.wait = 3000; this.bad = 0; this.health = null; this.net.start(); this.changed();
  }

  /* ---------- карточка и каталог ---------- */
  async refreshCard(addr = this.me.card?.addr, force) {
    const c = this.me.card, renamed = c && c.nick !== this.me.nick;
    if (addr && (force || !c || c.addr !== addr || c.nick !== this.me.nick)) {
      this.me.card = C.makeCard(this.id, this.me.name, this.me.variant, this.me.nick, addr, Math.max(now(), (this.me.lastAt || 0) + 1));
      this.me.lastAt = this.me.card.at; this.me.published = false;
      for (const p of this.peers()) this.post(p, { t: 'card' }, 'card', 4);
      for (const g of this.groups) if (g.open && g.owner === this.id.pub) g.said = 0; // в записи группы лежит адрес создателя
      if (renamed) for (const g of this.groups) if (g.mesh && g.state === 'ok') await this.meshApplyOwn(g, [['n:' + this.id.pub, { name: this.me.name, nick: this.me.nick || '' }]]);
      await this.saveMe(); this.flush();
    }
    this.publish();
  }
  // раз за запуск выпускаем свежую карточку: если аккаунт открывали на другом устройстве, письма снова пойдут сюда
  async renew() {
    if (this.renewed || !this.me.card) return; this.renewed = true;
    const d = this.me.findable && await findListed(this.id.pub).catch(() => null); if (d) this.me.lastAt = Math.max(this.me.lastAt || 0, d.at);
    if (this.me.card?.addr === this.net.address && (d ? d.addr !== this.me.card.addr : !this.me.findable && Math.abs(now() - this.me.card.at) > (TEST ? 1 : 300))) await this.refreshCard(this.me.card.addr, true);
    else if (!d && this.me.findable) { this.me.published = false; this.publish(); } // время в открытой карточке не трогаем: по нему было видно, когда мы запускали приложение
  }
  async publish() {
    const H = this.me.hide; if (H && !this.me.findable && Date.now() >= H.next && !this.hiding) { this.hiding = 1; this.hide(H.left).catch(() => {}).finally(() => { this.hiding = 0; }); }
    if (this.me.published && !this.me.listed) this.me.published = false; // запись сделала прежняя версия: в общем списке нас ещё нет
    if (!this.me.card || !this.me.findable || this.me.published || this.busyPub) return;
    this.busyPub = true; const at = this.me.card.at;
    try { const n = await publishCard(this.me.card, this.id); if (n && this.me.findable && this.me.card.at === at) { this.me.published = true; this.me.listed = 1; await this.saveMe(); } } catch {} finally { this.busyPub = false; this.changed(); }
  }
  /** Честные записи сами не обновляются, и поток чужих вытеснил бы их из списка. Раз в два-пять дней выпускаем свежую, в случайное время: по нему не видно, когда человек открыл приложение. */
  async relist() {
    const t = Date.now(), H = 3600000, old = this.me.relist; if (!this.me.findable || !this.me.card || !this.me.published || this.state !== 'online') return; if (old && t < old) { this.seenAt_ = t; return; }
    const late = !old || t - (this.seenAt_ || 0) > 60000; this.me.relist = t + (late ? old ? Math.random() * 6 * H : (48 + Math.random() * 72) * H : (48 + Math.random() * 72) * H); this.seenAt_ = t; await this.saveMe(); if (!late) await this.refreshCard(this.me.card.addr, true);
  }
  /** Прежнее имя этого же аккаунта: его запись снимаем, карточку в общем списке оставляем. */
  async dropName(name, at) { (this.me.offs ||= []).push({ e: [nameOff(this.id, name, Math.max(now(), (at || 0) + 1))], till: Date.now() + 7 * 86400000, next: 0 }); await this.saveMe(); this.retire().catch(() => {}); }
  async setFindable(on) {
    this.me.findable = on; this.me.published = false;
    delete this.me.hide; if (on) { await this.saveMe(); if (this.me.card) await this.refreshCard(this.me.card.addr, true); return []; }
    this.me.lastAt = Math.max(now(), (this.me.lastAt || 0) + 1); await this.saveMe();
    return this.hide();
  }
  /** Убираем запись со всех серверов каталога. Возвращает те, что не подтвердили: им повторяем сами, неделю, не чаще раза в десять минут. */
  async hide(urls) {
    const at = this.me.lastAt, till = this.me.hide?.till || Date.now() + 7 * 86400000, left = await hideCard(this.id, this.me.name, at, urls); if (this.me.findable || this.me.lastAt !== at) return left;
    if (left.length && Date.now() < till) this.me.hide = { left, till, next: Date.now() + (TEST ? 3000 : 600000) }; else delete this.me.hide; await this.saveMe(); this.changed(); return left;
  }

  /* ---------- контакты ---------- */
  async addContact(card, state = 'ok') {
    if (card.pub === this.id.pub) throw Error('Это ваше собственное имя');
    if (this.me.contacts[card.pub]?.state === 'blocked') throw Error('Вы заблокировали этого человека. Снять блокировку можно в настройках чата.'); await C.verifyCard(card); const old = this.me.contacts[card.pub];
    if (old) { if (card.at > old.card.at) old.card = card; if (state === 'ok' && old.state !== 'ok') await this.accept(card.pub); }
    else { this.me.contacts[card.pub] = { card, state, added: Date.now(), unread: 0 }; this.chats[card.pub] = []; delete this.me.people[card.pub]; }
    await this.saveMe(); this.changed(); return card.pub;
  }
  async accept(p) {
    const k = this.thread(p); k.state = 'ok'; await this.saveMe(); if (k.nm) this.checkName(k).catch(() => {}); if (k.raw) this.meet(k).catch(() => {});
    for (const m of this.chats[p]) if (!m.out && !m.sys) this.push(m.from || p, { t: 'ack', id: m.id }).catch(() => {});
    this.changed();
  }
  /** Пока приглашение от незнакомого не приняли, имена остальных участников не сверяем: это долго. Сверяем после согласия, в фоне. */
  async meet(g) {
    const M = this.meeting ||= new Set(); if (M.has(g.id)) return; M.add(g.id); let n = 0;
    try { // список убираем в конце: если приложение закроют, проверка продолжится при следующем запуске
      while (g.raw?.length) { const s = g.raw[0]; try { const c = C.unpackCard(C.unb64(s)), k = this.card(c.pub); if (c.pub !== this.id.pub && g.members.includes(c.pub) && !(k && k.at >= c.at)) { await C.verifyCard(c); await this.setCard(c); if (g.mesh) this.web(g.id)?.pool.add(c.pub); n++; } } catch {} g.raw = (g.raw || []).filter(x => x !== s); await nap(); }
    } finally { delete g.raw; M.delete(g.id); }
    await this.saveMe(); if (n) { this.changed(); this.flush(); }
  }
  async dropImages(p) { for (const m of this.chats[p] || []) if (m.img || m.file) await this.wipe(m); }
  async block(p) { await this.dropImages(p); this.me.contacts[p].state = 'blocked'; this.me.contacts[p].unread = 0; this.chats[p] = []; await this.saveChat(p); await this.saveMe(); this.changed(); }
  async remove(p) {
    const g = this.me.groups[p]; await this.dropImages(p);
    if (g) {
      delete this.me.groups[p]; await this.putFace(p, ''); if (g.mesh) await this.meshLeave(g); if (g.key && (g.open || g.out) && g.owner === this.id.pub && this.me.card) { (this.me.offs ||= []).push({ e: groupEvents(this.keyed(g), { off: 1, owner: this.me.card }, Math.max(now(), (g.at || 0) + 1)), till: Date.now() + 7 * 86400000, next: 0 }); this.retire().catch(() => {}); }
      if (g.state !== 'closed' && !g.mesh) { if (g.owner === this.id.pub) { for (const q of g.members) if (q !== this.id.pub) this.post(q, this.groupMsg({ ...g, rev: this.nextRev(g), members: [this.id.pub] }), 'g' + p, 40); } else this.post(g.owner, { t: 'gl', g: p }, 'g' + p, 40); }
    } else { const c = this.me.contacts[p].card; delete this.me.contacts[p]; if (this.groups.some(g => g.members.includes(p))) this.me.people[p] = c; else { delete this.me.vers[p]; delete this.me.faceSent[p]; if (this.me.faces[p]) { delete this.me.faces[p]; await this.putFace(p, ''); } } }
    await this.dropChat(p); await this.saveMe(); this.changed(); this.flush();
  }

  /** Запись распущенной группы убираем из каталога, пока все серверы не подтвердят, но не дольше недели. */
  async retire() {
    const t = Date.now(); if (this.retiring || !this.me.offs?.some(x => x.next <= t)) return; this.retiring = true;
    try { for (const x of [...this.me.offs]) { if (x.next > t) continue; x.next = t + (TEST ? 1000 : 600000); const n = await publishAll(x.e).catch(() => 0); if (n >= RELAYS.length || (n && t > x.till) || t > x.till + 86400000) this.me.offs = this.me.offs.filter(y => y !== x); } } finally { this.retiring = false; } await this.saveMe();
  }
  /* ---------- группы: состав меняет только создатель, рассылка идёт каждому участнику отдельно ---------- */
  groupMsg(g) { return { t: 'g', g: g.id, name: g.name, rev: g.rev, slow: g.slow || 0, ...(g.gname && { nm: g.gname, op: g.open ? 1 : 0 }), ...(g.gs && { gs: g.gs }), members: g.members.map(p => C.b64(C.packCard(p === this.id.pub ? this.me.card : this.card(p)))) }; }
  async createGroup(name, pubs, x = {}) {
    if (!this.me.card) throw Error('Сначала дождитесь подключения к Nym');
    const k = x.key ? { key: x.key, gname: x.gname, gs: x.gs } : await C.newGroupKey(this.id.pub), id = C.groupId(this.id.pub, k.gs); this.me.groups[id] = { id, name, owner: this.id.pub, members: [this.id.pub], rev: 0, state: 'ok', unread: 0, added: Date.now(), ...k, open: !!x.open, said: x.open ? 0 : 1 }; this.chats[id] = [];
    await this.setGroup(id, name, pubs); return id;
  }
  async setGroup(id, name, pubs, slow = this.me.groups[id].slow || 0, open = this.me.groups[id].open) {
    const g = this.me.groups[id], was = g.members; if (g.mesh) return this.meshSet(g, name, pubs, slow, open); if (g.ask) throw Error('Группа восстановлена из копии. Сначала подтвердите её состав.'); const next = [...new Set([this.id.pub, ...pubs.filter(p => p !== this.id.pub && this.card(p) && !g.bans?.[p])])];
    if (next.length > MAX_GROUP) throw Error(`В группе может быть не больше ${MAX_GROUP} человек`);
    this.note(id, g.rev ? this.diff(g, name, next, slow, open) : 'Группа создана');
    if (g.open) g.out = 1; if ((!!open !== !!g.open && (open || g.out)) || (open && (name !== g.name || next.length !== was.length))) g.said = 0;
    Object.assign(g, { name, slow, open: !!open, members: next, rev: this.nextRev(g) }); for (const p in g.faceSent) if (!next.includes(p)) delete g.faceSent[p];
    if (next.length <= meshAt()) for (const p of new Set([...was, ...next])) if (p !== this.id.pub) this.post(p, { ...this.groupMsg(g), ...(g.bans?.[p] && { ban: g.bans[p].till }) }, 'g' + id, 40);
    this.settle(id); await this.saveChat(id); await this.saveMe(); if (next.length > meshAt()) await this.toMesh(g); this.changed(); this.flush(); this.announce();
  }
  /** Номер состава растёт вместе со временем: после восстановления из старой копии он всё равно больше прежних. */
  nextRev(g) { return Math.max(g.rev + 1, now()); }
  /* ---------- группа из копии: состав в ней мог устареть, сверяем с участниками ---------- */
  crewOf(g) { return { g: g.id, rev: g.rev, name: g.name, m: g.members.map(p => p === this.id.pub ? this.me.card : this.card(p)).filter(Boolean).map(c => C.b64(C.packCard(c))) }; }
  async askCrew() { const t = Date.now(); for (const g of this.groups) if (g.copy && !g.mesh && g.state === 'ok' && t > (g.copy.next || 0)) { g.copy.n = (g.copy.n || 0) + 1; g.copy.next = t + (TEST ? 1000 : Math.min(6, g.copy.n) * 600000); if (g.copy.n > 40) delete g.copy; await this.saveMe(); for (const p of g.owner === this.id.pub ? g.members.filter(p => p !== this.id.pub).slice(0, 20) : [g.owner]) if (this.card(p)) await this.push(p, { t: 'gw', id: C.hex(C.rnd(12)), g: g.id }).catch(() => {}); } }
  async onAskCrew(from, msg) {
    const g = typeof msg.g === 'string' && Object.hasOwn(this.me.groups, msg.g) && this.me.groups[msg.g]; if (!g || g.state !== 'ok' || g.ask || (g.owner !== this.id.pub && g.owner !== from)) return; const T_ = this.crewAt ||= new Map(), k = from + g.id; if (Date.now() - (T_.get(k) || 0) < (TEST ? 300 : 60000)) return; T_.set(k, Date.now()); if (T_.size > 500) T_.clear();
    if (g.owner !== this.id.pub) { if (g.mesh) return; await this.push(from, { t: 'gv', id: C.hex(C.rnd(12)), ...this.crewOf(g) }).catch(() => {}); return; }
    if (g.mesh) { if (this.web(g.id)?.has(from)) { this.welcome(g, from); await this.saveMe(); this.flush(); } return; }
    g.rev = this.nextRev(g); this.post(from, { ...this.groupMsg(g), ...(g.bans?.[from] && { ban: g.bans[from].till }) }, 'g' + g.id, 40); await this.saveMe(); this.flush();
  }
  /** Ответ участника создателю, который восстановился из копии. Ничего не меняем, пока создатель сам не выберет. */
  async onCrew(from, msg) {
    const g = typeof msg.g === 'string' && Object.hasOwn(this.me.groups, msg.g) && this.me.groups[msg.g]; if (g && !g.ask && !g.mesh && g.owner === this.id.pub && g.state === 'ok' && g.members.includes(from) && Number.isSafeInteger(msg.rev) && msg.rev >= g.rev && msg.rev < now() + 3600 && Date.now() - (g.pushAt || 0) > (TEST ? 300 : 60000)) { // у участника номер состава больше нашего: повторяем наш состав с номером ещё больше
      g.pushAt = Date.now(); g.rev = msg.rev + 1; for (const p of g.members) if (p !== this.id.pub) this.post(p, this.groupMsg(g), 'g' + g.id, 40); await this.saveMe(); this.flush(); return;
    }
    if (!g?.ask || g.mesh || g.owner !== this.id.pub || !g.members.includes(from) || !Array.isArray(msg.m) || msg.m.length > SMALL || !Number.isSafeInteger(msg.rev)) return;
    const l = []; for (const s of msg.m) try { if (typeof s === 'string' && s.length < 1000) { const c = C.unpackCard(C.unb64(s)); C.verifySig(c); l.push(s); } } catch {} if (!l.length) return; (g.ask.by ||= {})[from] = { rev: msg.rev, m: l }; await this.saveMe(); this.changed();
  }
  /** Чем копия расходится с тем, что говорят участники: берём ответ с самым большим номером состава. */
  crewDiff(g) {
    const l = Object.entries(g.ask?.by || {}).sort((a, b) => b[1].rev - a[1].rev); if (!l.length) return null; const now_ = l[0][1].m.map(s => C.unpackCard(C.unb64(s))), pubs = new Set(now_.map(c => c.pub));
    return { from: l[0][0], n: l.length, cards: now_, add: now_.filter(c => c.pub !== this.id.pub && !g.members.includes(c.pub)), del: g.members.filter(p => p !== this.id.pub && !pubs.has(p)) };
  }
  /** take: взять состав, который назвали участники; иначе остаётся состав из копии. */
  async settleCrew(g, take) {
    const d = take && this.crewDiff(g); let l = g.members; if (d) { l = [this.id.pub]; for (const c of d.cards) { if (c.pub === this.id.pub) continue; const k = this.card(c.pub); if (!k || c.at > k.at) try { await C.verifyCard(c); await this.setCard(c); } catch { if (!k) continue; } l.push(c.pub); } }
    const gone = g.members.filter(p => !l.includes(p)); delete g.ask; delete g.copy; await this.setGroup(g.id, g.name, l); for (const p of gone) this.post(p, this.groupMsg(g), 'g' + g.id, 40); await this.saveMe(); this.flush();
  }
  // запись открытой группы в каталоге: по ней группу находят и просятся в неё. У закрытой записи нет
  async announce() {
    const g = !this.busyGrp && this.me.card && this.groups.find(g => g.key && (!g.gs || g.ka || g.owner === this.id.pub) && !g.said && g.state === 'ok' && !g.ask && (g.open || g.out) && this.boss(g)); if (!g) return; // группу, которая никогда не была открытой, каталогу не показываем
    this.busyGrp = true; const at = g.at = Math.max(now() + (g.owner === this.id.pub ? 0 : 2), (g.at || 0) + 1), { open, rev } = g, mine = this.me.card, owner = g.owner === this.id.pub ? mine : this.card(g.owner), more = g.mesh ? this.web(g.id).admins.filter(p => p !== g.owner && (p === this.id.pub ? this.me.findable : this.web(g.id).val('h:' + p)?.pb === 1)).map(p => p === this.id.pub ? mine : this.card(p)).filter(Boolean).slice(0, 4) : []; if (!owner) { this.busyGrp = false; return; }
    try { const n = await publishAll(groupEvents(this.keyed(g), open ? { title: g.name, count: g.members.length, owner, more } : { off: 1, owner }, at)); if (n && g.open === open && g.rev === rev && this.me.card === mine) { g.said = 1; if (open) g.out = 1; await this.saveMe(); this.changed(); } } catch {} finally { this.busyGrp = false; }
  }
  /** Ключ записи в каталоге, заверенный создателем. */
  keyed(g) { if (g.gs && !g.ka && g.owner === this.id.pub) g.ka = C.signGroupKey(this.id, g, Date.now()); return g; }
  async nameGroup(g) { if (!g.key) { Object.assign(g, await C.newGroupKey(this.id.pub), { said: 1 }); await this.saveMe(); } }
  // участник не из контактов: запоминаем его карточку и зовём; у него это выглядит как приглашение
  async invite(id, card) {
    const g = this.me.groups[id]; if (card.pub === this.id.pub || g.members.includes(card.pub)) throw Error('Этот человек уже в группе');
    if (this.me.contacts[card.pub]?.state === 'blocked') throw Error('Вы заблокировали этого человека'); if (g.bans) delete g.bans[card.pub];
    if (!this.card(card.pub)) this.me.people[card.pub] = card; else if (card.at > this.card(card.pub).at) await this.setCard(card);
    await this.setGroup(id, g.name, [...g.members, card.pub]);
  }
  // till: время в мс или Infinity. После временной блокировки человек возвращается сам
  async ban(id, p, till) {
    const g = this.me.groups[id]; if (g.mesh) return this.meshBan(g, p, till); const back = g.members.includes(p); g.bans = { ...g.bans, [p]: { till: Number.isFinite(till) ? till : 0, back } };
    if (back) await this.setGroup(id, g.name, g.members.filter(q => q !== p)); else { await this.saveMe(); this.changed(); }
  }
  async unban(id, p) {
    if (id && this.me.groups[id].mesh) return this.meshUnban(this.me.groups[id], p);
    for (const g of id ? [this.me.groups[id]] : this.groups) {
      const free = Object.entries(g.bans || {}).filter(([q, b]) => id ? q === p : b.till && b.till <= Date.now()); if (g.mesh || g.ask || !free.length || g.owner !== this.id.pub) continue;
      for (const [q] of free) delete g.bans[q]; const back = free.filter(([, b]) => b.back).map(([q]) => q);
      if (back.length && g.members.length + back.length <= MAX_GROUP) await this.setGroup(g.id, g.name, [...g.members, ...back]); else { await this.saveMe(); this.changed(); }
    }
  }
  async join(x) {
    const p = x.owner.pub, g = this.me.groups[x.id]; if (g?.state === 'ok') return true; if (p === this.id.pub) throw Error('Это ваша группа');
    if (this.me.contacts[p]?.state === 'blocked') throw Error('Вы заблокировали создателя этой группы'); if (!this.card(p)) this.me.people[p] = x.owner; else if (x.owner.at > this.card(p).at) await this.setCard(x.owner);
    for (const c of x.more || []) if (c.pub !== this.id.pub && this.me.contacts[c.pub]?.state !== 'blocked') { if (!this.card(c.pub)) this.me.people[c.pub] = c; else if (c.at > this.card(c.pub).at) await this.setCard(c); }
    await this.askIn(x.id, [p, ...(x.more || []).map(c => c.pub)]);
  }
  async onJoin(from, card, msg) {
    const g = typeof msg.g === 'string' && Object.hasOwn(this.me.groups, msg.g) && this.me.groups[msg.g]; if (!g || !this.boss(g) || g.ask) return false; const w = g.mesh && this.web(g.id), j = w && w.jail(from); if (w && Number.isInteger(msg.v) && msg.v < MESH_SINCE) return false;
    if (w && msg.p?.o === 'm:' + from && w.form(msg.p) && !w.has(from) && !w.banned(from) && g.owner === this.id.pub) w.claim(w.bare(msg.p)); // человека принял снятый администратор: решит создатель
    if (!g.members.includes(from) && !this.turnstile(g, from)) return false;
    const b = w ? w.banned(from) && j : g.bans?.[from], no = b ? 'ban' : g.members.includes(from) ? '' : !g.open && !j?.back ? 'shut' : g.members.length >= MAX_GROUP ? 'full' : '';
    if (no && this.me.outbox.filter(o => o.msg.t === 'gx' && o.to !== from).length >= REQS) return false; if (!this.card(from)) this.me.people[from] = card;
    if (no) { this.post(from, { t: 'gx', g: g.id, why: no, ...(b && { ban: b.till }) }, 'g' + g.id, 4); await this.saveMe(); this.flush(); }
    else if (w && w.has(from)) { this.welcome(g, from); await this.saveMe(); this.flush(); } else if (g.members.includes(from)) { g.rev = this.nextRev(g); this.post(from, this.groupMsg(g), 'g' + g.id, 40); await this.saveMe(); this.flush(); } else await this.setGroup(g.id, g.name, [...g.members, from]);
    return true;
  }
  /** Вход и выход по кругу: каждый раз новый состав уходит всем. Больше двух входов в час от человека и больше ста за час в группу не берём: письмо не подтверждаем, и телефон попросится сам позже. */
  turnstile(g, p) { const t = Date.now(), R = (this.gates ||= new Map()), l = (R.get(g.id) || []).filter(x => t - x.t < 3600000); R.set(g.id, l); if (l.length >= 100 || l.filter(x => x.p === p).length >= 2) return false; l.push({ t, p }); return true; }
  diff(g, name, next, slow, open = g.open) {
    const add = next.filter(p => !g.members.includes(p)).map(p => this.named(p)), del = g.members.filter(p => !next.includes(p)).map(p => this.named(p));
    return [name !== g.name && `Новое название: «${name}»`, !!open !== !!g.open && (open ? 'Группа теперь открытая' : 'Группа теперь закрытая'), slow !== (g.slow || 0) && `Сообщения участников: ${paceText(slow).toLowerCase()}`, add.length && `Добавлены: ${add.join(', ')}`, del.length && `Больше не в группе: ${del.join(', ')}`].filter(Boolean).join('. ');
  }
  note(p, body) {
    if (!body) return; const l = this.chats[p].at(-1), k = ['Добавлены: ', 'Больше не в группе: '].find(k => body.startsWith(k)); // подряд идущие строки о входе и выходе склеиваем
    if (k && l?.sys && l.body.startsWith(k) && Date.now() - l.ts < 600000 && l.body.length + body.length < 400 && !/\. /.test(body + l.body)) { l.body += ', ' + body.slice(k.length); l.ts = Date.now(); return; } this.chats[p].push({ id: C.hex(C.rnd(12)), sys: 1, ts: Date.now(), body });
  }
  async onGroup(from, msg) {
    if (!GID.test(msg.g) || !Number.isSafeInteger(msg.rev) || typeof msg.name !== 'string' || !Array.isArray(msg.members) || msg.members.length > SMALL || msg.members.some(s => typeof s !== 'string' || s.length > 1000)) return false;
    const g = this.me.groups[msg.g], joined = !g && this.asking(msg.g, from), pal = p => this.me.contacts[p]?.state === 'ok' || !!this.trusted?.(p);
    if (g ? g.owner !== from : !C.groupIdOk(msg.g, from, msg.gs) || !this.roomForGroup(pal, from, joined)) return false;
    if (g?.mesh) return true; if (g && msg.rev <= g.rev) { if (msg.rev < g.rev && Date.now() - (g.toldAt || 0) > (TEST ? 500 : 3600000)) { g.toldAt = Date.now(); this.push(from, { t: 'gv', id: C.hex(C.rnd(12)), ...this.crewOf(g) }).catch(() => {}); } return true; } // у создателя номер состава меньше нашего: он восстановился из старой копии
    // имя каждого нового человека сверяем с ключом, это долго: нескольких проверяем сразу, остальных в фоне после согласия
    const far = !pal(from) && !joined && (!g || g.state === 'req'), cards = [], pubs = [], late = []; for (const s of msg.members) { try { const c = C.unpackCard(C.unb64(s)), k = this.card(c.pub); pubs.push(c.pub); if (c.pub === this.id.pub) continue; if (k && k.at >= c.at) continue; if (!far && k && k.name === c.name && k.variant === c.variant) { C.verifySig(c); cards.push(c); } else if (!far && this.seldomCheck(from, 6)) cards.push(await C.verifyCard(c)); else late.push(s); } catch {} }
    const raw = late.length ? { raw: late } : {}, members = [...new Set(pubs)], inside = members.includes(this.id.pub) && members.includes(from), name = line(msg.name, 40) || 'Группа', slow = Number.isInteger(msg.slow) && msg.slow > 0 && msg.slow <= 86400 ? msg.slow : 0;
    if (!g && !inside) return true; const nm0 = typeof msg.gs === 'string' && typeof msg.nm === 'string' && C.NAME_RE.test(msg.nm) && !(g?.gs === msg.gs && g.gname === msg.nm), nm = { ...raw, ...(typeof msg.gs === 'string' && /^[0-9a-f]{32}$/.test(msg.gs) && { gs: msg.gs }), ...(typeof msg.nm === 'string' && C.NAME_RE.test(msg.nm) && { ...(nm0 ? { nm: [msg.nm, msg.gs] } : { gname: msg.nm }), open: msg.op === 1 }) }; delete this.me.joins[msg.g];
    for (const c of cards) { if (c.pub === this.id.pub) continue; const k = this.me.contacts[c.pub]; if (k) { if (c.at > k.card.at) k.card = c; } else if (!this.me.people[c.pub] || c.at > this.me.people[c.pub].at) this.me.people[c.pub] = c; }
    if (!g) { this.me.groups[msg.g] = { id: msg.g, name, slow, owner: from, members, rev: msg.rev, state: joined ? 'ok' : 'req', unread: 1, added: Date.now(), ...nm }; this.chats[msg.g] = []; if (joined) { this.note(msg.g, 'Вы вступили в группу'); this.onInfo?.(`Вы вступили в группу: ${name}`); } }
    else if (!inside) { this.note(g.id, msg.ban === undefined ? 'Вы больше не участник этой группы' : banText(msg.ban)); g.was = msg.ban !== undefined && g.state === 'ok'; g.state = 'closed'; g.rev = msg.rev; }
    else { this.note(g.id, this.diff(g, name, members, slow, nm.open)); Object.assign(g, { name, slow, members, rev: msg.rev, ...nm }); if (g.state === 'closed') { g.state = g.was ? 'ok' : 'req'; if (g.was) this.note(g.id, 'Вы снова в группе'); } }
    this.settle(msg.g); await this.saveChat(msg.g); const G = this.me.groups[msg.g]; if (G.state === 'ok') { this.checkName(G).catch(() => {}); if (G.raw) this.meet(G).catch(() => {}); } return true;
  }

  /** Приглашений от незнакомых держим не больше десяти, от всех вместе не больше пятидесяти. */
  roomForGroup(pal, from, joined) { const l = this.groups.filter(x => x.state === 'req'); return joined || (pal(from) ? !!this.trusted?.(from) || (l.length < REQS && l.filter(x => (x.by || x.owner) === from).length < 10) : l.filter(x => !pal(x.by || x.owner)).length < 10); }

  /* ---------- отправка ---------- */
  // to: кому письмо. Ключ шифрования в чужой карточке не доказан, и без этой пометки письмо одному можно было бы переслать другому
  async push(p, msg) {
    const c = this.card(p); if (!c || this.me.contacts[p]?.state === 'blocked') return;
    const pw = !this.me.vers[p] && (msg.t === 'msg' ? !msg.g : ['g', 'gj', 'mj'].includes(msg.t)) && await this.workFor(p);
    const got = this.got(p); return this.net.send(c.addr, C.encrypt(this.id, c.x, { ...msg, to: p, v: VER, ...(pw && { pw }), ...(got.length && { got }), ...(this.me.card && { card: C.b64(C.packCard(this.me.card)) }) }));
  }
  /** Мы ещё ничего не получали от этого человека: прикладываем к письму работу, по ней он отличит нас от потока мусора. */
  async workFor(p) { const W = this.works ||= new Map(), w = W.get(p); if (w && Date.now() - w.t < 43200000) return w.pw; const pw = await C.work(this.id.pub, p); W.set(p, { pw, t: Date.now() }); if (W.size > 500) W.delete(W.keys().next().value); return pw; }
  // к каждому письму прикладываем список последних полученных: если отдельное подтверждение потерялось, статус всё равно обновится
  got(p) {
    const ids = []; for (const [q, ms] of Object.entries(this.chats)) { const k = this.thread(q); if (k?.state !== 'ok' || k.mesh || (q !== p && !k.members?.includes(p))) continue; for (let i = ms.length - 1, n = 0; i >= 0 && n < 20; i--) if (!ms[i].out && !ms[i].sys && (ms[i].from || q) === p) { ids.push([ms[i].ts, ms[i].id.slice(0, 10)]); n++; } }
    return ids.sort((a, b) => b[0] - a[0]).slice(0, 20).map(x => x[1]);
  }
  // служебные сообщения с подтверждением; новое с тем же ключом заменяет старое
  post(to, msg, key, max, need) { this.me.outbox = this.me.outbox.filter(o => o.to !== to || o.key !== key); this.me.outbox.push({ to, key, max, n: 0, next: 0, ...(need && { need }), msg: { ...msg, id: C.hex(C.rnd(12)) } }); }
  // сколько ещё ждать до следующего сообщения в группе с ограничением частоты
  wait(p) { const g = this.me.groups[p]; return g?.slow && g.owner !== this.id.pub ? Math.max(0, Math.min(g.slow * 1000, (g.lastOut || 0) + g.slow * 1000 - Date.now())) : 0; }

  /* ---------- удаление сообщений ---------- */
  canErase(p, m) { const k = this.thread(p); return k?.state === 'ok' && (!k.members || !!m.out || this.boss(k)); }
  async erase(p, m, all) {
    const k = this.thread(p); if (all && !this.canErase(p, m)) throw Error('Удалить у всех может отправитель, создатель группы или администратор');
    if (all && k.mesh) { if (!m.out || m.st) await this.meshSay(p, { t: 'del', m: m.id }); } else if (all) for (const q of new Set(k.members ? [...k.members, ...Object.keys(m.to || {})] : [p])) if (q !== this.id.pub && this.card(q)) this.post(q, { t: 'del', m: m.id, ...(k.members && { g: p }) }, 'd' + m.id, 40);
    await this.drop(p, m); this.flush();
  }
  bury(x) { this.me.gone.push(x); if (this.me.gone.length > 4000) this.me.gone.splice(0, 1000); }
  /** mark: чужая рука стёрла ваши слова. Само сообщение уходит, но на его месте остаётся пометка. */
  async drop(p, m, mark) {
    const k = this.thread(p), inc = this.chats[p].filter(x => !x.out && !x.sys), i = inc.indexOf(m); if (k.unread && i >= 0 && i >= inc.length - k.unread) k.unread--;
    m.dead = 1; this.chats[p] = this.chats[p].flatMap(x => x !== m ? [x] : mark ? [{ id: C.hex(C.rnd(12)), sys: 1, ts: m.ts, body: mark }] : []); this.bury('*:' + m.id); await this.wipe(m);
    for (const y of this.chats[p]) if (y.re?.i === m.id) y.re = { i: m.id, w: y.re.w, x: '', d: 1 }; // из ответов слова тоже уходят
    await this.saveChat(p); await this.saveMe(); this.changed();
  }
  async onDel(from, msg, ack) {
    if (!ID.test(msg.m)) return; const p = msg.g === undefined ? from : msg.g, g = msg.g !== undefined && Object.hasOwn(this.me.groups, p) && this.me.groups[p]; if (msg.g !== undefined && !g) return;
    const k = this.thread(p); if (!k) return ack();
    const l = this.chats[p].filter(x => x.id === msg.m && !x.sys), m = l.find(x => this.author(p, x) === from) || l[0];
    if (m) { if (!g || this.boss(g, from) || from === (m.out ? this.id.pub : m.from)) await this.drop(p, m, m.out && from !== this.id.pub && (!g ? 'Собеседник удалил ваше сообщение' : from === g.owner ? 'Создатель группы удалил ваше сообщение' : 'Администратор удалил ваше сообщение')); }
    else if (g && !g.members.includes(from)) return; // не отвечаем: по ответу было бы видно, что мы в этой группе
    else if (this.me.gone.filter(x => x.startsWith(from + ':')).length < 300) { this.bury(`${from}:${p}:${msg.m}`); await this.saveMe(); } // удаление обогнало само сообщение
    if (k.state !== 'req') ack();
  }

  // x: img фото, file документ, poll опрос, re ответ на сообщение, fw пересланное
  async send(p, body, x = {}) {
    const img = x.img;
    if (this.wait(p)) throw Error('В этой группе ограничена частота сообщений');
    const g = this.me.groups[p], m = { id: C.hex(C.rnd(12)), out: 1, ts: Date.now(), body, st: 0, n: 0, next: 0 };
    if (g) { g.lastOut = m.ts; await this.saveMe(); }
    if (g && !g.mesh) m.to = Object.fromEntries(g.members.filter(q => q !== this.id.pub).map(q => [q, { n: 0, next: 0 }]));
    this.ids.add(this.tag(this.id.pub, m.id)); if (img) { m.img = 1; m.ik = C.hex(C.rnd(8)); m.w = img.w; m.h = img.h; }
    try {
      if (img) await db.put(this.picKey(m), C.box(this.id.store, img.b64));
      if (x.file) await this.makeFile(m, x.file); if (x.poll) m.poll = cleanPoll(x.poll); if (x.sk) m.sk = x.sk; if (x.re) m.re = x.re; if (x.fw) m.fw = 1; if (x.pay) { m.pay = cleanPay(x.pay); if (!m.pay) throw Error('Проверьте сумму и адрес'); }
      this.chats[p].push(m); this.payDone(p, m); await this.saveChat(p, ...(m.pay ? [] : [m]));
    } catch (e) { if (this.chats[p]) this.chats[p] = this.chats[p].filter(y => y !== m); if (g) g.lastOut = 0; if (!this.full(e)) throw e; await db.del(this.picKey(m)).catch(() => {}); this.changed(); throw Error(NOSPACE); }
    this.changed(); if (g?.mesh) await this.meshDue(p).catch(e => { if (!this.full(e)) throw e; }); else this.flush();
  }
  /** Диск переполнен. Показываем это человеку и минуту не принимаем новое: иначе соседи присылали бы то же самое снова и снова. */
  full(e) { if (!this.noRoom(e)) return false; if (!this.packed()) this.onInfo?.(NOSPACE); this.fullAt = Date.now(); return true; }
  packed() { return Date.now() - (this.fullAt || -1e9) < (TEST ? 1000 : 60000); }
  preview(m) { return m.sk ? m.sk === 1 ? 'Стикер' : stickerName(m.sk) : m.poll ? 'Опрос: ' + m.poll.q : m.pay ? payText(m.pay) : m.file ? m.file.v ? 'Голосовое сообщение' : 'Документ: ' + m.file.name : (m.img ? 'Фото ' : '') + m.body; }
  quote(p, m) { return { i: m.id, w: m.out ? this.id.pub : m.from || p, x: this.preview(m).trim().slice(0, 140) }; }
  author(p, m) { return m.out ? this.id.pub : m.from || p; }
  // номер письма выбирает отправитель, поэтому виденные письма помним вместе с автором, а картинку храним под своим номером
  tag(from, id) { return from.slice(0, 16) + ':' + id; }
  picKey(m) { return 'i' + C.label(this.id, m.ik || m.id); }
  async image(m) { const b = await db.get(this.picKey(m)); return b && C.unbox(this.id.store, b); }
  /** Собеседник сменил ноду, а мы об этом не узнали. Само приложение спрашивает только через Nym и только тех, кто состоит с ним и с нами в одной группе:
   *  они и так знают, что мы знакомы. Если знакомые не помогли, по нажатию скачиваем общий список каталога и ищем в нём сами: реле видит IP, но не того, кто нам нужен (auto — опорный сервер, нажимать там некому). */
  async freshAddress(p, lazy) {
    const at = this.asked ||= {}; if (lazy && Date.now() - (at[p] || 0) < (TEST ? 1000 : 60000)) return 'same'; at[p] = Date.now();
    const was = this.card(p)?.at || 0, n = await this.askAround(p); if (lazy && !this.auto) return 'same';
    if (!lazy && n) for (let i = 0; i < 16; i++) { await new Promise(r => setTimeout(r, TEST ? 100 : 500)); if ((this.card(p)?.at || 0) > was) return 'new'; } // знакомые ответили: каталог не нужен
    try { const f = await findListed(p, this.auto ? 600000 : 60000); if (!f) return 'hidden'; if (f.at > (this.card(p)?.at || 0)) { await this.setCard(f); this.back(p); return 'new'; } return 'same'; } catch { return 'error'; }
  }
  /** Общие группы с этим человеком: только в них о нём можно спрашивать и отвечать. */
  shared(p, q) { return this.groups.some(g => g.state === 'ok' && [p, q].every(x => g.mesh ? this.web(g.id)?.has(x) : g.members.includes(x))); }
  async askAround(p) {
    const near = new Set(Object.values(this.webs || {}).flatMap(w => [...w.nb.keys()])), all = new Set(this.groups.filter(g => g.state === 'ok').flatMap(g => g.members)), t = Date.now();
    const fit = [...all].filter(q => q !== p && q !== this.id.pub && (this.me.vers[q] || 0) >= 19 && this.card(q) && this.me.contacts[q]?.state !== 'blocked' && this.shared(p, q));
    const rank = q => (near.has(q) ? 2 : 0) + (t - (this.heard?.get(q) || 0) < 600000 ? 2 : 0) + Math.random(), who = fit.map(q => [rank(q), q]).sort((a, b) => b[0] - a[0]).slice(0, 4).map(x => x[1]); if (!who.length) return 0;
    const A = this.quests ||= new Map(); for (const [q, x] of A) if (t - x.t > 600000) A.delete(q); A.set(p, { t, who: new Set([...(A.get(p)?.who || []), ...who]) });
    for (const q of who) await this.push(q, { t: 'wa', id: C.hex(C.rnd(12)), p, at: this.card(p)?.at || 0 }).catch(() => {}); return who.length;
  }
  async onAsk(from, msg) {
    if (!/^[0-9a-f]{64}$/.test(msg.p) || msg.p === from || msg.p === this.id.pub || !this.shared(from, msg.p)) return; const c = this.card(msg.p); if (!c || !(c.at > msg.at)) return; // молчим и тогда, когда знаем не больше
    const t = Date.now(), R = this.told ||= new Map(), l = (R.get(from) || []).filter(x => t - x < 60000); if (l.length >= 20) return; l.push(t); R.set(from, l); if (R.size > 500) R.delete(R.keys().next().value);
    await this.push(from, { t: 'wb', id: C.hex(C.rnd(12)), c: C.b64(C.packCard(c)) }).catch(() => {});
  }
  async onTold(from, msg) {
    let c; try { c = C.unpackCard(C.unb64(msg.c)); } catch { return; } const q = this.quests?.get(c.pub), k = this.card(c.pub); if (!q || Date.now() - q.t > 600000 || !q.who.has(from) || (k && c.at <= k.at)) return;
    try { if (k && k.name === c.name && k.variant === c.variant) C.verifySig(c); else { if ((q.slow ||= new Set()).has(from)) return; q.slow.add(from); await C.verifyCard(c); } } catch { return; }
    if (k) await this.setCard(c); else this.me.people[c.pub] = c; this.quests.delete(c.pub); this.back(c.pub); this.changed(); this.flush();
  }
  // адрес нашёлся: сетки могут снова позвать этого человека в соседи
  back(p) { for (const w of Object.values(this.webs || {})) if (w.has(p)) { w.tired?.delete(p); w.pool.add(p); w.seekAt = 0; } }
  // ручная повторная отправка: сначала узнаём свежий адрес, потом отправляем то же сообщение (дубля у получателя не будет)
  async resend(p, m) {
    if (this.state !== 'online') throw Error('Сначала дождитесь подключения к Nym');
    const k = this.thread(p); if (k.mesh && !m.to) { const w = this.web(p); if (m.st === 0) await this.meshDue(p); else { w.mine[m.id] = { n: 1, next: 0, ts: Date.now() }; await w.tick(); } return []; } const to = k.members ? Object.keys(m.to).filter(q => !m.to[q].ok && k.members.includes(q)) : [p];
    if (!to.length || m.st === 2) throw Error('Сообщение уже доставлено');
    const found = await Promise.all(to.map(q => this.freshAddress(q)));
    for (const q of to) { (m.to ? m.to[q] : m).next = 0; delete this.me.tries[q]; }
    await this.flush(); return found;
  }
  async setCard(c) {
    const old = this.card(c.pub); if (this.me.contacts[c.pub]) this.me.contacts[c.pub].card = c; else this.me.people[c.pub] = c;
    const M = this.moved ||= new Map(), t = Date.now(), soon = t - (M.get(c.pub) || 0) < (TEST ? 200 : 180000); if (old?.addr !== c.addr && !soon) { M.set(c.pub, t); if (M.size > 1000) M.delete(M.keys().next().value); this.forgetFaces(c.pub); // возможно, это новое устройство без моей картинки
      // собеседник сменил ноду: неподтверждённое отправляем заново, но не чаще раза в три минуты, иначе частой сменой адреса он гонял бы всю очередь
      for (const o of this.me.outbox) if (o.to === c.pub) o.next = 0;
      for (const [p, ms] of Object.entries(this.chats)) for (const m of ms) if (m.out && m.st !== 2) { if (p === c.pub) m.next = 0; else if (m.to?.[c.pub]) m.to[c.pub].next = 0; }
    }
    await this.saveMe();
  }
  // сначала новые сообщения, затем повторы, служебные письма в конце: они не должны задерживать разговор
  async flush() {
    if (this.state !== 'online' || !this.me.card || this.me.card.addr !== this.net.address) return; this.pollsDue().catch(() => {}); if (this.flushing) { this.again = true; return; }
    this.flushing = true; this.again = false;
    const due = o => o.next <= Date.now(), done = (o, img) => { o.last = Date.now(); o.first ||= o.last; o.prev = o.g; o.g = this.me.node.gid; o.next = o.last + (img === 2 ? RETRY_PART : img ? RETRY_IMG : RETRY)[Math.min(o.n, 4)] * 1000; o.n++; };
    const off = e => { if (!this.net.address || /offline|stuck/.test(e?.message)) throw e; }; // нет связи: ждём её; иначе сбой одного письма не мешает остальным
    try {
      this.publish(); await this.sendDue(o => !o.n && due(o), done, off); await this.sendDue(due, done, off);
      await this.shareFace(); await this.shareRead();
      let n = 0; for (const o of [...this.me.outbox]) {
        if (this.again) break; if (!due(o) || !this.me.outbox.includes(o) || (o.need || 0) > (this.me.vers[o.to] || 0)) continue; const fp = o.msg.t === 'fp'; if (fp && this.busyParts(o.to)) continue;
        try { if (o.n && o.n < 4) await this.freshAddress(o.to, true); const msg = fp ? await this.part(o) : o.msg; if (!msg) { this.me.outbox = this.me.outbox.filter(x => x !== o); continue; } await this.push(o.to, msg); } catch (e) { off(e); }
        done(o, fp ? 2 : 0); if (o.n >= o.max) this.me.outbox = this.me.outbox.filter(x => x !== o); if (++n % 10 === 0) await this.saveMe();
      }
      if (n % 10) await this.saveMe();
    } catch {} finally { this.flushing = false; if (this.again && this.net.address) this.flush(); }
  }
  // само сообщение, как оно уходит в сеть
  async letter(p, m) {
    const pay = { t: 'msg', id: m.id, ts: m.ts, body: m.body, ...(this.me.groups[p] && { g: p }) }; if (m.img) { pay.img = await this.image(m); pay.w = m.w; pay.h = m.h; } if (m.file) { pay.file = this.fileHead(m); pay.body = `Документ: ${m.file.name}. Чтобы получить его, нужна версия 0.14.`; } if (m.poll) { pay.poll = this.pollHead(m); pay.body = pollBody(m.poll); } if (m.sk) { pay.sk = m.sk; if (m.sk !== 1) pay.body = stickerName(m.sk); } if (m.pay) { const { done, tx, ...x } = m.pay; pay.pay = x; pay.body = payBody(x); } if (m.re) pay.re = m.re; if (m.fw) pay.fw = 1; return pay;
  }
  async sendDue(due, done, off) {
    for (const [p, ms] of Object.entries(this.chats)) {
      const k = this.thread(p); if (k?.state !== 'ok') continue;
      for (const m of ms) {
        if (!m.out || m.st === 2 || m.dead || (k.mesh && !m.to) || (k.members && Date.now() < (this.holdAt || 0))) continue; // в группе сначала узнаём, не исключили ли кого, пока нас не было
        const to = k.members ? Object.entries(m.to).filter(([q, o]) => !o.ok && k.members.includes(q)) : [[p, m]]; let pay, sent = 0;
        for (const [q, o] of to) {
          if (!due(o)) continue;
          try {
            if (o.n && o.n < 4) await this.freshAddress(q, true);
            if (m.dead) break; pay ||= await this.letter(p, m);
            if (m.dead) break; await this.push(q, o.n ? { ...pay, n: o.n, f: o.last } : pay); if (m.dead) break; if (m.st === 0) m.st = 1;
          } catch (e) { off(e); }
          done(o, m.img); if (to.length < 6) await this.saveChat(p, m); this.changed(); if (++sent % 10 === 0) await this.saveChat(p, m);
        }
        if (sent && to.length > 5) await this.saveChat(p, m);
      }
    }
  }
  // собеседник на связи (или связь восстановилась): неподтверждённое отправляем сразу, не дожидаясь очередного срока
  wake(from) {
    const t = Date.now() - (TEST ? 2000 : 30000); let n = 0; const up = o => { if (o.n && o.next > Date.now() && (o.last || 0) < t) { o.next = 0; n++; } };
    for (const o of this.me.outbox) if ((!from || o.to === from) && (o.msg.t !== 'fp' || !from)) up(o);
    for (const [p, ms] of Object.entries(this.chats)) for (const m of ms) if (m.out && m.st !== 2) { if (m.to) { for (const q in m.to) if (!m.to[q].ok && (!from || q === from)) up(m.to[q]); } else if (!from || p === from) up(m); }
    if (n) this.flush();
  }

  /* ---------- приём ---------- */
  async receive(bytes) { this.from = null; await this.handle(bytes); if (this.from) this.wake(this.from); }
  async handle(bytes) {
    const { x, msg } = C.decrypt(this.id, bytes); this.lastIn = Date.now();
    if (!msg || typeof msg !== 'object') return; if (x === C.hex(this.id.x)) { if (msg.t === 'ping' && this.pong?.ids.has(msg.id)) this.pong.r(true); return; }
    if (msg.to !== undefined ? msg.to !== this.id.pub : msg.v >= 18) return; // письмо писали не нам, его переслал кто-то другой
    // ключ шифрования в карточке не доказан: чужой мог вписать в свою карточку ключ вашего друга. Кто пишет, решает карточка в самом письме
    let c0 = null; if (msg.card) try { c0 = C.unpackCard(C.unb64(msg.card)); } catch {}
    const same = [...this.contacts.map(k => k.card), ...Object.values(this.me.people)].filter(c => c.x === x); let known = c0?.x === x ? same.find(c => c.pub === c0.pub) : same[0];
    // блокировка держится на ключе аккаунта: новый ключ шифрования в карточке её не снимает. Исключение одно: создатель группы, в которой мы уже состоим, меняет её состав, иначе мы писали бы исключённым
    const shut = [known?.pub, c0?.x === x && c0.pub].find(p => p && this.me.contacts[p]?.state === 'blocked'); if (shut && !(known?.pub === shut && msg.t === 'g' && typeof msg.g === 'string' && Object.hasOwn(this.me.groups, msg.g) && this.me.groups[msg.g].owner === shut && this.me.groups[msg.g].state !== 'req')) return;
    let card = known; const near = !known && c0?.x === x && this.meshPal(c0);
    if (!known && !near && (c0?.x !== x || !this.fitting(msg) || !this.admit(msg, c0))) return;
    if (c0?.x === x && (!known || c0.at > known.at)) try {
      // имя сверяем с ключом заново, только если оно сменилось, и не чаще раза в минуту: это занимает память и время
      if (known && c0.variant === known.variant && c0.name === known.name) C.verifySig(c0); else { const R = this.renames ||= new Map(); if (known) { if (Date.now() - (R.get(known.pub) || 0) < 60000) throw 0; R.set(known.pub, Date.now()); } await C.verifyCard(c0); }
      card = c0; if (known) { await this.setCard(card); this.changed(); this.flush(); } else if (near) this.me.people[card.pub] = known = card;
    } catch {}
    if (!card || card.pub === this.id.pub) return;
    if (known) { this.from = card.pub; const H = this.heard ||= new Map(); H.delete(card.pub); H.set(card.pub, Date.now()); if (H.size > 2000) H.delete(H.keys().next().value); }
    let up; const from = card.pub, id = String(msg.id || '');
    // человека ещё не приняли: молчим, иначе по ответу видно, что мы в сети
    const calm = () => this.me.contacts[from]?.state !== 'ok' && !this.groups.some(g => g.state === 'ok' && g.members.includes(from)), ack = async () => calm() ? undefined : this.push(from, { t: 'ack', id, ...(up && { up }) }).catch(() => {});
    // сообщение прислали повторно, хотя мы были на связи: прежняя попытка или наш ответ потерялись на ноде, что была активна
    if (known && msg.t === 'msg' && Number.isInteger(msg.n) && msg.n > 0 && Number.isFinite(msg.f) && Date.now() - msg.f < 86400000 && this.me.contacts[from]?.state !== 'req' && this.me.groups[msg.g]?.state !== 'req') { const g = this.nodeAt(msg.f); if (g) { if (!calm() && !this.ids.has(this.tag(from, id))) this.fault(g, id, from); up = 1; } }
    if (known && msg.t === 'ack' && msg.up) this.blame(from, id);
    if (known && Array.isArray(msg.got)) for (const s of msg.got.slice(0, 20)) if (typeof s === 'string' && s.length === 10) await this.delivered(from, x => x.startsWith(s));
    const ver = async () => { if (Number.isInteger(msg.v) && msg.v < 1000 && msg.v > (this.me.vers[from] || 0)) { this.me.vers[from] = msg.v; this.forgetFaces(from); await this.saveMe(); } }; if (known || (msg.t === 'gj' && this.me.groups[msg.g])) await ver(); // версию случайного человека не храним, пока он не стал запросом
    if (msg.t === 'ack') return known && this.onAck(from, id);
    if (msg.t === 'mz') return this.onMesh(from, card, msg, ack);
    if (!ID.test(id)) return;
    if (msg.t === 'mj') { if (await this.onWelcome(from, card, msg)) { await this.saveMe(); ack(); } return; }
    if (msg.t === 'mk') { const g = known && Object.hasOwn(this.me.groups, msg.g) && this.me.groups[msg.g]; if (g && g.owner === from && (g.gs ? C.groupKeyOk(g, msg.key, msg.ka) && msg.ka.at >= (g.ka?.at || 0) : /^[0-9a-f]{64}$/.test(msg.key))) { g.key = msg.key; if (g.gs) g.ka = { at: msg.ka.at, s: msg.ka.s }; g.said = g.open && this.me.findable ? 0 : 1; /* согласие могло прийти раньше ключа: свою карточку в запись группы вносим сами */ await this.saveMe(); } else if (g && g.owner === from && g.key !== msg.key) return; return ack(); }
    if (msg.t === 'card') return known && ack();
    if (msg.t === 'gq') return known && this.onSame(from, msg);
    if (msg.t === 'ga') return known && this.onSameTold(from, msg);
    if (msg.t === 'wa') return known && this.onAsk(from, msg);
    if (msg.t === 'wb') return known && this.onTold(from, msg);
    if (msg.t === 'av') { if (!known) return; await this.onFace(from, msg.img); return ack(); }
    if (msg.t === 'g') { if (!known) this.me.people[from] = card; const ok = await this.onGroup(from, msg), g = typeof msg.g === 'string' && Object.hasOwn(this.me.groups, msg.g); if (!known && !g && !this.me.contacts[from]) { delete this.me.people[from]; return; } if (ok) { await this.saveMe(); this.changed(); ack(); } return; } // человек без принятого приглашения знакомым не становится
    if (msg.t === 'gw') return known && this.onAskCrew(from, msg);
    if (msg.t === 'gv') return known && this.onCrew(from, msg);
    if (msg.t === 'gj') { if (await this.onJoin(from, card, msg)) ack(); return; }
    if (msg.t === 'gx') { if (!known) return; if (this.asking(msg.g, from)) { delete this.me.joins[msg.g]; await this.saveMe(); this.onInfo?.(msg.why === 'ban' ? banText(msg.ban) : msg.why === 'full' ? 'В группе больше нет мест' : 'Группа закрыта для новых участников'); } return ack(); }
    if (msg.t === 'gl') { const g = this.me.groups[msg.g]; if (!known) return; if (g?.ask) return; if (g?.owner === this.id.pub && g.mesh && this.web(g.id)?.has(from) && !this.web(g.id).admin(from)) { await this.meshSet(g, g.name, this.web(g.id).members.filter(p => p !== from), g.slow || 0, !!g.open); return ack(); } if (g?.owner === this.id.pub && !g.mesh && g.members.includes(from)) await this.setGroup(g.id, g.name, g.members.filter(p => p !== from)); return ack(); }
    if (msg.t === 'read') { if (!known) return; await this.onRead(from, msg); return ack(); }
    if (msg.t === 'fp') return known && this.onPart(from, msg, ack);
    if (['vote', 'pt', 'po', 'px'].includes(msg.t)) return known && this.onPoll(from, msg, ack);
    if (msg.t === 'rx') return known && this.onReact(from, msg, ack);
    if (msg.t === 'del') return known && this.onDel(from, msg, ack);
    if (msg.t === 'gp') { const g = known && Object.hasOwn(this.me.groups, msg.g) && this.me.groups[msg.g]; if (!g || g.owner !== from) return; if (await this.goodFace(msg.img)) { await this.putFace(g.id, msg.img); this.changed(); } return ack(); }
    if (msg.t === 'msg') { await this.onMsg(from, card, msg, id, ack); if (!known && this.me.contacts[from]) await ver(); }
  }
  async onMsg(from, card, msg, id, ack) {
    if (typeof msg.body !== 'string') return; const stop = () => this.me.contacts[from]?.state === 'blocked';
    let p = from;
    if (msg.g !== undefined) { const g = Object.hasOwn(this.me.groups, msg.g) && this.me.groups[msg.g]; if (!g || (!card && !g.mesh) || (card && !g.members.includes(from))) return; if (g.state === 'closed' || (msg.old && g.mesh)) return ack(); if (msg.old) return; p = msg.g; }
    else if (!this.me.contacts[from]) { const w = C.workOk(msg.pw, from, this.id.pub); if (!await this.roomForReq(w)) return; await this.addContact(card, 'req'); if (w) this.me.contacts[from].w = 1; }
    const k = this.thread(p), chat = this.chats[p]; let pic;
    if (['*:' + id, `${from}:${p}:${id}`, k.members && `${k.owner}:${p}:${id}`, ...(k.mesh ? this.web(p).admins.map(a => `${a}:${p}:${id}`) : [])].some(x => x && this.me.gone.includes(x))) { if (k.state === 'ok') ack(); return; }
    if (![id, this.tag(from, id), this.tag(this.id.pub, id)].some(x => this.ids.has(x))) { // старое письмо, присланное снова, не заменит прежнее
      if (k.state === 'req' && chat.length >= 20) return;
      const ts = Number(msg.ts), m = { id, ts: ts > 0 && ts < Date.now() + 60000 ? ts : Date.now(), body: msg.body.slice(0, MAX) }; if (from === this.id.pub) { m.out = 1; m.st = 2; } else if (p !== from) m.from = from; if (Date.now() - m.ts > 3600000) m.rt = Date.now(); // время ставит отправитель: если оно сильно расходится с нашим, покажем оба
      if (typeof msg.img === 'string' && msg.img.length < 400000) { try { if (imgFits(C.unb64(msg.img))) { m.img = 1; m.w = Math.min(4000, Math.max(1, msg.w | 0)); m.h = Math.min(4000, Math.max(1, msg.h | 0)); m.ik = C.hex(C.rnd(8)); pic = msg.img; } } catch {} }
      if (!card && msg.im && Number.isInteger(msg.im.s) && msg.im.s > 0 && msg.im.s <= 100000 && /^[0-9a-f]{64}$/.test(msg.im.h)) { m.img = 1; m.ik = C.hex(C.rnd(8)); m.im = { s: msg.im.s, h: msg.im.h }; m.w = Math.min(4000, Math.max(1, msg.w | 0)); m.h = Math.min(4000, Math.max(1, msg.h | 0)); }
      const file = cleanFile(msg.file), poll = !file && cleanPoll(msg.poll); if (file && !card && file.size > this.fileLimit(p)) return; if (file) { m.file = file; m.ik = C.hex(C.rnd(8)); } if (poll) m.poll = poll; if (file || poll) m.body = ''; else if (m.img ? msg.sk === 1 : isSticker(msg.sk)) { m.sk = msg.sk; m.body = ''; }
      const pay = !file && !poll && !m.img && !m.sk && cleanPay(msg.pay); if (pay) { m.pay = pay; m.body = ''; if (pay.k === 'req' && p === from) this.me.contacts[p].pay = { to: pay.to, at: Date.now() }; }
      if (msg.re && ID.test(msg.re.i) && /^[0-9a-f]{64}$/.test(msg.re.w) && typeof msg.re.x === 'string') { const o = chat.find(y => y.id === msg.re.i && !y.sys && this.author(p, y) === msg.re.w); m.re = { i: msg.re.i, w: msg.re.w, x: o ? this.preview(o).trim().slice(0, 140) : line(msg.re.x, 140), ...(!o && { u: 1 }) }; } // чужие слова берём из своей переписки; если их там нет, помечаем цитату
      if (msg.fw) m.fw = 1; if (m.from && card && !k.mesh) m.hx = print(msg); if (m.from && card && k.mesh) m.sm = { lone: 1 }; // в большой группе личное письмо видим только мы
      if (!m.img && !m.body && !file && !poll && !m.sk && !m.pay) return; if (this.packed()) return; const key = this.tag(from, id), no = e => { this.full(e); throw e; };
      if (pic) try { await db.put(this.picKey(m), C.box(this.id.store, pic)); } catch (e) { no(e); }
      // пока сохраняли фото, переписку могли удалить или заменить копией, а человека заблокировать
      if (this.thread(p) !== k || !this.chats[p] || stop()) { if (pic) await db.del(this.picKey(m)).catch(() => {}); return; } const now_ = this.chats[p]; if (now_.some(y => y.id === id && !y.sys && this.author(p, y) === from)) return;
      now_.push(m); now_.sort((a, b) => a.ts - b.ts); this.payDone(p, m); const up = !m.out && (this.open !== p || away()); if (up) k.unread++;
      try { await Promise.all([this.saveChat(p, ...(m.pay ? [] : [m])), this.markSeen(key)]); await this.saveMe(); }
      catch (e) { // на диске нет места: не подтверждаем и забываем, тогда письмо пришлют ещё раз
        this.unsee(key); if (this.chats[p]) this.chats[p] = this.chats[p].filter(y => y !== m); if (up && k.unread) k.unread--; if (pic) await db.del(this.picKey(m)).catch(() => {}); this.changed(); no(e);
      }
      if (!m.out) this.onNew?.(); this.changed();
    }
    if (k.state === 'ok') ack();
  }
  // проверка карточки незнакомца занимает память и время: не даём завалить этим телефон
  // Заявки в группы, запросы и те, кто приложил работу, считаем отдельно: поток одного не закрывает вход остальным
  admit(msg, c) {
    const t = Date.now(), N = this.news ||= {}, W = this.newBy ||= new Map(), mine = (W.get(c.pub) || []).filter(x => t - x < 60000); if (mine.length >= 4) return false;
    try { C.verifySig(c); } catch { return false; } // место в счётчике занимает только настоящая карточка, и не больше четырёх раз в минуту: одной работой вход не закрыть
    const paid = C.workOk(msg.pw, c.pub, this.id.pub), k = (msg.t === 'gj' ? 'j' : 'm') + (paid ? 1 : 0), l = N[k] = (N[k] || []).filter(x => t - x < 60000); if (l.length >= (paid ? 60 : 20)) return false; l.push(t); mine.push(t); W.set(c.pub, mine); if (W.size > 1000) W.delete(W.keys().next().value); return true;
  }
  /** С чем незнакомый может прийти: сообщение, приглашение, просьба впустить. Остальное и кривые письма дальше не идут. */
  fitting(msg) { const g = typeof msg.g === 'string' && GID.test(msg.g); return msg.t === 'mz' ? g && !!this.me.groups[msg.g]?.mesh : ID.test(msg.id) && (msg.t === 'msg' ? msg.g === undefined && typeof msg.body === 'string' : g && (msg.t === 'g' ? Array.isArray(msg.members) : msg.t === 'mj' ? Array.isArray(msg.o) : msg.t === 'gj' && !!this.me.groups[msg.g])); }
  /** Просились ли мы в эту группу у этого человека. Просьба живёт две недели: позже без вопроса не добавят. */
  asking(id, from) { return typeof id === 'string' && Object.hasOwn(this.me.joins, id) && [].concat(this.me.joins[id] || []).includes(from) && Date.now() - (this.me.joinAt[id] || 0) < 14 * 86400000; }
  // мест под запросы пятьдесят: новый вытесняет самый старый, сначала из тех, где работы не было
  async roomForReq(paid) { const l = this.contacts.filter(c => c.state === 'req' && c.card.pub !== this.open); if (l.length < REQS) return true; const k = l.sort((a, b) => (a.w || 0) - (b.w || 0) || a.added - b.added)[0]; if (k.w && !paid) return false; await this.evict(k.card.pub); return true; }
  /** Вытесняем запрос: письма не подтверждены, поэтому забываем и их номера, иначе присланное снова сочли бы полученным. */
  async evict(p) { await this.remove(p); await this.forget(p); }
  // получатель был на связи, но прошлая попытка пропала: отмечаем и ноду, через которую мы её отправляли
  blame(from, id) { for (const [p, ms] of Object.entries(this.chats)) { const m = ms.find(m => m.id === id && m.out && m.st !== 2), o = m && (m.to ? m.to[from] : p === from && m); if (o && !o.ok) this.fault(o.prev, id, from); } }
  async onAck(from, id) {
    const o = this.me.outbox.find(o => o.to === from && o.msg.id === id); if (o) { delete this.me.tries[from]; this.me.outbox = this.me.outbox.filter(x => x !== o); if (o.msg.t === 'fp') { await this.partDone(from, o.msg); this.flush(); } return this.saveMe(); }
    return this.delivered(from, x => x === id);
  }
  async delivered(from, is) {
    for (const [p, ms] of Object.entries(this.chats)) {
      const m = ms.find(m => m.out && m.st !== 2 && (m.to ? m.to[from] && !m.to[from].ok : p === from) && is(m.id)); if (!m) continue; delete this.me.tries[from]; // наше письмо дошло: попытки сменить ноду считаем заново
      const o = m.to ? m.to[from] : m; if (o.last && Date.now() - o.last < 60000 && Date.now() - (this.credit || 0) > 60000) { this.credit = Date.now(); this.rate(this.me.node.gid, true, 0, null, .5); }
      if (m.to) { m.to[from].ok = 1; this.settle(p); } else m.st = 2; if (m.file) { this.startParts(p, from, m); await this.saveMe(); this.flush(); }
      await this.saveChat(p, ...(m.to ? [] : [m])); this.changed(); return;
    }
  }
  // письмо в группе доставлено, когда его получили все нынешние участники: вышедших не ждём
  settle(p) { const g = this.me.groups[p]; for (const m of this.chats[p] || []) { if (!m.to || !m.st || m.rd) continue; const o = g.members.filter(q => m.to[q]).map(q => m.to[q]); if (o.length && o.every(x => x.ok)) { m.st = 2; if (o.every(x => x.rd)) m.rd = 1; } } }
  async read(p) {
    const k = this.thread(p); if (!k) return; if (k.unread) { k.unread = 0; await this.saveMe(); }
    if (k.state !== 'ok') return; const l = this.chats[p].slice(-200).filter(m => !m.out && !m.sys && !m.r); for (const m of l) m.r = 1; if (l.length) { await this.saveChat(p, ...l); this.flush(); }
  }
  // отметки о просмотре: каждому автору список его последних сообщений, которые мы открыли
  async shareRead() {
    let n = 0;
    for (const [p, ms] of Object.entries(this.chats)) {
      const k = this.thread(p); if (k?.state !== 'ok' || k.mesh) continue; const by = {};
      for (const m of ms.slice(-200)) if (m.r) (by[m.from || p] ||= []).push(m.id.slice(0, 10));
      for (const [q, ids] of Object.entries(by)) {
        const l = ids.slice(-40), key = p + ':' + q, last = l.at(-1); if ((this.me.vers[q] || 0) < 11 || this.me.readSent[key] === last) continue;
        this.post(q, { t: 'read', ids: l, ...(k.members && { g: p }) }, 'read' + p, 12); this.me.readSent[key] = last; n++;
      }
    }
    if (n) await this.saveMe();
  }
  async onRead(from, msg) {
    const p = msg.g === undefined ? from : msg.g; if (typeof p !== 'string' || !Object.hasOwn(this.chats, p) || !Array.isArray(msg.ids) || !!this.me.groups[p] !== (msg.g !== undefined) || this.me.groups[p]?.mesh) return; // в большой группе отметок о просмотре нет
    const ids = new Set(msg.ids.slice(0, 40)); let n = 0;
    for (const m of this.chats[p]) { if (!m.out || m.rd || !ids.has(m.id.slice(0, 10))) continue; if (!m.to) { m.st = 2; m.rd = 1; n++; } else if (Object.hasOwn(m.to, from)) { Object.assign(m.to[from], { ok: 1, rd: 1 }); m.st ||= 1; n++; } if (m.file) this.startParts(p, from, m); }
    if (!n) return; if (msg.g !== undefined) this.settle(p); await this.saveChat(p); this.changed();
  }

  /* ---------- реакции: у каждого одна на сообщение, повторное нажатие убирает ---------- */
  async react(p, m, r) {
    const k = this.thread(p), me = this.id.pub; if (k?.state !== 'ok') throw Error('Сначала примите приглашение');
    const had = m.rx?.[me], v = had?.r === r ? '' : r, at = Math.max(Date.now(), (had?.at || 0) + 1); (m.rx ||= {})[me] = { r: v, at };
    // кто ещё не обновился, получит реакцию после обновления
    if (k.mesh) await this.meshSay(p, { t: 'rx', m: m.id, r: v, at }); else for (const q of k.members || [p]) if (q !== me && this.card(q)) { this.post(q, { t: 'rx', m: m.id, a: this.author(p, m), r: v, at, ...(k.members && { g: p }) }, 'rx' + m.id, 40); this.me.outbox.at(-1).need = 15; }
    await this.saveChat(p, m); await this.saveMe(); this.changed(); this.flush();
  }
  /** К какому сообщению относится реакция или голос. Номер выбирает отправитель, поэтому двое могли взять один и тот же: смотрим и на автора. 0 — понять нельзя. */
  target(p, msg) { const l = this.chats[p].filter(x => x.id === msg.m && !x.sys); return typeof msg.a === 'string' ? l.find(x => this.author(p, x) === msg.a) : l.length > 1 ? 0 : l[0]; }
  async onReact(from, msg, ack) {
    const p = msg.g === undefined ? from : msg.g; if (typeof p !== 'string' || !Object.hasOwn(this.chats, p)) return; const k = this.thread(p); if (k.members ? !k.members.includes(from) : msg.g !== undefined) return;
    const m = this.target(p, msg), at = Number(msg.at); if (m === 0) return ack(); if (!m) return this.me.gone.some(x => x.endsWith(':' + msg.m)) ? ack() : undefined; // сообщение ещё не дошло: пусть пришлют позже
    if ((msg.r === '' || (typeof msg.r === 'string' && Object.hasOwn(REACTIONS, msg.r))) && at > (m.rx?.[from]?.at || 0) && at < Date.now() + 120000) { (m.rx ||= {})[from] = { r: msg.r, at }; await this.saveChat(p, m); this.changed(); }
    if (k.state === 'ok') ack();
  }
  // свои стикеры лежат зашифрованными, как и фото
  async addSticker(x) { if (this.me.stk.length >= 120) throw Error('Можно хранить до 120 своих стикеров'); const id = C.hex(C.rnd(8)); await db.put('s' + C.label(this.id, id), C.box(this.id.store, x)); this.me.stk.unshift(id); await this.saveMe(); }
  async getSticker(id) { const b = await db.get('s' + C.label(this.id, id)); return b && C.unbox(this.id.store, b); }
  async delSticker(id) { this.me.stk = this.me.stk.filter(x => x !== id); await db.del('s' + C.label(this.id, id)); await this.saveMe(); }

  /* ---------- копия ---------- */
  async exportAll() {
    const images = {}; for (const ms of Object.values(this.chats)) for (const m of ms) if (m.img || m.file?.ok) images[m.ik || m.id] = await this.image(m);
    const { contacts, groups, people, variant } = this.me, faces = {}; for (const p of [...Object.keys(this.me.faces), this.id.pub, ...Object.keys(groups)]) { const b = await db.get('a' + C.label(this.id, p)); if (b) faces[p] = C.unbox(this.id.store, b); }
    const stickers = []; for (const id of this.me.stk) { const x = await this.getSticker(id); if (x) stickers.push(x); }
    return JSON.stringify({ rhenym: 2, data: C.b64(C.box(this.id.backup, { contacts, groups, people, variant, chats: this.chats, images, faces, stickers, webs: this.meshExport() })) });
  }
  async importAll(text) {
    let d; try { d = C.unbox(this.id.backup, C.unb64(JSON.parse(text).data)); } catch { throw Error('Файл повреждён или создан с другой фразой'); }
    for (const [p, k] of Object.entries(d.contacts)) { const mine = this.me.contacts[p]; if (!mine || k.card.at > mine.card.at) this.me.contacts[p] = { ...k, ...(mine && { state: mine.state === 'req' ? k.state : mine.state, unread: mine.unread }) }; else if (mine.state === 'req') mine.state = k.state; if (this.me.contacts[p].state === 'blocked') { this.chats[p] = []; delete d.chats[p]; await this.saveChat(p); } }
    for (const [p, g] of Object.entries(d.groups || {})) { const mine = this.me.groups[p]; if (mine && mine.state !== 'req' && mine.owner === g.owner && !(g.rev > mine.rev && !mine.mesh)) continue; if (mine?.mesh && !g.mesh) delete this.webs[p]; this.me.groups[p] = g; if (!g.mesh && g.state === 'ok') { g.copy = { n: 0 }; if (g.owner === this.id.pub && g.members.length > 1) g.ask = { at: Date.now(), by: {} }; } // группе из своей копии верим больше, чем приглашению, которое пришло до неё. Состав мог устареть: сверяем
       if (g.mesh && d.webs?.[p]) { this.webs = { ...this.webs, [p]: new Mesh(this.meshEnv(g), { id: p, owner: g.owner }, d.webs[p]) }; this.webs[p].fromCopy(); g.members = this.webs[p].members; await this.meshSave(p, true); } }
    for (const [p, c] of Object.entries(d.people || {})) if (!this.card(p) || c.at > this.card(p).at) this.me.people[p] = c;
    const gone = new Set(this.me.gone.filter(x => x.startsWith('*:')).map(x => x.slice(2))); // удалённое из копии не возвращаем
    for (const p of Object.keys(d.chats)) {
      const key = m => (m.sys ? 'sys' : this.author(p, m)) + ':' + m.id, have = new Map((this.chats[p] || []).map(m => [key(m), m])); for (const m of d.chats[p]) { if (gone.has(m.id)) continue; if (!have.has(key(m))) have.set(key(m), m); this.ids.add(this.tag(this.author(p, m), m.id)); }
      this.chats[p] = [...have.values()].sort((a, b) => a.ts - b.ts); await this.saveChat(p);
    }
    for (const [id, b] of Object.entries(d.images || {})) if (b && !gone.has(id) && /^[0-9a-f]{16,24}$/.test(id)) await db.put('i' + C.label(this.id, id), C.box(this.id.store, b));
    for (const [p, b] of Object.entries(d.faces || {})) if (!this.pics[p]) { if (p === this.id.pub) await this.setMyFace(b); else if (this.me.groups[p]) { if (await this.goodFace(b)) await this.putFace(p, b); } else if (this.card(p)) await this.onFace(p, b); }
    if (Array.isArray(d.stickers)) { const have = new Set(); for (const id of this.me.stk) have.add((await this.getSticker(id))?.b64); for (const x of d.stickers.reverse()) if (x?.b64 && !have.has(x.b64) && this.me.stk.length < 120) await this.addSticker(x); }
    for (const p of this.peers()) this.post(p, { t: 'card' }, 'card', 4); this.askCrew().catch(() => {});
    delete this.me.vet; await this.saveMe(); this.vet().catch(() => {}); this.changed(); this.flush();
  }
}
// pw === null: вход без пароля, ключ лежит рядом с фразой и защищает только от случайного взгляда в файлы
export async function saveVault(phrase, pw) { if (pw === null) { const auto = C.rnd(32); return db.put('vault', { auto, data: C.box(auto, phrase) }); } const salt = C.rnd(16); await db.put('vault', { salt, data: C.box(await C.passKey(pw, salt), phrase) }); }
export async function openVault(pw) { const v = await db.get('vault'); return C.unbox(v.auto || await C.passKey(pw, v.salt), v.data); }
Object.assign(Core.prototype, store, files, polls, pays, big, same, { findCard: findName, payId: () => C.hex(C.rnd(12)) });
