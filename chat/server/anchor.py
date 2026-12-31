#!/usr/bin/env python3
"""Опорный участник Rhenym: держит страницу чата в браузере без экрана и принимает команды программы rhenym-anchor.
Портов наружу не открывает: браузер управляется через канал, команды приходят через файл-сокет на этой же машине."""
import json, os, queue, re, shutil, signal, socket, subprocess, sys, threading, time

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.environ.get('RHENYM_DATA', '/var/lib/rhenym-anchor')
SOCK = os.environ.get('RHENYM_SOCK', '/run/rhenym-anchor/ctl')
CHROME = os.environ.get('RHENYM_CHROME', '/usr/bin/google-chrome-stable')
PAGE = os.environ.get('RHENYM_PAGE', 'file://' + os.path.join(HERE, 'anchor.html'))
NAME = re.compile(r'^[a-z]{5}-[a-z]{5}-\d\d$')
FLAGS = ('--headless=new --no-first-run --no-default-browser-check --disable-gpu --disable-extensions --disable-sync --disable-component-update '
         '--disable-background-networking --disable-default-apps --disable-breakpad --mute-audio --password-store=basic --disable-dev-shm-usage '
         '--disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows '
         '--js-flags=--max-old-space-size=512 --disk-cache-size=50000000 --remote-debugging-pipe').split()
# браузеру незачем разговаривать с Google
FLAGS.append('--host-resolver-rules=' + ', '.join(f'MAP {d} ~NOTFOUND' for d in ('*.google.com', '*.googleapis.com', '*.gstatic.com', '*.gvt1.com')))


# место на диске нужнее ноде: сверх этих пределов опорный участник останавливается
LIMIT, SPARE = 4_000_000_000, 1_000_000_000


def log(*a):
    print(*a, flush=True)


