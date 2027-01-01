// Ключи, имя, карточка контакта и шифрование сообщений.
import { schnorr, secp256k1 } from '@noble/curves/secp256k1.js';
import { x25519 } from '@noble/curves/ed25519.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { scryptAsync } from '@noble/hashes/scrypt.js';
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { generateMnemonic, validateMnemonic, mnemonicToSeedSync } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';

export const te = new TextEncoder(), td = new TextDecoder();
export const rnd = n => crypto.getRandomValues(new Uint8Array(n));
export const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
export const unhex = s => { if (!/^([0-9a-f]{2})*$/.test(s)) throw Error('hex'); return Uint8Array.from(s.match(/../g) || [], x => parseInt(x, 16)); };
export const cat = (...a) => { const r = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of a) { r.set(x, o); o += x.length; } return r; };
export const b64 = b => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const WORDS = new Set(wordlist);

/* ---------- сид-фраза ---------- */
export const newPhrase = () => generateMnemonic(wordlist, 256);
export const cleanPhrase = s => s.toLowerCase().normalize('NFKD').replace(/[^a-z]+/g, ' ').trim();
export function checkPhrase(s) {
  const w = cleanPhrase(s).split(' ').filter(Boolean);
  const bad = w.filter(x => !WORDS.has(x));
  return { count: w.length, bad, ok: w.length === 24 && !bad.length && validateMnemonic(w.join(' '), wordlist) };
}
const kdf = (ikm, info, len = 32, salt) => hkdf(sha256, ikm, salt, te.encode(info), len);

export function identity(phrase) {
  const seed = mnemonicToSeedSync(cleanPhrase(phrase));
  const n = secp256k1.Point.Fn.ORDER;
  const sk = unhex(((BigInt('0x' + hex(kdf(seed, 'rhenym/v1/sign', 48))) % (n - 1n)) + 1n).toString(16).padStart(64, '0'));
  const dh = kdf(seed, 'rhenym/v1/dh');
  return { sk, pub: hex(schnorr.getPublicKey(sk)), dh, x: x25519.getPublicKey(dh),
    store: kdf(seed, 'rhenym/v1/store'), backup: kdf(seed, 'rhenym/v1/backup'),
    nymPass: hex(kdf(seed, 'rhenym/v1/nym')), nymId: 'rhenym-' + hex(kdf(seed, 'rhenym/v1/nymid', 8)) };
}

/* ---------- короткое имя: медленный хеш открытого ключа -> слоги ---------- */
const C = 'bdfghjklmnprstvz', V = 'aiou';
const five = n => C[n >> 12 & 15] + V[n >> 10 & 3] + C[n >> 6 & 15] + V[n >> 4 & 3] + C[n & 15];
export const NAME_RE = /^[bdfghjklmnprstvz][aiou][bdfghjklmnprstvz][aiou][bdfghjklmnprstvz]-[bdfghjklmnprstvz][aiou][bdfghjklmnprstvz][aiou][bdfghjklmnprstvz]-\d\d$/;
export async function nameOf(pub, variant) {
  const h = await scryptAsync(cat(unhex(pub), Uint8Array.of(variant >> 8, variant & 255)), te.encode('rhenym/name/v1'), { N: 2 ** 15, r: 8, p: 1, dkLen: 6 });
  return `${five(h[0] << 8 | h[1])}-${five(h[2] << 8 | h[3])}-${String((h[4] << 8 | h[5]) % 100).padStart(2, '0')}`;
}
export function cleanName(s) {
  const t = s.toLowerCase().replace(/[^a-z0-9]/g, '');
  return t.length === 12 ? `${t.slice(0, 5)}-${t.slice(5, 10)}-${t.slice(10)}` : s.trim().toLowerCase();
}

