#!/usr/bin/env python3
"""rhenym-anchor: управление опорным участником."""
import json, os, socket, subprocess, sys, unicodedata
SOCK = os.environ.get('RHENYM_SOCK', '/run/rhenym-anchor/ctl')
HELP = '''rhenym-anchor                     состояние
rhenym-anchor join ИМЯ-ГРУППЫ     вступить в открытую группу
rhenym-anchor trust ВАШЕ-ИМЯ      принимать приглашения от этого человека (для закрытых групп)
rhenym-anchor untrust ИМЯ         больше не принимать
rhenym-anchor leave ИМЯ-ГРУППЫ    выйти из группы
rhenym-anchor log                 журнал
rhenym-anchor restart             перезапустить
rhenym-anchor uninstall           удалить программу и её данные'''
STATE = {'online': 'в сети Nym', 'connecting': 'подключается к Nym', 'offline': 'нет связи, повторяет', 'starting': 'запускается'}


def clean(x):
    """Названия и имена пишут чужие люди: управляющие знаки до терминала root не доходят."""
    if isinstance(x, str):
        return ''.join(c for c in x if unicodedata.category(c)[0] != 'C')
    if isinstance(x, list):
        return [clean(i) for i in x]
    return {k: clean(v) for k, v in x.items()} if isinstance(x, dict) else x


def ask(cmd, arg=''):
    s = socket.socket(socket.AF_UNIX)
    s.settimeout(90)
    try:
        s.connect(SOCK)
    except OSError:
        sys.exit('Программа ещё запускается или остановлена. Подождите минуту и посмотрите журнал: rhenym-anchor log')
    s.sendall(json.dumps({'cmd': cmd, 'arg': arg}).encode() + b'\n')
    r = json.loads(s.makefile().readline())
    r = clean(r)
    if 'error' in r:
        sys.exit(r['error'])
    return r['ok']


def status():
    s = ask('status')
    if 'name' not in s:
        return print('Запускается')
    print('Имя:      ', s['name'])
    print('Связь:    ', STATE.get(s['state'], s['state']) + (', нода не пропускает сообщения' if s['health'] == 'bad' else '') + (' | нода ' + s['node'] if s['node'] else ''))
    print('Доверяет: ', ', '.join(s['trust']) or 'никому')
    for g in s['groups']:
        st = {'req': f'приглашение от {g["by"]}, не принято', 'closed': 'закрыта для нас'}.get(g['state'])
        if not st:
            st = f'опорный участник, соседей {g["near"]}, сообщений {g["events"]}' if g['mesh'] and g['anchor'] else 'группа ещё не на сетке, просто участник' if not g['mesh'] else 'получает список участников'
        print(f'Группа:    {g["title"]} ({g["name"]}), участников {g["members"]}: {st}')
    for n in s['wish']:
        print('Ждём ответа от группы', n)
    if s['note']:
        print('Заметка:  ', s['note'])


if os.environ.get('RHENYM_SOCK') is None and os.geteuid() != 0:
    sys.exit('Нужны права root: sudo rhenym-anchor …')
a = sys.argv[1:] or ['status']
if a[0] == 'status':
    status()
elif a[0] in ('join', 'trust', 'untrust', 'leave') and len(a) == 2:
    print(ask(a[0], a[1]))
elif a[0] == 'log':
    subprocess.call(['journalctl', '-u', 'rhenym-anchor', '-n', '50', '--no-pager'])
elif a[0] == 'restart':
    sys.exit(subprocess.call(['systemctl', 'restart', 'rhenym-anchor']))
elif a[0] == 'uninstall':
    if input('Удалить программу, её имя и сохранённую переписку? Введите «да»: ').strip().lower() != 'да':
        sys.exit('Отменено')
    subprocess.call(['systemctl', 'disable', '--now', 'rhenym-anchor'])
    subprocess.call(['rm', '-rf', '/etc/systemd/system/rhenym-anchor.service', '/opt/rhenym-anchor', '/var/lib/rhenym-anchor', '/usr/local/bin/rhenym-anchor'])
    subprocess.call(['systemctl', 'daemon-reload'])
    subprocess.call(['userdel', 'rhenym'])
    print('Удалено. Google Chrome остался, убрать его: apt remove google-chrome-stable')
else:
    print(HELP)
