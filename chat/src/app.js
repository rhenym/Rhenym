import WSS from './nym-wss.sh';
import * as C from './crypto.js';
import * as db from './db.js';
import { Mesh } from "./mesh.js";
import { Core, away, saveVault, openVault, MAX, MAX_GROUP, IMG_MAX, IMG_MAX_GROUP, FACE_MAX, imgType, PACE, paceText } from './core.js';
import { OPTIONS, newOption } from './polls.js';
import { fileType, runs } from './files.js';
import { record, player, canRecord, voiceRoom, voiceLength, cleanVoice, BARS } from './voice.js';
import { SPEECH, canHear, ready, missing, taken, forget, fetchPack, transcribe } from './asr.js';
import { findMine, findAll, findListed, findName, findGroup, hideCard, loadNodes, loadNames, RELAYS } from './net.js';
import qrcode from 'qrcode-generator';
import jsQR from 'jsqr';
import { amount, nymAddr } from './pay.js';
import { hero } from './hero.js';
import { t as T, lang, setLang, LANGS, loc } from './i18n.js';
import { STICKERS, sticker, REACTIONS, reaction, stickerName } from './stickers.js';

const root = document.getElementById('app'), W = window.RhenymWallet; // W: чат внутри кошелька, вход и пароль у них общие
if (window.RhenymAndroid?.hidden) window.__away = window.RhenymAndroid.hidden(); // служба могла открыть страницу без окна
// подписи на экране переводим здесь; слова самих людей заворачиваем в raw, чтобы их не трогать
const SAID = new Set(['title', 'aria-label', 'placeholder', 'alt']), raw = x => document.createTextNode(x ?? '');
function h(tag, a = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(a)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && typeof v !== 'string') e[k] = v; else if (v !== false && v != null) e.setAttribute(k, SAID.has(k) ? T(v) : v);
  e.append(...kids.flat(Infinity).filter(x => x != null && x !== false).map(x => typeof x === 'string' ? T(x) : x)); return e;
}
const I = { text: 'M5 7V4.500h14V7M12 4.500v15M9 19.500h6', mic: 'M12 3.500a2.700 2.700 0 00-2.700 2.700v5.600a2.700 2.700 0 005.400 0V6.200A2.700 2.700 0 0012 3.500M6 11.500a6 6 0 0012 0M12 17.500V21M9 21h6', play: 'M8 5.500v13l10.500-6.500z', pause: 'M8.500 5.500v13M15.500 5.500v13', stop: 'M7 7h10v10H7z', bin: 'M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7M10.500 10.500v6M13.500 10.500v6', user: 'M12 3a9 9 0 100 18 9 9 0 000-18M12 6.500a3.200 3.200 0 100 6.400 3.200 3.200 0 000-6.400M6.300 18.500c1-2.500 3-3.900 5.700-3.900s4.700 1.400 5.700 3.900', ask: 'M12 20V8M8 12l4-4 4 4M5 4h14', chat: 'M4 5h12v9H9l-3.500 3v-3H4zM19 9h1v9h-2v3l-3.500-3H10', stake: 'M12 3v11M8 10l4 4 4-4M4 15v4h16v-4', bond: 'M12 3l7.800 4.500v9L12 21l-7.800-4.500v-9zM12 9v6M9 12h6', people: 'M9 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7M3 20a6 6 0 0112 0M16 4.500a3.500 3.500 0 010 6.500M17.500 14.500A6 6 0 0121 20', coins: 'M3 7.500A2.500 2.500 0 015.500 5H18v3M3 7.500V17a3 3 0 003 3h13a2 2 0 002-2v-8a2 2 0 00-2-2H5.500M16.500 14v.01', smile: 'M12 3l7.800 4.500v9L12 21l-7.800-4.500v-9zM9 10v.01M15 10v.01M8.500 13.500q3.500 3.500 7 0', down: 'M6 9l6 6 6-6', clip: 'M19 11.500l-7.500 7.500a5 5 0 01-7-7L12.500 4a3.400 3.400 0 014.800 4.800l-8 8a1.700 1.700 0 01-2.400-2.400L14 7.300', file: 'M6 3h8l5 5v13H6zM14 3v5h5M9 13h6M9 17h6', poll: 'M5 20v-8M12 20V4M19 20v-11', swap: 'M4 9h13M13 5l4 4-4 4M20 15H7M11 11l-4 4 4 4', minus: 'M5 12h14', moon: 'M19 14.5A8 8 0 019.5 5a8 8 0 109.500 9.500z', half: 'M12 4a8 8 0 100 16 8 8 0 000-16M12 4v16M12 8h3.500M12 12h7M12 16h3.500', sun: 'M12 8a4 4 0 100 8 4 4 0 000-8M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400', pen: 'M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19z', qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3M20 14v3M14 20h3M20 20v.01', back: 'M15 5l-7 7 7 7', gear: 'M10.13 5.25L10.38 2.54L13.62 2.54L13.87 5.25L15.45 5.91L17.54 4.16L19.84 6.46L18.09 8.55L18.75 10.13L21.46 10.38L21.46 13.62L18.75 13.87L18.09 15.45L19.84 17.54L17.54 19.84L15.45 18.09L13.87 18.75L13.62 21.46L10.38 21.46L10.13 18.75L8.55 18.09L6.46 19.84L4.16 17.54L5.91 15.45L5.25 13.87L2.54 13.62L2.54 10.38L5.25 10.13L5.91 8.55L4.16 6.46L6.46 4.16L8.55 5.91zM12 9a3 3 0 100 6 3 3 0 000-6', send: 'M5 12h13M12 5l7 7-7 7', plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6L6 18', search: 'M11 4a7 7 0 100 14 7 7 0 100-14M16 16l4 4', pic: 'M5 4h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1zM4 16l5-5 5 5 2-2 4 4M15 8.5v.01', more: 'M12 6v.01M12 12v.01M12 18v.01' };
const icon = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', I[n]); s.append(p); return s; };
const ib = (n, label, onclick) => h('button', { class: 'ib', type: 'button', 'aria-label': label, title: label, onclick }, icon(n));
const btn = (t, onclick, cls = '') => h('button', { class: 'btn ' + cls, type: 'button', onclick }, t);
const qrBtn = () => { const b = btn('Мой QR и сканер', mine, 'ghost'); b.prepend(icon('qr')); return b; };
const show = (...x) => root.replaceChildren(...x);
/* ---------- тема ---------- */
const THEMES = { dark: '#0c0e0c', gray: '#33382f', light: '#f3f7ec' };
let theme = 'dark'; const look = () => { const o = {}; try { o.theme = localStorage.getItem('theme'); o.lang = localStorage.getItem('lang'); } catch {} try { return { ...o, ...JSON.parse(window.RhenymAndroid?.look?.() || '{}') }; } catch { return o; } };
function saveLook() { try { localStorage.setItem('theme', theme); localStorage.setItem('lang', lang()); } catch {} window.RhenymAndroid?.setLook?.(JSON.stringify({ theme, lang: lang() })); }
function setTheme(x, save = true) {
  theme = Object.hasOwn(THEMES, x) ? x : 'dark'; for (const c of ['gray', 'light']) document.documentElement.classList.toggle(c, theme === c); document.querySelector('meta[name=theme-color]').content = THEMES[theme]; if (save) saveLook();
}
{ const l = look(); setTheme(l.theme, false); setLang(l.lang); saveLook(); }
// вид меняют и в кошельке: сверяемся, когда окно снова на экране
const relook = () => { const l = look(); if (l.theme && l.theme !== theme) { setTheme(l.theme, false); repaint(); } if (l.lang && l.lang !== lang()) { setLang(l.lang); repaint(); } };
let again_ = () => {}; const repaint = () => { closeAll(); if (core) { build(); draw(); if (shut) shutGate(); } else again_(); };
const TONES = { dark: ['moon', 'Тёмная тема'], gray: ['half', 'Серая тема'], light: ['sun', 'Светлая тема'] };
const looks = () => {
  const o = Object.keys(TONES), th = ib(TONES[theme][0], TONES[theme][1], () => { setTheme(o[(o.indexOf(theme) + 1) % 3]); th.replaceWith(looks()[0]); });
  return [th, h('button', { class: 'ib lang', type: 'button', title: 'Язык', 'aria-label': 'Язык', onclick: () => { const d = modal('Язык', h('ul', { class: 'pick' }, Object.entries(LANGS).map(([k, n]) => h('li', {}, h('button', { type: 'button', lang: k, class: k === lang() ? 'on' : '', onclick: () => { d.close(); if (k === lang()) return; setLang(k); saveLook(); repaint(); } }, h('span', { class: 'g' }, n)))))); } }, lang().toUpperCase())];
};
let toastT; function toast(t) { document.querySelector('.toast')?.remove(); const e = h('div', { class: 'toast', role: 'status' }, t); document.body.append(e); try { e.popover = 'manual'; e.showPopover(); } catch {} clearTimeout(toastT); toastT = setTimeout(() => e.remove(), 3500); }
async function copy(t) { try { await navigator.clipboard.writeText(t); } catch { const a = h('textarea'); a.value = t; (document.querySelector('dialog[open]') || document.body).append(a); a.select(); document.execCommand('copy'); a.remove(); } toast('Скопировано'); }
const secret = t => window.RhenymAndroid?.secret ? (window.RhenymAndroid.secret(t), toast('Скопировано на минуту')) : copy(t);
const AUTO = window.RhenymAndroid?.idle ? ' Зато только так Rhenym сам выходит на связь после перезагрузки телефона, даже закрытый.' : '';
async function busy(b, text, f) { const o = b.textContent; b.disabled = true; b.textContent = T(text); await new Promise(r => setTimeout(r, 30)); try { return await f(); } finally { b.disabled = false; b.textContent = o; } }
// пояснение прячем под «?»
function help(name, text, tag = 'h3') {
  const p = h('p', { class: 'note', hidden: true }, text), b = h('button', { class: 'q-btn', type: 'button', 'aria-label': 'Пояснение: ' + name, 'aria-expanded': 'false', onclick: e => { e.preventDefault(); p.hidden = !p.hidden; b.setAttribute('aria-expanded', String(!p.hidden)); } }, '?');
  return [h('div', { class: 'hrow' }, h(tag, {}, name), b), p];
}
// список выбора внутри страницы: системный привязан к окну приложения, а окно может смениться
function choice(name, items, value, change) {
  const b = h('button', { class: 'choice', type: 'button', 'aria-label': name, 'aria-haspopup': 'listbox', onclick: e => { e.preventDefault(); const d = modal(name, h('ul', { class: 'pick' }, items.map(([v, t]) => h('li', {}, h('button', { type: 'button', class: v === b.dataset.v ? 'on' : '', onclick: () => { d.close(); set(v); change?.(v); } }, h('span', { class: 'g' }, t)))))); } });
  const set = v => { b.dataset.v = v; b.replaceChildren(h('span', {}, items.find(x => x[0] === v)?.[1] || ''), icon('down')); }; set(value); return b;
}
const field = (label, input, hint) => h('label', { class: 'field' }, h('span', {}, label), input, hint && h('small', {}, hint));
const PAY = /^(Перевод|Просьба о переводе|Хочет перевести): [\d.]* ?NYM$/, said = x => /^(Фото|Стикер|Голосовое сообщение$|Опрос: |Документ: )/.test(x) || STICK.has(x) || PAY.test(x) ? x : raw(x), prev = m => !m.sys && m.body && !m.img && !m.file && !m.poll && !m.sk && !m.pay ? raw(m.body) : core.preview(m), STICK = new Set(Object.keys(STICKERS).map(stickerName));
const title = k => k.members ? k.name : C.nickOf(k.card) || k.card.name, FILE = location.protocol === 'file:', // страницы с диска делят одно хранилище: ключ без пароля прочитал бы любой открытый html-файл
  whoEl = p => { const s = core.who(p); return p === core.id.pub || s === 'Участник' ? s : raw(s); }, idOf = k => k.members ? k.id : k.card.pub;