/** Подпись выбирает сам человек: убираем невидимые знаки и разворот текста, а подпись под чужое уникальное имя не показываем вовсе. */
const TWIN = Object.fromEntries(Object.entries({
  a: 'аɑαᴀӕ', b: 'вьƅɓβʙᏏ', c: 'сϲᴄςƈ', d: 'ԁɗđɖᴅ', e: 'еєɛεҽəǝᴇ', f: 'ſƒꜰϝ', g: 'ɡɢԍցƍ', h: 'нһհħʜɦ', i: 'іıɩɪιӏǀ', j: 'јʝϳᴊ', k: 'кκᴋƙқ', l: 'łɭʟḷⅼӀ', m: 'мᴍɱ', n: 'пɴոռηƞ', o: 'оοσөօᴏøɵ',
  p: 'рρᴘƥþ', q: 'ԛզɋ', r: 'гɾɽʀᴦɼ', s: 'ѕꜱʂƽ', t: 'тτᴛŧƭ', u: 'иυսᴜʋц', v: 'ѵνᴠ', w: 'ԝωաᴡшщɯ', x: 'хχ×', y: 'уγүʏყƴ', z: 'ᴢʐʑƶ',
}).flatMap(([to, l]) => [...l].map(c => [c, to])));
/** Как строка выглядит: без надстрочных знаков, похожие буквы других алфавитов заменены латинскими, цифры любые. */
const looks = s => [...s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()].map(c => TWIN[c] || (/\p{Nd}/u.test(c) ? '0' : c)).join('');
const NAMELIKE = /[a-z]{5}[^\p{L}\d]{0,3}[a-z]{5}[^\p{L}\d]{0,3}[\doil]{2}/u;
/** Строка похожа на уникальное имя. */
export const nameLike = s => NAMELIKE.test(looks(s));
/** Одинаково ли выглядят две подписи. */
export const lookKey = s => looks(s).replace(/[^\p{L}\d]/gu, '');
// так приложение называет самого владельца: чужая подпись «Вы» выдала бы чужие слова за его собственные
const SELF = new Set(['Вы', 'Ви', 'You', 'Tú', 'Du', 'Vous', 'أنت', '您', '你'].map(lookKey));
export function cleanNick(s, own = '') {
  const t = typeof s === 'string' ? s.replace(/[\p{Cc}\p{Cf}\u115f\u1160\u2800\u3164\uffa0]/gu, '').trim().slice(0, 32) : '';
  return (nameLike(t) && t !== own) || SELF.has(lookKey(t)) ? '' : t;
}
export const nickOf = c => c ? cleanNick(c.nick, c.name) : '';
/** Имя со слов того, кто принял человека в группу: карточки с подписью у нас нет, поэтому впереди «~», а подпись в виде имени не берём никогда. */
export const hearsay = n => { const s = n && (cleanNick(n.nick) || n.name); return s ? '~' + s : ''; };

