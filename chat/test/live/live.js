(async () => {
  const me = location.host[0], A = me === 'a', L = window.Live, t00 = Date.now(), $ = (s, r = document) => [...r.querySelectorAll(s)], sleep = ms => new Promise(r => setTimeout(r, ms));
  const wait = async (what, f, ms = 90000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await f(); if (v) return v; await sleep(150); } throw Error('не дождался: ' + what); };
  const log = t => L.log(`${me} ${Math.round((Date.now() - t00) / 1000)}с ${t}`), put = (k, v = '1') => L.put(k, v), get = (k, ms = 180000) => wait('шаг ' + k, () => L.get(k), ms);
  const btn = (t, all) => $('button').filter(b => (b.textContent.trim() === t || b.getAttribute('aria-label') === t) && (all || !b.disabled)).at(-1), click = async t => (await wait('кнопка ' + t, () => btn(t))).click();
  const fill = (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
  const msg = t => $('.m').find(e => e.querySelector('p')?.textContent === t), say = async t => { fill($('.write textarea')[0], t); await click('Отправить'); }, st = (t, n, ms) => wait(`${t} → ${n}`, () => +(msg(t)?.querySelector('.tick')?.dataset.s) >= n, ms), sees = (t, ms) => wait('текст ' + t, () => msg(t), ms), gone = (t, ms) => wait('исчезло ' + t, () => !msg(t), ms);
  const del = async (t, how) => { (await sees(t)).click(); await click(how); };
  const face = async (sel, hue) => { const c = document.createElement('canvas'); c.width = c.height = 300; const x = c.getContext('2d'); x.fillStyle = `hsl(${hue} 70% 45%)`; x.fillRect(0, 0, 300, 300); x.fillStyle = '#fff'; x.beginPath(); x.arc(150, 150, 80, 0, 7); x.fill(); const f = new File([await new Promise(r => c.toBlob(r, 'image/jpeg'))], 'f.jpg', { type: 'image/jpeg' }), d = new DataTransfer(); d.items.add(f); const i = (await wait('выбор фото', () => $('dialog input[type=file]')[0])); i.files = d.files; i.dispatchEvent(new Event('change')); await wait('картинка', () => $('dialog .av').some(e => /blob:/.test(e.getAttribute('style')))); };
  const run = async (name, f) => { const t = Date.now(); try { await f(); log(`✓ ${name} (${((Date.now() - t) / 1000).toFixed(1)} с)`); } catch (e) { log(`✗ ${name}: ${e.message}`); throw e; } };
  try {
    await run('вход и подключение', async () => {
      await wait('слова', () => $('.words li').length === 24); const w = $('.words li').map(e => e.textContent); await click('Дальше'); await wait('проверка', () => $('.field').length === 3); for (const f of $('.field')) fill(f.querySelector('input'), w[+f.querySelector('span').textContent.match(/\d+/)[0] - 1]);
      await click('Проверить'); put(me + 'name', (await wait('имя', () => $('output')[0])).textContent); fill($('input[placeholder="Например, Марина"]')[0], A ? 'Тест А' : 'Тест Б'); for (const p of $('input[type=password]')) fill(p, 'live-test-1'); await click('Создать аккаунт'); await wait('сеть', () => $('.state')[0]?.dataset.s === 'online', 240000); log($('.state')[0].textContent); put(me + 'up');
    });
    await get((A ? 'b' : 'a') + 'up', 300000);
    if (A) {
      await run('поиск по имени', async () => { const n = L.get('bname'); await sleep(4000); await click('Найти или добавить'); for (let i = 0; ; i++) { fill($('dialog input')[0], n); await click('Найти'); if (await wait('контакт', () => $('.found')[0], 15000).catch(() => 0)) break; if (i > 4) throw Error('нет в каталоге'); } $('.found')[0].click(); await wait('чат', () => $('.write')[0]); });
      await run('сообщение: отправлено → просмотрено', async () => { await say('раз'); await st('раз', 1); await st('раз', 3); }); put('s1');
      await get('home'); await run('доставлено, но ещё не открыто', async () => { await say('два'); await st('два', 2); await sleep(3000); if (msg('два').querySelector('.tick').dataset.s !== '2') throw Error('статус ' + msg('два').querySelector('.tick').dataset.s); }); put('opened'); await run('после открытия: просмотрено', () => st('два', 3));
      await run('удаление своего у обоих', async () => { await del('раз', 'Удалить у обоих'); put('d1'); await get('d1ok'); }); await sees('от Б'); await run('удаление чужого у обоих', async () => { await del('от Б', 'Удалить у обоих'); put('d2'); await get('d2ok'); });
      await run('моя картинка у собеседника', async () => { await click('Настройки'); await face('', 200); await click('Закрыть'); put('f1'); await get('f1ok'); });
      history.back(); await sleep(800); await run('группа, картинка, частота', async () => { await click('Новая группа'); fill($('dialog input')[0], 'Проба'); $('.pick input')[0].click(); await click('Создать группу'); await wait('чат группы', () => $('.who')[0]?.textContent.includes('Проба')); await click('О контакте'); await face('', 20); const s = $('select')[0]; s.value = '30'; await click('Сохранить изменения'); put('g1'); await get('g1ok'); });
      await run('админ удаляет сообщение участника', async () => { await del('в группе', 'Удалить у всех участников'); put('g2'); await get('g2ok'); });
      await say('админ на связи'); await run('статус в группе: просмотрено, без кнопки', async () => { await st('админ на связи', 3); if ($('.again').length) throw Error('кнопка осталась'); });
      await click('Настройки'); await click('Тёмная тема'); await click('Закрыть');
    } else {
      await run('приём и принятие чата', async () => { (await wait('запрос', () => $('.list button').find(b => /Хочет написать/.test(b.textContent)), 180000)).click(); await click('Принять'); await sees('раз'); }); await get('s1'); history.back(); await sleep(800); put('home');
      await get('opened'); (await wait('чат', () => $('.list button')[0])).click(); await sees('два'); await get('d1'); await gone('раз', 120000); put('d1ok'); await say('от Б'); await st('от Б', 2); await get('d2'); await gone('от Б', 120000); put('d2ok');
      await get('f1'); await wait('картинка собеседника', () => /blob:/.test($('.who .av')[0].getAttribute('style')), 120000); put('f1ok'); history.back(); await sleep(800);
      await get('g1'); (await wait('приглашение', () => $('.list button').find(b => /Вас зовут/.test(b.textContent)), 120000)).click(); await click('Вступить'); await wait('картинка группы', () => /blob:/.test($('.who .grp')[0]?.getAttribute('style')), 120000); await click('О контакте'); await wait('частота', () => /30 секунд/.test($('dialog')[0].textContent)); await click('Закрыть'); await say('в группе'); await wait('отсчёт', () => /^0:\d\d$/.test($('.go')[0].textContent)); log('✓ отсчёт на кнопке: ' + $('.go')[0].textContent); put('g1ok'); await get('g2'); await gone('в группе', 120000); put('g2ok');
    }
    log('ГОТОВО');
  } catch (e) { log('СТОП ' + e.message); }
})();