const num = (n, a, b, c) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c}`, people = n => num(n, 'участник', 'участника', 'участников'), crew = k => people(Math.max(k.members.length, k.count || 0));
const hue = p => parseInt(p.slice(0, 4), 16) % 360;
function avatar(pub, text) { if (pub.length === 64) return h('div', { class: 'av px', 'aria-hidden': 'true', style: `background-image:url(${core?.pics?.[pub] || hero(pub)})${core?.pics?.[pub] ? ';image-rendering:auto' : ''}` }); const a = parseInt(pub.slice(0, 4), 16) % 360, u = core?.pics?.[pub]; return h('div', { class: 'av grp' + (core?.me?.groups?.[pub]?.mesh ? ' hex' : ''), 'aria-hidden': 'true', style: u ? `background:center/cover url(${u})` : `background:linear-gradient(135deg,hsl(${65 + a % 90} 62% 40%),hsl(${90 + a % 80} 60% 20%))` }, u ? '' : [...text][0].toUpperCase()); }
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches || away();
function modal(name, ...kids) {
  const d = h('dialog', { onclose: () => { if (!d.inert) d.remove(); if (matchMedia('(pointer:coarse)').matches) document.activeElement?.blur(); }, onclick: e => { if (e.target === d) d.close(); } }, h('div', { class: 'sheet' }, h('header', {}, h('h2', {}, name), ib('close', 'Закрыть', () => d.close())), ...kids));
  // окно закрывается сразу, экран под ним уже слушается; уходит только его картинка
  const end = d.close.bind(d); d.close = () => { if (!d.open) return; if (d.mute || calm()) return end(); end(); d.classList.add('bye'); d.inert = true; const low = [...document.querySelectorAll('dialog[open]')].at(-1); if (low) low.append(d); setTimeout(() => d.remove(), 150); };
  document.body.append(d); d.showModal(); return d;
}
// переход между списком и чатом: новый экран наезжает, прежний отступает
function slide(way, f) { if (calm() || !phone.matches || !document.startViewTransition) return f(); const e = document.documentElement; e.dataset.go = way; slide.wait = true; const v = document.startViewTransition(() => { slide.wait = false; f(); }), me = slide.now = v; v.ready.catch(() => {}); v.finished.catch(() => {}).then(() => { if (slide.now === me) delete e.dataset.go; }); }
const confirmBox = (name, text, yes, cls = 'danger') => new Promise(r => { let v = false; const d = modal(name, h('p', {}, text), h('div', { class: 'row' }, btn('Отмена', () => d.close(), 'ghost'), btn(yes, () => { v = true; d.close(); }, cls))); d.addEventListener('close', () => r(v)); });
const mark = () => h('div', { class: 'mark' }, document.getElementById('logo').content.firstElementChild.cloneNode(true), 'Rhenym');
// на экранах с сид-фразой Android запрещает снимки
const guard = on => { try { window.RhenymAndroid?.guard?.(on); } catch {} };
const page = (...k) => (guard(false), show(h('main', { class: 'gate' }, h('div', { class: 'top' }, mark(), looks()), ...k)));

/* ---------- вход ---------- */
function welcome(phrase = C.newPhrase()) {
  again_ = () => welcome(phrase);
  const own = h('input', { type: 'checkbox', id: 'own', onchange: draw }), body = h('div'), next = btn('Дальше', go, 'main'), err = h('p', { class: 'err', role: 'alert' });
  let ta, stat;
  function draw() {
    err.textContent = '';
    if (!own.checked) {
      body.replaceChildren(h('ol', { class: 'words' }, phrase.split(' ').map(w => h('li', {}, w))),
        h('div', { class: 'row' }, btn('Скопировать', () => secret(phrase), 'ghost'), btn('Другая фраза', () => { phrase = C.newPhrase(); draw(); }, 'ghost')),
        h('p', { class: 'note' }, 'Запишите слова по порядку на бумаге. Кто знает фразу, тот владеет аккаунтом. Восстановить её нельзя.'));
    } else {
      stat = h('small', { 'aria-live': 'polite' }, 'Введено слов: 0 из 24');
      ta = h('textarea', { rows: '5', id: 'phrase', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: '24 английских слова через пробел', oninput: () => { const r = C.checkPhrase(ta.value); stat.textContent = T(r.bad.length && r.count >= 24 ? 'Нет в словаре: ' + r.bad.slice(0, 4).join(', ') : `Введено слов: ${r.count} из 24` + (r.ok ? '. Фраза верна' : '')); stat.className = r.ok ? 'good' : ''; err.textContent = ''; } });
      body.replaceChildren(h('label', { class: 'field' }, h('span', {}, 'Ваша фраза'), ta, stat), h('p', { class: 'note warn' }, 'Не вводите фразу от криптокошелька. Подойдёт фраза Rhenym или новая фраза BIP39, созданная только для чата.'));
    }
  }
  async function go() {
    if (!own.checked) return quiz(phrase);
    const r = C.checkPhrase(ta.value);
    if (!r.ok) { err.textContent = T(r.count !== 24 ? `Нужно ровно 24 слова, сейчас ${r.count}.` : r.bad.length ? 'Этих слов нет в словаре: ' + r.bad.join(', ') : 'Слова верные, но фраза не сходится. Проверьте порядок и опечатки.'); return; }
    profile(C.cleanPhrase(ta.value), true, next);
  }
  draw();
  page(h('h1', {}, 'Вход по 24 словам'), h('p', {}, 'Без телефона и почты. Эта фраза и есть ваш аккаунт.'), h('label', { class: 'check' }, own, h('span', {}, 'Ввести свою фразу')), body, err, next); guard(true);
}
function quiz(phrase) {
  again_ = () => quiz(phrase);
  const w = phrase.split(' '), ask = []; while (ask.length < 3) { const n = C.rnd(1)[0] % 24; if (!ask.includes(n)) ask.push(n); } ask.sort((a, b) => a - b);
  const inp = ask.map(() => h('input', { autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false' })), err = h('p', { class: 'err', role: 'alert' });
  const next = btn('Проверить', () => inp.every((x, i) => x.value.trim().toLowerCase() === w[ask[i]]) ? profile(phrase, false, next) : (err.textContent = T('Не совпадает. Сверьтесь с записанной фразой.')), 'main');
  page(h('h1', {}, 'Проверим запись'), h('p', {}, 'Введите три слова из своей фразы.'), ask.map((n, i) => field('Слово ' + (n + 1), inp[i])), err, next, btn('Показать новую фразу', () => welcome(), 'ghost')); guard(true);
}
async function profile(phrase, restored, b) {
  again_ = () => profile(phrase, restored);
  const id = C.identity(phrase); let old = null, variant = 0, name = '', missed = false;
  await busy(b || h('button'), restored ? 'Ищем ваш аккаунт…' : 'Создаём имя…', async () => { if (restored) { try { old = await findListed(id.pub).catch(() => null) || await findMine(id.pub); } catch { missed = true; } } variant = old?.variant || 0; name = await C.nameOf(id.pub, variant); });
  const nm = h('output', { class: 'name' }, name), nick = h('input', { maxlength: '32', autocomplete: 'off', placeholder: 'Например, Марина' }); nick.value = old?.nick || '';
  const find = h('input', { type: 'checkbox', checked: true }), p1 = h('input', { type: 'password', autocomplete: 'new-password' }), p2 = h('input', { type: 'password', autocomplete: 'new-password' }), err = h('p', { class: 'err', role: 'alert' });
  const step = d => async e => busy(e.currentTarget, '…', async () => { variant = (variant + d + 65536) % 65536; name = await C.nameOf(id.pub, variant); nm.textContent = name; no.textContent = T('Вариант ' + (variant + 1)); });
  const pws = h('div', { class: 'sheet', style: 'padding:0;background:none' }, field('Пароль на этом устройстве', p1, 'Не короче 8 символов. Защищает фразу и переписку.'), field('Повторите пароль', p2)), none = h('input', { type: 'checkbox', onchange: () => { pws.hidden = none.checked; err.textContent = ''; } });
  const no = h('small', {}, 'Вариант ' + (variant + 1));
  const done = btn(W ? 'Готово' : restored ? 'Войти' : 'Создать аккаунт', async () => {
    if (W) return busy(done, 'Шифруем…', async () => { await run(phrase, { name, variant, nick: nick.value.trim(), findable: find.checked, lastAt: old?.at || 0, was: old && old.name !== name ? old.name : '' }); first(); });
    if (!none.checked && p1.value.length < 8) return err.textContent = T('Пароль должен быть не короче 8 символов.');
    if (!none.checked && p1.value !== p2.value) return err.textContent = T('Пароли не совпадают.');
    await busy(done, 'Шифруем…', async () => { noPass = none.checked; await saveVault(phrase, noPass ? null : p1.value); await run(phrase, { name, variant, nick: nick.value.trim(), findable: find.checked, lastAt: old?.at || 0, was: old && old.name !== name ? old.name : '' }); });
  }, 'main');
  page(h('h1', {}, (W ? old : restored) ? 'С возвращением' : 'Ваше имя'),
    h('p', {}, old ? 'Аккаунт найден, имя прежнее.' : W ? (missed ? 'Каталог имён не ответил. Если вы уже пользовались чатом с этой фразой, выберите прежний вариант имени.' : 'Оно вычислено из сид-фразы. По нему вас найдут друзья.') : restored ? (missed ? 'Каталог имён не ответил. ' : 'В каталоге этой фразы нет. ') + 'Если вы уже пользовались Rhenym, выберите прежний вариант имени.' : 'Оно вычислено из сид-фразы. По нему вас найдут друзья.'),
    h('div', { class: 'namebox' }, h('div', { class: 'meface' }, avatar(id.pub, ''), h('div', {}, nm, no)), h('div', { class: 'row' }, btn('Предыдущее', step(-1), 'ghost'), btn('Другое имя', step(1), 'ghost'))),
    field('Как вас подписать', nick, 'Необязательно. Увидят все, кто вас найдёт.'),
    h('label', { class: 'check' }, find, h('span', {}, 'Меня можно найти по имени', h('small', {}, 'Имя, подпись и адрес Nym попадут в открытый каталог.'))),
    W ? h('p', { class: 'note' }, 'Имя вернётся вместе с вашей сид-фразой.') : FILE ? h('p', { class: 'note warn' }, DISK_) : h('label', { class: 'check' }, none, h('span', {}, 'Без пароля', h('small', {}, 'Приложение откроется сразу. Чаты и сид-фразу увидит любой, у кого в руках ваш разблокированный телефон.' + AUTO))), !W && pws, err, done);
}
// окно закрыли и открыли снова, а связь жила в фоне: переписку показываем только после пароля
window.__reopen = () => {
  relook(); if (!core || noPass || document.getElementById('hold')) return; if (W) return; /* срок входа общий на всё приложение, его проверяет __late */ document.querySelectorAll('dialog[open]').forEach(d => d.close()); root.hidden = true;
  const p = h('input', { type: 'password', autocomplete: 'current-password' }), err = h('p', { class: 'err', role: 'alert' }), b = h('button', { class: 'btn main' }, 'Открыть');
  const e = h('main', { class: 'gate', id: 'hold' }, mark(), h('h1', {}, 'Введите пароль'), h('p', { class: 'note' }, 'Rhenym остался на связи, пока был закрыт.'), h('form', { onsubmit: async ev => { ev.preventDefault(); err.textContent = ''; await busy(b, 'Открываем…', async () => { try { await openVault(p.value); } catch { err.textContent = T('Пароль не подошёл.'); p.select(); return; } e.remove(); root.hidden = false; draw(); }); } }, field('Пароль', p), err, b));
  document.body.append(e); p.focus();
};
/* ---------- вход вместе с кошельком ---------- */
let mine_ = '', busyBoot = false; // фраза открытого сейчас чата
let shut = false, from_ = ''; // shut: доступа к чату нет, открыты только настройки; from_: страница кошелька, с которой их открыли
const isShut = () => W?.allowed?.() === false, closeAll = () => document.querySelectorAll('dialog[open]').forEach(d => { d.mute = true; d.close(); });
/** Вместо переписки: чат откроется после оплаты, а имя, QR-код и копия истории доступны и сейчас. */
function shutGate() {
  document.getElementById('shut')?.remove(); root.hidden = true; again_ = shutGate;
  document.body.append(h('main', { class: 'gate', id: 'shut' }, h('div', { class: 'top' }, mark(), looks()), h('h1', {}, 'Чат закрыт'), h('p', {}, 'Чтобы открыть чат, нужен пробный период, оплата, делегирование или бондинг. Переписка на этом телефоне сохранена.'), btn('Как открыть чат', () => W.open('/chat'), 'main'), btn('Настройки', settings, 'ghost'), btn('Баланс', () => W.open('/balance'), 'ghost')));
}
const enter = (id = '') => h('main', { class: 'gate', id }, h('div', { class: 'top' }, mark(), looks()), h('h1', {}, 'Войдите в приложение'), h('p', {}, 'Нужен пароль или сид-фраза. Сообщения тем временем продолжают приходить.'), btn('Войти', () => W.open('/chat'), 'main'));
function hold() { closeAll(); root.hidden = true; document.body.append(enter('hold')); W.open('/chat'); }
const store_ = p => 'rhenym-' + C.identity(p).pub.slice(0, 16), auto_ = () => { try { return localStorage.getItem('auto') || ''; } catch { return ''; } };
// раньше чат можно было открывать без входа. Теперь вход один на всё приложение, поэтому сохранённую для этого фразу стираем
async function once() { const a = auto_(); if (!a) return; const now = mine_ && store_(mine_); db.use(a); await db.del('vault').catch(() => {}); try { localStorage.removeItem('auto'); } catch {} db.use(now || 'rhenym'); }
async function bootW() {
  busyBoot = true; const key = W.key(); shut = isShut();
  try {
    if (key) { db.use(store_(key)); W.unlocked(); mine_ = key; await once(); if (W.peek?.() === 'settings!erase') { W.screen(); return await erase(key); } if (await db.get('meta')) { await run(key); paid(); first(); } else { window.RhenymAndroid?.idle?.(false); await profile(key, true); } return; }
    await once();
  } finally { busyBoot = false; }
  window.RhenymAndroid?.idle?.(true); again_ = () => show(enter()); again_(); if (!away()) W.open('/chat');
}
// кошелёк открыл чат: та же фраза — показываем, другая — запускаем заново уже с ней
// приложение было свёрнуто дольше выбранного в кошельке срока: чат тоже просит войти заново, а связь держит
// отвечаем «да», только если переписки на экране уже нет: иначе Page.java загрузит страницу заново без фразы
window.__late = () => { if (erasing || !mine_ && !busyBoot || document.getElementById('hold')) return true; if (!core) return false; if (shut) W.quit('/chat'); else hold(); return true; };
window.__key = async () => { const k = W.key(); if (!k || busyBoot) return; if (k !== mine_ || shut !== isShut()) { await core?.stop().catch(() => {}); location.reload(); return; } W.unlocked(); document.getElementById('hold')?.remove(); root.hidden = shut; relook(); if (core) { draw(); paid(); first(); } };
function lock() {
  again_ = lock;
  window.RhenymAndroid?.idle?.(true);
  const p = h('input', { type: 'password', autocomplete: 'current-password' }), err = h('p', { class: 'err', role: 'alert' }), b = h('button', { class: 'btn main' }, 'Открыть');
  page(h('h1', {}, 'Введите пароль'), h('form', { onsubmit: async e => { e.preventDefault(); err.textContent = ''; await busy(b, 'Открываем…', async () => { let f; try { f = await openVault(p.value); } catch { err.textContent = T('Пароль не подошёл.'); p.select(); return; } await run(f); }); } }, field('Пароль', p), err, b),
    btn('Забыли пароль? Войти по фразе', async () => { if (await confirmBox('Войти по фразе', 'Чаты на этом устройстве будут удалены. Аккаунт вернётся по 24 словам.', 'Удалить и войти')) { await db.wipe(); location.reload(); } }, 'ghost'));
  p.focus();
}

/* ---------- чаты ---------- */
let core, cur = null, ui, q = 0, noPass = false; // пока окно скрыто, экран не рисуем: он обновится, когда окно откроют
const DISK_ = 'Страница открыта с диска, поэтому вход без пароля недоступен: другие html-файлы в этом же браузере могли бы прочитать ключ. Возьмите длинный пароль и откройте Rhenym в отдельном профиле браузера.';
async function run(phrase, fresh) {
  core = new Core(phrase, () => { cancelAnimationFrame(q); q = requestAnimationFrame(away() ? drawState : draw); });
  await core.load(fresh); if (core.me.was) { const n = core.me.was; delete core.me.was; await core.dropName(n, core.me.lastAt); } build(); core.onInfo = toast; core.onNew = () => { if (away()) window.RhenymNote?.show(sound_()); }; const hid_ = away() && !!window.RhenymAndroid?.stay; core.start(hid_ && back_() === 'eco', shut); if (hid_) hid = Date.now(); draw(); if (shut) return shutGate(); window.RhenymAndroid?.stay?.(back_() !== 'off');
}
const STATE = { connecting: 'Подключаемся к Nym…', online: 'В сети Nym', offline: 'Нет связи, повторяем' };
const nodeName = () => core.me.node.name || core.me.node.host;
const stateText = () => core.hop && core.health !== 'ok' && core.state !== 'offline' ? `Сообщение не доходит, меняем ноду (${core.hop} из 4)` : core.state !== 'online' ? STATE[core.state] : core.health === 'ok' ? 'В сети Nym' : core.health === 'bad' ? 'Нода не пропускает сообщения' : 'Проверяем ноду…';
const NAV = [['chat', 'Чаты'], ['coins', 'Баланс', '/balance'], ['stake', 'Делегации', '/delegation'], ['bond', 'Бондинг', '/bonding']];
// те же значки, что в меню кошелька: при переходе между чатом и кошельком меню не меняется
const NAVI = {
  chat: 'M15 4v7H5.170L4 12.170V4zm1-2H3c-.550 0-1 .450-1 1v14l4-4h10c.550 0 1-.450 1-1V3c0-.550-.450-1-1-1m5 4h-2v9H6v2c0 .550.450 1 1 1h11l4 4V7c0-.550-.450-1-1-1',
  coins: 'M21 7.28V5c0-1.1-.9-2-2-2H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-2.28c.59-.35 1-.98 1-1.72V9c0-.74-.41-1.37-1-1.72M20 9v6h-7V9zM5 19V5h14v2h-6c-1.1 0-2 .9-2 2v6c0 1.1.9 2 2 2h6v2z', people: 'M4 13c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2m1.13 1.1c-.37-.06-.74-.1-1.13-.1-.99 0-1.93.21-2.78.58C.48 14.9 0 15.62 0 16.43V18h4.5v-1.61c0-.83.23-1.61.63-2.29M20 13c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2m4 3.43c0-.81-.48-1.53-1.22-1.85-.85-.37-1.79-.58-2.78-.58-.39 0-.76.04-1.13.1.4.68.63 1.46.63 2.29V18H24zm-7.76-2.78c-1.17-.52-2.61-.9-4.24-.9-1.63 0-3.07.39-4.24.9C6.68 14.13 6 15.21 6 16.39V18h12v-1.61c0-1.18-.68-2.26-1.76-2.74M8.07 16c.09-.23.13-.39.91-.69.97-.38 1.99-.56 3.02-.56s2.05.18 3.02.56c.77.3.81.46.91.69zM12 8c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1m0-2c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3',
  stake: 'M4 12v3h2v-3zM16 7l-1.410-1.410L13 7.170V2h-2v5.190L9.390 5.610 8 7l4 4zM4 17h16v-2H4zM20 21a1 1 0 01-1 1H5a1 1 0 01-1-1v-1h16zM18 12h2v3h-2zM18 17h2v3h-2zM4 17h2v3H4z',
  bond: 'M16 17a2 2 0 01-2-2V9a2 2 0 012-2h6a2 2 0 012 2v6a2 2 0 01-2 2zM16 9v6h6V9zM2 17a2 2 0 01-2-2V9a2 2 0 012-2h6a2 2 0 012 2v6a2 2 0 01-2 2zM2 9v6h6V9zM6 12a1 1 0 011-1h10a1 1 0 010 2H7a1 1 0 01-1-1z',
};
const navIcon = n => { const s = icon('chat'), p = s.firstChild; n === 'bond' ? p.remove() : p.setAttribute('d', NAVI[n]); if (n === 'bond') for (const d of NAVI.bond.split(/(?<=z)(?=M2 17|M6 12)/)) { const q = p.cloneNode(); q.setAttribute('d', d); q.setAttribute('fill-rule', 'evenodd'); s.append(q); } return s; };
let flipT;
function build() {
  ui = { state: h('button', { class: 'state', type: 'button', onclick: nodes }), list: h('ul', { class: 'list' }), tabs: h('div', { class: 'tabl', role: 'tablist', 'aria-label': 'Чаты' }), chat: h('section', { class: 'chat', 'aria-label': 'Чат' }) };
  // надпись и имя владельца сменяют друг друга; нажатие открывает свой QR
  const m = mark(); m.lastChild.remove(); ui.me = h('span'); ui.flip = h('span', { class: 'flip', 'aria-hidden': 'true' }, h('span', {}, 'Rhenym'), ui.me); m.append(ui.flip);
  const brand = h('button', { class: 'brand', type: 'button', 'aria-label': 'Rhenym. Показать мой QR-код', title: 'Мой QR-код', onclick: mine }, m);
  clearInterval(flipT); flipT = setInterval(() => { if (!away()) ui.flip.classList.toggle('me'); }, 5000);
  const swap = ib('swap', 'Сменить ноду', async () => { swap.disabled = true; toast('Ищем другую ноду…'); try { await core.swap(); toast('Переключаемся: ' + nodeName()); } catch (e) { toast(/[а-я]/i.test(e.message) ? e.message : 'Список нод не загрузился. Проверьте интернет.'); } finally { swap.disabled = false; } });
  ui.bar = h('div', { class: 'bar' }, ui.state, swap); remind();
  const side = ui.side = h('section', { class: 'side', 'aria-label': 'Чаты' }, h('header', {}, brand, looks(), W && ib('user', 'Аккаунты', () => W.open('/accounts')), ib('gear', 'Настройки', settings)), ui.bar, h('div', { class: 'tabs' }, ui.tabs, ib('plus', 'Новая группа', newGroup), !W && ib('search', 'Найти или добавить', add)), ui.list, W && h('div', { class: 'dock' }, h('nav', { class: 'nav', 'aria-label': 'Разделы приложения' }, NAV.map(([i, n, to]) => h('button', { type: 'button', class: to ? '' : 'on', 'aria-label': n, title: n, 'aria-current': to ? null : 'page', onclick: () => to && W.open(to) }, navIcon(i), h('small', {}, n)))), h('button', { class: 'find', type: 'button', 'aria-label': 'Найти или добавить', title: 'Найти или добавить', onclick: add }, icon('search'))));
  ui.shell = h('div', { class: 'shell' }, side, ui.chat); show(ui.shell);
}
const last = p => core.chats[p]?.at(-1), clock = t => { const d = new Date(t), same = d.toDateString() === new Date().toDateString(); return d.toLocaleString(loc(), same ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' }); };
const TICK = ['ждёт сети', 'отправлено', 'доставлено', 'просмотрено'];
const some = (m, f) => m.to && Object.values(m.to).some(f), step = m => m.rd || some(m, o => o.rd) ? 3 : m.file && m.st === 2 && core.progress(cur, m) != null ? 1 : m.st; // в группе «просмотрено», как только открыл хотя бы один
function tickText(m) {
  if (some(m, o => o.rd)) return `просмотрено ${Object.values(m.to).filter(o => o.rd).length} из ${Object.keys(m.to).length}`; if (!m.to || m.st !== 1) return TICK[step(m)];
  const v = Object.values(m.to), n = v.filter(o => o.ok).length; return n ? `доставлено ${n} из ${v.length}` : TICK[1];
}
// значок статуса: письмо идёт через три узла микснета
const NODE = (x, on) => `<circle cx="${x}" cy="6" r="2.4"${on ? ' fill="currentColor"' : ''}/>`;
const TICKS = [NODE(4) + NODE(14) + NODE(24) + '<path d="M8 6h2M18 6h2"/>', NODE(4, 1) + NODE(14) + NODE(24) + '<path d="M7 6h4M17 6h4"/><circle class="run" cx="5" cy="6" r="1.6"/>', NODE(4, 1) + NODE(14, 1) + NODE(24, 1) + '<path d="M7 6h4M17 6h4"/>', NODE(4, 1) + NODE(14, 1) + '<path d="M7 6h4M17 6h3"/><circle cx="24" cy="6" r="3.6"/><circle cx="24" cy="6" r="1.2" fill="currentColor"/>', NODE(4, 1) + NODE(14, 1) + NODE(24) + '<path d="M7 6h4M17 6h4"/>'];
function tick(m) { // последний рисунок: в группе получили не все
  const n = step(m), t = tickText(m), e = h('span', { class: 'tick', 'data-s': String(n), title: t }), i = n === 1 && some(m, o => o.ok) ? 4 : n;
  e.innerHTML = `<svg viewBox="0 0 29 12" aria-hidden="true">${TICKS[i]}</svg>`; e.append(h('span', { class: 'sr' }, t)); return e;
}

const sending = new Set();
async function resend(p, m) {
  sending.add(m.id); draw();
  try {
    const f = await core.resend(p, m);
    toast(f.includes('new') ? 'Собеседник сменил ноду. Отправлено на новый адрес' : f.includes('hidden') ? 'Отправлено на прежний адрес. Если не дойдёт, попросите новый код контакта' : f.includes('error') ? 'Отправлено, но каталог адресов не ответил' : 'Отправлено ещё раз. Дойдёт, когда собеседник откроет приложение');
  } catch (e) { toast(e.message); } finally { sending.delete(m.id); draw(); }
}
// под сообщением кнопка есть, только пока его не получил никто; в группе остальные видны в меню сообщения
const late = m => m.out && m.st !== 2 && Date.now() - m.ts >= (TEST ? 1000 : 60000);
function again(m) { if (!late(m) || some(m, o => o.ok)) return null; const p = cur; return h('div', {}, h('button', { class: 'again', type: 'button', disabled: sending.has(m.id), onclick: () => resend(p, m) }, sending.has(m.id) ? 'Отправляем…' : 'Отправить ещё раз'), !core.me.groups[p]?.mesh && h('small', { class: 'asks' }, ASKS)); }
const ASKS = 'Если общие знакомые не знают новый адрес, скачаем общий список каталога. Он увидит ваш IP, но не того, кого вы ищете.';
// группа на сетке растеряла соседей: сама она в каталог не обращается
function lonely(g) { const b = btn('Найти участников', () => busy(b, 'Ищем…', async () => { const n = await core.meshFind(g); toast(n ? 'Нашли, подключаемся' : 'Никого не нашли. Попробуйте позже'); }), 'main'); return h('div', { class: 'ask lone', hidden: true }, h('p', {}, 'Группа не отвечает: возможно, участники сменили ноды. Поищем их адреса в общем списке каталога. Он увидит ваш IP, но не тех, кого вы ищете.'), h('div', { class: 'row' }, b)); }
setInterval(() => { if (core && cur && !away() && core.chats[cur]?.some(m => m.out && m.st !== 2 && Date.now() - m.ts < 90000)) draw(); }, 5000);

/* ---------- фото ---------- */
const pics = new Map(), pid = m => m.ik || m.id;
const urlOf = async m => { const b = await core.image(m); if (!b) throw Error('Фото не найдено'); const u = C.unb64(b); return { b64: b, url: URL.createObjectURL(new Blob([u], { type: imgType(u) })) }; };
// в большой группе фото приходит от соседей отдельно, уже после сообщения
const late_ = (m, put, lost) => { if (!m.im || m.im.ok || m.out) return lost(); core.meshPull(cur, m); const p = cur, t = setInterval(() => { if (m.dead || core.thread(p) === undefined) return clearInterval(t); if (m.im.ok) { clearInterval(t); put(); } else if (cur === p && !away()) core.meshPull(p, m); }, 1000); };
function picture(m) {
  if (pics.has(pid(m))) return pics.get(pid(m));
  const w = Math.min(280, Math.max(120, 300 * Math.min(1, m.w / m.h))), im = h('img', { alt: 'Фото' }), b = h('button', { class: 'ph', type: 'button', 'aria-label': 'Открыть фото', style: `width:${w}px;aspect-ratio:${m.w}/${Math.min(m.h, m.w * 1.6)}`, onclick: () => view(m) }, im);
  if (pics.size > 150) { const [k, v] = pics.entries().next().value; URL.revokeObjectURL(v.firstChild.src); pics.delete(k); }
  pics.set(pid(m), b); const put = () => urlOf(m).then(x => { b.replaceChildren(im); im.src = x.url; }, () => late_(m, put, () => b.replaceChildren('Фото не найдено'))); if (m.im && !m.im.ok && !m.out) b.replaceChildren(h('span', { class: 'load' }, 'Загружаем фото…')); put(); return b;
}
async function view(m) {
  const x = await urlOf(m).catch(e => toast(e.message)); if (!x) return;
  const type = imgType(C.unb64(x.b64)), name = `rhenym-${m.id.slice(0, 8)}.${type === 'image/webp' ? 'webp' : 'jpg'}`;
  const d = modal('Фото', h('img', { class: 'view', src: x.url, alt: 'Фото' }), h('div', { class: 'row' }, btn('Сохранить', () => window.RhenymAndroid?.savePhoto ? window.RhenymAndroid.savePhoto(name, type, x.b64.replace(/-/g, '+').replace(/_/g, '/')) : h('a', { href: x.url, download: name }).click(), 'ghost'), btn('Ещё', () => { d.close(); menu(m); }, 'ghost'), btn('Переслать', () => { d.close(); forward(m); }, 'main')));
  d.addEventListener('close', () => setTimeout(() => URL.revokeObjectURL(x.url), 5000));
}
const left = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
// пока действует ограничение частоты, на кнопке отправки идёт обратный отсчёт
function pace() { const b = ui?.log && cur && ui.chat.querySelector('form .go'); if (!b) return; const w = core.wait(cur), mic = canRecord() && !ui.chat.querySelector('.write textarea').value.trim(), t = w ? left(w) : mic ? 'mic' : 'send'; if (b.dataset.w === t) return; b.dataset.w = t; b.disabled = !!w; b.setAttribute('aria-label', T(mic ? 'Записать голосовое' : 'Отправить')); b.replaceChildren(w ? t : icon(t)); }
setInterval(() => { if (!away()) pace(); }, 500);
function whoGot(m) {
  const t = T(tickText(m)), up = t[0].toUpperCase() + t.slice(1); if (!m.to) return core.me.groups[cur]?.mesh ? T(m.st === 2 ? 'Сообщение расходится по сетке: его передают телефоны участников' : m.st ? 'Отправлено соседям, ждём подтверждения' : 'Ждёт отправки') : up;
  const no = Object.keys(m.to).filter(q => !m.to[q].ok && core.me.groups[cur]?.members.includes(q)); const rd = Object.keys(m.to).filter(q => m.to[q].rd); return [up, rd.length && `Открыли: ${rd.map(q => core.who(q)).join(', ')}`, m.st === 1 && no.length && some(m, o => o.ok) && `Ещё не получили: ${no.map(q => core.who(q)).join(', ')}`].filter(Boolean).join('. ');
}
/* ---------- стикеры и реакции ---------- */
// картинку держим одну на сообщение; сдвиг по общим часам, чтобы при перерисовке списка движение не прыгало
const stks = new Map();
function stickerBox(m) {
  let e = stks.get(pid(m)); if (!e) { e = h('div', { class: 'stkb' }); if (m.sk !== 1) e.append(sticker(m.sk)); else { const im = h('img', { alt: 'Стикер' }); e.append(im); const put = () => urlOf(m).then(x => im.src = x.url, () => late_(m, put, () => e.replaceChildren('Стикер не найден'))); put(); } if (stks.size > 200) stks.delete(stks.keys().next().value); stks.set(pid(m), e); }
  e.style.setProperty('--d', -(performance.now() % 1e6) / 1000 + 's'); return e;
}
const REACT = Object.keys(REACTIONS), rxOf = m => { const o = {}; for (const [q, x] of Object.entries(m.rx || {})) if (x.r) (o[x.r] ||= []).push(q); return REACT.filter(r => o[r]).map(r => [r, o[r]]); };
const doReact = async (p, m, r) => { try { await core.react(p, m, r); } catch (e) { toast(e.message); } };
function rxRow(m) { const l = rxOf(m), p = cur; return l.length ? h('div', { class: 'rxs' }, l.map(([r, who]) => { const names = who.map(q => core.who(q)).join(', '), t = `${REACTIONS[r][0]}: ${names}`; return h('button', { type: 'button', class: who.includes(core.id.pub) ? 'my' : '', title: t, 'aria-label': t, onclick: () => doReact(p, m, r) }, reaction(r), who.length > 1 && h('span', {}, String(who.length))); })) : null; }
// край картинки обрезаем, прозрачность сохраняем
async function toSticker(file) {
  const src = await createImageBitmap(file), k0 = Math.min(1, 1024 / Math.max(src.width, src.height)), c = h('canvas'); c.width = Math.max(1, Math.round(src.width * k0)); c.height = Math.max(1, Math.round(src.height * k0)); const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height).data; let l = c.width, t = c.height, r = -1, b = -1; for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) if (d[(j * c.width + i) * 4 + 3] > 8) { if (i < l) l = i; if (i > r) r = i; if (j < t) t = j; if (j > b) b = j; } if (r < 0) throw Error('Картинка пустая');
  const w0 = r - l + 1, h0 = b - t + 1; for (const side of [384, 320, 256, 192]) for (const q of [.9, .75, .55]) { const k = Math.min(1, side / Math.max(w0, h0)), o = h('canvas'); o.width = Math.max(1, Math.round(w0 * k)); o.height = Math.max(1, Math.round(h0 * k)); const y = o.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(c, l, t, w0, h0, 0, 0, o.width, o.height); const z = await new Promise(f => o.toBlob(f, 'image/webp', q)); if (z?.type === 'image/webp' && z.size <= 40000) return { b64: C.b64(new Uint8Array(await z.arrayBuffer())), w: o.width, h: o.height }; }
  throw Error('Не удалось уменьшить картинку');
}
let pack = 'hero';
function stickers() {
  const p = cur, urls = [], put = async (x, t) => { if (core.wait(p)) return toast('Следующее сообщение через ' + left(core.wait(p))); d.close(); await core.send(p, '', { ...x, re: takeReply() }); };
  const grid = h('div', { class: 'stg' }), tabs = h('div', { class: 'seg', role: 'tablist' }), bar_ = h('div', { class: 'row' }); let edit = false;
  const inp = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: async () => { const fs = [...inp.files]; inp.value = ''; let n = 0, bad = 0; for (const f of fs) try { await core.addSticker(await toSticker(f)); n++; } catch (e) { bad++; if (/120/.test(e.message)) { toast(e.message); break; } } if (n) toast('Добавлено: ' + n + (bad ? `, не открылось: ${bad}` : '')); else if (bad) toast('Не удалось открыть. Подходят картинки WebP, PNG и JPG'); render(); } });
  const render = async () => {
    tabs.replaceChildren(...[['hero', 'Рений'], ['my', 'Мои']].map(([v, t]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(pack === v), onclick: () => { pack = v; edit = false; render(); } }, t)));
    if (pack === 'hero') { bar_.hidden = true; grid.replaceChildren(...Object.keys(STICKERS).map(id => h('button', { type: 'button', 'aria-label': STICKERS[id][0], title: STICKERS[id][0], onclick: () => put({ sk: id }) }, sticker(id, true)))); return; }
    const ids = [...core.me.stk]; bar_.hidden = false; bar_.replaceChildren(btn('Добавить картинки', () => inp.click(), 'main'), ids.length ? btn(edit ? 'Готово' : 'Удалить лишние', () => { edit = !edit; render(); }, 'ghost') : '');
    const els = []; for (const id of ids) { const x = await core.getSticker(id); if (!x) continue; const u = URL.createObjectURL(new Blob([C.unb64(x.b64)], { type: 'image/webp' })); urls.push(u); els.push(h('button', { type: 'button', class: edit ? 'del' : '', 'aria-label': edit ? 'Удалить стикер' : 'Отправить стикер', onclick: async () => { if (edit) { await core.delSticker(id); render(); } else put({ img: x, sk: 1 }); } }, h('img', { src: u, alt: '' }))); }
    if (pack === 'my') grid.replaceChildren(...(els.length ? els : [h('p', { class: 'note' }, 'Здесь будут ваши стикеры. Подойдут картинки WebP, PNG и JPG, можно выбрать сразу несколько. Пустые края обрежем, прозрачный фон сохраним. Стикер из чата можно добавить себе, нажав на него.')]));
  };
  const d = modal('Стикеры', tabs, grid, bar_, inp); d.classList.add('stm'); d.addEventListener('close', () => urls.forEach(u => URL.revokeObjectURL(u))); render();
}
async function keepSticker(m) { try { await core.addSticker({ b64: await core.image(m), w: m.w, h: m.h }); toast('Стикер добавлен в «Мои»'); } catch (e) { toast(e.message); } }
function menu(m) {
  const p = cur, k = core.thread(p), can = core.canErase(p, m), del = all => async () => { d.close(); try { await core.erase(p, m, all); toast(all ? 'Удаляем у всех' : 'Удалено у вас'); } catch (e) { toast(e.message); } };
  const mine_ = m.rx?.[core.id.pub]?.r, d = modal('Сообщение', k.state === 'ok' && h('div', { class: 'rxp', role: 'group', 'aria-label': 'Реакция' }, REACT.map(r => h('button', { type: 'button', class: mine_ === r ? 'my' : '', 'aria-pressed': String(mine_ === r), 'aria-label': REACTIONS[r][0], title: REACTIONS[r][0], onclick: () => { d.close(); doReact(p, m, r); } }, reaction(r)))), m.rx && rxOf(m).length > 0 && h('p', { class: 'note' }, rxOf(m).map(([r, who]) => `${REACTIONS[r][0]}: ${who.map(q => core.who(q)).join(', ')}`).join('. ')), h('p', { class: 'quote' }, prev(m)), k.state === 'ok' && h('div', { class: 'row' }, btn('Ответить', () => { d.close(); reply = { p, ...core.quote(p, m) }; draw(); ui.chat.querySelector('textarea')?.focus(); }, 'main'), !m.poll && !m.pay && (!m.file || m.out || m.file.ok) && btn('Переслать', () => { d.close(); forward(m); }, 'main')), m.out && h('div', { class: 'stat' }, tick(m), h('span', {}, whoGot(m))), late(m) && some(m, o => o.ok) && btn('Отправить остальным', () => { d.close(); resend(p, m); }, 'ghost'), m.sk === 1 && !m.out && btn('Добавить стикер себе', () => { d.close(); keepSticker(m); }, 'ghost'), (m.body || m.tx) && btn('Скопировать текст', () => { d.close(); copy(m.body || m.tx); }, 'ghost'), m.file?.v && canHear() && (m.out || m.file.ok) && btn(m.tx ? 'Расшифровать заново' : 'Расшифровать', () => { d.close(); readOut(p, m, !!m.tx); }, 'ghost'),
    m.poll && m.out && Date.now() < core.pollEnd(m) && btn('Завершить опрос', () => { d.close(); core.closePoll(p, m); }, 'ghost'), btn('Удалить у меня', del(false), 'ghost'), can && btn(k.members ? 'Удалить у всех участников' : 'Удалить у обоих', del(true), 'danger'),
    h('p', { class: 'note' }, can ? (k.members ? 'У участников' : 'У собеседника') + ' сообщение исчезнет, когда приложение выйдет в сеть. Нужна версия 0.10 или новее.' + (m.out && m.st !== 2 ? ' Сообщение ещё не доставлено: если удалить его только у себя, повторной отправки не будет.' : '') : k.members ? 'Удалить у всех может отправитель, создатель группы или администратор.' : 'Удалить у обоих можно после того, как вы примете чат.'));
}
async function forward(m) {
  const x = m.img ? { img: { b64: await core.image(m), w: m.w, h: m.h } } : m.file ? { file: { b64: await core.image(m), name: m.file.name, mime: m.file.mime, v: m.file.v } } : {}; if ((x.img || x.file) && !(x.img || x.file).b64) return toast('Файл не найден');
  const ks = [...core.contacts, ...core.groups].filter(k => k.state === 'ok'), d = modal('Кому переслать', h('ul', { class: 'pick' }, ks.map(k => h('li', {}, h('button', { type: 'button', onclick: async () => {
    d.close(); const p = idOf(k); if (core.wait(p)) return toast('В эту группу можно написать через ' + left(core.wait(p))); if (m.file && m.file.size > core.fileLimit(p)) return toast(`Для этой группы предел ${bytes(core.fileLimit(p))}`);
    await core.send(p, x.file ? '' : m.body, { ...x, ...(m.sk && { sk: m.sk }), fw: 1 }); toast('Отправляем: ' + title(k));
  } }, avatar(idOf(k), title(k)), h('span', { class: 'g' }, raw(title(k))))))));
}
const bytes = n => n < 1000 ? n + ' Б' : n < 1e6 ? Math.round(n / 1000) + ' КБ' : (n / 1e6).toFixed(1).replace('.', ',') + ' МБ';
const saveFile = (name, mime, b64, url) => window.RhenymAndroid?.savePhoto ? window.RhenymAndroid.savePhoto(name, mime, b64.replace(/-/g, '+').replace(/_/g, '/')) : h('a', { href: url || URL.createObjectURL(new Blob([C.unb64(b64)], { type: 'application/octet-stream' })), download: name }).click();
function fileBox(m) {
  const p = cur, f = m.file, g = core.progress(p, m), ready = m.out || f.ok;
  return h('button', { class: 'doc', type: 'button', 'aria-label': 'Документ ' + f.name, onclick: async () => { if (!ready && core.me.groups[p]?.mesh && g == null) { delete f.bad; core.meshPull(p, m); return draw(); } if (!ready) return toast(f.bad ? 'Файл пришёл повреждённым. Попросите отправить ещё раз' : 'Файл ещё загружается'); const b = await core.image(m); if (!b) return toast('Файл не найден'); if (m.out || !runs(f.name) || await confirmBox('Это программа', 'Такой файл может запустить на устройстве что угодно. Сохраняйте его, только если ждали его от этого человека.', 'Всё равно сохранить')) saveFile(f.name, fileType(f.name), b); } }, icon('file'), h('span', {}, h('b', {}, raw(f.name)), h('small', {}, (runs(f.name) ? 'программа · ' : '') + bytes(f.size) + (f.bad ? ' · повреждён' : g != null ? ` · ${m.out ? 'передаём' : 'загружаем'} ${Math.floor(g * 100)}%` : m.out ? '' : ready ? ' · сохранить' : ' · скачать')), g != null && h('progress', { max: '1', value: String(g) })));
}
/* ---------- голосовые ---------- */
const mmss = s => { s = Math.max(0, Math.floor(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, bars = w => h('div', { class: 'bars', 'aria-hidden': 'true' }, [...w].map(x => h('i', { style: `height:${12 + parseInt(x, 16) * 88 / 15}%` })));
const upTo = (b, x) => { const n = Math.round(x * BARS); [...b.children].forEach((e, i) => e.classList.toggle('on', i < n)); };
// разметку держим одну на сообщение: список перерисовывается, а проигрывание не должно сбиваться
const vox = new Map();
function voiceBox(m) {
  const p = cur, f = m.file; let e = vox.get(pid(m));
  if (!e) {
    const b = bars(f.v.w), t = h('small'), tx = h('p', { class: 'tx', hidden: true }), ask = h('button', { class: 'vt', type: 'button', onclick: () => readOut(e.p, m) }, 'Расшифровать'), go = h('button', { class: 'vp', type: 'button' }), range = h('input', { type: 'range', min: '0', max: '1000', value: '0', 'aria-label': 'Перемотать' }); let at = 0, busy_ = false;
    const tell = (x, on) => { at = x; upTo(b, x); range.value = String(Math.round(x * 1000)); range.setAttribute('aria-valuetext', mmss(x * f.v.d)); go.replaceChildren(icon(on ? 'pause' : 'play')); go.setAttribute('aria-label', T(on ? 'Пауза' : 'Слушать')); e.say(); };
    e = h('div', { class: 'vo', onclick: ev => ev.stopPropagation() }, go, h('div', { class: 'vw' }, b, range), h('div', { class: 'vl' }, t, ask), tx);
    e.say = () => { const g = core.progress(e.p, m), on = player.on?.id === pid(m); t.textContent = on || at ? mmss(at * f.v.d) + ' / ' + mmss(f.v.d) : mmss(f.v.d) + (f.bad ? T(' · повреждён') : g != null ? ` · ${T(m.out ? 'передаём' : 'загружаем')} ${Math.floor(g * 100)}%` : m.out || f.ok ? '' : T(' · скачать')); const r = reading.get(pid(m)); ask.hidden = !canHear() || !!m.tx || !(m.out || f.ok); ask.disabled = r != null; ask.textContent = r != null ? T('Распознаём…') + (r ? ` ${Math.floor(r * 100)}%` : '') : T('Расшифровать'); tx.hidden = !m.tx; tx.textContent = m.tx || ''; };
    range.addEventListener('input', () => { const x = range.value / 1000; if (player.on?.id === pid(m)) player.seek(x); else tell(x, false); });
    go.addEventListener('click', async () => {
      if (player.on?.id === pid(m)) return player.toggle(); if (busy_) return; const ready = m.out || f.ok;
      if (!ready && core.me.groups[e.p]?.mesh && core.progress(e.p, m) == null) { delete f.bad; core.meshPull(e.p, m); return draw(); } if (!ready) return toast(f.bad ? 'Файл пришёл повреждённым. Попросите отправить ещё раз' : 'Запись ещё загружается');
      busy_ = true; try { const s = await core.image(m); if (!s) throw Error('Файл не найден'); if (rec && !rec.out) return; await player.play(pid(m), C.unb64(s), f.v.d, at, tell, () => !root.hidden && !m.dead && core.chats[e.p]?.includes(m)); } catch (x) { toast(x.message); } finally { busy_ = false; }
    });
    e.p = p; tell(0, false); if (vox.size > 150) for (const [k] of vox) if (player.on?.id !== k) { vox.delete(k); break; } vox.set(pid(m), e);
  }
  e.p = p; e.say(); return e;
}
/* ---------- расшифровка и диктовка: всё на этом устройстве ---------- */
const reading = new Map(), spoken = () => { try { const v = localStorage.getItem('speech'); return Object.hasOwn(SPEECH, v) ? v : ''; } catch { return ''; } };
/** Язык речи. Если модели ещё нет или просят сменить язык, показываем окно; null — человек передумал. */
async function speech(change) {
  const was = spoken() || (Object.hasOwn(SPEECH, lang()) ? lang() : 'en'); if (!change && await ready(was)) return was; let v = was, res = null, stop = null;
  return new Promise(done => {
    const note = h('p', { class: 'note' }), bar_ = h('progress', { max: '1', value: '0', hidden: true }), err = h('p', { class: 'err', role: 'alert' }), ok = btn('Скачать', () => go(), 'main'), size = h('span');
    const show_ = async () => { const n = await missing(v), all = await taken(); err.textContent = ''; note.textContent = T(n ? `Нужна модель, ${bytes(n)}. Скачаем её один раз с huggingface.co: сервер увидит ваш IP.` : 'Модель для этого языка уже на устройстве.'); ok.textContent = T(n ? 'Скачать' : 'Выбрать'); wipe_.hidden = !all; size.textContent = T(`Удалить модели, ${bytes(all)}`); };
    const wipe_ = btn('', async () => { await forget().catch(() => {}); try { localStorage.removeItem('speech'); } catch {} toast('Модели удалены'); d.close(); }, 'ghost'); wipe_.append(size);
    const pick_ = choice('Язык речи', Object.entries(SPEECH).map(([k, x]) => [k, x[0]]), v, x => { v = x; show_(); });
    const go = async () => { err.textContent = ''; ok.disabled = pick_.disabled = wipe_.disabled = true; stop = new AbortController(); try { if (await missing(v)) { bar_.hidden = false; await fetchPack(v, x => { bar_.value = x; ok.textContent = `${Math.floor(x * 100)}%`; }, stop.signal); } try { localStorage.setItem('speech', v); } catch {} res = v; d.close(); } catch (e) { if (e.message !== 'abort') { await show_(); err.textContent = T(/quota/i.test(e.name) ? 'На устройстве не хватает места' : e.message); } } finally { stop = null; bar_.hidden = true; ok.disabled = pick_.disabled = wipe_.disabled = false; } };
    const d = modal('Распознавание речи', h('p', {}, 'Речь превращается в текст на этом устройстве, звук никуда не отправляется. Распознавание может ошибаться.'), h('div', { class: 'field' }, h('span', {}, 'Язык речи'), pick_), note, bar_, err, ok, wipe_); show_();
    d.addEventListener('close', () => { stop?.abort(); done(res); });
  });
}
async function readOut(p, m, change) {
  const id = pid(m), say = () => vox.get(id)?.say(); if (reading.has(id)) return; const l = await speech(change); if (!l || reading.has(id)) return; reading.set(id, 0); say();
  try {
    const s = await core.image(m); if (!s) throw Error('Файл не найден'); const u = C.unb64(s), x = await transcribe(u, () => voiceLength(u), l, n => { reading.set(id, n); say(); });
    if (m.dead) return; if (!x) return toast('Речь не распознана. Проверьте язык'); m.tx = x.slice(0, 20000); await core.saveChat(p, m);
  } catch (e) { toast(e.message); } finally { reading.delete(id); say(); if (cur === p) draw(); }
}
/** Запись поверх поля ввода. rec.out: запись остановлена, её можно прослушать и отправить. */
let rec = null;
function dropRec() { const r = rec; if (!r) return; rec = null; clearInterval(r.t); r.r.stop(); if (player.on?.id === 'rec') player.stop(); r.el.remove(); r.form.hidden = false; }
const VOICE_NOTE = 'Голос узнаваем: по записи вас может опознать тот, кто знает вас или найдёт другие ваши записи. Запись уходит зашифрованной, но получатель сможет её сохранить.';
const HOLD = 'Удерживайте кнопку, чтобы записать голосовое';
/**
 * Кнопка справа от поля. Пока поле пустое, это микрофон: запись идёт, пока его держат, и уходит, когда отпустили. Сдвиг к корзине отменяет,
 * сдвиг вверх закрепляет запись: можно убрать палец, прослушать её или превратить в текст. С клавиатуры и экранного диктора запись сразу закреплена.
 */
function goBtn() {
  const b = h('button', { class: 'go', 'aria-label': 'Отправить', onmousedown: e => e.preventDefault(), oncontextmenu: e => e.preventDefault() }, icon('send')), mic = () => b.dataset.w === 'mic';
  b.addEventListener('click', e => { if (!mic()) return; e.preventDefault(); if (!e.detail) startRec(cur); });
  b.addEventListener('pointerdown', e => {
    if (!mic() || !e.isPrimary || e.button || rec || startRec.busy) return; try { b.setPointerCapture(e.pointerId); } catch {}
    const at = [e.clientX, e.clientY], off = new AbortController(), on = (t, f) => addEventListener(t, x => { if (x.pointerId === e.pointerId) f(x); }, { signal: off.signal }), hold = { live: true, end: () => { hold.live = false; off.abort(); } };
    on('pointermove', x => { const dx = (x.clientX - at[0]) * (document.documentElement.dir === 'rtl' ? -1 : 1); if (x.clientY - at[1] < -70 && dx > -70) { if (hold.fix) { hold.end(); hold.fix(); } } else hold.aim?.(dx < -70); });
    on('pointerup', () => { hold.end(); hold.up?.(); }); on('pointercancel', () => { hold.end(); hold.lost?.(); });
    startRec(cur, hold);
  });
  return b;
}
async function startRec(p, hold) {
  if (rec || startRec.busy) return; const room = core.fileLimit(p), max = voiceRoom(room); startRec.busy = true;
  try {
    let told = false; try { told = !!localStorage.getItem('voice'); } catch {} if (!told) { if (!await confirmBox('Голосовое сообщение', VOICE_NOTE, 'Записать', 'main')) return; try { localStorage.setItem('voice', '1'); } catch {} }
    player.stop(); let r; try { r = await record(room, () => halt()); } catch (e) { return toast(e?.name === 'NotFoundError' ? 'Микрофон не найден' : 'Нет доступа к микрофону. Разрешите его в настройках'); }
    const form = ui.chat.querySelector('.write'); if (cur !== p || root.hidden || away() || !form) return r.stop(); if (hold && !hold.live) { r.stop(); return toast(HOLD); } // отпустили раньше, чем включился микрофон
    let word; const time = h('span', { class: 'rt', role: 'timer' }, '0:00'), live = h('div', { class: 'bars live', 'aria-hidden': 'true' }, Array.from({ length: BARS }, () => h('i'))), mid = h('button', { class: 'vp', type: 'button' }), ok = h('button', { class: 'go', type: 'button', 'aria-label': 'Отправить голосовое', onclick: () => post_() }, icon('send'));
    const el = h('div', { class: 'write rec' }, h('button', { class: 'clip', type: 'button', 'aria-label': 'Удалить запись', title: 'Удалить запись', onclick: dropRec }, icon('bin')), h('div', { class: 'box' }, mid, live, time, canHear() && (word = h('button', { class: 'vp vd', type: 'button', 'aria-label': 'Превратить в текст', title: 'Превратить в текст', onclick: () => type_() }, icon('text')))), ok), me = rec = { p, r, el, form, out: null };
    const face = on => { mid.replaceChildren(icon(me.out ? on ? 'pause' : 'play' : 'stop')); mid.setAttribute('aria-label', T(me.out ? on ? 'Пауза' : 'Слушать' : 'Остановить запись')); }, halt_ = async () => { if (rec !== me || me.out) return; clearInterval(me.t); el.classList.add('done'); try { me.out = await r.result(); } catch (e) { toast(e.message); return dropRec(); } if (rec !== me) return; live.replaceWith(me.b = bars(me.out.v.w)); time.textContent = mmss(me.out.v.d); face(false); };
    me.halt = () => me.end ||= halt_(); mid.addEventListener('click', () => { if (!me.out) return me.halt(); if (player.on?.id === 'rec') return player.toggle(); player.play('rec', me.out.u, me.out.v.d, 0, (x, on) => { if (rec !== me) return; upTo(me.b, x); time.textContent = mmss(on || x ? x * me.out.v.d : me.out.v.d); face(on); }, () => !root.hidden && rec === me).catch(e => toast(e.message)); });
    me.t = setInterval(() => { if (root.hidden || cur !== p) return dropRec(); if (away() || r.sec >= max) return me.halt(); time.textContent = mmss(r.sec); const l = r.levels.slice(-BARS); [...live.children].forEach((e, i) => { e.style.height = 12 + Math.min(1, Math.sqrt(l[i - BARS + l.length] || 0) * 1.8) * 88 + '%'; }); }, 100);
    const post_ = async () => { if (core.wait(p)) return toast('Следующее сообщение через ' + left(core.wait(p))); ok.disabled = true; await me.halt(); if (rec !== me) return; const o = me.out; dropRec(); if (o.u.length > core.fileLimit(p)) return toast('Запись слишком длинная для этой группы'); try { await core.send(p, '', { file: { name: o.name, mime: o.mime, b64: C.b64(o.u), v: o.v }, re: takeReply() }); } catch (e) { toast(e.message); } };
    // диктовка: в поле ввода попадает текст, сама запись никуда не уходит и стирается
    const type_ = async () => {
      await me.halt(); if (rec !== me) return; const l = await speech(); if (!l || rec !== me) return; if (player.on?.id === 'rec') player.stop(); mid.disabled = ok.disabled = word.disabled = true; time.textContent = '…';
      try { const x = await transcribe(me.out.u, () => me.out.v.d, l, n => { if (rec === me) time.textContent = Math.floor(n * 100) + '%'; }); if (rec !== me) return; if (!x) return toast('Речь не распознана. Проверьте язык'); const ta = form.querySelector('textarea'); dropRec(); ta.value = (ta.value.trim() ? ta.value.trimEnd() + ' ' : '') + x; if (ta.value.length > MAX) { ta.value = ta.value.slice(0, MAX); toast('Текст не поместился целиком'); } ta.dispatchEvent(new Event('input')); ta.focus(); }
      catch (e) { toast(e.message); } finally { mid.disabled = ok.disabled = word.disabled = false; if (rec === me) time.textContent = mmss(me.out.v.d); }
    };
    face(false); form.hidden = true; form.before(el); if (!hold) return ok.focus({ preventScroll: true });
    const TIP = 'Отпустите, чтобы отправить. Влево: удалить, вверх: закрепить или превратить в текст', tip = h('div', { class: 'tip' }, TIP); let bad = false;
    document.querySelectorAll('.toast').forEach(x => x.remove());     el.classList.add('hold'); el.append(tip); ok.replaceChildren(icon('mic'));
    const free = () => { el.classList.remove('hold', 'bad'); tip.remove(); ok.replaceChildren(icon('send')); };
    hold.aim = x => { if (x === bad) return; bad = x; el.classList.toggle('bad', x); tip.textContent = T(x ? 'Отпустите, чтобы удалить' : TIP); };
    hold.fix = () => { if (rec !== me) return; free(); ok.focus({ preventScroll: true }); };
    hold.up = () => { if (rec !== me) return; if (bad) return dropRec(); free(); if (me.end) return; if (r.sec < .7) { dropRec(); return toast(HOLD); } post_(); }; // запись уже остановилась сама: пусть человек решит, что с ней делать
    hold.lost = () => { if (rec !== me) return; free(); me.halt(); };
  } finally { startRec.busy = false; }
}
const halt = () => rec?.halt();
async function sendDoc(p, f) {
  const max = core.fileLimit(p); if (!f.size) return toast('Файл пустой'); if (f.size > max) return toast(`Файл ${bytes(f.size)}, а предел здесь ${bytes(max)}`); if (core.wait(p)) return toast('Следующее сообщение через ' + left(core.wait(p)));
  toast('Готовим документ…'); try { await core.send(p, '', { file: { name: f.name, mime: f.type, b64: C.b64(new Uint8Array(await f.arrayBuffer())) }, re: takeReply() }); } catch (e) { toast(e.message || 'Не удалось открыть файл'); }
}
function attach(pic) {
  const p = cur, doc = h('input', { type: 'file', hidden: true, onchange: () => { const f = doc.files[0]; d.close(); if (f) sendDoc(p, f); } });
  const row = (i, t, n, f) => h('li', {}, h('button', { type: 'button', onclick: f }, icon(i), h('span', { class: 'g' }, h('b', {}, t), h('small', {}, n))));
  const d = modal('Прикрепить', h('ul', { class: 'pick att' }, row('pic', 'Фото', 'Уменьшим и уберём данные камеры', () => { d.close(); pic.click(); }), row('file', 'Документ', `Уйдёт как есть, до ${bytes(core.fileLimit(p))}`, () => doc.click()), row('poll', 'Опрос', 'Вопрос и до 12 вариантов ответа', () => { d.close(); newPoll(p); }), W?.pay && !core.thread(p).members && row('coins', 'Перевести NYM', 'Подтвердите перевод на следующем экране', () => { d.close(); payTo(p); }), W?.pay && nymAddr(W.address()) && row('ask', 'Запросить NYM', 'Отправить просьбу со своим адресом NYM', () => { d.close(); payAsk(p); })), doc);
}
/* ---------- переводы NYM ---------- */
const SEEN = 'Собеседник увидит ваш адрес NYM. По адресу в открытом блокчейне видны баланс и все переводы.', short = a => a.slice(0, 9) + '…' + a.slice(-6);
const sumBox = v => { const i = h('input', { inputmode: 'decimal', autocomplete: 'off', maxlength: '16', placeholder: '0' }); i.value = v || ''; return i; };
// true: сообщить группе о переводе, false: не сообщать, null: передумал
const tellGroup = () => new Promise(r => { let v = null; const pick = x => () => { v = x; d.close(); }, d = modal('Перевод из группы', h('p', {}, 'Сообщение о переводе увидит вся группа. По номеру операции в открытом блокчейне виден ваш адрес NYM, а по нему баланс и все переводы.'), btn('Перевести и сообщить группе', pick(true), 'main'), btn('Перевести, но не сообщать', pick(false), 'ghost')); d.addEventListener('close', () => r(v)); });
async function toWallet(p, pay, r, from = p) {
  const k = core.thread(p); let quiet = false; if (k.members) { const v = await tellGroup(); if (v === null) return; quiet = !v; }
  const id = await core.payStart(p, pay, r, quiet), name = core.payee(from).replace('имя не подтверждено', T('имя не подтверждено')) + (k.members ? ' · ' + k.name : ''); // деньги уйдут человеку, а не группе
  W.pay(JSON.stringify({ id, to: pay.to, amount: pay.a || '', name, from: W.address(), at: Date.now() }));
}
function payTo(p) {
  const a = sumBox(), n = h('input', { maxlength: '140', autocomplete: 'off' }), err = h('p', { class: 'err', role: 'alert' }), had = core.payAddr(p);
  const get = () => { const v = amount(a.value); if (!v) err.textContent = T('Введите сумму, до шести знаков после точки.'); return v; }, ask = async () => { const v = get(); if (!v) return; try { await core.send(p, '', { pay: { k: 'ask', a: v, n: n.value } }); d.close(); toast('Попросили адрес. Когда он придёт, нажмите «Перевести»'); } catch (e) { err.textContent = T(e.message); } };
  const d = modal('Перевести NYM', field('Сумма, NYM', a), !had && field('Комментарий', n, 'Необязательно. Виден только в чате.'),
    h('p', { class: 'note' }, had ? ['Адрес, который прислал собеседник: ', h('span', { class: 'mono' }, short(had.to))] : 'Адреса собеседника пока нет. Отправим просьбу: он сам решит, давать ли адрес.'), err,
    had ? [btn('Дальше', () => { const v = get(); if (v) { d.close(); toWallet(p, { to: had.to, a: v }); } }, 'main'), btn('Попросить другой адрес', ask, 'ghost')] : btn('Попросить адрес', ask, 'main')); a.focus();
}
function payAsk(p) {
  const a = sumBox(), n = h('input', { maxlength: '140', autocomplete: 'off' }), err = h('p', { class: 'err', role: 'alert' });
  const d = modal('Запросить NYM', field('Сумма, NYM', a, 'Можно не указывать.'), field('Комментарий', n, 'Необязательно. Виден только в чате.'), h('p', { class: 'note' }, core.thread(p).members ? 'Участники увидят ваш адрес NYM. По адресу в открытом блокчейне видны баланс и все переводы.' : SEEN), err,
    btn('Отправить просьбу', async () => { const v = amount(a.value); if (a.value.trim() && !v) return err.textContent = T('Введите сумму, до шести знаков после точки.'); try { await core.send(p, '', { pay: { k: 'req', a: v, n: n.value, to: W.address() } }); d.close(); } catch (e) { err.textContent = T(e.message); } }, 'main')); a.focus();
}
function payBox(m) {
  const x = m.pay, p = cur, my = !!m.out, name = { ask: my ? 'Вы хотите перевести' : 'Хочет перевести вам', req: my ? 'Вы просите перевести' : 'Просит перевести', sent: my ? 'Вы перевели' : 'Сообщает о переводе' }[x.k], act = (t, f) => h('button', { class: 'again', type: 'button', onclick: e => { e.stopPropagation(); f(); } }, t);
  const give = async () => { if (await confirmBox('Дать адрес NYM', SEEN, 'Дать адрес', 'main')) try { await core.send(p, '', { pay: { k: 'req', a: x.a, to: W.address(), r: m.id } }); } catch (e) { toast(e.message); } };
  const maybe = x.done === 'maybe', who = !my && core.thread(p).members && m.from, again = async () => { if (await confirmBox('Перевести ещё раз?', 'Прошлый перевод по этой просьбе, возможно, уже дошёл. Сначала проверьте номер операции в блокчейне, иначе можно заплатить дважды.', 'Перевести ещё раз')) toWallet(p, x, m.id, m.from || p); };
  const ready = W?.pay && !my && (!x.done || maybe) && core.thread(p).state === 'ok';
  return h('div', { class: 'pay' }, h('small', {}, name), who && h('small', {}, h('span', { class: 'mono' }, raw(core.nameOf(who) || '?')), !core.proven(who) && [raw(' · '), 'имя не подтверждено']), x.a ? h('b', {}, x.a + ' NYM') : h('b', {}, 'NYM'), x.n && h('p', {}, raw(x.n)),
    x.k === 'req' && h('button', { class: 'link mono', type: 'button', title: 'Скопировать адрес', onclick: e => { e.stopPropagation(); copy(x.to); } }, short(x.to)), (x.h || x.tx) && h('button', { class: 'link mono', type: 'button', title: 'Скопировать номер операции', onclick: e => { e.stopPropagation(); copy(x.h || x.tx); } }, (x.h || x.tx).slice(0, 8) + '…' + (x.h || x.tx).slice(-6)),
    x.done && h('small', { class: maybe ? 'bad' : 'good' }, maybe ? 'Возможно, отправлено. Сеть ещё не подтвердила перевод.' : x.done === 'paid' ? 'Перевод отправлен' : x.done === 'told' ? 'Собеседник сообщает, что перевёл' : 'Адрес отправлен'), ready && x.k === 'req' && (maybe ? act('Перевести ещё раз', again) : act('Перевести', () => toWallet(p, x, m.id, m.from || p))), ready && x.k === 'ask' && nymAddr(W.address()) && act('Дать адрес', give),
    x.k === 'sent' && !my && [h('small', {}, 'Проверьте поступление в разделе «Баланс».'), W && act('Открыть баланс', () => W.open('/balance'))]);
}
// кошелёк вернул итог перевода
// вкладка «Чат» в настройках кошелька ведёт в настройки чата
// кошелёк удаляет профиль: фразу он уже проверил. Убираем запись из каталога и всё, что чат хранит на телефоне
let erasing = false;
async function erase(key) {
  erasing = true;
  show(h('main', { class: 'gate' }, mark(), h('h1', {}, 'Удаляем профиль…'), h('p', {}, 'Убираем ваше имя из каталога и переписку с этого телефона.')));
  const wait = (p, ms) => Promise.race([Promise.resolve(p).catch(() => {}), new Promise(r => setTimeout(r, ms))]);
  let listed = 0; if (key) { db.use(store_(key)); const c = core?.me.card || await wait(findMine(C.identity(key).pub).then(x => x || null), 9000); if (c === undefined) listed = RELAYS.length; /* каталог не ответил: имя могло остаться */ if (core && core.state === 'online') { for (const g of [...core.groups]) await core.remove(g.id); await wait(new Promise(r => { const t = setInterval(() => { if (!core.me.outbox.length) { clearInterval(t); r(); } }, 300); }), 6000); }
    if (c) { const id = C.identity(key), at = Math.max(Math.floor(Date.now() / 1000), c.at + 1); let left = await wait(hideCard(id, c.name, at), 9000) || RELAYS; if (left.length) left = await wait(hideCard(id, c.name, at, left), 9000) || left; listed = left.length; } }
  // в кошельке стираются все аккаунты телефона, поэтому и здесь уходят хранилища всех. Что не получилось, кошелёк покажет человеку
  await wait(core?.stop(), 3000); await wait(db.wipe(false, true), 6000); const left = await wait(db.left(), 2000) ?? 1; /* не смогли проверить: считаем, что осталось */ try { localStorage.clear(); } catch {} W.erased?.(JSON.stringify({ left, listed })); W.quit('/erased');
}
function first() { const s = W.screen?.() || ''; if (s === 'settings!erase') return erase(mine_); if (s === 'find') { closeAll(); if (!cur) return add(); addEventListener('popstate', () => setTimeout(add), { once: true }); return back(); } if (s.startsWith('settings')) { closeAll(); from_ = s.slice(9); settings(); } }
async function paid() { let x; try { x = JSON.parse(W?.paid?.() || 'null'); } catch {} if (!x || !core) return; let p, sure; for (const y of [].concat(x)) { const q = await core.payEnd(y).catch(() => null); if (q) { p = q; sure = !y.unknown; } } if (p) { go(p); toast(sure ? 'Перевод отправлен' : 'Сеть ещё не подтвердила перевод'); } }
/* ---------- опросы ---------- */
function newPoll(p) {
  const mesh = !!core.me.groups[p]?.mesh; // голоса без имён собирает один телефон, для большой группы это не годится
  const q = h('input', { maxlength: '255', autocomplete: 'off', placeholder: 'Текст вопроса' }), de = h('input', { maxlength: '500', autocomplete: 'off', placeholder: 'Необязательно' }), list = h('div', { class: 'opts' }), rest = h('small', {}), err = h('p', { class: 'err', role: 'alert' });
  const rows = [], addRow = focus => { if (rows.length >= OPTIONS) return; const t = h('input', { maxlength: '100', autocomplete: 'off', placeholder: 'Вариант ответа', 'aria-label': 'Вариант ' + (rows.length + 1), oninput: () => { if (t.value && rows.at(-1).t === t) addRow(); left_(); } }), ok = h('input', { type: 'checkbox', 'aria-label': 'Правильный вариант' }), r = { t, ok, el: h('label', { class: 'opt' }, ok, t) }; ok.hidden = !sw.r?.checked; rows.push(r); list.append(r.el); if (focus) t.focus(); left_(); };
  const left_ = () => { const n = OPTIONS - rows.filter(r => r.t.value.trim()).length; rest.textContent = T(n ? `Можно добавить ещё ${num(n, 'вариант', 'варианта', 'вариантов')}.` : 'Это максимум вариантов.'); };
  const sw = {}, set = (k, t, n, on, f) => { sw[k] = h('input', { type: 'checkbox', role: 'switch', checked: on, onchange: f }); return h('label', { class: 'sw' }, h('span', { class: 'g' }, h('b', {}, t), h('small', {}, n)), sw[k]); };
  const term = choice('Срок опроса', [[300, '5 минут'], [3600, '1 час'], [28800, '8 часов'], [86400, '1 день'], [259200, '3 дня'], [604800, 'Неделя']].map(([v, t]) => [String(v), t]), '86400'); term.hidden = true;
  const box = h('div', { class: 'sheet', style: 'padding:0' }, h('h3', {}, 'Настройки'),
    !mesh && set('n', 'Имена участников', 'Рядом с ответами видны имена проголосовавших. Если выключить, голоса увидит только ваш телефон.', true), set('m', 'Несколько ответов', 'Можно выбрать больше одного варианта.', false), set('a', 'Добавление вариантов', 'Участники могут предлагать свои варианты.', false), set('c', 'Изменение ответа', 'Участники могут изменить выбранный ответ.', true), set('s', 'Случайный порядок', 'У каждого участника варианты идут в своём порядке.', false),
    set('r', 'Правильный ответ', 'Отметьте галочками верные варианты. Менять ответ и добавлять варианты будет нельзя.', false, () => { for (const r of rows) r.ok.hidden = !sw.r.checked; for (const k of ['a', 'c']) { sw[k].disabled = sw.r.checked; if (sw.r.checked) sw[k].checked = false; } }),
    set('e', 'Ограничение срока', 'Опрос сам завершится через заданное время.', false, () => { term.hidden = !sw.e.checked; }), term);
  addRow(); addRow();
  const d = modal('Новый опрос', field('Вопрос', q), field('Описание', de), h('h3', {}, 'Варианты ответа'), list, rest, box, err, h('div', { class: 'row' }, btn('Отмена', () => d.close(), 'ghost'), btn('Создать', async () => {
    const on = rows.filter(r => r.t.value.trim()), o = on.map(r => newOption(r.t.value)); if (!q.value.trim()) return err.textContent = T('Введите вопрос.'); if (o.length < 2) return err.textContent = T('Нужно хотя бы два варианта.'); if (new Set(o.map(x => x.t.toLowerCase())).size < o.length) return err.textContent = T('Варианты повторяются.');
    const r = sw.r.checked ? o.filter((_, i) => on[i].ok.checked).map(x => x.i) : []; if (sw.r.checked && !r.length) return err.textContent = T('Отметьте правильный вариант.'); if (r.length > 1 && !sw.m.checked) return err.textContent = T('Правильных вариантов несколько: включите «Несколько ответов».');
    if (core.wait(p)) return err.textContent = T('Следующее сообщение через ' + left(core.wait(p)));
    await core.send(p, '', { poll: { q: q.value, d: de.value, o, f: Object.fromEntries(['n', 'm', 'a', 'c', 's'].map(k => [k, sw[k] ? sw[k].checked : true])), r, e: sw.e.checked ? Date.now() + Number(term.dataset.v) * 1000 : 0 } }); d.close();
  }, 'main'))); q.focus();
}
const picks = new Map(), mix = s => { let x = 7; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x; };
function pollBox(m) {
  const p = cur, P = m.poll, me = core.id.pub, end = core.pollEnd(m), closed = Date.now() >= end, mine = P.v[me]?.v || [], edit = picks.get(m.id + 'e'), done = closed || (mine.length && !edit), { c, n } = core.counts(m), sel = picks.get(m.id) || new Set(mine);
  const os = P.f.s ? [...P.o].sort((a, b) => mix(m.id + me + a.i) - mix(m.id + me + b.i)) : P.o, act = f => async () => { try { await f(); } catch (e) { toast(e.message); } };
  const late_n = Object.values(P.v).filter(x => x.l).length; // создатель был не в сети и не мог проверить, вовремя ли они отправлены
  const send = ids => act(async () => { picks.delete(m.id); picks.delete(m.id + 'e'); await core.vote(p, m, ids); draw(); });
  const names = i => Object.entries(P.v).filter(([, x]) => x.v.includes(i)).map(([q]) => core.who(q)), time = end === Infinity ? '' : closed ? '' : 'до ' + new Date(end).toLocaleString(loc(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return h('div', { class: 'poll' }, h('b', { class: 'pq' }, raw(P.q)), P.d && h('p', {}, raw(P.d)), h('small', { class: 'pk' }, [closed ? 'Опрос завершён' : P.r ? 'Викторина' : P.f.n ? 'Открытый опрос' : 'Анонимный опрос', P.f.m && 'несколько ответов', time].filter(Boolean).join(' · ')),
    os.map(o => { const k = c[o.i] || 0, pc = n ? Math.round(k / n * 100) : 0, my = mine.includes(o.i), good = P.r?.includes(o.i);
      return done ? h('button', { class: 'po res' + (my ? ' my' : '') + (P.r ? good ? ' yes' : my ? ' no' : '' : ''), type: 'button', onclick: () => { if (P.f.n) modal(raw(o.t), h('p', {}, names(o.i).length ? raw(names(o.i).join(', ')) : 'Никто не выбрал')); } }, h('span', { class: 'pr' }, h('span', {}, raw(o.t)), h('span', {}, pc + '%')), h('i', { style: `width:${pc}%` }), h('small', {}, [num(k, 'голос', 'голоса', 'голосов'), my && 'ваш ответ', good && 'верно'].filter(Boolean).join(' · '), !!(P.f.n && k) && raw(' · ' + names(o.i).slice(0, 3).join(', ')), !!P.f.n && k > 3 && raw(T(` и ещё ${k - 3}`))))
        : h('button', { class: 'po' + (sel.has(o.i) ? ' my' : ''), type: 'button', role: P.f.m ? 'checkbox' : 'radio', 'aria-checked': String(sel.has(o.i)), onclick: P.f.m ? () => { sel.has(o.i) ? sel.delete(o.i) : sel.add(o.i); picks.set(m.id, sel); draw(); } : send([o.i]) }, h('span', { class: 'dot' + (P.f.m ? ' sq' : '') }), h('span', {}, raw(o.t))); }),
    h('div', { class: 'row' }, !done && !!P.f.m && h('button', { class: 'again', type: 'button', disabled: !sel.size, onclick: send([...sel]) }, 'Голосовать'), done && !closed && !!P.f.c && h('button', { class: 'again', type: 'button', onclick: () => { picks.set(m.id + 'e', 1); draw(); } }, 'Изменить ответ'),
      !closed && !!P.f.a && P.o.length < OPTIONS && h('button', { class: 'again', type: 'button', onclick: () => { const t = h('input', { maxlength: '100', autocomplete: 'off' }), d = modal('Свой вариант', field('Вариант ответа', t), btn('Добавить', act(async () => { await core.addOption(p, m, t.value); d.close(); }), 'main')); t.focus(); } }, 'Добавить вариант')),
    h('small', { class: 'pk' }, n ? 'Проголосовали: ' + n : 'Голосов пока нет'), !P.f.n && !m.out && h('small', { class: 'pk' }, 'Участники ответов не видят, но создатель опроса может узнать, кто как ответил'), late_n > 0 && h('small', { class: 'pk' }, 'Пришли после срока: ' + late_n), !!P.lost && h('small', { class: 'pk' }, 'Ваш голос пришёл после завершения и не учтён'));
}
// область картинки: двигаем пальцем, увеличиваем щипком, колесом или ползунком
async function crop(file, round) {
  const src = await createImageBitmap(file, { imageOrientation: 'from-image' }), S = 280, c = h('canvas', { class: 'crop', width: S * 2, height: S * 2, 'aria-label': 'Двигайте и увеличивайте фото' }), x = c.getContext('2d'), min = S / Math.min(src.width, src.height); let z = 1, cx = src.width / 2, cy = src.height / 2;
  const fit = () => { const r = S / (min * z) / 2; cx = Math.min(src.width - r, Math.max(r, cx)); cy = Math.min(src.height - r, Math.max(r, cy)); return r; };
  const paint = (t, n, bg) => { const r = fit(); if (bg) { t.fillStyle = '#fff'; t.fillRect(0, 0, n, n); } t.imageSmoothingQuality = 'high'; t.drawImage(src, cx - r, cy - r, r * 2, r * 2, 0, 0, n, n); }, show_ = () => { x.clearRect(0, 0, S * 2, S * 2); paint(x, S * 2); zoom.value = String(z); };
  const zoom = h('input', { type: 'range', min: '1', max: '6', step: '0.01', 'aria-label': 'Увеличение', oninput: () => { z = Number(zoom.value); show_(); } }), pts = new Map(); let gap = 0;
  const k = () => 1 / (min * z) * S / c.clientWidth, dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  c.onpointerdown = e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) gap = dist(); };
  c.onpointermove = e => { const o = pts.get(e.pointerId); if (!o) return; pts.set(e.pointerId, [e.clientX, e.clientY]); cx -= (e.clientX - o[0]) * k() / pts.size; cy -= (e.clientY - o[1]) * k() / pts.size; if (pts.size === 2) { const g = dist(); z = Math.min(6, Math.max(1, z * g / (gap || g))); gap = g; } show_(); };
  c.onpointerup = c.onpointercancel = e => pts.delete(e.pointerId); c.onwheel = e => { e.preventDefault(); z = Math.min(6, Math.max(1, z * (e.deltaY < 0 ? 1.1 : 1 / 1.1))); show_(); };
  return new Promise((ok, no) => {
    let out = null; const d = modal('Область картинки', h('div', { class: 'hole' + (round ? ' round' : '') }, c, h('i')), h('div', { class: 'zoom' }, icon('minus'), zoom, icon('plus')), h('div', { class: 'row' }, btn('Отмена', () => d.close(), 'ghost'), btn('Готово', async () => {
      const t = h('canvas'); t.width = t.height = 160; paint(t.getContext('2d'), 160, 1);
      for (const q of [.85, .7, .5, .3, .15]) { let b = await new Promise(r => t.toBlob(r, 'image/webp', q)); if (b?.type !== 'image/webp') b = await new Promise(r => t.toBlob(r, 'image/jpeg', q)); if (b.size <= FACE_MAX) { out = C.b64(new Uint8Array(await b.arrayBuffer())); break; } } d.close();
    }, 'main'))); d.addEventListener('close', () => ok(out)); show_();
  });
}
// уменьшаем и сохраняем заново: так фото быстрее идёт через Nym и теряет геометку и данные камеры
async function photo(p, file) {
  toast('Готовим фото…');
  try {
    const src = await createImageBitmap(file, { imageOrientation: 'from-image' }), max = core.me.groups[p] ? IMG_MAX_GROUP : IMG_MAX; let blob, w, ht;
    out: for (const side of [1280, 960, 720, 480]) for (const q of [.8, .65, .5]) {
      const k = Math.min(1, side / Math.max(src.width, src.height)); w = Math.max(1, Math.round(src.width * k)); ht = Math.max(1, Math.round(src.height * k));
      const c = h('canvas'); c.width = w; c.height = ht; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, ht); x.drawImage(src, 0, 0, w, ht);
      blob = await new Promise(r => c.toBlob(r, 'image/webp', q)); if (blob && !['image/webp', 'image/jpeg'].includes(blob.type)) blob = await new Promise(r => c.toBlob(r, 'image/jpeg', q)); if (blob?.size <= max) break out;
    }
    if (!blob || blob.size > max) throw 0;
    if (core.thread(p)?.state === 'ok') await core.send(p, '', { img: { b64: C.b64(new Uint8Array(await blob.arrayBuffer())), w, h: ht }, re: takeReply() });
  } catch (e) { toast(core.packed() ? e.message : 'Не удалось открыть это фото'); }
}
// оборот останавливаем на целом шаге: решётка симметрична, поэтому рывка не видно
function spin(on) { for (const g of ui.shell.querySelectorAll('.logo g')) { g.stop = !on; if (on && !g.classList.contains('spin')) { g.classList.add('spin'); g.onanimationiteration = () => { if (g.stop) g.classList.remove('spin'); }; } } }
let folder = 'all'; try { folder = localStorage.getItem('folder') || 'all'; } catch {}
const mainDraw = () => draw();
let reply = null; const takeReply = () => { const r = reply?.p === cur ? reply : null; reply = null; draw(); return r ? { i: r.i, w: r.w, x: r.x } : undefined; };
function jump(id) { const i = core.chats[cur].findIndex(m => m.id === id); if (i >= 0 && core.chats[cur].length - i > ui.size) { ui.size = core.chats[cur].length - i + 20; drawChat(); } const e = [...ui.log.children].find(e => e.dataset.id === id); if (!e) return toast('Это сообщение удалено или ещё не пришло'); e.scrollIntoView({ block: 'center', behavior: 'smooth' }); e.classList.add('flash'); setTimeout(() => e.classList.remove('flash'), 1500); }
// плашка ноды одна: на телефоне в открытом чате она переезжает под его шапку
const phone = matchMedia('(max-width:760px)'); phone.addEventListener('change', () => draw());
function placeBar() { const h_ = (cur && phone.matches ? ui.chat : ui.side).querySelector('header'); if (h_ && h_.nextSibling !== ui.bar) h_.after(ui.bar); }
// пробный период: каждые 30 секунд строка сети на 10 секунд уступает место его сроку. Пока связи нет, важнее связь
let trialT, trialEnd = 0;
function remind() {
  clearInterval(trialT); trialEnd = 0; if (!W?.trial) return;
  trialT = setInterval(() => { trialEnd = +W.trial() * 1000 || 0; if (!trialEnd) return; draw(); setTimeout(() => { trialEnd = 0; draw(); }, 10000); }, 30000);
}
const trialText = () => 'Пробный период до ' + new Date(trialEnd).toLocaleString(loc(), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
// строка связи: дешёвая часть экрана, обновляем её и в фоне
function drawState() {
  if (!ui) return;
  if (core.state !== 'online') trialEnd = 0; ui.bar.classList.toggle('trial', !!trialEnd);
  ui.state.textContent = T(Math.abs(core.skew || 0) > 600000 ? 'Неверное время на телефоне. Исправьте часы: из-за них сообщения и состав групп могут не дойти.' : trialEnd ? trialText() : stateText() + (core.state === 'online' && nodeName() ? ' · ' + (lang() === 'ar' ? `\u2068${nodeName()}\u2069` : nodeName()) : ''));
  spin(core.state === 'connecting' || (core.state === 'online' && core.health !== 'ok' && core.health !== 'bad')); ui.state.dataset.s = core.state !== 'online' ? core.state : core.health === 'ok' ? 'online' : core.health === 'bad' ? 'offline' : 'connecting';
}
// ставим строки по порядку и трогаем только то, что изменилось: браузеру не приходится заново считать весь экран
function place(box, els) { const keep = new Set(els); for (const e of [...box.childNodes]) if (!keep.has(e)) e.remove(); let at = box.firstChild; for (const e of els) if (e === at) at = at.nextSibling; else box.insertBefore(e, at); }
const lines = new Map(); // чат -> готовая строка списка
function line(k) {
  const p = idOf(k), m = last(p), sub = k.state === 'req' ? [k.members ? 'Вас зовут в группу' : 'Хочет написать вам'] : [m ? (m.sys ? '' : m.out ? 'Вы: ' : m.from ? raw(core.label(m.from, k) + ': ') : '') : k.members ? crew(k) : k.card.name, m && prev(m)], time = m ? clock(m.ts) : '';
  const key = JSON.stringify([lang(), p === cur, title(k), core.pics[p], !!k.mesh, sub.map(x => x?.data ?? x), time, k.unread]), old = lines.get(p); if (old?.key === key) return old.e;
  const e = h('li', {}, h('button', { type: 'button', class: p === cur ? 'on' : '', onclick: () => go(p) }, avatar(p, title(k)), h('div', { class: 'mid' }, h('b', {}, raw(title(k))), h('span', {}, ...sub)), h('div', { class: 'end' }, h('time', {}, time), k.unread ? h('em', { 'aria-label': 'Непрочитанных: ' + k.unread }, String(k.unread)) : ''))); lines.set(p, { key, e }); return e;
}
function draw() {
  if (!ui || slide.wait) return; drawState(); const who = [core.me.nick, core.me.name, core.me.face, core.pics[core.id.pub]].join(); if (ui.whoKey !== who) { ui.whoKey = who; ui.me.replaceChildren(avatar(core.id.pub, ''), h('b', {}, raw(core.me.nick || core.me.name))); }
  const ks = [...core.contacts, ...core.groups].filter(k => k.state !== 'blocked').sort((a, b) => Math.max(last(idOf(b))?.ts || 0, b.added) - Math.max(last(idOf(a))?.ts || 0, a.added));
  const sum = l => l.reduce((n, k) => n + (k.unread ? 1 : 0), 0), own = ks.filter(k => !k.members), shown = folder === 'own' ? own : ks;
  ui.tabs.hidden = !ks.length; ui.tabs.replaceChildren(...[['all', 'Все чаты', ks], ['own', 'Личные', own]].map(([v, t, l]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(folder === v), onclick: () => { folder = v; try { localStorage.setItem('folder', v); } catch {} draw(); ui.list.classList.remove('turn'); void ui.list.offsetWidth; ui.list.classList.add('turn'); } }, t, sum(l) ? h('em', { 'aria-label': 'Чатов с новыми сообщениями: ' + sum(l) }, String(sum(l))) : '')));
  place(ui.list, shown.map(line));
  if (ks.length && !shown.length) ui.list.append(h('li', { class: 'empty note' }, 'Личных чатов пока нет.'));
  if (!ks.length) ui.list.append(h('li', { class: 'empty' }, h('h2', {}, 'Пока никого'), h('p', {}, 'Найдите друга по имени или передайте ему своё:'), h('button', { class: 'name link', type: 'button', onclick: () => copy(core.me.name) }, core.me.name), btn('Найти или добавить', add, 'main')));
  ui.shell.classList.toggle('open', !!cur); drawChat(); placeBar();
}

function go(p) { if (cur !== p) { reply = null; const first = !cur; if (first) history.pushState({ chat: 1 }, ''); cur = p; core.open = p; ui.chat.dataset.p = ''; const show = () => { core.read(p); draw(); }; first ? slide('in', show) : show(); } }
addEventListener('popstate', () => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); if (cur) { cur = null; core.open = null; slide('out', draw); } });
const back = () => history.back();
window.__back = () => { const d = [...document.querySelectorAll('dialog[open]')].at(-1); if (d) d.close(); else if (cur) back(); else return false; return true; }; // кнопка «Назад» телефона
const drawn = new WeakMap(); // сообщение -> его готовая разметка
const FIRST = 80; // столько последних сообщений рисуем сразу
// панель ввода висит над перепиской: переписка знает её высоту и остаётся у последнего сообщения
const feet = new ResizeObserver(() => { const l = ui?.log, f = ui?.foot?.offsetHeight; if (!l || !f) return; const low = l.scrollHeight - l.scrollTop - l.clientHeight < 80; ui.chat.style.setProperty('--foot', f + 'px'); if (low) l.scrollTop = 1e9; });
// то, что в группе требует решения или внимания человека. Показываем одно, самое важное
function warnGroup(k) {
  const e = ui.warn; if (!e) return; const w = k.members && k.mesh && k.state === 'ok' && core.web(k.id), own = k.owner === core.id.pub, late = w ? core.behind(k) : [], claims = own && w ? core.claims(k).length : 0;
  const t = !k.members || k.state !== 'ok' ? '' : k.ask ? 'crew' + Object.keys(k.ask.by || {}).length : claims ? 'claims' + claims : w && !own && late.includes(k.owner) ? 'old' : w && !own && !w.sure ? 'sure' : own && late.length ? 'late' + late.length : '';
  const key = k.id + t + lang(); if (e.dataset.k === key) return; e.dataset.k = key; e.hidden = !t; if (!t) return e.replaceChildren();
  e.replaceChildren(...(t.startsWith('crew') ? [h('p', {}, 'Группа восстановлена из копии, её состав мог измениться. До вашего решения сообщения уходят, но состав не меняется.'), btn('Сверить состав', () => crewCheck(k), 'main')]
    : t.startsWith('claims') ? [h('p', {}, 'Снятый администратор принимал людей. Решите, оставить ли их в группе.'), btn('Посмотреть', () => aboutGroup(k), 'main')]
    : t === 'old' ? [h('p', {}, 'У создателя группы старая версия Rhenym. Пока он не обновится, состав и настройки группы меняться не будут.')]
    : t === 'sure' ? [h('p', {}, 'Создатель группы ещё не ответил вам. Пока он не подтвердил, что вы в группе, не доверяйте ей важного: позвать сюда мог бывший администратор.')]
    : [h('p', {}, 'Не все в группе обновили Rhenym. Они не получают новых сообщений, пока не обновятся.'), btn('Кто не обновился', () => aboutGroup(k), 'ghost')]));
}
function crewCheck(g) {
  const d = modal('Состав группы'), box = h('div', { class: 'sheet', style: 'padding:0' }); d.append(box);
  const names = l => raw(l.map(x => typeof x === 'string' ? core.who(x) : C.nickOf(x) || x.name).join(', ')), act = take => async e => busy(e.currentTarget, 'Минуту…', async () => { try { await core.settleCrew(g, take); d.close(); toast('Сохранено'); } catch (x) { toast(x.message); } });
  let n = -1; const show_ = () => { if (!d.isConnected) return clearInterval(t); const x = core.crewDiff(g), k = x ? x.n : 0; if (k === n) return; n = k;
    box.replaceChildren(...[!x ? h('p', {}, 'Ждём ответа участников. Ответить могут те, кто в сети и обновил Rhenym.') : h('p', {}, h('span', {}, 'Самый свежий состав прислал участник: '), names([x.from])),
      x && !x.add.length && !x.del.length && h('p', { class: 'note' }, 'Он совпадает с копией.'), x?.add.length > 0 && h('p', {}, h('span', {}, 'Нет в копии: '), names(x.add)), x?.del.length > 0 && h('p', {}, h('span', {}, 'Уже не в группе: '), names(x.del)),
      h('p', { class: 'note' }, 'Это слова участника, а не доказательство. Если сомневаетесь, сравните с другими и удалите лишних вручную.'), x && btn('Взять состав участника', act(true), 'main'), btn('Оставить состав из копии', act(false), 'ghost')].filter(Boolean)); };
  const t = setInterval(show_, 1000); show_();
}
function drawChat() {
  const k = cur && core.thread(cur);
  if (!k) { dropRec(); ui.chat.dataset.p = ''; ui.chat.replaceChildren(h('div', { class: 'blank' }, h('p', {}, 'Выберите чат'))); return; }
  if (ui.chat.dataset.p !== cur + k.state) {
    dropRec();
    ui.chat.dataset.p = cur + k.state;
    ui.log = h('div', { class: 'log', role: 'log', tabindex: '0' }); ui.who = h('button', { class: 'who', type: 'button', onclick: () => about(cur) });
    const ta = h('textarea', { rows: '1', placeholder: 'Сообщение', 'aria-label': 'Сообщение', maxlength: String(MAX), oninput: () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 140) + 'px'; pace(); }, onkeydown: e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); send(); } } });
    const send = () => { const t = ta.value.trim(); if (!t) return; if (core.wait(cur)) return toast('Следующее сообщение через ' + left(core.wait(cur))); ta.value = ''; ta.style.height = 'auto'; core.send(cur, t, { re: takeReply() }).catch(e => { toast(e.message); if (!ta.value) { ta.value = t; ta.oninput(); } }); ta.focus(); pace(); };
    const pic = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => { const f = pic.files[0]; pic.value = ''; if (f && core.wait(cur)) return toast('Следующее сообщение через ' + left(core.wait(cur))); if (f) photo(cur, f); } });
    const foot = k.state === 'ok' ? h('form', { class: 'write', onsubmit: e => { e.preventDefault(); send(); } }, pic, h('button', { class: 'clip', type: 'button', 'aria-label': 'Прикрепить', title: 'Прикрепить', onclick: () => attach(pic) }, icon('clip')), h('div', { class: 'box' }, ta, h('button', { class: 'clip', type: 'button', 'aria-label': 'Стикеры', title: 'Стикеры', onclick: stickers }, icon('smile'))), goBtn())
      : k.state === 'closed' ? h('div', { class: 'ask' }, h('p', {}, k.orphan ? 'Создатель группы не подтвердил, что вас приняли. Переписка осталась на устройстве.' : 'Вы больше не участник этой группы. Переписка осталась на устройстве.'), !!k.orphan && btn('Попроситься снова', async () => { await core.askAgain(k); toast('Просьба отправлена'); drawChat(); }, 'main'))
      : k.members ? h('div', { class: 'ask' }, h('p', {}, whoEl(k.by || k.owner), raw(' '), 'зовёт вас в группу. Участники увидят ваше имя и подпись.'), h('div', { class: 'row' }, btn('Отказаться', async () => { await core.remove(cur); back(); }, 'danger'), btn('Вступить', () => core.accept(cur), 'main')))
      : h('div', { class: 'ask' }, h('p', {}, 'Этот человек нашёл вас по имени. Пока вы не примете чат, он не узнает, что сообщение дошло.'), h('div', { class: 'row' }, btn('Заблокировать', async () => { await core.block(cur); back(); }, 'danger'), btn('Принять', () => core.accept(cur), 'main')));
    ui.chat.replaceChildren(h('header', {}, h('span', { class: 'only-m' }, ib('back', 'Назад', back)), ui.who, ib('more', 'О контакте', () => about(cur))), ui.log, ui.foot = h('div', { class: 'foot' }, ui.lone = k.mesh ? lonely(k) : null, ui.warn = h('div', { class: 'ask lone', hidden: true }), ui.reply = h('div', { class: 'reply', hidden: true }), foot)); feet.disconnect(); feet.observe(ui.foot); ui.n = -1; ui.size = FIRST;
    // старые сообщения добавляем, когда до них долистали
    const log = ui.log; log.addEventListener('scroll', () => { if (log !== ui.log || log.scrollTop > 500 || ui.size >= core.chats[cur].length || ui.n < 0) return; const from = log.scrollHeight - log.scrollTop; ui.size += 150; drawChat(); log.scrollTop = log.scrollHeight - from; }, { passive: true });
  }
  if (!away() && !root.hidden) core.read(cur); pace();
  if (ui.lone) ui.lone.hidden = !core.meshAlone(k); warnGroup(k);
  const r = reply?.p === cur && k.state === 'ok' ? reply : null; ui.reply.hidden = !r; if (r) ui.reply.replaceChildren(h('span', {}, h('b', {}, 'Ответ: ', whoEl(r.w)), h('small', {}, said(r.x))), ib('close', 'Отменить ответ', () => { reply = null; draw(); }));
  ui.who.replaceChildren(avatar(cur, title(k)), h('span', {}, h('b', {}, raw(title(k))), h('small', {}, k.members ? crew(k) : k.card.name)));
  const ms = core.chats[cur], low = ui.log.scrollHeight - ui.log.scrollTop - ui.log.clientHeight < 80; let day = '';
  const born = ui.n >= 0 && ms.length > ui.n ? new Set(ms.slice(ui.n)) : null; // эти только что пришли
  const ctx = [cur, lang(), k.state, k.owner, k.members?.length].join(), days = ui.days ||= new Map();
  const rows = ms.length ? ms.slice(-ui.size).flatMap(m => { const d = new Date(m.ts).toLocaleDateString(loc(), { day: 'numeric', month: 'long' }), a = []; if (d !== day) { const id = ctx + d + m.id; if (!days.has(id)) days.set(id, h('p', { class: 'day' }, d)); a.push(days.get(id)); } day = d;
    // готовые сообщения не собираем заново: меняются только те, что ещё в пути, опросы и переводы
    const still = !m.poll && !m.pay && (!m.out || m.st === 2) && (!m.file || !!m.file.ok), key = still && ctx + core.label(m.from, k) + core.who(m.re?.w) + JSON.stringify(m), old = still && drawn.get(m); if (old && old.key === key) return [...a, old.e];
    const e = m.sys ? h('p', { class: 'day' }, m.body) : h('div', { class: 'm' + (m.out ? ' out' : '') + (m.poll || m.pay ? ' wide' : '') + (m.sk ? ' st' : '') + (born?.has(m) ? ' new' : ''), 'data-id': m.id, tabindex: '0', onclick: e => { if (!e.target.closest('button') && !String(getSelection())) menu(m); }, oncontextmenu: e => { if (String(getSelection())) return; e.preventDefault(); menu(m); }, onkeydown: e => { if (e.key === 'Enter' && e.target === e.currentTarget) menu(m); } }, m.from && h('span', { class: 'from', style: `color:hsl(${hue(m.from)} 65% var(--fl))` }, raw(core.label(m.from, k))), m.fw && h('small', { class: 'fw' }, 'Переслано'), m.re && h('button', { class: 're', type: 'button', onclick: () => jump(m.re.i) }, h('b', {}, whoEl(m.re.w), m.re.u && h('small', {}, ' · ', 'цитата не подтверждена')), h('span', {}, m.re.d ? 'Сообщение удалено' : said(m.re.x))), m.sk ? stickerBox(m) : m.img && picture(m), m.file && (m.file.v ? voiceBox(m) : fileBox(m)), m.poll && pollBox(m), m.pay && payBox(m), m.body && h('p', {}, raw(m.body)), h('small', {}, new Date(m.ts).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' }), m.rt && !m.out && [raw(' · '), 'получено ' + new Date(m.rt).toLocaleString(loc(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })], m.out && tick(m)), m.sm?.df && h('small', { class: 'asks bad' }, `Это сообщение отличается у участника: ${m.sm.df.map(q => core.who(q)).join(', ')}`), m.sm?.lone && h('small', { class: 'asks bad' }, 'У других участников этого сообщения пока нет. Возможно, его отправили только вам.'), rxRow(m), again(m)); if (still) drawn.set(m, { key, e }); return [...a, e]; }) : [h('p', { class: 'day' }, 'Сообщений пока нет')];
  if (ui.n >= 0 && ms.length > ui.n) ui.size += ms.length - ui.n; if (low && ui.size > 400) ui.size = FIRST; place(ui.log, rows);
  if (low || ui.n < 0 || (ms.length !== ui.n && ms.at(-1)?.out)) ui.log.scrollTop = 1e9; ui.n = ms.length;
}
async function findPeople(t) {
  if (t.replace(/\s/g, '').length > 60) try { return [await C.readCode(t)]; } catch { throw Error('Код повреждён. Скопируйте его целиком.'); }
  const n = C.cleanName(t); if (!C.NAME_RE.test(n)) throw Error('Имя выглядит так: dirir-jadug-50');
  const l = await findAll(n).catch(() => []), r = l.length ? l : await findName(n); // сначала общий список: так каталог не узнаёт, кого мы ищем
  if (!r.length) throw Error('Никого не нашли. Проверьте имя или попросите код контакта.'); return r;
}
function add() {
  const inp = h('input', { autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: 'dirir-jadug-50' }), out = h('div', { 'aria-live': 'polite' }), b = h('button', { class: 'btn main' }, 'Найти');
  const pick = c => h('button', { class: 'found', type: 'button', onclick: async () => { try { const p = await core.addContact(c); d.close(); go(p); } catch (e) { toast(e.message); } } }, avatar(c.pub, C.nickOf(c) || c.name), h('span', {}, h('b', {}, raw(C.nickOf(c) || c.name)), h('small', {}, c.name)), h('strong', {}, 'Написать'));
  const run = async t => { out.replaceChildren(); await busy(b, 'Ищем…', async () => { try {
    const n = C.cleanName(t), known = C.NAME_RE.test(n) ? await findAll(n).catch(() => []) : [], gs = !known.length && C.NAME_RE.test(n) ? await findGroup(n).catch(() => []) : []; let r = []; try { r = known.length ? known : gs.length ? [] : await findPeople(t); } catch (e) { if (!gs.length) throw e; }
    out.append(...gs.map(g => foundGroup(g, () => d.close())));
    if (r.length > 1) out.append(h('p', { class: 'note warn' }, 'Имя совпало у нескольких людей. Попросите код контакта.')); out.append(...r.map(pick));
  } catch (e) { out.replaceChildren(h('p', { class: 'err' }, e.message)); } }); };
  const d = modal('Новый чат', h('form', { onsubmit: e => { e.preventDefault(); run(inp.value); } }, field('Имя человека или группы, код контакта', inp), h('div', { class: 'row' }, btn('Сканировать QR', () => scan(t => { inp.value = t; run(t); }), 'ghost'), b)), h('p', { class: 'note' }, 'Имя ищем сначала в общем списке каталога. Если его там нет, спросим напрямую: каталог увидит ваш IP и это имя.'), out, h('hr'), h('p', {}, 'Ваше имя'), h('button', { class: 'name link', type: 'button', onclick: () => copy(core.me.name) }, core.me.name), qrBtn());
  inp.focus();
}
// чужой код из камеры или буфера; короткое имя тоже подойдёт
async function openCode(t) {
  t = t.trim(); let c; if (t.replace(/\s/g, '').length > 60) { try { c = await C.readCode(t); } catch { throw Error('Код повреждён. Скопируйте его целиком.'); } }
  else { const n = C.cleanName(t); if (!C.NAME_RE.test(n)) throw Error('Это не похоже на код Rhenym. Скопируйте его целиком.'); const k = await findAll(n).catch(() => []), l = k.length ? k : await findName(n); if (!l.length) throw Error('Никого не нашли. Попросите код контакта.'); if (l.length > 1) throw Error('Имя совпало у нескольких людей. Попросите код контакта.'); c = l[0]; }
  const p = await core.addContact(c); if (shut) return toast('Контакт добавлен'); closeAll(); go(p);
}
function mine() {
  const inp = h('input', { autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: 'rhenym:…', 'aria-label': 'Чужой код' }), err = h('p', { class: 'err', role: 'alert' }), ok = h('button', { class: 'btn' }, 'Добавить');
  const paste = h('form', { class: 'paste', onsubmit: async e => { e.preventDefault(); err.textContent = ''; if (!inp.value.trim()) return inp.focus(); await busy(ok, 'Ищем…', async () => { try { await openCode(inp.value); } catch (e) { err.textContent = T(e.message); } }); } }, h('b', {}, 'Вставьте чужой код'), h('div', {}, inp, ok), err);
  const code = core.me.card && C.cardCode(core.me.card);
  const d = modal('QR-код', h('div', { class: 'meface' }, avatar(core.id.pub, ''), h('div', {}, core.me.nick && h('b', {}, raw(core.me.nick)), nameBtn(core.me.name))), code ? qr(code) : h('p', { class: 'note' }, 'Ваш код появится после первого подключения к Nym.'),
    btn('Сканировать чужой QR', () => scan(t => openCode(t).catch(e => toast(e.message))), 'main'), paste,
    code && btn('Скопировать мой код', () => copy(code), 'ghost'), h('p', { class: 'note' }, 'Код работает, даже если поиск по имени выключен.'));
}
// имя копируется нажатием
const nameBtn = n => h('button', { class: 'name link', type: 'button', title: 'Скопировать имя', 'aria-label': n, onclick: () => copy(n) }, n);
function qr(code) {
  const g = qrcode(0, 'L'); g.addData(code); g.make();
  const n = g.getModuleCount(), s = 5, c = h('canvas', { class: 'qr', role: 'img', 'aria-label': 'QR-код контакта' }); c.width = c.height = (n + 8) * s; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000';
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (g.isDark(i, j)) x.fillRect((j + 4) * s, (i + 4) * s, s, s);
  return c;
}
async function scan(cb) {
  let st; try { st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); } catch { return toast('Нет доступа к камере'); }
  const v = h('video', { playsInline: true, muted: true, class: 'cam' }); v.srcObject = st; let live = true; const d = modal('Наведите на QR', v); d.addEventListener('close', () => { live = false; st.getTracks().forEach(t => t.stop()); }); v.play();
  const c = h('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  const f = () => { if (!live) return; if (v.videoWidth) { const k = Math.min(1, 900 / v.videoWidth); c.width = v.videoWidth * k; c.height = v.videoHeight * k; x.drawImage(v, 0, 0, c.width, c.height); const r = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height); if (r?.data.startsWith('rhenym:')) { d.close(); return cb(r.data); } } setTimeout(f, 150); }; f();
}
function about(p) {
  const k = core.thread(p); if (k.members) return aboutGroup(k);
  const code = C.cardCode(k.card), d = modal(raw(title(k)), h('div', { class: 'meface' }, avatar(p, ''), nameBtn(k.card.name)), h('div', { class: 'qrbox' }, qr(code)), btn('Скопировать код контакта', () => copy(code), 'ghost'), h('p', {}, 'Код безопасности'), h('p', { class: 'mono big' }, C.safety(core.id.pub, p)), h('p', { class: 'note' }, 'Сравните его с кодом у собеседника при встрече или по звонку. Если совпал, вас никто не подменил.'),
    h('div', { class: 'row' }, btn('Удалить чат', async () => { if (await confirmBox('Удалить чат', 'Переписка исчезнет только на этом устройстве.', 'Удалить')) { d.close(); await core.remove(p); if (cur === p) back(); } }, 'ghost'), btn('Заблокировать', async () => { if (await confirmBox('Заблокировать', 'Сообщения от этого человека больше не придут, переписка удалится.', 'Заблокировать')) { d.close(); await core.block(p); if (cur === p) back(); } }, 'danger')));
}
function people_(sel, ks = core.contacts.filter(k => k.state === 'ok')) { // список контактов с галочками
  return h('ul', { class: 'pick' }, ks.map(k => h('li', {}, h('label', {}, avatar(k.card.pub, title(k)), h('span', { class: 'g' }, h('b', {}, raw(title(k))), h('small', {}, k.card.name)), h('input', { type: 'checkbox', checked: sel.has(k.card.pub), onchange: e => e.target.checked ? sel.add(k.card.pub) : sel.delete(k.card.pub) })))));
}
const OPENG = 'Открытую группу любой найдёт по этому имени и вступит в неё. Ваше имя и адрес Nym при этом видны в каталоге. Закрытую найти нельзя: туда попадают только по приглашению.';
function newGroup() {
  const pals = core.contacts.some(k => k.state === 'ok'), sel = new Set(), n = h('input', { maxlength: '40', autocomplete: 'off', placeholder: 'Например, Поход' }), err = h('p', { class: 'err', role: 'alert' });
  const nm = h('output', { class: 'name' }, '…'), open = h('input', { type: 'checkbox' }); let x; const roll = async () => { x = await C.newGroupKey(core.id.pub); nm.textContent = x.gname; };
  const d = modal('Новая группа', field('Название', n), h('div', { class: 'field' }, h('span', {}, 'Имя для поиска'), nm, h('div', { class: 'row' }, btn('Другое имя', e => busy(e.currentTarget, '…', roll), 'ghost'))), h('label', { class: 'check' }, open, h('span', {}, 'Открытая группа', h('small', {}, OPENG))),
    h('p', {}, 'Кого пригласить'), pals ? people_(sel) : h('p', { class: 'note' }, 'Контактов пока нет. Людей можно добавить по имени после создания группы.'), h('p', { class: 'note' }, `До ${MAX_GROUP} человек вместе с вами. Участники увидят имена и подписи друг друга.`), err,
    btn('Создать группу', async e => { if (!n.value.trim()) return err.textContent = T('Введите название.'); await busy(e.currentTarget, 'Создаём…', async () => { try { if (!x) await roll(); const g = await core.createGroup(n.value.trim(), [...sel], { ...x, open: open.checked }); d.close(); go(g); } catch (e) { err.textContent = T(e.message); } }); }, 'main'),
    h('hr'), h('h3', {}, 'Если группа вырастет'), h('p', { class: 'note' }, 'Больше 50 человек: группа сама перейдёт на сетку. Телефоны участников будут передавать сообщения друг другу, и в группе поместится до 1000 человек.'), h('div', {}, btn('Подробно', aboutMesh, 'ghost small')));
  roll();
}
// что такое сетка и как группа на неё переходит. Рисунки повторяют текст, поэтому чтение с экрана их пропускает
const pic = body => { const d = h('div', { class: 'pic', 'aria-hidden': 'true' }); d.innerHTML = `<svg viewBox="0 0 320 124" direction="ltr">${body}</svg>`; return d; };
function aboutMesh() {
  const dot = (x, y, c = 'f', r = 7) => `<circle class="${c}" cx="${x}" cy="${y}" r="${r}"/>`, line = (a, b, c = 'l') => `<path class="${c}" d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}"/>`, hex = (x, y, r, c = 'g') => `<path class="${c}" d="M${x} ${y - r}l${r * .87} ${r / 2}v${r}l${-r * .87} ${r / 2}l${-r * .87} ${-r / 2}v${-r}z"/>`;
  const phone = (x, y, c = 'g') => `<rect class="${c}" x="${x - 17}" y="${y - 30}" width="34" height="60" rx="7"/><path class="l" d="M${x - 5} ${y - 24}h10"/>`, arrow = (x, y) => `<path class="a" d="M${x} ${y}h34m-9-8l9 8-9 8"/>`, man = (x, y, c = 'f') => `<circle class="${c}" cx="${x}" cy="${y - 9}" r="6"/><path class="${c}" d="M${x - 11} ${y + 11}a11 11 0 0 1 22 0z"/>`, ok = (x, y) => `<circle class="p" cx="${x}" cy="${y}" r="9"/><path class="k" d="M${x - 4} ${y}l3 3.500 5.500-6.500"/>`;
  const ring = Array.from({ length: 10 }, (_, i) => [76 + 50 * Math.cos(i * Math.PI / 5), 62 + 50 * Math.sin(i * Math.PI / 5)]), net = [[196, 62], [226, 26], [230, 64], [224, 102], [260, 18], [264, 50], [262, 86], [258, 112], [296, 34], [298, 74]], ties = [[1, 4], [1, 5], [2, 5], [2, 6], [3, 6], [3, 7], [5, 8], [6, 9]];
  modal('Большая группа на сетке',
    h('h3', {}, 'Зачем нужна сетка'), pic(ring.map(p => line([76, 62], p)).join('') + ring.map(p => dot(...p)).join('') + dot(76, 62, 'p', 9) + '<path class="t" d="M160 14v96"/>' + ties.map(([a, b]) => line(net[a], net[b])).join('') + [1, 2, 3].map(i => line(net[0], net[i], 'a')).join('') + net.slice(1).map(p => dot(...p)).join('') + dot(196, 62, 'p', 9)),
    h('p', {}, 'В обычной группе ваш телефон отправляет сообщение каждому участнику отдельно. На сетке он отправляет его нескольким соседям, а те передают дальше. Телефон тратит меньше батареи и трафика на отправку, а в группе помещается до 1000 человек.'),
    h('h3', {}, 'Как группа переходит на сетку'), pic('<circle class="f" cx="78" cy="62" r="40"/><text class="n" x="78" y="71">50</text>' + arrow(143, 62) + hex(242, 62, 44) + '<text class="n hi" x="242" y="71">51</text>'),
    h('p', {}, 'Когда в группе станет больше 50 человек, она перейдёт сама, как только телефон создателя будет в сети. Круглый значок станет шестигранным, а в переписке появится сообщение о переходе.'), h('p', {}, 'Участники и переписка останутся. Обратно в обычную группу её не вернуть, даже если людей станет меньше.'),
    h('p', {}, 'Создатель может перевести группу и раньше, если участников хотя бы трое и все обновили Rhenym: нажмите на название группы и выберите «Перевести на сетку».'),
    h('h3', {}, 'Как подготовиться'), pic(phone(58, 62) + '<path class="a" d="M58 48v22m-7-7l7 7 7-7"/>' + ok(77, 34) + '<path class="t" d="M112 14v96"/>' + man(152, 50) + man(186, 50) + man(220, 50) + man(169, 90) + man(203, 90) + '<circle class="g" cx="272" cy="66" r="21"/><path class="a" d="M272 56v20M262 66h20"/>'),
    h('p', {}, 'Попросите всех обновить Rhenym: в старой версии сообщения группы на сетке не читаются.'), h('p', {}, 'Чтобы добавить людей, откройте группу, нажмите на её название вверху и выберите «Добавить участников». В открытую группу люди вступают сами, если найдут её по имени.'),
    h('h3', {}, 'Что сделать после перехода'), pic([0, 1, 2].map(i => `<rect class="g" x="24" y="${30 + i * 23}" width="62" height="18" rx="5"/><circle class="p" cx="36" cy="${39 + i * 23}" r="3"/><path class="a" d="M58 ${39 + i * 23}h17"/>`).join('') + arrow(103, 62) + phone(172, 62) + '<rect class="p" x="162" y="48" width="20" height="8" rx="4"/><rect class="s" x="162" y="61" width="14" height="8" rx="4"/><path class="t" d="M212 14v96"/>' + man(262, 72, 'g') + '<path class="p" d="M249 44l-2-18 9 7 6-11 6 11 9-7-2 18z"/>'),
    h('p', {}, 'Включите опорного участника на устройстве, которое всегда в сети и на зарядке. Обычные телефоны хранят сообщения для других 7 дней, а оно хранит их 30 дней и раздаёт тем, кто был не в сети. На этом устройстве нажмите на название группы и найдите раздел «Сетка».'), h('p', {}, 'Назначьте администраторов: они принимают новых людей, пока вас нет в сети. Для этого нажмите на участника в списке группы.'),
    h('h3', {}, 'Кто может прочитать сообщения'), pic(phone(50, 62) + phone(270, 62) + phone(160, 62) + line([72, 62], [138, 62], 'a') + line([182, 62], [248, 62], 'a') + [105, 215].map(x => `<rect class="p" x="${x - 11}" y="55" width="22" height="17" rx="4"/><path class="a" d="M${x - 6} 55v-5a6 6 0 0 1 12 0v5"/>`).join('')),
    h('p', {}, 'Только участники группы. Сообщения зашифрованы её ключом, посторонний их не прочтёт. Когда кого-то удаляют, ключ меняется, и новых сообщений этот человек уже не увидит.'));
}
// вступить в найденную группу: решает телефон создателя, поэтому ответ приходит, когда он в сети
const foundGroup = (g, done) => h('button', { class: 'found', type: 'button', onclick: async () => { try { if (await core.join(g)) { done(); return go(g.id); } done(); toast('Просьба отправлена. Группа появится, когда её создатель или администратор будет в сети.'); } catch (e) { toast(e.message); } } }, avatar(g.id, g.title), h('span', {}, h('b', {}, raw(g.title)), h('small', {}, people(g.count))), h('strong', {}, core.me.groups[g.id]?.state === 'ok' ? 'Открыть' : 'Вступить'));
const BANS = [['3600', 'На час'], ['86400', 'На день'], ['604800', 'На неделю'], ['2592000', 'На месяц'], ['0', 'Навсегда']];
function member(g, p, redo) {
  const who = core.who(p), own = g.owner === core.id.pub, adm = g.mesh && core.boss(g, p), act = f => async () => { d.close(); try { await f(); } catch (e) { toast(e.message); } redo(); };
  const d = modal(raw(who), h('p', { class: 'name' }, core.nameOf(p)), !core.proven(p) && h('p', { class: 'note warn' }, 'Имя пока не подтверждено: его сообщил тот, кто принял человека в группу.'), own && g.mesh && [h('p', { class: 'note' }, 'Администратор принимает новых участников, удаляет и блокирует. Он может делать это, когда вас нет в сети.'), btn(adm ? 'Снять права администратора' : 'Сделать администратором', act(async () => { await core.setAdmin(g, p, !adm); toast(adm ? 'Права администратора сняты' : 'Администратор назначен'); }), 'ghost'), h('hr')], h('p', {}, 'Заблокировать в группе'), h('p', { class: 'note' }, 'Человек не сможет читать и писать в группе. Когда срок закончится, он вернётся сам.'),
    h('div', { class: 'row' }, BANS.map(([s, t]) => btn(t, act(async () => { await core.ban(g.id, p, +s ? Date.now() + s * 1000 : Infinity); toast('Участник заблокирован'); }), 'ghost'))), h('hr'),
    core.me.contacts[p]?.state !== 'ok' && btn('Написать лично', act(async () => { let c = core.card(p); if (!c) c = await findListed(p).catch(() => null) || (await findPeople(core.nameOf(p))).find(x => x.pub === p); if (!c) throw Error('Этого человека нет в каталоге. Попросите у него код контакта.'); closeAll(); go(await core.addContact(c)); }), 'ghost'),
    btn('Удалить из группы', act(async () => { await core.setGroup(g.id, g.name, g.members.filter(q => q !== p)); toast('Участник удалён'); }), 'danger'));
}
function invite(g, redo) {
  const inp = h('input', { autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: 'dirir-jadug-50' }), out = h('div', { 'aria-live': 'polite' }), b = h('button', { class: 'btn main' }, 'Найти'), sel = new Set(), rest = core.contacts.filter(k => k.state === 'ok' && !g.members.includes(k.card.pub));
  const put = async (...cs) => { try { for (const c of cs) await core.invite(g.id, c); d.close(); toast('Приглашение отправлено'); redo(); } catch (e) { toast(e.message); } };
  const run = async t => { out.replaceChildren(); await busy(b, 'Ищем…', async () => { try { out.replaceChildren(...(await findPeople(t)).map(c => h('button', { class: 'found', type: 'button', onclick: () => put(c) }, avatar(c.pub, C.nickOf(c) || c.name), h('span', {}, h('b', {}, raw(C.nickOf(c) || c.name)), h('small', {}, c.name)), h('strong', {}, 'Пригласить')))); } catch (e) { out.replaceChildren(h('p', { class: 'err' }, e.message)); } }); };
  const d = modal('Добавить участников', h('form', { onsubmit: e => { e.preventDefault(); run(inp.value); } }, field('Имя или код контакта', inp, 'Человеку придёт приглашение, даже если вы не знакомы. Ему нужна свежая версия приложения.'), h('div', { class: 'row' }, btn('Сканировать QR', () => scan(t => { inp.value = t; run(t); }), 'ghost'), b)), out,
    !!rest.length && [h('hr'), h('p', {}, 'Из контактов'), people_(sel, rest), btn('Пригласить выбранных', () => sel.size ? put(...[...sel].map(p => core.card(p))) : toast('Выберите хотя бы одного человека.'), 'main')]);
}
// перевод обычной группы на сетку: видит только создатель, кнопка ждёт, пока обновятся все
function meshPart(g, done) {
  const why = h('p', { class: 'note', 'aria-live': 'polite' }), tip = h('p', { class: 'note' }, 'Добавьте в группу сервер или телефон, который всегда в сети: тогда сообщения не потеряются, даже если остальных нет на связи.');
  const go_ = btn('Перевести на сетку', async e => { if (!await confirmBox('Перевести на сетку', 'Участники и переписка останутся. Вернуть группу обратно будет нельзя.', 'Перевести на сетку', 'main')) return; await busy(go_, 'Переводим…', async () => { try { await core.meshNow(g.id); done(); toast('Группа на сетке'); } catch (e) { toast(e.message); } }); draw_(); }, 'ghost');
  const draw_ = () => { const old = core.meshOld(g), few = g.members.length < 3, names = old.slice(0, 5).map(p => core.who(p)).join(', '); go_.disabled = few || !!old.length; tip.hidden = g.members.some(p => core.card(p)?.nick === 'Опорный сервер');
    why.textContent = few ? T('Для сетки нужно хотя бы 3 участника.') : !old.length ? T('Все участники обновились, группу можно переводить.') : old.length > 5 ? T(`Ждём новую версию Rhenym у участников: ${names} и ещё ${old.length - 5}. Попросите их обновиться и открыть приложение.`) : T(`Ждём новую версию Rhenym у участников: ${names}. Попросите их обновиться и открыть приложение.`); };
  draw_(); const t = setInterval(() => go_.isConnected ? g.mesh ? (clearInterval(t), done()) : go_.textContent === T('Перевести на сетку') && draw_() : clearInterval(t), 1500);
  return [h('h3', {}, 'Сетка'), h('p', { class: 'note' }, 'Телефоны участников будут передавать сообщения друг другу и хранить пропущенное. Когда в группе станет больше 50 человек, она перейдёт на сетку сама.'), why, tip, go_, h('div', {}, btn('Подробно', aboutMesh, 'ghost small')), h('hr')];
}
async function aboutGroup(g) {
  const own = g.owner === core.id.pub && g.state === 'ok', boss = g.state === 'ok' && core.boss(g); if (own) await core.nameGroup(g);
  const n = h('input', { maxlength: '40', autocomplete: 'off' }), err = h('p', { class: 'err' }), open = h('input', { type: 'checkbox', checked: !!g.open }); n.value = g.name;
  const can = p => boss && p !== core.id.pub && p !== g.owner && (own || !core.boss(g, p)), role = p => p === g.owner ? 'Создатель группы' : g.mesh && core.boss(g, p) ? 'Администратор' : core.nameOf(p);
  const row = p => h('li', {}, h(can(p) ? 'button' : 'label', can(p) ? { type: 'button', onclick: () => member(g, p, list) } : {}, avatar(p, core.who(p)), h('span', { class: 'g' }, h('b', {}, whoEl(p)), h('small', {}, role(p))), can(p) && icon('down')));
  // длинный список целиком не рисуем: первые полсотни и поиск
  const seek = h('input', { type: 'search', autocomplete: 'off', placeholder: 'Найти участника', 'aria-label': 'Найти участника', oninput: () => list() }), rows = () => { const q = seek.value.trim().toLowerCase(), all = g.members.filter(p => !q || core.who(p).toLowerCase().includes(q) || core.nameOf(p).includes(q)), rank = p => p === g.owner ? 0 : p === core.id.pub ? 1 : g.mesh && core.boss(g, p) ? 2 : 3; if (all.length > 50) all.sort((a, b) => rank(a) - rank(b)); return [...all.slice(0, 50).map(row), all.length > 50 && h('li', {}, h('p', { class: 'note' }, `Показаны 50 из ${all.length}. Остальных найдёте поиском.`))].filter(Boolean); };
  const count = h('p', {}), ul = h('ul', { class: 'pick' }), jail = h('div', { class: 'sheet', style: 'padding:0;background:none' }), claims = h('div', { class: 'sheet', style: 'padding:0;background:none' }), behind = h('p', { class: 'note warn' });
  const list = () => { count.textContent = T(crew(g)); seek.hidden = g.members.length <= 20; ul.replaceChildren(...rows()); const bad = boss ? core.jail(g) : []; jail.hidden = !bad.length;
    jail.replaceChildren(h('p', {}, 'Заблокированные'), ...bad.map(([p, b]) => h('div', { class: 'row' }, h('span', { class: 'g' }, h('b', {}, whoEl(p)), h('small', {}, b.till ? 'До ' + new Date(b.till).toLocaleString(loc(), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : 'Навсегда')), btn('Разблокировать', async () => { await core.unban(g.id, p); list(); }, 'ghost')))); };
  const old_ = () => { const l = core.behind(g), c = own ? core.claims(g) : []; behind.hidden = !l.length; behind.textContent = l.length ? T(`Старая версия Rhenym, сообщений не получают: ${l.slice(0, 8).map(p => core.who(p)).join(', ')}${l.length > 8 ? ` +${l.length - 8}` : ''}`) : ''; claims.hidden = !c.length;
    claims.replaceChildren(h('p', {}, 'Кого принял снятый администратор'), ...c.map(x => h('div', { class: 'row' }, h('span', { class: 'g' }, h('b', {}, raw(C.hearsay({ name: x.name, nick: x.nick }) || '?'))), btn('Принять', async () => { try { await core.settleClaim(g, x.p, true); } catch (e) { toast(e.message); } old_(); list(); }, 'ghost'), btn('Отклонить', async () => { await core.settleClaim(g, x.p, false); old_(); }, 'ghost')))); }; old_();
  const pace = choice('Как часто могут писать участники', [...new Set([...PACE, g.slow || 0])].map(v => [String(v), paceText(v)]), String(g.slow || 0));
  const save = async () => { if (!n.value.trim()) return err.textContent = T('Введите название.'); try { await core.setGroup(g.id, n.value.trim(), g.members, Number(pace.dataset.v), open.checked); d.close(); toast('Сохранено'); } catch (e) { err.textContent = T(e.message); } };
  const name = g.gname && h('div', { class: 'field' }, h('span', {}, 'Имя для поиска'), h('button', { class: 'name link', type: 'button', title: 'Скопировать имя', onclick: () => copy(g.gname) }, g.gname)); list();
  const w = g.mesh && g.state === 'ok' && core.web(g.id), flip = (t, n, on, f) => h('label', { class: 'sw' }, h('span', { class: 'g' }, h('b', {}, t), h('small', {}, n)), h('input', { type: 'checkbox', role: 'switch', checked: on, onchange: e => f(e.target.checked).catch(x => toast(x.message)) }));
  const net = w && [h('h3', {}, 'Сетка'), h('p', { class: 'note' }, `Сообщения передают друг другу телефоны участников. Соседей сейчас: ${w.nb.size}. Опорных участников: ${w.anchors.length}.`), w.anchors.length > 0 && h('p', { class: 'note' }, `Опорные участники: ${w.anchors.slice(0, 12).map(q => core.who(q)).join(', ')}`),
    flip('Опорный участник', 'Включите на устройстве, которое всегда в сети и на зарядке. Оно хранит переписку за 30 дней и раздаёт её тем, кто был не в сети.', w.anchor, on => core.setAnchor(g, on)), flip('Беречь батарею и трафик', 'Телефон не будет передавать чужие сообщения. Свои уйдут как обычно.', w.thrifty, on => core.setThrifty(g, on)), h('hr')];
  const d = modal(own ? 'Настройки группы' : raw(g.name), own ? [h('div', { class: 'meface' }, facePart(g.id, () => g.name, () => g.face, b => core.setGroupFace(g.id, b), 'Убрать картинку', 'Картинку группы увидят все участники.'), h('div', { class: 'g' }, field('Название', n))),
      name, h('label', { class: 'check' }, open, h('span', {}, 'Открытая группа', h('small', {}, OPENG))), field('Как часто могут писать участники', pace, 'На вас ограничение не действует.'), err, btn('Сохранить изменения', save, 'main'), h('hr'), net || (!g.mesh && meshPart(g, () => d.close())), count, btn('Добавить участников', () => invite(g, list), 'ghost'), behind, claims, seek, ul, jail]
    : [h('div', { class: 'meface' }, avatar(g.id, g.name), h('div', { class: 'g' }, count, g.slow ? h('small', {}, 'Писать можно ' + paceText(g.slow).toLowerCase()) : '')), (g.open || boss) && name, net, boss && btn('Добавить участников', () => invite(g, list), 'ghost'), behind, seek, ul, jail],
    btn(own ? 'Распустить группу' : g.state === 'closed' ? 'Удалить переписку' : 'Выйти из группы', async () => { if (await confirmBox(own ? 'Распустить группу' : 'Удалить группу', own ? 'Группа закроется для всех. У вас переписка удалится, у остальных останется.' : 'Переписка удалится с этого устройства.', own ? 'Распустить' : 'Удалить')) { d.close(); const was = cur === g.id; await core.remove(g.id); if (was) back(); } }, 'danger'));
}
// картинка с карандашом: нажатие открывает галерею, а если своя картинка уже стоит, сначала выбор
function facePart(id, text, has, set, reset, note) {
  const put = async b => { await set(b); draw_(); }, pick = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async () => { const f = pick.files[0]; pick.value = ''; if (!f) return; try { const b = await crop(f, id.length !== 64); if (!b) return; await put(b); toast('Картинка сохранена'); } catch { toast('Не удалось открыть это фото'); } } });
  const box = h('button', { class: 'avb', type: 'button', 'aria-label': 'Сменить картинку', title: 'Сменить картинку', onclick: () => {
    if (!has()) return pick.click();
    const d = modal('Картинка', btn('Выбрать из галереи', () => { d.close(); pick.click(); }, 'main'), btn(reset, () => { d.close(); put(''); }, 'ghost'), h('p', { class: 'note' }, note));
  } }), draw_ = () => box.replaceChildren(avatar(id, text()), h('i', { class: 'pen' }, icon('pen'))); draw_();
  return h('div', {}, box, pick);
}

