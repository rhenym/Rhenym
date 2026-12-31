// Логотип «Растворение»: одна решётка для иконки, значка уведомлений и шапки
import fs from 'node:fs';
const cl = (v, a, b = 1) => Math.max(a, Math.min(b, v)), A = 'android/app/src/main/res/', q = 13.6, cells = [];
for (let j = -4; j <= 4; j++) for (let i = -5; i <= 5; i++) {
  const x = (i + (j % 2 ? .5 : 0)) * q, y = j * q * .866, ax = Math.abs(x), ay = Math.abs(y);
  if (ax > 34.65 || ax * .5 + ay * .866 > 34.65) continue;
  const k = (x * .8 - y * .55) / 46 + .5; cells.push({ x, y, k, r: 7.3 * cl(1.2 - k * 1.02, .14) });
}
const X = cells.flatMap(c => [c.x - c.r * .866, c.x + c.r * .866]), Y = cells.flatMap(c => [c.y - c.r, c.y + c.r]);
const ox = (Math.min(...X) + Math.max(...X)) / 2, oy = (Math.min(...Y) + Math.max(...Y)) / 2;
const hex = (c, s, m, min = 0) => 'M' + Array.from({ length: 6 }, (_, i) => { const t = (-90 + i * 60) * Math.PI / 180, r = Math.max(c.r * s, min); return [(c.x - ox) * s + m + r * Math.cos(t), (c.y - oy) * s + m + r * Math.sin(t)].map(v => +v.toFixed(2)).join(','); }).join('L') + 'Z';
const vec = (n, body) => `<vector xmlns:android="http://schemas.android.com/apk/res/android" xmlns:aapt="http://schemas.android.com/aapt" android:width="${n}dp" android:height="${n}dp" android:viewportWidth="${n}" android:viewportHeight="${n}">\n${body}\n</vector>\n`;
const S = .63, at = (x, y) => [54 + x * S, 54 + y * S].map(v => v.toFixed(1)), [x1, y1] = at(-35, 30), [x2, y2] = at(35, -30);
fs.writeFileSync(A + 'drawable/fg.xml', vec(108, `<path android:pathData="${cells.map(c => hex(c, S, 54)).join('')}"><aapt:attr name="android:fillColor"><gradient android:type="linear" android:startX="${x1}" android:startY="${y1}" android:endX="${x2}" android:endY="${y2}"><item android:offset="0" android:color="#FFFFFFFF"/><item android:offset="0.5" android:color="#FFD7FF3E"/><item android:offset="1" android:color="#FF8BFF5A"/></gradient></aapt:attr></path>`));
fs.writeFileSync(A + 'drawable/st.xml', vec(24, `<path android:pathData="${cells.filter(c => c.r > 1.8).map(c => hex(c, .265, 12)).join('')}" android:fillColor="#FFFFFF"/>`));
fs.writeFileSync(A + 'drawable/bk.xml', '<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle"><gradient android:type="radial" android:centerX="0.38" android:centerY="0.28" android:gradientRadius="80%p" android:startColor="#1E2025" android:endColor="#050506"/></shape>\n');
const svg = `<template id="logo"><svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><g>${cells.map(c => `<path class="k${Math.min(4, Math.floor(cl(c.k, 0) * 5))}" d="${hex(c, .4, 16, .45)}"/>`).join('')}</g></svg></template><svg class="paint" aria-hidden="true"><linearGradient id="sg" x1=".05" y1=".9" x2=".95" y2=".1"><stop offset="0" stop-color="#fbfff0"/><stop offset=".5" stop-color="#d7ff3e"/><stop offset="1" stop-color="#8bff5a"/></linearGradient><linearGradient id="lg" gradientUnits="userSpaceOnUse" x1="2" y1="28" x2="30" y2="4"><stop offset="0"/><stop offset=".5"/><stop offset="1"/></linearGradient></svg>`;
let h = fs.readFileSync('src/index.html', 'utf8');
h = h.replace(/<template id="logo">[\s\S]*?<\/template>(<svg class="paint"[\s\S]*?<\/svg>)?/, () => svg);
fs.writeFileSync('src/index.html', h);
