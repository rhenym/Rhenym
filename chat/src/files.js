// Документы: сначала уходит описание, затем файл частями. Каждая часть подтверждается отдельно.
import * as C from './crypto.js';
import * as db from './db.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { cleanVoice } from './voice.js';

export const FILE_MAX = 3000000, PART = 48000, WINDOW = 6;
const text = (s, n) => typeof s === 'string' ? s.replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, n) : '';
export const cleanName = s => text(s, 200).replace(/[\\/:*?"<>|]/g, '_').replace(/^\.+/, '').slice(-90) || 'файл';
// Тип, который назвал отправитель, ни на что не влияет: судим по окончанию имени. Незнакомое отдаём как просто файл.
const TYPES = { pdf: 'application/pdf', txt: 'text/plain', csv: 'text/csv', zip: 'application/zip', '7z': 'application/x-7z-compressed', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', wav: 'audio/wav', mp4: 'video/mp4', webm: 'video/webm', epub: 'application/epub+zip', doc: 'application/msword', xls: 'application/vnd.ms-excel', ppt: 'application/vnd.ms-powerpoint', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', odt: 'application/vnd.oasis.opendocument.text', ods: 'application/vnd.oasis.opendocument.spreadsheet' };
const RUNS = new Set('xll chm msc rdp desktop mhtml xht shtml apk apks apkm xapk aab exe msi msix appx bat cmd com scr pif cpl dll lnk url reg vbs vbe js jse mjs wsf wsh hta ps1 psm1 jar jnlp sh bash run elf deb rpm appimage dmg pkg app command iso img vhd html htm xhtml mht svg docm dotm xlsm xlsb xltm pptm ppsm py rb pl php'.split(' '));
const ext = n => (/\.([^.]+)$/.exec(String(n).replace(/[.\s]+$/, ''))?.[1] || '').toLowerCase();
export const fileType = n => TYPES[ext(n)] || 'application/octet-stream', runs = n => RUNS.has(ext(n));
export function cleanFile(f) {
  if (!f || !Number.isInteger(f.s) || f.s < 1 || f.s > FILE_MAX || f.n !== Math.ceil(f.s / PART) || !/^[0-9a-f]{64}$/.test(f.h)) return null;
  const v = cleanVoice(f.v); return { name: cleanName(f.a), mime: /^[\w.+-]{1,60}\/[\w.+-]{1,90}$/.test(f.m) ? f.m : 'application/octet-stream', size: f.s, n: f.n, h: f.h, have: {}, ...(v && { v }) };
}
export const files = {
  // в группе файл уходит каждому отдельно, поэтому предел меньше
  fileLimit(p) { const g = this.me.groups[p]; if (g?.mesh) return 1000000; return g ? Math.min(FILE_MAX, Math.floor(8e6 / Math.max(1, g.members.length - 1))) : FILE_MAX; },
  async makeFile(m, f) {
    const u = C.unb64(f.b64); m.ik = C.hex(C.rnd(8)); m.file = { name: cleanName(f.name), mime: f.mime || 'application/octet-stream', size: u.length, n: Math.ceil(u.length / PART), h: C.hex(sha256(u)), ok: 1, ...(cleanVoice(f.v) && { v: cleanVoice(f.v) }) };
    await db.put(this.picKey(m), C.box(this.id.store, f.b64));
  },
  fileHead: m => ({ a: m.file.name, m: m.file.mime, s: m.file.size, n: m.file.n, h: m.file.h, ...(m.file.v && { v: m.file.v }) }),
  // получатель подтвердил описание: ставим части в очередь
  startParts(p, q, m) { const o = m.to ? m.to[q] : m; if (!m.file || !o || o.pt !== undefined) return; o.pt = 0; for (let i = 0; i < m.file.n; i++) this.post(q, { t: 'fp', m: m.id, i, ...(this.me.groups[p] && { g: p }) }, `f${m.id}:${i}`, 20); },
  async part(o) { // содержимое части берём из базы в момент отправки
    if (this.blob?.id !== o.msg.m) { let m; for (const ms of Object.values(this.chats)) if (m = ms.find(x => x.out && x.id === o.msg.m)) break; const s = m && await this.image(m); this.blob = s ? { id: o.msg.m, u: C.unb64(s) } : null; }
    return this.blob && { ...o.msg, d: C.b64(this.blob.u.subarray(o.msg.i * PART, (o.msg.i + 1) * PART)) };
  },
  busyParts(to) { const t = Date.now(); return this.me.outbox.filter(o => o.to === to && o.msg.t === 'fp' && o.n && o.next > t).length >= WINDOW; },
  async partDone(from, msg) {
    const p = msg.g || from, m = this.chats[p]?.find(m => m.id === msg.m), o = m && (m.to ? m.to[from] : m); if (!o) return;
    o.pt = (o.pt || 0) + 1; await this.saveChat(p, m); this.changed();
  },
  // доля переданного: null, если всё дошло
  progress(p, m) {
    if (!m.file) return null; if (this.me.groups[p]?.mesh && !m.to) return m.out || m.file.ok ? null : this.web(p)?.progress(m.id) ?? null; if (!m.out) return m.file.ok ? null : Object.keys(m.file.have).length / m.file.n;
    const os = m.to ? Object.keys(m.to).filter(q => this.me.groups[p]?.members.includes(q)).map(q => m.to[q]) : [m], sum = os.reduce((s, o) => s + Math.min(m.file.n, o.pt || 0), 0) / (m.file.n * (os.length || 1)); return sum >= 1 ? null : sum;
  },
  async onPart(from, msg, ack) {
    const p = msg.g === undefined ? from : msg.g; if (typeof p !== 'string' || !Object.hasOwn(this.chats, p)) return;
    const m = this.chats[p].find(x => x.id === msg.m && this.author(p, x) === from); if (!m) return this.me.gone.some(x => x.endsWith(':' + msg.m)) ? ack() : undefined;
    if (this.thread(p)?.state !== 'ok' || this.packed()) return; /* чат ещё не приняли: файл подождёт согласия */ const f = m.file; if (m.out || !f || (m.from || p) !== from) return; if (f.ok || f.have[msg.i]) return ack();
    if (!Number.isInteger(msg.i) || msg.i < 0 || msg.i >= f.n || typeof msg.d !== 'string' || msg.d.length > PART * 1.4) return;
    let u; try { u = C.unb64(msg.d); } catch { return; } if (u.length !== Math.min(PART, f.size - msg.i * PART)) return;
    const key = i => 'q' + C.label(this.id, (m.ik || m.id) + ':' + i); await db.put(key(msg.i), C.box(this.id.store, msg.d)); f.have[msg.i] = 1;
    if (Object.keys(f.have).length === f.n) {
      const all = []; for (let i = 0; i < f.n; i++) all.push(C.unb64(C.unbox(this.id.store, await db.get(key(i))))); const full = C.cat(...all);
      if (C.hex(sha256(full)) === f.h) { await db.put(this.picKey(m), C.box(this.id.store, C.b64(full))); f.ok = 1; f.have = {}; } else { f.have = {}; f.bad = 1; }
      await this.saveChat(p, m); for (let i = 0; i < f.n; i++) await db.del(key(i)); // сначала запись чата: если закроют сейчас, останутся лишние части, а не сломанный файл
    }
    await this.saveChat(p, m); this.changed(); ack();
  },
  async wipe(m) {
    if (m.img || m.file) await db.del(this.picKey(m)); if (!m.file) return;
    for (const i in m.file.have || {}) await db.del('q' + C.label(this.id, (m.ik || m.id) + ':' + i)); this.me.outbox = this.me.outbox.filter(o => o.msg.t !== 'fp' || o.msg.m !== m.id); if (this.blob?.id === m.id) this.blob = null;
  },
};
