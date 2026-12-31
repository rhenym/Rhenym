import assert from 'node:assert'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
import * as C from '../src/crypto.js'; import { Core, imgSize, imgFits } from '../src/core.js';
for (const [w, h, f, o] of [[640, 333, 'jpg', []], [77, 41, 'webp', []], [120, 90, 'webp', ['-lossless', '1']], [6000, 40, 'jpg', []]]) {
  const p = `/tmp/safe.${f}`; execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', `testsrc=s=${w}x${h}`, '-frames:v', '1', ...o, p]); const b = new Uint8Array(fs.readFileSync(p)); assert.deepEqual(imgSize(b), [w, h]); assert.equal(imgFits(b), w <= 5000);
}
assert.equal(imgSize(new Uint8Array([0xff, 0xd8, 0xff])), null); assert.equal(imgFits(new Uint8Array(20)), false);
const mk = async () => { const id = C.identity(C.newPhrase()), name = await C.nameOf(id.pub, 0); return { id, card: C.makeCard(id, name, 0, '', 'A'.repeat(44) + '.' + 'B'.repeat(44) + '@' + 'C'.repeat(44), 1700000000) }; };
const me = await mk(), bob = await mk(), eve = await mk(), core = new Core(C.newPhrase(), () => {});
core.id = me.id; core.me = { contacts: {}, groups: {}, people: {}, seen: [], gone: [], outbox: [], vers: {}, tries: {}, hist: [], faceSent: {}, stk: [], rate: {}, node: {}, card: me.card };
core.ids = new Set(); core.markSeen = async x => { core.ids.add(x); }; core.saveMe = core.saveChat = async () => {}; core.flush = () => {}; core.push = async () => {};
// Ева подписала карточку с чужим ключом шифрования и стала контактом раньше Боба
const fake = { ...eve.card, x: bob.card.x }; fake.sig = C.sign(eve.id, fake.name, JSON.stringify({ v: 1, x: fake.x, a: fake.addr, n: '', i: 0 }), fake.at).sig; await C.verifyCard(fake);
for (const c of [fake, bob.card]) { core.me.contacts[c.pub] = { card: c, state: 'ok', added: 1, unread: 0 }; core.chats[c.pub] = []; }
const say = (from, msg) => core.handle(C.encrypt(from.id, me.card.x, { t: 'msg', ts: 1, card: C.b64(C.packCard(from.card)), ...msg })), id = n => String(n).padStart(24, '0');
await say(bob, { id: id(1), body: 'привет' }); assert.equal(core.chats[bob.card.pub].length, 1); assert.equal(core.chats[eve.card.pub].length, 0);
core.ids = new Set(core.chats[bob.card.pub].map(m => core.tag(core.author(bob.card.pub, m), m.id))); /* после перезапуска виденное восстанавливают по самой переписке */ await say(bob, { id: id(1), body: 'подмена' }); assert.deepEqual(core.chats[bob.card.pub].map(m => m.body), ['привет']);
let n = 0; const real = core.addContact.bind(core); core.addContact = (...a) => { n++; return real(...a); };
for (let i = 0; i < 25; i++) await say(await mk(), { id: id(100 + i), body: 'спам' }); assert.equal(n, 20); console.log('ALL OK');