/* ---------- карточка = подписанное событие Nostr (kind 30078) ---------- */
export const KIND = 30078, dtag = name => 'rhenym1:' + name;
const B58 = '[1-9A-HJ-NP-Za-km-z]{32,46}';
export const ADDR_RE = new RegExp(`^${B58}\\.${B58}@${B58}$`);
const evId = e => sha256(te.encode(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content])));
export function sign(id, name, content, at, kind = KIND, tags = [['d', dtag(name)]]) {
  const e = { pubkey: id.pub, created_at: at, kind, tags, content };
  const h = evId(e); e.id = hex(h); e.sig = hex(schnorr.sign(h, id.sk)); return e;
}
const contentOf = c => JSON.stringify({ v: 1, x: c.x, a: c.addr, n: c.nick, i: c.variant });
export const makeCard = (id, name, variant, nick, addr, at) => {
  const c = { pub: id.pub, name, variant, nick, addr, at, x: hex(id.x) };
  c.sig = sign(id, name, contentOf(c), at).sig; return c;
};
export const cardEvent = c => {
  const e = { pubkey: c.pub, created_at: c.at, kind: KIND, tags: [['d', dtag(c.name)]], content: contentOf(c) };
  return { ...e, id: hex(evId(e)), sig: c.sig };
};
// негодный ключ шифрования: письмо на него не зашифровать, и рассылка группе оборвалась бы на этом человеке
const PROBE = new Uint8Array(32).fill(0x42), goodKeys = new Set();
export function goodX(x) { if (goodKeys.has(x)) return true; try { x25519.getSharedSecret(PROBE, unhex(x)); } catch { return false; } if (goodKeys.size > 5000) goodKeys.clear(); goodKeys.add(x); return true; }
function checkShape(c) {
  if (!/^[0-9a-f]{64}$/.test(c.pub) || !/^[0-9a-f]{64}$/.test(c.x) || !/^[0-9a-f]{128}$/.test(c.sig) || !NAME_RE.test(c.name) || !ADDR_RE.test(c.addr)
    || !Number.isInteger(c.variant) || c.variant < 0 || c.variant > 65535 || !Number.isInteger(c.at) || typeof c.nick !== 'string' || c.nick.length > 32 || !goodX(c.x)) throw Error('card');
}
/** Только форма и подпись, без медленной проверки имени: когда имя уже подтверждено другим путём. */
export function verifySig(c) { checkShape(c); if (c.at > Date.now() / 1000 + 86400) throw Error('future'); if (!schnorr.verify(unhex(c.sig), unhex(cardEvent(c).id), unhex(c.pub))) throw Error('sig'); return c; }
const names = new Map(); // проверенные пары ключ+вариант -> имя
export async function verifyCard(c) {
  checkShape(c);
  if (c.at > Date.now() / 1000 + 86400) throw Error('future');
  const e = cardEvent(c);
  if (!schnorr.verify(unhex(c.sig), unhex(e.id), unhex(c.pub))) throw Error('sig');
  const k = c.pub + c.variant;
  if (!names.has(k)) names.set(k, await nameOf(c.pub, c.variant));
  if (names.get(k) !== c.name) throw Error('name');
  return c;
}
/** Общий список каталога: у всех одна метка. Его скачивают целиком и ищут в нём сами, поэтому реле не узнаёт, кто нужен. */
export const LIST = 'rhenym1all', GLIST = 'rhenym1grp';
/** Список поделён на шестнадцать частей по первому знаку ключа: чужие записи вытесняют только ту часть, в которую попали сами. Прежние версии читают общую метку, поэтому карточку кладём и туда. */
export const shard = (base, pub) => base + ':' + pub[0], SHARDS = [...'0123456789abcdef'];
export const listEvent = (id, c, at, tag = LIST) => sign(id, '', c ? JSON.stringify({ v: 1, c: b64(packCard(c)) }) : '', at, KIND, [['d', tag]]);
/** Запись группы для общего списка групп: внутри целиком обычная запись, подписанная тем же ключом. */
export const groupListEvent = (g, e, at) => sign({ pub: e.pubkey, sk: unhex(g.key) }, '', JSON.stringify(e), at, KIND, [['d', shard(GLIST, e.pubkey)]]);
export const listCard = e => { const c = unpackCard(unb64(JSON.parse(e.content).c)); if (c.pub !== e.pubkey || ![LIST, shard(LIST, e.pubkey)].includes(e.tags?.[0]?.[1])) throw Error('event'); return c; };
/** Подпись события из каталога. Проверяем до всего остального: иначе реле подставит запись, которой человек не делал. */
export function eventOk(e) {
  try { return !!e && Number.isInteger(e.kind) && Number.isInteger(e.created_at) && e.created_at < Date.now() / 1000 + 86400 && typeof e.content === 'string' && e.content.length < 20000 && Array.isArray(e.tags) && /^[0-9a-f]{64}$/.test(e.pubkey) && /^[0-9a-f]{128}$/.test(e.sig) && schnorr.verify(unhex(e.sig), evId(e), unhex(e.pubkey)); } catch { return false; }
}
export async function eventToCard(e) {
  const d = JSON.parse(e.content), t = e.tags.find(x => x[0] === 'd')[1];
  if (e.kind !== KIND || !t.startsWith('rhenym1:') || d.v !== 1) throw Error('event');
  return verifyCard({ pub: e.pubkey, name: t.slice(8), variant: d.i, nick: d.n, addr: d.a, x: d.x, at: e.created_at, sig: e.sig });
}
/* ---------- группы в каталоге ---------- */
// Имя и номер группы вычислены из ключа создателя и случайной добавки gs, поэтому занять их не может никто другой.
// Запись подписывает отдельный ключ группы: он есть и у администраторов. Создатель заверяет его подписью ka, а сняв администратора, выпускает новый; действует самый свежий.
// Группы, созданные до 0.32, живут со старым именем из ключа группы, пока создатель не снимет администратора.
const gtag = name => 'rhenym1g:' + name, gpub = key => hex(schnorr.getPublicKey(unhex(key))), HEX64 = /^[0-9a-f]{64}$/, GS = /^[0-9a-f]{32}$/, GID2 = '72686e31', tagged = (...x) => sha256(te.encode(JSON.stringify(x)));
export const groupTag = gtag, groupName = (owner, gs) => nameOf(hex(tagged('rhenym/gname/v2', owner, gs)), 0), groupId = (owner, gs) => GID2 + hex(tagged('rhenym/gid/v2', owner, gs)).slice(0, 24);
/** Номер новой группы обязан сходиться с ключом её создателя. У прежних групп номер случайный, для них проверить нечего. */
export const groupIdOk = (id, owner, gs) => !id.startsWith(GID2) || (typeof gs === 'string' && GS.test(gs) && groupId(owner, gs) === id);
export async function newGroupKey(owner) { const gs = hex(rnd(16)); return { key: hex(rnd(32)), gs, gname: await groupName(owner, gs) }; }
const kaHash = (name, gid, pub, at) => tagged('rhenym/gkey/v2', name, gid, pub, at);
export const signGroupKey = (id, g, at) => ({ at, s: hex(schnorr.sign(kaHash(g.gname, g.id, gpub(g.key), at), id.sk)) });
const kaOk = (ka, name, gid, pub, owner) => { try { return Number.isSafeInteger(ka?.at) && ka.at > 0 && /^[0-9a-f]{128}$/.test(ka.s) && schnorr.verify(unhex(ka.s), kaHash(name, gid, pub, ka.at), unhex(owner)); } catch { return false; } };
export const groupKeyOk = (g, key, ka) => typeof key === 'string' && HEX64.test(key) && kaOk(ka, g.gname, g.id, gpub(key), g.owner);
/** d.off — группа закрыта: такая запись перекрывает прежние, даже если их держит бывший администратор. */
export const groupEvent = (g, d, at) => sign({ pub: gpub(g.key), sk: unhex(g.key) }, g.gname, g.gs ? JSON.stringify({ v: 2, g: g.id, gs: g.gs, k: g.ka, o: b64(packCard(d.owner)), ...(d.off ? { x: 1 } : { t: d.title, n: d.count, ...(d.more?.length && { w: d.more.map(c => b64(packCard(c))) }) }) })
  : d.off ? '' : JSON.stringify({ v: 1, g: g.id, t: d.title, n: d.count, o: b64(packCard(d.owner)), ...(d.more?.length && { w: d.more.map(c => b64(packCard(c))) }) }), at, KIND, [['d', gtag(g.gname)]]);
