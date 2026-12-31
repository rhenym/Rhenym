import { t as say } from './i18n.js';
// Собственный набор «Рений»: герой из шестигранника логотипа. По сети уходит только имя стикера, рисунок уже есть в приложении.
const K = '#10150a', LIME = '#d7ff3e', GR = '#8bff5a', DG = '#2f6b1c', W = '#fff', RED = '#ff5d6c';
const f = v => +v.toFixed(1), hexa = (x, y, r, a = 0) => 'M' + Array.from({ length: 6 }, (_, i) => { const t = (-90 + a + i * 60) * Math.PI / 180; return f(x + r * Math.cos(t)) + ',' + f(y + r * Math.sin(t)); }).join('L') + 'Z';
// шестигранник со скруглёнными углами
const soft = (x, y, r, k = .24) => { const p = Array.from({ length: 6 }, (_, i) => { const t = (-90 + i * 60) * Math.PI / 180; return [x + r * Math.cos(t), y + r * Math.sin(t)]; }), m = (a, b) => [f(a[0] + (b[0] - a[0]) * k), f(a[1] + (b[1] - a[1]) * k)]; return p.map((a, i) => (i ? 'L' : 'M') + m(a, p[(i + 5) % 6]) + 'Q' + f(a[0]) + ',' + f(a[1]) + ' ' + m(a, p[(i + 1) % 6])).join('') + 'Z'; };
const P = (d, fill = 'none', st = K, w = 4) => `<path d="${d}" fill="${fill}" stroke="${st}" stroke-width="${w}"/>`, D = (d, fill = K) => `<path d="${d}" fill="${fill}"/>`, L = (d, w = 5, st = K) => P(d, 'none', st, w), O = (x, y, r, fill = K) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const g = (c, s) => c ? `<g class="${c}">${s}</g>` : s;
const BODY = soft(100, 108, 58), HEART = (x, y, s) => `M${x},${y + 9 * s}C${x - 16 * s},${y - 1 * s} ${x - 11 * s},${y - 13 * s} ${x - 4.5 * s},${y - 11 * s}C${x - 1.5 * s},${y - 10 * s} ${x},${y - 6 * s} ${x},${y - 6 * s}C${x},${y - 6 * s} ${x + 1.5 * s},${y - 10 * s} ${x + 4.5 * s},${y - 11 * s}C${x + 11 * s},${y - 13 * s} ${x + 16 * s},${y - 1 * s} ${x},${y + 9 * s}Z`;
const STAR = (x, y, r) => `M${x},${y - r}Q${x},${y} ${x + r},${y}Q${x},${y} ${x},${y + r}Q${x},${y} ${x - r},${y}Q${x},${y} ${x},${y - r}Z`;
// рука или нога: тёмный контур и зелёная середина
const limb = d => L(d, 17) + L(d, 9.5, GR), foot = x => P(`M${x - 11},168Q${x - 11},157 ${x},157Q${x + 11},157 ${x + 11},168Z`, GR);
const A = { l: 'M52,118Q38,126 40,142', r: 'M148,118Q162,126 160,142', lu: 'M52,112Q34,102 33,80', ru: 'M148,112Q166,102 167,80', lm: 'M56,128Q62,142 80,138', rm: 'M144,128Q138,142 120,138' };
const eye = (x, y = 100) => O(x, y, 9.5) + O(x + 3, y - 3.5, 3.2, W), arc = (x, y = 100, u = 1) => L(`M${x - 9},${y + 3 * u}Q${x},${y - 9 * u} ${x + 9},${y + 3 * u}`), shut = x => L(`M${x - 9},100Q${x},107 ${x + 9},100`);
const EY = { on: g('blink', eye(79) + eye(121)), joy: arc(79) + arc(121), zz: shut(79) + shut(121), wide: O(79, 98, 12.5, W) + O(121, 98, 12.5, W) + `<circle cx="79" cy="98" r="12.5" fill="none" stroke="${K}" stroke-width="3.5"/><circle cx="121" cy="98" r="12.5" fill="none" stroke="${K}" stroke-width="3.5"/>` + O(79, 98, 5) + O(121, 98, 5), side: g('look', O(79, 100, 12, W) + O(121, 100, 12, W) + `<g class="pup">${O(83, 100, 6.5)}${O(125, 100, 6.5)}</g>`), tight: L('M71,94L85,101L71,108') + L('M129,94L115,101L129,108'), mad: eye(79, 103) + eye(121, 103) + L('M66,87L88,95', 6) + L('M134,87L112,95', 6), sad: eye(79, 102) + eye(121, 102) + L('M66,93L84,86', 5) + L('M134,93L116,86', 5), love: D(HEART(79, 101, 1.15), RED) + D(HEART(121, 101, 1.15), RED), wink: eye(79) + L('M112,101Q121,93 130,101'), dots: L('M70,100H88', 6) + L('M112,100H130', 6) };
const MO = { smile: L('M89,120Q100,131 111,120'), big: P('M84,117H116Q115,137 100,137Q85,137 84,117Z', '#33101a') + D('M91,131Q100,124 109,131Q105,137 100,137Q95,137 91,131Z', RED), o: `<ellipse cx="100" cy="126" rx="7.5" ry="9.5" fill="#33101a" stroke="${K}" stroke-width="3"/>`, sad: L('M89,129Q100,118 111,129'), flat: L('M91,124H109'), wave: L('M86,125Q93,118 100,125T114,125'), smirk: L('M90,123Q103,129 112,117'), teeth: P('M85,119H115V130H85Z', W, K, 3.5) + L('M95,119V130M105,119V130', 2.5), small: L('M94,122Q100,127 106,122') };
const CH = `<ellipse cx="64" cy="117" rx="7" ry="4.5" fill="#5fbf2e" opacity=".55"/><ellipse cx="136" cy="117" rx="7" ry="4.5" fill="#5fbf2e" opacity=".55"/>`;
// осколки у правого верхнего края, как на логотипе
const CHIPS = g('c1', P(hexa(150, 56, 9), LIME, K, 3)) + g('c2', P(hexa(166, 40, 6), GR, K, 2.6)) + g('c3', D(hexa(178, 58, 4), GR));
const body = (eyes, mouth, extra = '') => D(BODY, 'url(#sg)') + D('M61,96L100,74L139,96', 'none') + `<path d="M62,86L97,66" stroke="#fff" stroke-width="6" opacity=".75" fill="none"/>` + `<path d="${BODY}" fill="none" stroke="${K}" stroke-width="4.5"/>` + CH + EY[eyes] + MO[mouth] + extra;
// h: рука слева, r: рука справа, b: за спиной, t: поверх, m: движение тела
const hero = ({ e = 'on', o = 'smile', l = 'l', r = 'r', lc = '', rc = '', b = '', t = '', x = '', m = 'bob', chips = 1, front = 0 }) => { const arms = g('al ' + lc, l && limb(A[l] || l)) + g('ar ' + rc, r && limb(A[r] || r)); return b + g(m, foot(80) + foot(120) + (front ? '' : arms) + body(e, o, x) + (front ? arms : '') + (chips ? CHIPS : '') + t); };
const note = (x, y, s, c = '') => g(c, `<text x="${x}" y="${y}" font-size="${s}" font-weight="900" font-family="system-ui,Roboto,sans-serif" fill="${LIME}" stroke="${K}" stroke-width="6" paint-order="stroke">Z</text>`);
const conf = [[34, 40, LIME], [52, 24, W], [150, 26, GR], [172, 92, LIME], [26, 82, GR], [178, 120, W]].map(([x, y, c], i) => g('fall f' + i % 3, P(hexa(x, y, 6, i * 13), c, K, 2.6))).join('');
const thumb = (x, y, s = 1, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s} ${s * flip})">${P('M-13,-2H-3L3,-19Q12,-20 10,-8L9,-3H18Q24,-2 22,5L18,18Q17,22 11,22H-13Z', GR)}${P('M-22,-4H-12V24H-22Z', LIME)}</g>`;
export const STICKERS = {
  hi: ['Привет', '👋', { e: 'joy', o: 'big', r: 'ru', rc: 'wave', b: '' }],
  ok: ['Отлично', '👍', { e: 'wink', o: 'smirk', r: 'M148,122Q158,130 166,124', t: g('pop', thumb(166, 108)) }],
  no: ['Нет', '👎', { e: 'dots', o: 'sad', r: 'M148,122Q158,124 166,120', m: 'shake', t: thumb(166, 126, 1, -1) }],
  love: ['Люблю', '❤️', { e: 'love', o: 'smile', l: 'lm', r: 'rm', front: 1, t: g('beat', P(HEART(100, 144, 2), RED)) }],
  lol: ['Смешно', '😂', { e: 'tight', o: 'big', m: 'jig', t: g('tear', P('M58,106Q46,116 52,122Q60,124 60,108Z', '#7fe9ff', K, 3) + P('M142,106Q154,116 148,122Q140,124 140,108Z', '#7fe9ff', K, 3)) }],
  cry: ['Грустно', '😢', { e: 'sad', o: 'sad', m: 'sob', t: g('drop', P('M66,112Q56,126 65,131Q75,131 66,112Z', '#7fe9ff', K, 3)) }],
  mad: ['Злюсь', '😡', { e: 'mad', o: 'teeth', m: 'jig', chips: 0, t: g('puff', P('M44,58Q34,50 42,42Q44,30 56,36Q68,34 64,48Q62,60 44,58Z', W, K, 3.5) + P('M156,58Q166,50 158,42Q156,30 144,36Q132,34 136,48Q138,60 156,58Z', W, K, 3.5)) }],
  wow: ['Ого', '😮', { e: 'wide', o: 'o', l: 'lu', r: 'ru', m: 'hop' }],
  zzz: ['Сплю', '😴', { e: 'zz', o: 'small', m: 'slow', chips: 0, t: note(134, 62, 26, 'z1') + note(152, 42, 34, 'z2') }],
  hmm: ['Думаю', '🤔', { e: 'side', o: 'flat', r: 'M144,130Q132,146 114,136', front: 1, chips: 0, t: g('dotz', P(hexa(146, 50, 8), LIME, K, 3) + P(hexa(164, 36, 11), GR, K, 3)) }],
  cool: ['Круто', '😎', { e: 'dots', o: 'smirk', t: g('drip', D('M58,88H142L138,106Q134,114 122,114Q108,114 105,99H95Q92,114 78,114Q66,114 62,106Z') + L('M70,95L78,105M112,95L120,105', 4, LIME)) }],
  party: ['Праздник', '🎉', { e: 'joy', o: 'big', l: 'lu', r: 'ru', m: 'hop', chips: 0, b: conf, t: P('M80,64L108,16L124,60Q102,70 80,64Z', '#fff') + L('M88,52L116,40M98,34L111,29', 6, GR) + P(hexa(108, 15, 8), LIME, K, 3) }],
  shh: ['Тайна', '🤫', { e: 'wink', o: 'o', r: 'M146,134Q130,152 103,136', front: 1 }],
  lock: ['Зашифровано', '🔐', { e: 'on', o: 'small', l: 'lm', r: 'rm', front: 1, t: g('pop', P('M88,132V122Q88,110 100,110Q112,110 112,122V132', 'none', K, 12) + L('M88,132V122Q88,110 100,110Q112,110 112,122V132', 5, W) + P('M78,131H122V163H78Z', LIME) + O(100, 143, 5) + L('M100,144V154', 4.5)) }],
  gone: ['Меня нет', '🫥', { gone: 1 }],
  wait: ['Жду', '⏳', { e: 'side', o: 'flat', l: 'lm', r: 'rm', front: 1, t: g('turn', P('M84,128H116V134Q116,142 104,148Q116,154 116,162V168H84V162Q84,154 96,148Q84,142 84,134Z', W) + D('M90,137H110Q106,143 100,146Q94,143 90,137Z', '#9be23a') + D('M89,164Q90,157 100,154Q110,157 111,164Z', '#9be23a') + L('M80,128H120M80,168H120', 6)) }],
  fly: ['Отправлено', '🚀', { e: 'joy', o: 'big', l: '', r: 'M146,104Q164,92 174,74', m: 'soar', chips: 0, b: g('dash', L('M22,150L44,134M30,176L56,156M60,186L78,172', 6, GR)), t: P('M62,140Q34,150 26,178Q52,170 74,158Z', W, K, 4) }],
  tea: ['Чай?', '☕', { e: 'joy', o: 'small', l: 'l', r: 'M146,130Q142,146 130,146', front: 1, t: P('M90,130H126V148Q126,164 108,164Q90,164 90,148Z', W) + P('M90,135H82Q76,135 76,143Q76,151 91,151', 'none', K, 4) + g('steam', L('M101,122Q96,114 101,107M113,122Q108,114 113,107', 4, W)) }],
  work: ['Работаю', '💻', { e: 'dots', o: 'flat', l: '', r: '', t: P('M56,128H144V170H56Z', '#262b20') + D(hexa(100, 149, 9), LIME) + P('M44,170H156V178H44Z', W) + g('type', limb('M52,150Q48,164 62,170') + limb('M148,150Q152,164 138,170')) }],
  thx: ['Спасибо', '🙏', { e: 'zz', o: 'smile', l: 'M56,130Q66,150 96,146', r: 'M144,130Q134,150 104,146', front: 1, m: 'bow', t: L('M100,130V152', 3) + g('spark', D(STAR(40, 60, 13), LIME) + D(STAR(58, 38, 8), W)) }],
  eyes: ['Слежу', '👀', { peek: 1 }],
  night: ['Доброй ночи', '🌙', { e: 'zz', o: 'smile', m: 'slow', chips: 0, b: g('moon', P('M150,20A32,32 0 1 0 178,66A26,26 0 0 1 150,20Z', '#fff7b8')) + g('spark', D(STAR(36, 50, 12), LIME) + D(STAR(62, 28, 8), W)), t: P('M66,80Q72,46 112,54Q146,60 134,80Q100,64 66,80Z', DG) + P('M112,54Q46,40 40,84Q58,66 72,68Z', DG) + O(40, 88, 8, W) + `<circle cx="40" cy="88" r="8" fill="none" stroke="${K}" stroke-width="3"/>` }],
  fire: ['Огонь', '🔥', { e: 'mad', o: 'smirk', l: 'lm', r: 'rm', chips: 0, b: g('flame', P('M100,8Q112,34 134,42Q138,28 132,18Q168,48 166,102Q168,168 100,170Q32,168 34,104Q34,70 60,44Q60,58 70,62Q70,30 100,8Z', '#ffb02e') + D('M100,40Q124,60 140,72Q152,100 146,130L54,130Q48,96 66,74Q92,66 100,40Z', '#ffe45c')) }],
  yes: ['Принято', '🫡', { e: 'on', o: 'smile', r: 'M146,108Q168,92 138,80', front: 1, m: 'nod' }],
};
const sp = { gone: `<path d="${BODY}" fill="url(#sg)" opacity=".16"/><path d="${BODY}" fill="none" stroke="${LIME}" stroke-width="4" stroke-dasharray="3 11"/>` + g('fade', L('M70,100H88M112,100H130', 6, LIME) + L('M91,124H109', 5, LIME)) + g('scat', [[60, 128, 11], [78, 142, 9], [56, 106, 8], [98, 150, 7], [122, 72, 7], [138, 58, 8], [152, 74, 5], [158, 44, 6], [172, 60, 4], [174, 34, 4]].map(([x, y, r], i) => P(hexa(x, y, r), i % 2 ? GR : LIME, K, 2.6)).join('')),
  peek: g('peek', D(BODY, 'url(#sg)') + `<path d="M62,86L97,66" stroke="#fff" stroke-width="6" opacity=".75" fill="none"/><path d="${BODY}" fill="none" stroke="${K}" stroke-width="4.5"/>` + EY.side + CHIPS) + P('M14,122H186V178Q186,186 178,186H22Q14,186 14,178Z', '#262b20') + [[36, 142], [64, 142], [92, 142], [120, 142], [148, 142], [50, 166], [78, 166], [106, 166], [134, 166], [162, 166]].map(([x, y]) => D(hexa(x, y, 10), '#39412e')).join('') + limb('M38,130V117') + limb('M162,130V117') };