class Browser:
    """Протокол управления Chrome через два канала: сообщения JSON, разделённые нулевым байтом."""

    def __init__(self):
        r1, w1 = os.pipe()
        r2, w2 = os.pipe()

        def fds():
            a, b = os.dup(r1), os.dup(w2)
            hi_a, hi_b = 60, 61
            os.dup2(a, hi_a), os.dup2(b, hi_b)
            os.dup2(hi_a, 3), os.dup2(hi_b, 4)

        extra = os.environ.get('RHENYM_FLAGS', '').split()
        self.p = subprocess.Popen([CHROME, *FLAGS, *extra, '--user-data-dir=' + os.path.join(DATA, 'browser'), 'about:blank'],
                                  preexec_fn=fds, pass_fds=(3, 4), stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        os.close(r1), os.close(w2)
        self.out, self.inp = os.fdopen(w1, 'wb', 0), os.fdopen(r2, 'rb', 0)
        self.n, self.wait, self.lock = 0, {}, threading.Lock()
        threading.Thread(target=self.read, daemon=True).start()
        t = next(t for t in self.call('Target.getTargets')['targetInfos'] if t['type'] == 'page')
        self.sid = self.call('Target.attachToTarget', {'targetId': t['targetId'], 'flatten': True})['sessionId']
        self.call('Page.navigate', {'url': PAGE}, True)
        for _ in range(120):
            if self.js('document.readyState === "complete" && !!window.anchor'):
                return
            time.sleep(.5)
        raise RuntimeError('страница не загрузилась')

    def read(self):
        buf = b''
        while True:
            try:
                d = self.inp.read(65536)
            except OSError:
                d = b''
            if not d:
                for q in list(self.wait.values()):
                    q.put({'error': {'message': 'браузер остановился'}})
                return
            buf += d
            *full, buf = buf.split(b'\0')
            for m in full:
                m = json.loads(m)
                q = self.wait.pop(m.get('id'), None)
                if q:
                    q.put(m)

    def call(self, method, params=None, page=False, timeout=60):
        q = queue.Queue()
        with self.lock:
            self.n += 1
            i = self.n
            self.wait[i] = q
            m = {'id': i, 'method': method, 'params': params or {}}
            if page:
                m['sessionId'] = self.sid
            self.out.write(json.dumps(m).encode() + b'\0')
        try:
            r = q.get(timeout=timeout)
        except queue.Empty:
            self.wait.pop(i, None)
            raise RuntimeError('браузер не отвечает')
        if 'error' in r:
            raise RuntimeError(r['error']['message'])
        return r['result']

    def js(self, code, timeout=60):
        r = self.call('Runtime.evaluate', {'expression': code, 'awaitPromise': True, 'returnByValue': True}, True, timeout)
        if 'exceptionDetails' in r:
            e = r['exceptionDetails'].get('exception', {})
            raise RuntimeError((e.get('description') or e.get('value') or 'ошибка').split('\n')[0].removeprefix('Error: '))
        return r['result'].get('value')

    def fn(self, name, *a, timeout=60):
        return self.js(f'anchor.{name}({", ".join(json.dumps(x) for x in a)})', timeout)


def crowded():
    """Почему сейчас нельзя работать, или пустая строка."""
    if shutil.disk_usage(DATA).free < SPARE:
        return 'на диске меньше 1 ГБ свободного места'
    size = 0
    for d, _, fs in os.walk(DATA):
        for f in fs:
            try:
                size += os.lstat(os.path.join(d, f)).st_blocks * 512
            except OSError:
                pass
    return 'данные заняли больше 4 ГБ' if size > LIMIT else ''


def secret(name, make):
    path = os.path.join(DATA, name)
    if not os.path.exists(path):
        fd = os.open(path + '.new', os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, 'w') as f:
            f.write(make())
        os.replace(path + '.new', path)
    return open(path).read().strip()


def trusted():
    try:
        return [x for x in open(os.path.join(DATA, 'trust.txt')).read().split() if NAME.match(x)]
    except OSError:
        return []


def save_trust(l):
    path = os.path.join(DATA, 'trust.txt')
    with open(path + '.new', 'w') as f:
        f.write('\n'.join(l) + '\n')
        f.flush()
        os.fsync(f.fileno())
    os.replace(path + '.new', path)


def answer(b, m):
    c, x = m.get('cmd'), str(m.get('arg', '')).strip().lower()
    if c == 'status':
        return b.fn('status')
    if c == 'join':
        return b.fn('join', x)
    if c == 'leave':
        return b.fn('leave', x)
    if c == 'trust':
        if not NAME.match(x):
            raise RuntimeError('Имя выглядит так: babab-babab-11')
        l = trusted() + ([] if x in trusted() else [x])
        b.fn('trust', l)
        save_trust(l)
        return 'Приглашения от ' + x + ' будут приниматься'
    if c == 'untrust':
        l = [n for n in trusted() if n != x]
        b.fn('trust', l)
        save_trust(l)
        return 'Приглашения от ' + x + ' больше не принимаются'
    raise RuntimeError('Неизвестная команда')


def serve(b):
    if os.path.exists(SOCK):
        os.unlink(SOCK)
    s = socket.socket(socket.AF_UNIX)
    s.bind(SOCK)
    os.chmod(SOCK, 0o600)
    s.listen(4)

    def one(c):
        with c:
            c.settimeout(90)
            try:
                r = {'ok': answer(b, json.loads(c.makefile().readline()))}
            except Exception as e:
                r = {'error': str(e)}
            try:
                c.sendall(json.dumps(r).encode() + b'\n')
            except OSError:
                pass

    while True:
        threading.Thread(target=one, args=(s.accept()[0],), daemon=True).start()


def main():
    os.umask(0o077)
    why = crowded()
    if why:
        time.sleep(600)  # служба запустит нас снова: не чаще раза в десять минут
        raise RuntimeError(why)
    b = Browser()

    def stop(*_):
        raise SystemExit(0)

    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
    try:
        b.fn('start', secret('phrase.txt', lambda: b.fn('phrase')), trusted(), timeout=180)
        threading.Thread(target=serve, args=(b,), daemon=True).start()
        log('Запущено, имя', b.fn('status')['name'])
        was, bad, seen = None, 0, time.monotonic()
        while True:
            time.sleep(30)
            if time.monotonic() - seen > 600:
                seen = time.monotonic()
                why = crowded()
                if why:
                    raise RuntimeError(why)
            if b.p.poll() is not None:
                raise RuntimeError('браузер закрылся')
            try:
                s = b.fn('status', timeout=30)
                bad = 0
            except RuntimeError as e:
                bad += 1
                log('Нет ответа:', e)
                if bad >= 3:
                    raise
                continue
            now = (s['state'], len(s['groups']))
            if now != was:
                log('Связь:', s['state'], '| групп:', len(s['groups']))
                was = now
    finally:
        try:
            b.fn('stop', timeout=8)
            b.call('Browser.close', timeout=5)
        except Exception:
            pass
        try:
            b.p.wait(8)
        except subprocess.TimeoutExpired:
            b.p.kill()


if __name__ == '__main__':
    try:
        main()
    except RuntimeError as e:
        log('Остановлено:', e)
        sys.exit(1)
