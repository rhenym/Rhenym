(async () => {
  const me = location.host[0], A = 'ace'.includes(me), L = window.Live, t00 = Date.now(), $ = (s, r = document) => [...r.querySelectorAll(s)], sleep = ms => new Promise(r => setTimeout(r, ms));
  const wait = async (what, f, ms = 90000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await f(); if (v) return v; await sleep(150); } throw Error('не дождался: ' + what); };
  const log = t => L.log(`${me} ${Math.round((Date.now() - t00) / 1000)}с ${t}`), put = (k, v = '1') => L.put(k, v), get = (k, ms = 180000) => wait('шаг ' + k, () => L.get(k), ms);
  const btn = (t, all) => $('button').filter(b => (b.textContent.trim() === t || b.getAttribute('aria-label') === t) && (all || !b.disabled)).at(-1), click = async t => (await wait('кнопка ' + t, () => btn(t))).click();
  const fill = (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
  const msg = t => $('.m').find(e => e.querySelector('p')?.textContent === t), say = async t => { fill($('.write textarea')[0], t); await click('Отправить'); }, st = (t, n, ms) => wait(`${t} → ${n}`, () => +(msg(t)?.querySelector('.tick')?.dataset.s) >= n, ms), sees = (t, ms) => wait('текст ' + t, () => msg(t), ms), gone = (t, ms) => wait('исчезло ' + t, () => !msg(t), ms);
  const del = async (t, how) => { (await sees(t)).click(); await click(how); };
  const face = async (sel, hue) => { const c = document.createElement('canvas'); c.width = c.height = 300; const x = c.getContext('2d'); x.fillStyle = `hsl(${hue} 70% 45%)`; x.fillRect(0, 0, 300, 300); x.fillStyle = '#fff'; x.beginPath(); x.arc(150, 150, 80, 0, 7); x.fill(); const f = new File([await new Promise(r => c.toBlob(r, 'image/jpeg'))], 'f.jpg', { type: 'image/jpeg' }), d = new DataTransfer(); d.items.add(f); const i = (await wait('выбор фото', () => $('dialog input[type=file]')[0])); i.files = d.files; i.dispatchEvent(new Event('change')); await wait('картинка', () => $('dialog .av').some(e => /blob:/.test(e.getAttribute('style')))); };
  const run = async (name, f) => { const t = Date.now(); try { await f(); log(`✓ ${name} (${((Date.now() - t) / 1000).toFixed(1)} с)`); } catch (e) { log(`✗ ${name}: ${e.message}`); throw e; } };
  const cfg = window.LIVE?.[A ? 0 : 1];
  const enter = async () => {
    if (cfg) { await wait('вход', () => $('#own')[0]); $('#own')[0].click(); fill(await wait('поле', () => $('#phrase')[0]), cfg.p); await click('Дальше'); }
    else { await wait('слова', () => $('.words li').length === 24); const w = $('.words li').map(e => e.textContent); await click('Дальше'); await wait('проверка', () => $('.field').length === 3); for (const f of $('.field')) fill(f.querySelector('input'), w[+f.querySelector('span').textContent.match(/\d+/)[0] - 1]); await click('Проверить'); }
    const n = (await wait('имя', () => $('output')[0])).textContent; put(me + 'name', n); if (cfg && n !== cfg.name) throw Error('другое имя ' + n); fill($('input[placeholder="Например, Марина"]')[0], cfg?.nick || (A ? 'Тест А' : 'Тест Б')); if (cfg?.hide) $('.gate .check input')[0].click();
    $('.gate .check input').at(-1).click(); (await wait('создать', () => btn('Войти') || btn('Создать аккаунт'))).click(); await wait('сеть', () => $('.state')[0]?.dataset.s === 'online', 240000);
  };
  const odessa = async () => { for (let i = 0; i < 4; i++) { $('.state')[0].click(); await click('Семейство'); (await wait('Odessa', () => $('.pick button').find(b => /Odessa/.test(b.textContent) && !b.disabled), 60000)).click(); if (await wait('нода', () => !$('dialog').length, 60000).catch(() => 0)) break; } await sleep(1500); await wait('сеть Odessa', () => $('.state')[0].dataset.s === 'online' && /Odessa|contabo/.test($('.state')[0].textContent), 240000); };
  const meet = async () => { if (A) { await click('Найти или добавить'); fill($('dialog input')[0], L.get((me === 'a' ? 'b' : me === 'c' ? 'd' : 'f') + 'name')); await click('Найти'); (await wait('контакт', () => $('.found')[0], 60000)).click(); await wait('чат', () => $('.write')[0]); } else { (await wait('запрос', () => $('.list button').find(b => /Хочет написать/.test(b.textContent)), 240000)).click(); await click('Принять'); } };
  try {
    if (!A && L.get('left')) { await wait('сеть', () => $('.state')[0]?.dataset.s === 'online', 240000); log('вернулся без пароля'); (await wait('чат', () => $('.list button')[0])).click(); await sees('ты где?', 600000); log('✓ «ты где?» дошло после возвращения'); return; }
    await run('вход без пароля', enter); log($('.state')[0].textContent); put(me + 'up'); await get((A ? 'd' : 'c') + 'up', 400000); if (A) await sleep(3000);
    await meet(); if (A) { await say('раз'); await st('раз', 2, 120000); log('✓ раз'); put('go'); await get('left', 60000); await sleep(3000);
      let last = ''; const t0 = Date.now(), T = setInterval(() => { const s = $('.state')[0].textContent; if (s !== last) { last = s; L.log(`  ${Math.round((Date.now() - t0) / 1000)}с ${s}`); } }, 300);
      await say('ты где?'); await st('ты где?', 2, 1500000); log(`✓ доставлено через ${Math.round((Date.now() - t0) / 1000)} с`); await sleep(3000); clearInterval(T); log('ГОТОВО');
    } else { await sees('раз', 200000); await get('go', 200000); await sleep(1500); put('left'); L.away(660000); }
  } catch (e) { log('СТОП ' + e.message); }
})();