/* ---------- ноды ---------- */
const MODE = { first: 'Выбрана при первом входе', auto: 'Автоматический выбор', family: 'Семейство', node: 'Выбрана вручную и закреплена' };
// что нужно ноде, чтобы попасть в список, и команда, которая это настраивает
function ownNode() {
  const cmd = `cat > ~/rhenym-wss.sh <<'RHENYM'\n${WSS.trim().replace('L=en', 'L=' + (lang() === 'ru' ? 'ru' : 'en'))}\nRHENYM\nbash ~/rhenym-wss.sh\n`;
  modal('Своя нода в списке', h('p', {}, 'Список нод приходит из сети Nym. Rhenym показывает только те, к которым телефон может подключиться по защищённому адресу.'),
    h('h3', {}, 'Что нужно'), h('ul', { class: 'dots' }, ['Нода добавлена в сеть через бондинг и работает в режиме entry-gateway.', 'У сервера есть домен, и его запись A ведёт на IP сервера. Подойдёт и имя, которое дал хостинг.', 'Порты 80 и 9001 открыты на сервере и в панели хостинга.', 'Перед нодой стоит nginx с сертификатом для этого домена.', 'В настройках ноды указаны hostname и announce_wss_port.'].map(t => h('li', {}, t))), h('p', {}, 'Два последних пункта выполнит команда.'),
    h('h3', {}, 'Команда для сервера'), h('p', {}, 'Подходит для Ubuntu и Debian, где нода работает как служба. Зайдите на сервер, вставьте команду целиком и нажмите Enter. Домен она найдёт сама. Уже настроенное она не трогает, а ноду перезапускает, только если меняет её настройки. Если нода после этого не запустится, прежние настройки вернутся.'),
    btn('Скопировать команду', () => copy(cmd), 'main'), h('pre', { class: 'code', dir: 'ltr', tabindex: '0' }, raw(cmd)),
    h('h3', {}, 'Когда нода появится'), h('p', {}, 'Список обновляет сама сеть Nym, поэтому проверьте примерно через час. Если ноды всё ещё нет, посмотрите, открыт ли порт 9001 в панели хостинга и завершён ли бондинг.'));
}
function nodes() {
  let tab = core.me.node.mode === 'first' ? 'auto' : core.me.node.mode, data, err, redo; const cur_ = h('div', { class: 'cur' }), seg = h('div', { class: 'seg', role: 'tablist' }), body = h('div', { class: 'sheet', style: 'padding:0' });
  const d = modal('Нода Nym', cur_, seg, body, help('Как это работает', 'Процент показывает качество по данным сети Nym, а число без процента — оценка Rhenym от 0 до 100. Он ставит её сам той ноде, к которой вы подключены: по дошедшим и потерянным сообщениям и скорости. Оценки хранятся на этом устройстве и помогают автовыбору. Это ваша входная нода. Она принимает сообщения и хранит их, пока вы не в сети. Дальше каждый пакет идёт через случайные ноды: закрепить их нельзя, на этом держится анонимность.', 'span'),
    h('div', { class: 'hrow' }, h('span', {}, 'Своя нода в списке'), h('button', { class: 'q-btn', type: 'button', 'aria-label': 'Пояснение: Своя нода в списке', onclick: ownNode }, '?')));
  const now_ = () => { const n = core.me.node; cur_.replaceChildren(...[h('b', {}, nodeName() ? raw(nodeName()) : 'Нода пока не определена'), h('small', {}, [stateText(), MODE[n.mode] + (n.mode === 'family' ? ' ' + n.famName : ''), n.ms && n.ms + ' мс до ноды', core.health === 'ok' && core.trip && `сообщение идёт ${(core.trip / 1000).toFixed(1).replace('.', ',')} с`].filter(Boolean).join(' · ')), core.state === 'offline' && h('small', {}, String(core.info || '')), n.mode !== 'node' && lockBox].filter(Boolean)); lock.checked = core.pinned; };
  const lock = h('input', { type: 'checkbox', onchange: async () => { core.me.lock = lock.checked; await core.saveMe(); now_(); } }), lockBox = h('label', { class: 'check' }, lock, h('span', {}, 'Закрепить: не менять автоматически'));
  const t = setInterval(() => { if (!d.isConnected) return clearInterval(t); now_(); }, 700);
  const set = async (b, mode, x) => { const all = [...body.querySelectorAll('button')]; all.forEach(e => { e.was = e.disabled; e.disabled = true; }); toast(mode === 'node' ? 'Переключаемся…' : 'Проверяем ноды…'); try { await core.setNode(mode, x); d.close(); toast('Нода: ' + nodeName()); } catch (e) { toast(e.message === 'empty' || !/[а-я]/i.test(e.message) ? 'Список нод не загрузился. Проверьте интернет.' : e.message); all.forEach(e => e.disabled = e.was); } };
  const pct = q => h('span', { class: 'q' + (q < .9 ? ' low' : '') }, Math.round(q * 100) + '%');
  function draw() {
    now_(); seg.replaceChildren(...[['auto', 'Авто'], ['family', 'Семейство'], ['node', 'Нода']].map(([k, n]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === k), onclick: () => { tab = k; draw(); } }, n)));
    if (tab === 'auto') return body.replaceChildren(h('p', {}, 'Rhenym берёт несколько случайных нод с лучшим качеством, измеряет скорость с вашего устройства и выбирает одну из самых быстрых. Если нода пропадёт или сообщение долго не доходит, найдёт другую: сначала новую, потом проверенную с высокой оценкой, до четырёх раз. Закреплённую ноду не меняет.'), btn(core.me.node.mode === 'auto' ? 'Подобрать другую' : 'Подобрать ноду', e => set(e.target, 'auto', { retry: 1 }), 'main'));
    if (!data) { body.replaceChildren(h('p', { class: err ? 'err' : 'note' }, err || 'Загружаем список…'), err && btn('Повторить', () => { err = null; load(); draw(); }, 'ghost') || ''); return; }
    const inp = h('input', { type: 'search', autocomplete: 'off', autocapitalize: 'none', placeholder: tab === 'family' ? 'Название семейства' : 'Имя, страна или семейство', 'aria-label': 'Поиск', oninput: list }), ul = h('ul', { class: 'pick' }), more = h('p', { class: 'note' });
    function list() {
      const s = inp.value.trim().toLowerCase(), n = core.me.node, src = tab === 'family' ? data.families : data.nodes, hit = src.filter(x => !s || [x.name, x.host, x.famName, x.land].some(t => t?.toLowerCase().includes(s)));
      ul.replaceChildren(...hit.slice(0, 60).map(x => h('li', {}, h('button', { type: 'button', class: (tab === 'family' ? n.mode === 'family' && n.fam === x.id : n.gid === x.gid) ? 'on' : '', disabled: tab === 'family' && !x.count, onclick: e => set(e.currentTarget, tab, x) }, h('span', { class: 'g' }, h('b', {}, raw(x.name || x.host)), h('small', {}, tab === 'family' ? x.count ? num(x.count, 'входная нода', 'входные ноды', 'входных нод') : 'Нет защищённого входа, подключиться нельзя' : [x.land, x.famName && !(x.name || '').includes(x.famName) && x.famName].filter(Boolean).join(' · ') || (x.name ? '' : 'Без семейства'))), x.count === 0 ? '' : tab === 'node' && core.score(x.gid) != null ? mark_(core.score(x.gid)) : pct(x.q)))));
      more.textContent = T(!hit.length ? 'Ничего не нашлось.' : hit.length > 60 ? `Показаны 60 из ${hit.length}. Уточните поиск.` : '');
    }
    redo = () => tab !== 'auto' && ul.isConnected && list();
    body.replaceChildren(...(tab === 'family' ? [h('p', { class: 'note' }, 'Семейство объединяет ноды одного оператора. Rhenym выберет в нём быструю ноду.')] : []), inp, ul, more); list();
  }
  // цвет и число: своя оценка, если нода уже проверена, иначе процент сети
  const mark_ = s => h('span', { class: 'q' + (s < 60 ? ' bad' : s < 80 ? ' low' : '') }, String(s));
  const load = () => loadNodes().then(x => {
    data = x; draw();
    loadNames(x.nodes).catch(() => {}).then(() => { const n = core.me.node, y = x.nodes.find(y => y.gid === n.gid); if (y?.name && y.name !== n.name) { n.name = y.name; core.saveMe(); } redo?.(); now_(); mainDraw(); });
  }, () => { err = 'Список нод не загрузился. Проверьте интернет.'; draw(); });
  draw(); load();
}
function settings() {
  // окно закрыли крестиком — возвращаемся туда, откуда его открыли; ушли из него по кнопке — нет
  const to = from_, hop = f => () => { d.mute = true; d.close(); f(); }; from_ = '';
  const nick = h('input', { maxlength: '32', autocomplete: 'off', placeholder: 'Подпись', 'aria-label': 'Подпись', onchange: () => saveNick(), onkeydown: e => { if (e.key === 'Enter') nick.blur(); } }); nick.value = core.me.nick;
  const saveNick = async () => { const v = nick.value.trim(); if (v === core.me.nick) return; core.me.nick = v; await core.saveMe(); await core.refreshCard(); draw(); toast('Подпись сохранена'); };
  const face = facePart(core.id.pub, () => '', () => core.me.face, b => core.setMyFace(b), 'Вернуть персонажа', 'Свою картинку увидят только ваши контакты и участники общих групп. Тем, кто нашёл вас в поиске, виден персонаж. Он вычислен из вашего ключа, выбрать другого нельзя.');
  const pub = () => core.me.findable ? (core.me.published ? 'Запись в каталоге есть.' : 'Запись ещё не попала в каталог.') : core.me.hide ? `Не ответили серверы каталога: ${core.me.hide.left.length} из ${RELAYS.length}. Запись там могла остаться, повторим сами.` : 'Сейчас вас нет в поиске.', ps = h('small', {}, pub());
  const find = h('input', { type: 'checkbox', checked: core.me.findable, onchange: async () => { find.disabled = true; ps.textContent = T('Обновляем…'); await core.setFindable(find.checked).catch(() => {}); setTimeout(() => { find.disabled = false; ps.textContent = T(pub()); }, 1500); } });
  const qAll = help('поиск по имени', 'Имя, подпись и адрес Nym лежат в открытом каталоге. Если выключить, вас можно добавить только по коду или QR.'), qFind = qAll[0].lastChild, qText = qAll[1];
  const file = h('input', { type: 'file', hidden: true, onchange: async () => { try { await core.importAll(await file.files[0].text()); toast('Чаты восстановлены'); } catch (e) { toast(e.message); } } });
  const words = f => { guard(true); const m = modal('Сид-фраза', h('ol', { class: 'words' }, f.split(' ').map(w => h('li', {}, w))), btn('Копировать', () => secret(f), 'main'), h('p', { class: 'note' }, 'Кто знает эти слова, тот владеет аккаунтом. ' + (window.RhenymAndroid?.secret ? 'Из буфера обмена фраза сотрётся через минуту.' : 'После вставки скопируйте любой другой текст, чтобы фраза не осталась в буфере обмена.'))); m.addEventListener('close', () => guard(false)); };
  const passBox = h('input', { type: 'checkbox', checked: noPass, onchange: () => {
    const on = passBox.checked; passBox.checked = noPass; const a = h('input', { type: 'password', autocomplete: on ? 'current-password' : 'new-password' }), b = h('input', { type: 'password', autocomplete: 'new-password' }), er = h('p', { class: 'err', role: 'alert' });
    const ok = btn(on ? 'Убрать пароль' : 'Поставить пароль', () => busy(ok, 'Минуту…', async () => {
      if (!on && a.value.length < 8) return er.textContent = T('Пароль должен быть не короче 8 символов.'); if (!on && a.value !== b.value) return er.textContent = T('Пароли не совпадают.');
      let f; try { f = await openVault(on ? a.value : undefined); } catch { return er.textContent = T('Пароль не подошёл.'); }
      await saveVault(f, on ? null : a.value); noPass = passBox.checked = on; m.close(); d.close(); toast(on ? 'Пароль убран' : 'Пароль поставлен');
    }), 'main'), m = modal(on ? 'Вход без пароля' : 'Новый пароль', on ? field('Текущий пароль', a) : [field('Новый пароль', a, 'Не короче 8 символов.'), field('Повторите пароль', b)], er, ok);
  } });
  const blocked = core.contacts.filter(k => k.state === 'blocked');
  // те же вкладки, что в настройках кошелька: для человека это одни настройки
  const tabs = W && h('div', { class: 'stabs', role: 'group', 'aria-label': 'Разделы настроек' }, h('button', { type: 'button', class: 'on', 'aria-current': 'page' }, 'Чат'), [['general', 'Общие'], ['security', 'Безопасность'], ['advanced', 'Для опытных']].map(([tab, n]) => h('button', { type: 'button', onclick: hop(() => W.open('/settings?' + tab + (to ? '' : '&chat'))) }, n)));
  const d = modal('Настройки', tabs, h('div', { class: 'meface' }, face, h('div', { class: 'g' }, nick, h('button', { class: 'name link', type: 'button', title: 'Скопировать имя', onclick: () => copy(core.me.name) }, core.me.name))),
    qrBtn(),
    h('div', { class: 'hrow' }, h('label', { class: 'check' }, find, h('span', {}, 'Меня можно найти по имени', ps)), qFind), qText, h('hr'),
    help('Нода Nym', 'Через эту ноду вы подключаетесь к сети. Если она закреплена, Rhenym не сменит её сам, даже когда она недоступна.'), h('p', {}, (nodeName() || 'Пока не определена') + '. ' + (core.pinned ? 'Закреплена' : 'Может меняться') + '.'), btn('Выбрать ноду или семейство', W ? nodes : hop(nodes), 'ghost'), h('hr'),
    window.RhenymAndroid?.stay && [help('Связь в фоне', 'Rhenym остаётся на связи, даже если его свернуть или закрыть, и показывает уведомления без имени и текста. После перезагрузки телефона ' + (W ? 'войдите в приложение: до этого сообщения не приходят' : 'сам он подключается, только если включён вход без пароля') + '. Если остановить приложение в настройках Android, связи не будет, пока вы его не откроете. Для маскировки Nym всё время передаёт пустые пакеты: это около 10 МБ в минуту. «Экономно» в фоне почти убирает их. Содержание и собеседник остаются скрыты, но тот, кто наблюдает за вашим интернетом, сможет заметить, когда вы получаете сообщения.'),
      choice('Связь в фоне', Object.entries(BACK), back_(), v => { try { localStorage.setItem('back', v); } catch {} window.RhenymAndroid.stay(v !== 'off'); }), window.RhenymNote && field('Звук уведомлений', choice('Звук уведомлений', Object.entries(SOUNDS), sound_(), v => { try { localStorage.setItem('sound', v); } catch {} window.RhenymNote.play(v); }), 'Звучит, когда приложение свёрнуто или закрыто.'), !window.RhenymAndroid.free() && btn('Снять ограничения батареи', () => window.RhenymAndroid.askFree(), 'ghost'), h('hr')],
    canHear() && [help('Распознавание речи', 'Голосовое можно превратить в текст, а сообщение надиктовать. Речь распознаётся на этом устройстве.'), btn('Язык речи', () => speech(true), 'ghost'), h('hr')],
    help('История чатов', 'Обе кнопки работают с файлом на вашем телефоне. «Сохранить копию» записывает в него контакты, группы и всю переписку с фото в зашифрованном виде. «Загрузить копию» возвращает историю из этого файла, например на новом телефоне. Открыть файл можно только с вашей сид-фразой.'),
    h('div', { class: 'row' }, btn('Сохранить копию', async () => { const t = await core.exportAll(); if (window.RhenymAndroid) return window.RhenymAndroid.save('rhenym-backup.json', t); const a = h('a', { href: URL.createObjectURL(new Blob([t])), download: 'rhenym-backup.json' }); a.click(); }, 'ghost'), btn('Загрузить копию', () => file.click(), 'ghost')), file, h('hr'),
    W && [btn('Варианты оплаты чата', hop(() => W.open('/chat?info')), 'ghost'), h('hr')],
    FILE && !W && h('p', { class: 'note warn' }, DISK_),
    !W && (!FILE || noPass) && h('label', { class: 'check' }, passBox, h('span', {}, 'Входить без пароля', h('small', {}, 'Чаты и сид-фразу увидит любой, у кого в руках ваш разблокированный телефон.' + AUTO))),
    !W && btn('Показать сид-фразу', async () => { if (noPass) return words(await openVault()); const p = h('input', { type: 'password', autocomplete: 'current-password' }), er = h('p', { class: 'err' }), b = btn('Показать', () => busy(b, 'Проверяем…', async () => { let f; try { f = await openVault(p.value); } catch { er.textContent = T('Пароль не подошёл.'); return; } m.close(); words(f); }), 'main'), m = modal('Сид-фраза', field('Пароль', p), er, b); }, 'ghost'),
    blocked.map(k => h('div', { class: 'row' }, h('span', {}, 'Заблокирован: ', raw(title(k))), btn('Разблокировать', async () => { await core.remove(k.card.pub); d.close(); }, 'ghost'))), h('hr'),
    W ? h('div', { class: 'row' }, btn('Стереть чат', async () => { if (await confirmBox('Стереть чат', 'Чаты удалятся с этого устройства. Имя вернётся с сид-фразой, переписку вернёт только сохранённая копия.', 'Стереть')) { await core.stop(); await db.wipe(true); W.quit('/balance'); } }, 'danger')) : h('div', { class: 'row' }, !noPass && btn('Закрыть паролем', () => location.reload(), 'ghost'), btn('Выйти и стереть', async () => { if (await confirmBox('Стереть всё', 'Чаты и ключи удалятся с этого устройства. Вернуться можно только по 24 словам.', 'Стереть')) { await core.stop(); await db.wipe(); location.reload(); } }, 'danger')));
  if (W) { d.classList.add('full'); } else d.querySelector('h2').append(h('small', { class: 'ver' }, 'Версия ' + VERSION));
  d.addEventListener('close', () => { saveNick(); if (to && !d.mute) W.open(to); });
}
// режим связи в фоне: eco экономный, full с полной маскировкой, off выключен
const SOUNDS = { bit: '8 бит', level: 'Новый уровень', disc: 'Приставка 90-х', crystal: 'Кристалл', phone: 'Как в телефоне', none: 'Без звука' }, sound_ = () => { try { const v = localStorage.getItem('sound'); return Object.hasOwn(SOUNDS, v) ? v : 'bit'; } catch { return 'bit'; } };
const BACK = { eco: 'Экономно', full: 'С полной маскировкой', off: 'Отключаться' }, back_ = () => { try { const v = localStorage.getItem('back'); return Object.hasOwn(BACK, v) ? v : 'eco'; } catch { return 'eco'; } };
let hid = 0, beat = Date.now(), ecoT; setInterval(() => { beat = Date.now(); }, 5000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) relook();
  if (!core?.net) return; clearTimeout(ecoT); const t = Date.now();
  if (away()) { hid = t; if (window.RhenymAndroid?.stay && back_() === 'eco') ecoT = setTimeout(() => core.net.setEco(true), TEST ? 1000 : 45000); return; }
  window.RhenymAndroid?.seen?.();
  // если телефон усыплял приложение, часы останавливались: связь поднимаем заново. Пока оно работало в фоне, связь живая
  if (core.net.eco) core.net.setEco(false); else if (hid && t - hid > 60000 && t - beat > 100000) core.net.start(); else if (hid && t - hid > 30000 && core.state === 'online') core.check();
  beat = t; draw();
});
addEventListener('online', () => { if (core?.net) { core.net.wait = 3000; core.net.start(); } }); navigator.connection?.addEventListener?.('change', () => { if (core?.state === 'online') setTimeout(() => core.state === 'online' && core.check(), 3000); });

