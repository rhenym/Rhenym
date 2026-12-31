// Перевод подписей. Ключ — сама русская строка, поэтому в коде страницы текст читается как раньше.
// src/lang/keys.txt и файлы языков совпадают построчно; {0} — подстановка, «a|b» — формы для чисел.
import keys from './lang/keys.txt';
import en from './lang/en.txt'; import es from './lang/es.txt'; import de from './lang/de.txt'; import fr from './lang/fr.txt'; import ar from './lang/ar.txt'; import zh from './lang/zh.txt';
export const LANGS = { en: 'English', ar: 'العربية', es: 'Español', zh: '中文', ru: 'Русский', de: 'Deutsch', fr: 'Français' };
const FILES = { en, es, de, fr, ar, zh }, LOCALE = { ar: 'ar-u-nu-latn', zh: 'zh-CN' }, CYR = /[а-яё]/i;
let cur = 'ru', exact = new Map(), pats = [], memo = new Map();
export const lang = () => cur, loc = () => LOCALE[cur] || cur;
export function guess() { for (const l of navigator.languages || []) { const c = l.slice(0, 2).toLowerCase(); if (LANGS[c]) return c; if (c === 'uk' || c === 'be') return 'ru'; } return 'en'; }
export function setLang(l) {
  cur = Object.hasOwn(LANGS, l || '') ? l : guess(); document.documentElement.lang = cur; document.documentElement.dir = cur === 'ar' ? 'rtl' : 'ltr';
  exact = new Map(); pats = []; memo = new Map(); if (cur === 'ru') return;
  const v = FILES[cur].split('\n'); keys.split('\n').forEach((k, i) => {
    if (!k) return; if (!/\{\d\}|\|/.test(k)) return exact.set(k, v[i]);
    const re = k.split(/(\{\d\})/).map(x => /^\{\d\}$/.test(x) ? '([^]+?)' : x.replace(/[.*+?^$()[\]\\]/g, '\\$&').replace(/[^ ]*\|[^ ]*/, m => `(?:${m})`)).join('');
    pats.push([RegExp(`^${re}$`), v[i], k.length]);
  }); pats.sort((a, b) => b[2] - a[2]);
}
const form = (tpl, g) => { const p = tpl.split('|'); if (p.length < 2) return tpl; const n = +g[0]; return cur === 'ar' ? p[n > 2 && n < 11 ? 1 : 0] : p[n === 1 ? 0 : 1]; };
// null — перевести нечем
// В строку могут попасть чужие слова, поэтому каждый кусок разбираем один раз и не дольше отведённого времени.
let seen = new Map(), until = 0;
function find(s) {
  if (!CYR.test(s)) return s; const x = exact.get(s); if (x != null) return x; if (seen.has(s)) return seen.get(s); if (performance.now() > until) return null;
  const r = parse(s); seen.set(s, r); return r;
}
function parse(s) {
  let spare = null;
  for (const [re, tpl] of pats) { if (performance.now() > until) return spare; const m = re.exec(s); if (!m) continue; const g = m.slice(1), v = g.map(find), out = form(tpl, g).replace(/\{(\d)\}/g, (_, i) => v[i] ?? g[i]); if (!v.includes(null)) return out; spare ??= out; } // в подстановке осталось имя: может, найдётся разбор точнее
  for (const m of [...s.matchAll(/ · |\. |, |: /g)].reverse()) { // подпись склеена из нескольких
    const end = m[0] === '. ' ? m.index + 1 : m.index, a = s.slice(0, end), b = s.slice(m.index + m[0].length); let l = find(a); if (l == null && a.endsWith('.')) { l = find(a.slice(0, -1)); if (l != null) l += cur === 'zh' ? '。' : '.'; }
    if (l == null) continue; const r = find(b); if (r != null) return l + (m[0] === '. ' ? cur === 'zh' ? '' : ' ' : m[0]) + r;
  }
  const p = /^([^\p{L}\d]+ )(.+)$/su.exec(s); if (p) { const x = find(p[2]); if (x != null) return p[1] + x; }
  if (s.endsWith('.')) { const x = find(s.slice(0, -1)); if (x != null) return x + (cur === 'zh' ? '。' : '.'); } return spare;
}
export function t(s) {
  if (cur === 'ru' || typeof s !== 'string' || !CYR.test(s)) return s; let r = memo.get(s);
  if (r === undefined) { const m = /^(\s*)([^]*?)(\s*)$/.exec(s), x = m[2].length > 3000 ? null : (seen = new Map(), until = performance.now() + 60, find(m[2])); r = x == null ? s : m[1] + x + m[3]; if (memo.size > 3000) memo.clear(); memo.set(s, r); } return r;
}