export async function eventToGroup(e) {
  const d = JSON.parse(e.content), t = e.tags.find(x => x[0] === 'd')[1], name = t.slice(9);
  if (e.kind !== KIND || !t.startsWith('rhenym1g:') || !NAME_RE.test(name) || (d.v !== 1 && d.v !== 2) || !/^[0-9a-f]{32}$/.test(d.g) || (typeof d.t !== 'string' && !d.x)) throw Error('group'); if (!eventOk(e)) throw Error('sig');
  const own = unpackCard(unb64(d.o)); if (d.v === 2 ? !GS.test(d.gs) || !groupIdOk(d.g, own.pub, d.gs) || !kaOk(d.k, name, d.g, e.pubkey, own.pub) || await groupName(own.pub, d.gs) !== name : d.g.startsWith(GID2) || await nameOf(e.pubkey, 0) !== name) throw Error('sig');
  const owner = await verifyCard(own), more = []; for (const s of (Array.isArray(d.w) ? d.w : []).slice(0, 4)) try { more.push(await verifyCard(unpackCard(unb64(s)))); } catch {} // администраторы: примут, если создателя нет в сети
  return { group: 1, more, id: d.g, off: !!d.x, rank: [d.v === 2 ? d.k.at : 0, e.created_at], title: String(d.t ?? '').replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, 40) || 'Группа', count: Number.isInteger(d.n) ? Math.max(1, Math.min(9999, d.n)) : 1, name, owner };
}
/* ---------- работа за первое письмо: незнакомец тратит секунду-две, поток таких писем обходится дорого ---------- */
const WORK = 18, dayNow = () => Math.floor(Date.now() / 86400000), effort = (from, to, d, n) => { const b = sha256(te.encode(`rhenym/work/v1|${from}|${to}|${d}|${n}`)); return Math.clz32((b[0] << 24 | b[1] << 16 | b[2] << 8 | b[3]) >>> 0); };
export async function work(from, to) { const d = dayNow(); for (let n = 0; ; n++) { if (effort(from, to, d, n) >= WORK) return { d, n }; if (n % 1500 === 1499) await new Promise(r => setTimeout(r)); } }
export const workOk = (w, from, to) => !!w && Number.isSafeInteger(w.d) && Number.isSafeInteger(w.n) && Math.abs(w.d - dayNow()) <= 1 && effort(from, to, w.d, w.n) >= WORK;
const u32 = n => Uint8Array.of(n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255);
export const packCard = c => cat(Uint8Array.of(1), unhex(c.pub), unhex(c.x), unhex(c.sig), u32(c.at), Uint8Array.of(c.variant >> 8, c.variant & 255, c.addr.length), te.encode(c.addr), te.encode(c.name + c.nick));
export function unpackCard(b) {
  if (b[0] !== 1 || b.length < 150) throw Error('card');
  const n = b[135], v = new DataView(b.buffer, b.byteOffset), rest = td.decode(b.slice(136 + n));
  return { pub: hex(b.slice(1, 33)), x: hex(b.slice(33, 65)), sig: hex(b.slice(65, 129)), at: v.getUint32(129), variant: v.getUint16(133), addr: td.decode(b.slice(136, 136 + n)), name: rest.slice(0, 14), nick: rest.slice(14) };
}
export const cardCode = c => 'rhenym:' + b64(packCard(c));
export const readCode = async s => verifyCard(unpackCard(unb64(s.replace(/\s+/g, '').replace(/^rhenym:/, ''))));

