// открывает чат с тестовым аккаунтом и отправляет стикер, дальше проверяем руками
(() => { const w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s), b = t => [...document.querySelectorAll('button')].find(e => e.textContent.trim() === t || e.getAttribute('aria-label') === t), till = async f => { for (;;) { const x = f(); if (x) return x; await w(400); } };
  (async () => { await till(() => /В сети/.test(q('.state')?.textContent)); await w(1500); const had = q('.list li button .mid');
    if (had) had.closest('button').click(); else { b('Найти или добавить').click(); (await till(() => q('dialog input'))).value = 'vapag-hogak-63'; b('Найти').click(); (await till(() => q('.found'))).click(); }
    (await till(() => b('Стикеры'))).click(); (await till(() => b('Привет'))).click(); await w(1500); b('Стикеры').click(); })(); })();