const has = id => typeof id === 'string' && Object.hasOwn(STICKERS, id); export { has as isSticker };
export const stickerName = id => `${STICKERS[id][1]} ${STICKERS[id][0]}`;
const inner = id => { const o = STICKERS[id][2]; return o.gone ? sp.gone : o.peek ? sp.peek : hero(o); };
export function sticker(id, still) { // белый кант вокруг, чтобы стикер читался на любом фоне
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 200 200'); s.setAttribute('class', 'stk' + (still ? ' still' : '')); s.setAttribute('role', 'img'); s.setAttribute('aria-label', say('Стикер: ' + STICKERS[id][0])); s.innerHTML = inner(id); return s;
}
// реакции: шестигранные плитки тех же цветов
const T = (s, c = 'url(#sg)') => `<path d="${soft(16, 16, 15, .2)}" fill="${c}"/>` + s, e2 = O(11, 14, 2.1) + O(21, 14, 2.1);
export const REACTIONS = {
  up: ['Нравится', T(D('M8.500,14.500H11.500V23H8.500ZM13,14.500L16,8Q19,8 18.300,11.500L17.800,13.500H22Q24,14 23.500,16L22,21.500Q21.500,23 20,23H13Z'))], heart: ['Люблю', T(D(HEART(16, 17, .82), '#e8213d'))],
  lol: ['Смешно', T(L('M8,14.500Q11,10.500 14,14.500M18,14.500Q21,10.500 24,14.500', 2) + D('M10,18H22Q21.500,25 16,25Q10.500,25 10,18Z'))], wow: ['Ого', T(e2 + '<ellipse cx="16" cy="21" rx="2.700" ry="3.400"/>')],
  sad: ['Грустно', T(e2 + L('M11.500,22.500Q16,17.500 20.500,22.500', 2) + D('M10,16.500Q7.500,20 10,21Q12.500,20.500 10,16.500Z', '#1593b8'))], fire: ['Огонь', T(D('M16.500,5.500Q18,10 21.500,12.500Q24,16 23,19.500Q21.500,25.500 16,25.500Q10,25.500 9,19.500Q8.500,15.500 11.500,12.500Q12,14.500 13.500,15Q13,9.500 16.500,5.500Z', '#ff6a1f') + D('M16,17Q20,20 18.500,23Q17,25 15,24.500Q12.500,23.500 13.500,20.500Q15,20 16,17Z', '#ffe45c'))],
  yes: ['Согласен', T(L('M9.500,16.500L14.300,21.300L23,11.500', 3.2))], down: ['Не нравится', T(`<g transform="rotate(180 16 16)">${D('M8.500,14.500H11.500V23H8.500ZM13,14.500L16,8Q19,8 18.300,11.500L17.800,13.500H22Q24,14 23.500,16L22,21.500Q21.500,23 20,23H13Z')}</g>`)],
};
export function reaction(id) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 32 32'); s.setAttribute('class', 'rxi'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = REACTIONS[id][1]; return s; }