/* ---------- сообщения: одноразовый ключ + ключ отправителя (схема Noise X) ---------- */
const N0 = new Uint8Array(24); // каждый ключ используется один раз
const seal = (k, m, ad) => xchacha20poly1305(k, N0, ad).encrypt(m);
const open = (k, m, ad) => xchacha20poly1305(k, N0, ad).decrypt(m);
export function encrypt(id, toX, obj) {
  const R = unhex(toX), e = rnd(32), E = x25519.getPublicKey(e), es = x25519.getSharedSecret(e, R), ss = x25519.getSharedSecret(id.dh, R);
  const m = te.encode(JSON.stringify(obj));
  let size = 1024; while (size < m.length + 4 && size < 16384) size *= 2;
  if (size < m.length + 4) size = Math.ceil((m.length + 4) / 16384) * 16384;
  const p = new Uint8Array(size); p.set(u32(m.length)); p.set(m, 4);
  const head = cat(Uint8Array.of(0x52, 1), E), salt = cat(E, R);
  const s = seal(kdf(es, 'rhenym/v1/from', 32, salt), id.x, head);
  return cat(head, s, seal(kdf(cat(es, ss), 'rhenym/v1/body', 32, salt), p, cat(head, s)));
}
export function decrypt(id, b) {
  if (b.length < 1100 || b[0] !== 0x52 || b[1] !== 1) throw Error('format');
  const head = b.slice(0, 34), E = b.slice(2, 34), s = b.slice(34, 82), salt = cat(E, id.x);
  const es = x25519.getSharedSecret(id.dh, E), S = open(kdf(es, 'rhenym/v1/from', 32, salt), s, head);
  const p = open(kdf(cat(es, x25519.getSharedSecret(id.dh, S)), 'rhenym/v1/body', 32, salt), b.slice(82), cat(head, s));
  const n = new DataView(p.buffer, p.byteOffset).getUint32(0);
  return { x: hex(S), msg: JSON.parse(td.decode(p.slice(4, 4 + n))) };
}

/* ---------- хранилище и копии ---------- */
export const boxText = (k, s) => { const n = rnd(24); return cat(n, xchacha20poly1305(k, n).encrypt(te.encode(s))); };
export const box = (k, obj) => { const n = rnd(24); return cat(n, xchacha20poly1305(k, n).encrypt(te.encode(JSON.stringify(obj)))); };
export const unboxText = (k, b) => td.decode(xchacha20poly1305(k, b.slice(0, 24)).decrypt(b.slice(24)));
export const unbox = (k, b) => JSON.parse(td.decode(xchacha20poly1305(k, b.slice(0, 24)).decrypt(b.slice(24))));
export const passKey = (pw, salt) => scryptAsync(te.encode(pw.normalize('NFKC')), salt, { N: 2 ** 16, r: 8, p: 1, dkLen: 32 });
export const label = (id, s) => hex(kdf(id.store, 'rhenym/v1/key/' + s, 16));
export function safety(a, b) {
  const h = sha256(te.encode('rhenym/safety/v1' + [a, b].sort().join('')));
  return Array.from({ length: 8 }, (_, i) => String((h[i * 4] << 24 >>> 0) + (h[i * 4 + 1] << 16) + (h[i * 4 + 2] << 8) + h[i * 4 + 3]).padStart(10, '0').slice(-5)).join(' ');
}
