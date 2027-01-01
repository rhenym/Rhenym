// Голосовые сообщения: запись с микрофона и проигрывание. Само сообщение уходит как обычный файл с пометкой v.
export const VOICE_MAX = 300, BARS = 48;
const RATE = 16000; // бит в секунду: минута речи занимает около 120 КБ
// d: длительность в секундах, w: громкость для рисунка, 48 значений от 0 до f. Прислать могут что угодно, поэтому проверяем
export const cleanVoice = v => v && Number.isInteger(v.d) && v.d > 0 && v.d <= 3600 && typeof v.w === 'string' && /^[0-9a-f]{48}$/.test(v.w) ? { d: v.d, w: v.w } : null;
/** Сколько секунд поместится в файл такого размера: с запасом, потому что кодек держит скорость лишь в среднем. */
export const voiceRoom = bytes => Math.min(VOICE_MAX, Math.floor(bytes / (RATE / 8 * 1.4)));
/** Вид записи узнаём по самим байтам, словам отправителя не верим. */
export function voiceType(u) {
  const is = (at, ...b) => b.every((x, i) => u[at + i] === x);
  return is(0, 0x1a, 0x45, 0xdf, 0xa3) ? 'audio/webm' : is(4, 0x66, 0x74, 0x79, 0x70) ? 'audio/mp4' : is(0, 0x4f, 0x67, 0x67, 0x53) ? 'audio/ogg' : null;
}
export function wave(levels) {
  const o = Array(BARS).fill(0), n = levels.length; if (!n) return '0'.repeat(BARS);
  for (let i = 0; i < BARS; i++) for (let j = Math.floor(i * n / BARS); j < Math.max(Math.floor(i * n / BARS) + 1, Math.floor((i + 1) * n / BARS)); j++) o[i] = Math.max(o[i], levels[Math.min(j, n - 1)]);
  const top = Math.max(.02, ...o); return o.map(x => Math.round(Math.sqrt(x / top) * 15).toString(16)).join('');
}
const KINDS = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];
export const canRecord = () => !!(globalThis.navigator?.mediaDevices?.getUserMedia && globalThis.MediaRecorder);

/** Одна запись. room: предел в байтах, done: запись остановилась сама (кончилось место, пропал микрофон). */
export async function record(room, done) {
  const st = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const off = () => st.getTracks().forEach(t => t.stop()); let ac;
  try {
    const type = KINDS.find(t => MediaRecorder.isTypeSupported(t)), r = new MediaRecorder(st, { ...(type && { mimeType: type }), audioBitsPerSecond: RATE }), parts = [], levels = []; let size = 0, t0 = performance.now(), ms = 0;
    ac = new AudioContext(); const an = ac.createAnalyser(); an.fftSize = 2048; ac.createMediaStreamSource(st).connect(an); ac.resume().catch(() => {}); const buf = new Float32Array(an.fftSize);
    const ear = setInterval(() => { an.getFloatTimeDomainData(buf); let p = 0; for (const x of buf) p += x * x; levels.push(Math.sqrt(p / buf.length)); }, 50);
    const end = new Promise(ok => { r.onstop = ok; });
    const stop = () => { if (!ms) { ms = performance.now() - t0; clearInterval(ear); if (r.state !== 'inactive') r.stop(); off(); ac.close().catch(() => {}); } };
    const ended = end.then(stop), auto = () => { if (!ms) { stop(); done?.(); } };
    r.ondataavailable = e => { if (e.data.size) { parts.push(e.data); size += e.data.size; } if (size > room - RATE / 4) auto(); };
    r.onerror = auto; st.getAudioTracks()[0].onended = auto; r.onstart = () => { if (!ms) t0 = performance.now(); }; r.start(500);
    return { stop, levels, get sec() { return (ms || performance.now() - t0) / 1000; }, async result() { stop(); await ended; const u = new Uint8Array(await new Blob(parts).arrayBuffer()), t = voiceType(u); if (!t) throw Error('Запись не получилась. Попробуйте ещё раз'); return { u, name: t === 'audio/mp4' ? 'voice.m4a' : t === 'audio/ogg' ? 'voice.ogg' : 'voice.webm', mime: t, v: { d: Math.max(1, Math.round(ms / 1000)), w: wave(levels) } }; } };
  } catch (e) { off(); ac?.close().catch(() => {}); throw e; }
}

/** Открыть запись и узнать её настоящую длину. В записи из браузера длины нет, и перемотка не работает, пока её не дочитать до конца. */
async function tune(au, url, wait = 3000) {
  await new Promise((ok, no) => { au.onloadedmetadata = ok; au.onerror = no; au.src = url; });
  if (!Number.isFinite(au.duration)) { await new Promise(ok => { const f = setTimeout(ok, wait); au.ondurationchange = () => { if (Number.isFinite(au.duration)) { clearTimeout(f); ok(); } }; au.currentTime = 1e7; }); au.ondurationchange = null; }
  return Number.isFinite(au.duration) && au.duration > 0 ? au.duration : 0;
}
/** Длина записи в секундах, 0: узнать не удалось. Телефон, который давно не играл звук, отвечает не сразу, поэтому ждём долго. */
export async function voiceLength(u) { const type = voiceType(u), au = new Audio(), url = URL.createObjectURL(new Blob([u], { type: type || '' })); try { au.preload = 'auto'; return type ? await tune(au, url, 20000) : 0; } catch { return 0; } finally { au.onerror = null; au.removeAttribute('src'); URL.revokeObjectURL(url); } }

/** Проигрыватель один на всё приложение: новая запись останавливает прежнюю. */
export const player = {
  on: null,
  /** tell(доля, играет ли) вызывается при каждом изменении */
  async play(id, u, d, from, tell, alive) {
    this.stop(); const type = voiceType(u); if (!type) throw Error('Не удалось открыть запись');
    const au = new Audio(), url = URL.createObjectURL(new Blob([u], { type })), me = this.on = { id, au, url, tell, d }, say = () => { if (this.on === me) tell(Math.min(1, au.currentTime / me.d), !au.paused); };
    au.ontimeupdate = () => { if (this.on === me && !alive()) this.stop(); else say(); }; au.onplay = au.onpause = say; au.onended = () => { if (this.on === me) this.stop(); };
    try {
      const d = await tune(au, url); if (this.on !== me) return; if (d) me.d = d;
      au.currentTime = Math.min(from, .99) * me.d; au.onerror = () => { if (this.on === me) this.stop(); }; await au.play();
    } catch (e) { const mine = this.on === me; if (mine) this.stop(); if (mine && e?.name !== 'AbortError') throw Error('Не удалось открыть запись'); }
  },
  toggle() { const a = this.on?.au; if (a) a.paused ? a.play().catch(() => {}) : a.pause(); },
  seek(x) { const o = this.on; if (o) { o.au.currentTime = Math.min(x, .99) * o.d; o.tell(x, !o.au.paused); } },
  stop() { const o = this.on; if (!o) return; this.on = null; o.au.pause(); o.au.removeAttribute('src'); URL.revokeObjectURL(o.url); o.tell(0, false); },
};
