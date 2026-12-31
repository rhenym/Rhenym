#!/bin/bash
# Rhenym, опорный участник для сервера. Запуск: sudo bash rhenym-anchor.sh
# Ставит отдельную службу. Ноду Nym, её настройки и файрвол не трогает, портов наружу не открывает.
set -euo pipefail
die() { echo; echo "Остановлено: $*" >&2; exit 1; }
[ "$(id -u)" = 0 ] || die "нужны права root. Запустите: sudo bash $0"
[ "$(uname -m)" = x86_64 ] || die "нужен сервер x86_64"
command -v apt-get >/dev/null && command -v systemctl >/dev/null || die "нужна Ubuntu или Debian с systemd"
free=$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo); disk=$(df -Pm /var/lib | awk 'NR==2{print $4}'); procs=$(ls -d /proc/[0-9]* | wc -l)
echo "Свободно памяти: $free МБ, места: $disk МБ, процессов: $procs"
[ "$free" -ge 1000 ] || die "свободной памяти меньше 1000 МБ. Чтобы не мешать ноде, программа не ставится"
[ "$disk" -ge 3000 ] || die "мало места на диске, нужно 3 ГБ"
if [ "$procs" -gt 2000 ]; then echo; echo "Внимание: процессов необычно много. Чаще всего встречаются:"; ps -eo comm= | sort | uniq -c | sort -rn | awk 'NR<=5'; echo "Из них завершившихся, но не убранных (зомби): $(ps -eo stat= | grep -c '^Z' || true)"; echo; fi
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
at=$(awk '/^__FILES__$/{print NR+1; exit}' "$0"); tail -n "+$at" "$0" | base64 -d | tar -xzf - -C "$tmp" || die "файл повреждён, скопируйте его ещё раз"
command -v python3 >/dev/null || { apt-get update -q; apt-get install -yq python3; }
if [ ! -x /usr/bin/google-chrome-stable ]; then
  echo "Ставим Google Chrome с сайта Google (около 150 МБ)…"; command -v curl >/dev/null || { apt-get update -q; apt-get install -yq curl; }
  command -v gpg >/dev/null || { apt-get update -q; apt-get install -yq gpg; }
  # Берём из хранилища Google: пакет apt сверяет с подписью, а ключ подписи мы сверяем с отпечатком, который Google опубликовала
  curl -fsSL --proto '=https' -o "$tmp/google.asc" https://dl.google.com/linux/linux_signing_key.pub || die "ключ Google не скачался"
  want=EB4C1BFD4F042F6DDDCCEC917721F63BD38B4796; mkdir -m 700 "$tmp/gpg"; g() { gpg --homedir "$tmp/gpg" --batch --quiet "$@"; }
  g --import "$tmp/google.asc" && g --export "$want" >"$tmp/google.gpg" && [ -s "$tmp/google.gpg" ] || die "ключ Google не тот, что ожидался. Chrome не ставим"
  list=/etc/apt/sources.list.d/rhenym-chrome.list; key=/etc/apt/keyrings/rhenym-chrome.gpg; mkdir -p -m 755 /etc/apt/keyrings; install -m 644 "$tmp/google.gpg" "$key"; echo "deb [arch=amd64 signed-by=$key] https://dl.google.com/linux/chrome/deb/ stable main" >"$list"
  ok=1; { apt-get update -q && DEBIAN_FRONTEND=noninteractive apt-get install -yq --no-install-recommends google-chrome-stable; } || ok=
  rm -f "$list" "$key"; [ -n "$ok" ] && [ -x /usr/bin/google-chrome-stable ] || die "Chrome не установился" # дальше его обновляет собственная запись Chrome
fi
id rhenym >/dev/null 2>&1 || useradd --system --user-group --home-dir /var/lib/rhenym-anchor --no-create-home --shell /usr/sbin/nologin rhenym
systemctl stop rhenym-anchor 2>/dev/null || true
install -d -m 755 /opt/rhenym-anchor; install -m 644 "$tmp/anchor.html" "$tmp/anchor.py" /opt/rhenym-anchor/; install -m 755 "$tmp/ctl.py" /usr/local/bin/rhenym-anchor; install -m 644 "$tmp/rhenym-anchor.service" /etc/systemd/system/
systemctl daemon-reload; systemctl enable -q rhenym-anchor; systemctl start rhenym-anchor
echo "Запускаем…"; for _ in $(seq 60); do sleep 2; [ -S /run/rhenym-anchor/ctl ] && break; done
[ -S /run/rhenym-anchor/ctl ] || { journalctl -u rhenym-anchor -n 20 --no-pager; die "служба не запустилась, журнал выше"; }
echo; rhenym-anchor status; echo; echo "Готово. Дальше:"; echo "  открытая группа:  rhenym-anchor join ИМЯ-ГРУППЫ"; echo "  закрытая группа:  rhenym-anchor trust ВАШЕ-ИМЯ, затем пригласите в чате имя, которое указано выше"; echo "  состояние:        rhenym-anchor"
exit 0
__FILES__
