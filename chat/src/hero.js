// 8-битные персонажи: вид, цвета и мелкие детали вычисляются из ключа, поэтому у человека он всегда один и тот же.
// Рисуем левую половину 12x12, правая зеркальна. A цвет, B тень, C светлый, D второй цвет, W белый, K тёмный.
const T = {
  cat: '......|.A....|.AA...|.ADAAA|.AAAAA|.AWKAA|.AWKAA|DAAAAD|.AAACK|..AAAA|..BAAA|..A.BB',
  robot: '......|......|.BBBBB|.AAAAA|DAWWAA|DAWKAA|.AAAAA|.ABKKK|.AAAAA|...BBB|.AAADD|.A.AAA',
  frog: '......|.AAA..|.AWK..|.AWKAA|AAAAAA|AAAAAA|AKAAAA|AAKKKK|.ACCCC|..CCCC|.AACCC|AAA.AA',
  owl: '......|.A....|.AA...|.AAAAA|.AWWWA|.AWKWA|.AWWWD|BAAAAD|BACACA|BAACAC|.AAAAA|..DD..',
  octopus: '......|...AAA|..AAAA|.AAACA|.AAAAA|.AWKAA|.AWKAA|.AAAAA|.AAAAK|AABAAB|A.A.AA|A.A..A',
  slime: '......|......|......|....AA|...ACA|..ACAA|..AAAA|.AAWKA|.AAWKA|.AAAAA|AAAAKK|BBBBBB',
  wizard: '....DD|....DD|...DDD|..DDDC|.DDDDD|DDDDDD|..CCCC|..CKCC|..CCCB|..WWWW|.AWWWW|AAAWWW',
  knight: '.....D|...DDD|..BBBB|.BWWWB|.BWWWB|.BKKKK|.BWKWB|.BWWWB|..BWWB|.AABBB|AAAAAD|A.AAAD',
  cyclops: '.D....|.DD...|..DAAA|.AAAAA|.AAAWW|.AAWWK|.AAWWK|.AAAWW|.AAAAA|.AAKWK|..AAAA|..A.BB',
  bear: '......|.AA...|.ADA..|.AAAAA|.AAAAA|.AAKAA|.AAAAC|.AAACK|.AAACC|..AAAK|.BAAAA|.AA.BB',
  chick: '.....D|....DD|...AAA|..AAAA|..AKAA|..AAAD|..AAAD|.BAAAA|.BBACA|..AACC|...AAA|....D.',
  dragon: '..D...|..DD..|..AAAA|.AAAAA|.AWKAA|.AWKAA|D.AAAA|DDAAKA|DDACCC|DAACCC|.AACCC|.AA.BB',
  fox: '.A....|.AA...|.ADA..|.AAAAA|.AAAAA|AAKAAA|AWWAAA|.WWWAA|..WWWK|...WWW|..AABA|..AA.B',
};
// остальные 87 видов собраны из нарисованных деталей: голова, верх, глаза, рот, тело
const HEAD = [
  ['...AAA', '.AAAAA', '.AAAAA', '.AAAAA', '.AAAAA', '..AAAA'], ['.AAAAA', '.AAAAA', '.AAAAA', '.AAAAA', '.AAAAA', '.AAAAA'],
  ['..AAAA', 'AAAAAA', 'AAAAAA', 'AAAAAA', 'AAAAAA', '.AAAAA'], ['...AAA', '..AAAA', '..AAAA', '..AAAA', '..AAAA', '...AAA'],
  ['....AA', '...AAA', '..AAAA', '.AAAAA', 'AAAAAA', '.AAAAA'], ['..AAAA', '.AAAAA', '.AAAAA', '.AAAAA', '..AAAA', '...AAA'],
];
const TOP = {
  ears: '|.A....|.AA...|.ADA..', bunny: '..A...|.AD...|.AD...|..AAAA', round: '|.AA...|ADDA..|.AAA..', horns: 'D.....|D.....|DD....|.DD...', ram: '|.DDD..|D..D..|D.DD..', ant1: '....DD|....DD|.....B|', ant2: '.D....|.DB...|...B..|...B..',
  mohawk: '.....D|....DD|....DD|....DD', crown: '|.D..DD|.DD.DD|.DDDDD', tophat: '..DDDD|..DDDD|..WWWW|DDDDDD', cap: '|..DDDD|.DDDDD|DDDDDD', flower: '....DD|...DWW|....DD|.....B', leaf: '..B...|..BB.B|...BBB|.....B', spikes: '|.D.D.D|.DDDDD|', hair: '|..DDDD|.DDDDD|.DDDDD',
  bun: '....DD|...DDD|..DDDD|.DDDDD', helmet: '.....W|..BBBB|.BBBBB|.BDDDD', cone: '.....D|....WW|....DD|...WWW', horn1: '.....W|.....W|....WW|', fin: '.....B|....BB|...BBB|..B...', flame: '.....D|..D.DD|..DDDD|..DWWW', antlers: 'D.D...|DDD...|..DD..|...D..', plume: '...D..|...DD.|....DD|.....D', tuft: '|....A.|...AAA|',
};
const EYE = [
  [, , '..KAAA', '..KAAA'], [, , '.AWKAA', '.AWKAA'], [, , , '.AKKAA'], [, '...AWW', '...AWK', '...AWW'], [, , '.KKKAK', '.KWKKK'], [, , '.KKKKK', '.KDDDD'], [, '.KAAAA', '.AKKAA', '.AWKAA'], [, , '.WWWAA', '.WKWAA'], [, '...AAK', '..KAAA', '..KAAA'], [, , '..WAAA', '.WKWAA'],
];
const MOUTH = [
  [, , , , '..KAAA', '..AKKK'], [, , , , , '...KKK'], [, , , , '..KKKK', '..WKWK'], [, , , , '...CCK', '...CCC'], [, , , , '....DD', '.....D'], [, , , , '...DDD', '...DKD'], [, , , , '.....K', '.....K'], [, , , , '..WWWW', '..WWWK'], [, , , , '..KKKK', '..WAAA'], [, , , , '...KKK', '....DD'], [, , , , '..KKKC', '.....K'],
];
const BODY = [
  ['..AAAA', '.AAAAA', '..A.BB'], ['..AAAC', '.AAACC', '..AA.B'], ['..DDDD', '.ADDDD', '..BB..'], ['..DDDD', '.DDDDD', 'DDDDDD'], ['..BBBB', '.BBDBB', '..BB..'], ['D.AAAA', 'DDAAAA', '.D.A..'], ['.AAAAA', 'A.A.AA', 'A.A..A'], ['.AAAAA', 'AAAAAA', 'BBBBBB'], ['..KKWW', '.KKKWD', '..KK..'], ['.DAAAA', 'DDAAAA', 'DDAA.B'], ['..DWDW', '.AWDWD', '..BB..'],
];
const HUMAN = ['tophat', 'cap', 'hair', 'bun', 'helmet', 'crown'], tops = Object.keys(TOP), skin = new Set();
for (let i = 0; i < 87; i++) {
  const t = tops[i % tops.length], r = Math.floor(i / tops.length), human = HUMAN.includes(t), g = Array.from({ length: 12 }, () => [...'......']);
  const put = (row, y) => row && [...row].forEach((c, x) => { if (c !== '.') g[y][x] = c; });
  const head = HEAD[human ? [0, 1, 5, 0][r] : (i * 5 + r) % 6], eye = EYE[(i * 3 + r * 4) % 10], mouth = MOUTH[human ? [0, 7, t === 'cap' ? 0 : 10, 1][(i + r) % 4] : (i * 7 + r * 3) % 11], body = BODY[human ? [2, 3, 4, 8, 10][(i + r) % 5] : (i * 4 + r * 5) % 11];
  body.forEach((x, y) => put(x, y + 9)); head.forEach((x, y) => put(x, y + 3)); TOP[t].split('|').forEach(put);
  for (const p of [eye, mouth]) p.forEach((x, y) => x && [...x].forEach((c, j) => { if (c !== '.' && (c !== 'A' || g[y + 3][j] !== '.') && (g[y + 3][j] !== '.' || c === 'D')) g[y + 3][j] = c; }));
  const k = t + r; T[k] = g.map(x => x.join('')).join('|'); if (human) skin.add(k);
}
const kinds = Object.keys(T), cache = new Map();
export function hero(pub) {
  if (cache.has(pub)) return cache.get(pub);
  const b = pub.match(/../g).map(x => parseInt(x, 16)), kind = kinds[(b[2] * 256 + b[3]) % kinds.length], h = Math.round((b[4] * 256 + b[5]) / 65536 * 24) * 15, h2 = (h + [40, 90, 150, 200, 270][b[6] % 5]) % 360, s = 52 + b[7] % 28, bg = (h + [140, 180, 220][b[8] % 3]) % 360;
  const face = ['#f4d3b0', '#c98d63', '#8d5a3b', '#e9b98f'][b[9] % 4];
  const pal = { A: skin.has(kind) ? face : `hsl(${h} ${s}% 56%)`, B: `hsl(${h} ${s}% 35%)`, C: kind === 'wizard' || skin.has(kind) ? face : `hsl(${h} ${s}% 80%)`, D: `hsl(${h2} 72% 60%)`, W: '#f8f5ee', K: '#1b1723' };
  const g = T[kind].split('|').map(r => [...r + [...r].reverse().join('')]);
  if (b[10] % 3 === 0) for (const r of g) for (let x = 6; x < 11; x++) if (r[x] === 'K' && r[x + 1] === 'W') [r[x], r[x + 1]] = ['W', 'K']; // взгляд в сторону
  if (b[11] % 4 === 0) { const y = g.findLastIndex ? g.findLastIndex(r => r.slice(3, 9).filter(c => c === 'A').length >= 4) : -1; if (y > 8) for (let x = 2; x < 10; x++) if (g[y][x] === 'A') g[y][x] = 'D'; } // пояс или шарф
  const c = document.createElement('canvas'); c.width = c.height = 14; const x = c.getContext('2d'); x.fillStyle = `hsl(${bg} 34% 24%)`; x.fillRect(0, 0, 14, 14);
  x.fillStyle = `hsl(${bg} 34% 29%)`; for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) if ((i + j) % 2 && (b[12] & 1 ? i > 9 : j > 9)) x.fillRect(j, i, 1, 1);
  g.forEach((r, i) => r.forEach((p, j) => { if (pal[p]) { x.fillStyle = pal[p]; x.fillRect(j + 1, i + 2, 1, 1); } }));
  const u = c.toDataURL(); cache.set(pub, u); return u;
}
export const _kinds = kinds, _T = T;
