#!/bin/bash
# Rhenym: secure WebSocket (WSS) for a Nym entry node. Ubuntu / Debian, systemd.
L=en; set -u; export LC_ALL=C.UTF-8 DEBIAN_FRONTEND=noninteractive
[ "$(id -u)" = 0 ] || exec sudo DOMAIN="${DOMAIN:-}" bash "$0"
say() { if [ "$L" = ru ]; then echo "$1"; else echo "$2"; fi; }
stop() { echo; say "СТОП: $1" "STOP: $2"; exit 1; }
flag() { sed -nE "s/.*$1[ =]+['\"]?([^ '\"]+).*/\1/p" <<<"$run" | head -1; }

# 1. the node, its settings and its own answers
unit=$(grep -lsE '^ExecStart=.*nym-node[^ ]* .*run' /etc/systemd/system/*.service)
[ "$(grep -c . <<<"$unit")" = 1 ] || stop "нужна ровно одна служба nym-node, найдено: ${unit:-ни одной}" "exactly one nym-node service is needed, found: ${unit:-none}"
svc=$(basename "$unit"); run=$(grep '^ExecStart=' "$unit"); user=$(sed -n 's/^User=//p' "$unit" | head -1)
home=$(getent passwd "${user:-root}" | cut -d: -f6); conf=$(flag --config-file); id=$(flag --id)
[ -n "$conf" ] || conf=$(ls "$home"/.nym/nym-nodes/${id:-*}/config/config.toml 2>/dev/null)
# путь и домен задаёт пользователь ноды: знаки, которые управляют терминалом, в него не выводим
[[ $conf =~ ^[A-Za-z0-9/._\ @+-]*$ ]] || stop "в пути к настройкам ноды есть необычные знаки" "the path of the node config has unusual characters"
[ -f "$conf" ] || stop "не нашли один файл настроек ноды: ${conf:-пусто}" "could not find a single node config: ${conf:-none}"
get() { sed -nE "s/^$1 *= *'?([^' ]*).*/\1/p" "$conf" | head -1; }
api=http://127.0.0.1:$(sed -n '/^\[http\]/,/^\[/p' "$conf" | sed -nE "s/^bind_address *=.*:([0-9]+)'.*/\1/p" | head -1)/api/v1
ask() { curl -s -m 5 "$api/$1"; }
up() { [ "$(curl -s -o /dev/null -m 4 --http1.1 -w '%{http_code}' -H 'Connection: Upgrade' -H 'Upgrade: websocket' -H 'Sec-WebSocket-Version: 13' -H 'Sec-WebSocket-Key: MTIzNDU2Nzg5MDEyMzQ1Ng==' "$@")" = 101 ]; }
ws=$(ask gateway/client-interfaces/mixnet-websockets | grep -oE '"ws_port": *[0-9]+' | grep -oE '[0-9]+$'); ws=${ws:-9000}
ask roles | grep -q '"gateway_enabled": *true' && up "http://127.0.0.1:$ws/" || stop "нода не отвечает или не принимает подключения клиентов: включите режим entry-gateway" "the node does not answer or does not accept clients: turn on the entry-gateway mode"
port=$(get announce_wss_port); [[ $port =~ ^[1-9][0-9]{3,4}$ ]] && [ "$port" -ge 1024 ] && [ "$port" -le 65535 ] || [ "$port" = 443 ] || port=9001
say "Нода: $svc, настройки: $conf" "Node: $svc, config: $conf"

# 2. the domain that leads to this server: from DOMAIN=, the node config, the name of the server or its IP
dns() { curl -s -m 10 "https://dns.google/resolve?name=$1&type=$2" | grep -oE '"data": *"[^"]+"' | cut -d'"' -f4 | sed 's/\.$//' | tail -1; }
ip=$(curl -4 -s -m 10 https://ifconfig.me); mine=" $(hostname -I) $ip "; name=
leads() { [[ $1 =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*$ ]] || return 1; to=$(dns "$1" A); to=${to//[^a-z0-9.:-]/?}; [ -n "$to" ] || to=$(getent ahostsv4 "$1" | cut -d' ' -f1 | head -1); [ -n "$to" ] && [[ $mine == *" $to "* ]]; }
own=${DOMAIN:-$(get hostname)}; own=${own,,}; own=${own//[^a-z0-9.-]/?}
if [ -n "$own" ]; then
  leads "$own" && name=$own || stop "домен $own ведёт на «${to:-никуда}», а не на этот сервер. Исправьте его запись A или укажите другой: DOMAIN=имя bash $0" "$own leads to '${to:-nowhere}', not to this server. Fix its A record or set another: DOMAIN=name bash $0"
else
  for n in $(hostname -f 2>/dev/null) $(hostname) $(dns "$(awk -F. '{print $4"."$3"."$2"."$1}' <<<"$ip").in-addr.arpa" PTR); do leads "${n,,}" && { name=${n,,}; break; }; done
  [ -n "$name" ] || stop "у этого сервера не нашлось домена. Направьте домен на IP ${ip:-сервера} и запустите: DOMAIN=имя bash $0" "no domain found for this server. Point a domain to IP ${ip:-of the server} and run: DOMAIN=name bash $0"
fi
say "Домен: $name" "Domain: $name"

# 3. certificate and nginx in front of the node; whatever already works stays as it is
works() { up --resolve "$name:$port:127.0.0.1" "https://$name:$port/"; }
# порты открываем только теперь, когда нода и домен проверены; если дальше что-то не выйдет, те, что открыли мы, закрываем
opened=()
gate() { ufw status 2>/dev/null | grep -q '^Status: active' || return 0; for p in 80 "$port"; do ufw status | grep -qE "^$p(/tcp)? +ALLOW" || { ufw allow "$p/tcp" >/dev/null && opened+=("$p"); }; done; }
shut() { for p in "${opened[@]}"; do ufw delete allow "$p/tcp" >/dev/null; done; opened=(); }
trap shut EXIT; gate
if ! works; then
  say "Ставим nginx и сертификат…" "Installing nginx and the certificate…"
  { apt-get update -q && apt-get install -yq nginx certbot python3-certbot-nginx; } </dev/null >/dev/null 2>&1 || stop "nginx или certbot не установились" "nginx or certbot did not install"
  site=/etc/nginx/conf.d/rhenym-wss.conf; live=/etc/letsencrypt/live/$name
  nginx -t 2>/dev/null || stop "в настройках nginx уже есть ошибка, её покажет команда: nginx -t" "nginx already has an error in its config, see: nginx -t"
  systemctl enable -q --now nginx || stop "nginx не запустился, возможно, порт 80 занят другой программой" "nginx did not start, port 80 may be in use"
  say "Сертификат выдаёт Let's Encrypt. Продолжая, вы принимаете его условия: https://letsencrypt.org/repository/ . Отменить: Ctrl+C в течение 10 секунд" "The certificate comes from Let's Encrypt. By going on you accept its terms: https://letsencrypt.org/repository/ . To cancel, press Ctrl+C within 10 seconds"; sleep "${PAUSE:-10}"
  { [ -s "$live/fullchain.pem" ] && openssl x509 -checkend 86400 -noout -in "$live/fullchain.pem" >/dev/null 2>&1; } || certbot certonly --nginx -n --keep-until-expiring --agree-tos --register-unsafely-without-email -d "$name" </dev/null || stop "сертификат не выдан. Откройте порт 80 в панели хостинга и повторите" "no certificate. Open port 80 at your hosting provider and try again"
  mkdir -p /etc/letsencrypt/renewal-hooks/deploy; printf '#!/bin/sh\nsystemctl reload nginx\n' >/etc/letsencrypt/renewal-hooks/deploy/rhenym-wss; chmod 755 /etc/letsencrypt/renewal-hooks/deploy/rhenym-wss
  if [ ! -e "$site" ] && nginx -T 2>/dev/null | grep -qE "^\s*listen\s+(\S*:)?$port\b"; then
    certbot renew -q </dev/null; systemctl restart nginx; works || stop "порт $port уже настроен в nginx, но не отвечает для $name. Проверьте сертификат и настройки: nginx -T" "port $port is already set up in nginx but does not answer for $name. Check: nginx -T"
  else
    old=; [ -e "$site" ] && { old=$(mktemp) && cp -p "$site" "$old" || stop "не удалось сохранить прежнюю настройку $site" "could not back up $site"; }
    v6=; [ -e /proc/net/if_inet6 ] && v6="listen [::]:$port ssl;"
    cat >"$site" <<CONF
server {
    listen $port ssl; $v6
    server_name $name;
    access_log off;
    error_log /dev/null crit;
    ssl_certificate $live/fullchain.pem;
    ssl_certificate_key $live/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    location / {
        proxy_pass http://127.0.0.1:$ws;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "Upgrade";
        proxy_set_header X-Forwarded-For \$remote_addr;
        proxy_read_timeout 1h;
        proxy_send_timeout 1h;
    }
}
CONF
    nginx -t 2>/dev/null && systemctl reload nginx && sleep 2 && works || { if [ -n "$old" ]; then cp -p "$old" "$site"; else rm -f "$site"; fi; systemctl reload nginx; stop "WSS не заработал, настройки nginx возвращены" "WSS did not start, the nginx config is restored"; }
  fi
fi

# 4. the node tells the network about it
told() { ask gateway/client-interfaces/mixnet-websockets | grep -qE "\"wss_port\": *$port\b" && ask host-information | grep -qF "\"$name\""; }
if ! told; then
  # папка ноды принадлежит её пользователю: он мог бы подложить ссылку вместо файла. Поэтому пишем в неё от его имени, а копию держим в папке root
  as() { if [ "${user:-root}" = root ]; then "$@"; else runuser -u "$user" -- "$@"; fi; }
  as test -w "$conf" || stop "пользователь ${user:-root} не может менять $conf. Впишите сами: announce_wss_port = $port, hostname = '$name'" "user ${user:-root} cannot change $conf. Set it yourself: announce_wss_port = $port, hostname = '$name'"
  save=$(mktemp -d /root/rhenym-wss-XXXXXX)/config.toml && as cat "$conf" >"$save" && [ -s "$save" ] || stop "не удалось сохранить копию настроек ноды" "could not back up the node config"
  back() { as tee "$conf" <"$save" >/dev/null; }
  as sed -i -E "s/^announce_wss_port *=.*/announce_wss_port = $port/; s/^hostname *=.*/hostname = '$name'/" "$conf"
  say "Перезапускаем ноду…" "Restarting the node…"; systemctl restart "$svc"
  for _ in {1..45}; do sleep 2; told && break; done
  if ! systemctl is-active -q "$svc"; then back; systemctl restart "$svc"; stop "нода не запустилась, прежние настройки возвращены" "the node did not start, its config is restored"; fi
  told || stop "нода работает, но не объявила домен или порт. Уберите --hostname и --announce-wss-port из $unit" "the node runs but does not announce the domain or port. Remove --hostname and --announce-wss-port from $unit"
fi
trap - EXIT
echo; say "ГОТОВО: wss://$name:$port. Порты 80 и $port должны быть открыты и в панели хостинга" "DONE: wss://$name:$port. Ports 80 and $port must be open at your hosting provider too"
