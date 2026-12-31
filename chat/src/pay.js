// Переводы NYM. Чат только договаривается: просит адрес, показывает сумму. Подписывает и отправляет кошелёк, на своём экране.
import { bech32 } from '@scure/base';
const text = (s, n) => typeof s === 'string' ? s.replace(/[\p{Cc}\p{Cf}]/gu, ' ').trim().slice(0, n) : '', ID = /^[0-9a-f]{24}$/;
export function nymAddr(a) { try { const d = bech32.decode(a); return d.prefix === 'n' && bech32.fromWords(d.words).length === 20 ? a : ''; } catch { return ''; } }
/** Сумма в NYM: до шести знаков после точки, больше нуля. */
export const amount = s => { s = String(s ?? '').trim().replace(',', '.'); return /^\d{1,9}(\.\d{1,6})?$/.test(s) && +s > 0 ? s.replace(/^0+(?=\d)/, '').replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') : ''; };
// k: ask хочу перевести, дай адрес; req переведи мне, адрес приложен; sent перевод ушёл. r — на какую карточку это ответ
export function cleanPay(x) {
  if (!x || !['ask', 'req', 'sent'].includes(x.k)) return null; const o = { k: x.k, a: amount(x.a), n: text(x.n, 140) }; if (ID.test(x.r)) o.r = x.r;
  if (x.k !== 'ask' && !(o.to = nymAddr(x.to))) return null; if (x.k !== 'req' && !o.a) return null;
  if (x.k === 'sent') { if (!/^[0-9A-F]{64}$/i.test(x.h)) return null; o.h = x.h.toUpperCase(); } return o;
}
export const payText = p => (p.k === 'sent' ? 'Перевод: ' : p.k === 'req' ? 'Просьба о переводе: ' : 'Хочет перевести: ') + (p.a ? p.a + ' NYM' : 'NYM');
export const payBody = p => payText(p) + (p.n ? `\n${p.n}` : '') + (p.to && p.k === 'req' ? `\n${p.to}` : '') + (p.h ? `\n${p.h}` : '');
export const pays = {
  // карточка, на которую ответили, больше не ждёт; в группе просьба остаётся в силе для остальных
  payDone(p, m) { if (!m.pay?.r) return; const x = this.chats[p].find(y => y.id === m.pay.r); if (x?.pay && x.pay.k !== 'sent' && !!x.out !== !!m.out && (m.out || !this.me.groups[p])) {
    // о чужом переводе знаем только со слов собеседника: сумма и адрес должны хотя бы совпасть с просьбой
    if (m.pay.k !== 'sent') x.pay.done = 'addr'; else if (m.out) x.pay.done = 'paid'; else if (m.pay.to === x.pay.to && (!x.pay.a || +m.pay.a >= +x.pay.a)) x.pay.done = 'told';
  } },
  payAddr(p) { return this.me.contacts[p]?.pay || null; },
  // перевод, за которым человек ушёл в кошелёк: ждём оттуда ответ, даже если чат тем временем закроют
  async payStart(p, pay, r) { const id = this.payId(); this.me.pays = { [id]: { p, to: pay.to, r, at: Date.now() } }; await this.saveMe(); return id; },
  async payEnd(x) {
    const w = x && this.me.pays?.[x.id]; if (!w) return null; this.me.pays = {}; await this.saveMe();
    if (!this.thread(w.p) || this.thread(w.p).state !== 'ok') return null; await this.send(w.p, '', { pay: { k: 'sent', a: x.amount, to: x.to, h: x.hash, r: w.r } }); return w.p;
  },
};