async function boot() { navigator.storage?.persist?.(); const v = await db.get('vault'); if (!v) { window.RhenymAndroid?.idle?.(false); return welcome(); } if (!v.auto) return lock(); if (FILE && !W) return mustPass(); noPass = true; try { await run(await openVault()); } catch { return lock(); } }
/** Страница с диска: хранилище без пароля открываем только после того, как пароль задан. */
function mustPass() {
  const a = h('input', { type: 'password', autocomplete: 'new-password' }), b = h('input', { type: 'password', autocomplete: 'new-password' }), er = h('p', { class: 'err', role: 'alert' }), ok = h('button', { class: 'btn main' }, 'Поставить пароль');
  page(h('h1', {}, 'Поставьте пароль'), h('p', {}, DISK_), h('form', { onsubmit: async e => { e.preventDefault(); er.textContent = ''; if (a.value.length < 8) return er.textContent = T('Пароль должен быть не короче 8 символов.'); if (a.value !== b.value) return er.textContent = T('Пароли не совпадают.');
    await busy(ok, 'Минуту…', async () => { let f; try { f = await openVault(); await saveVault(f, a.value); } catch (x) { er.textContent = String(x?.message || x); return; } await run(f); }); } }, field('Новый пароль', a, 'Не короче 8 символов.'), field('Повторите пароль', b), er, ok)); a.focus();
}
if (W) { navigator.storage?.persist?.(); bootW(); } else if (navigator.locks) navigator.locks.request('rhenym', { ifAvailable: true }, l => l ? (boot(), new Promise(() => {})) : page(h('h1', {}, 'Rhenym уже открыт'), h('p', {}, 'Закройте другую вкладку и обновите эту.'), btn('Обновить', () => location.reload(), 'main'))); else boot();
if (TEST) { window.__store = { label: C.label, box: C.box }; window.__core = () => core; window.__Mesh = Mesh; window.__voice = cleanVoice; }
