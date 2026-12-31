#!/bin/bash
# Проверка команды для ноды: настоящий nginx, подставные нода, systemctl и certbot. Только в одноразовой среде от root.
unset http_proxy https_proxy HTTP_PROXY HTTPS_PROXY ALL_PROXY all_proxy; set -u; D=$(dirname "$(readlink -f "$0")"); T=$(mktemp -d); N=node.test-rhenym.example; export T N PAUSE=0
mkdir -p $T/bin $T/ca /tmp/wssnode/.nym/nym-nodes/n1/config; C=/tmp/wssnode/.nym/nym-nodes/n1/config/config.toml
useradd -M -d /tmp/wssnode wssnode 2>/dev/null; chown -R wssnode /tmp/wssnode; grep -q $N /etc/hosts || echo "127.0.1.1 $N" >>/etc/hosts # как на серверах Contabo: своё имя ведёт на 127.0.1.1
openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj "/CN=$N" -addext "subjectAltName=DNS:$N" -keyout $T/ca/k.pem -out $T/ca/c.pem 2>/dev/null; export CURL_CA_BUNDLE=$T/ca/c.pem
cat >$T/bin/systemctl <<'S'
#!/bin/bash
echo "$*" >>$T/calls
case "$*" in *enable*nginx) pgrep -x nginx >/dev/null || nginx;; "reload nginx") nginx -s reload;; "restart nginx") nginx -s stop; sleep 1; nginx;;
"restart wssnode.service") touch $T/restart; sleep 1;; "is-active"*) [ ! -e $T/dead ];; esac
S
cat >$T/bin/certbot <<'S'
#!/bin/bash
[ "$1" = certonly ] || exit 0; [ -e $T/nocert ] && exit 1; for a; do n=$a; done; mkdir -p /etc/letsencrypt/live/$n; cp $T/ca/c.pem /etc/letsencrypt/live/$n/fullchain.pem; cp $T/ca/k.pem /etc/letsencrypt/live/$n/privkey.pem
S
cat >$T/bin/curl <<'S'
#!/bin/bash
case "$*" in *dns.google*"$N"*) echo "{\"Status\":0,\"Answer\":[{\"name\":\"$N.\",\"type\":1,\"TTL\":60,\"data\":\"$(hostname -I | awk '{print $1}')\"}]}";; *dns.google*in-addr.arpa*) [ -e $T/ptr ] && echo "{\"Answer\":[{\"data\":\"$N.\"}]}";; *dns.google*example.com*) echo '{"Answer":[{"data":"203.0.113.9"}]}';; *ifconfig*) hostname -I | awk '{print $1}';; *) exec /usr/bin/curl "$@";; esac
S
cat >$T/bin/ufw <<'S'
#!/bin/bash
f=$T/ufw; touch $f; case "$1" in status) echo 'Status: active'; echo; sed 's/$/                     ALLOW       Anywhere/' $f;; allow) echo $2 >>$f;; delete) sed -i "\\#^$3\$#d" $f;; esac
S
printf '#!/bin/bash\nexit 0\n' >$T/bin/apt-get; chmod +x $T/bin/*; export PATH=$T/bin:$PATH
printf '[Service]\nUser=wssnode\nExecStart=/opt/nym-node run --id n1\n' >/etc/systemd/system/wssnode.service
fresh() { printf "id = 'n1'\n[modes]\nentry = true\n[host]\npublic_ips = [\n'127.0.0.1',\n]\nhostname = '$1'\n[http]\nbind_address = '[::]:18080'\n[gateway_tasks]\nannounce_wss_port =  0 \n" >$C; chown wssnode $C; echo 22/tcp >$T/ufw; rm -f /etc/nginx/conf.d/rhenym-wss.conf $T/dead $T/nocert $T/calls; rm -rf /etc/letsencrypt/live/$N; touch $T/restart; sleep 1; nginx -s reload 2>/dev/null; }
python3 -I $D/node.py $C $T/restart & P=$!; trap 'kill $P; nginx -s stop 2>/dev/null; rm -rf $T /tmp/wssnode /etc/systemd/system/wssnode.service /etc/nginx/conf.d/rhenym-wss.conf /etc/letsencrypt/live/'$N' /etc/letsencrypt/renewal-hooks/deploy/rhenym-wss; userdel wssnode' EXIT
sed 's/^L=en/L=ru/' $D/../../src/nym-wss.sh >$T/s.sh; go() { DOMAIN=$1 bash $T/s.sh </dev/null 2>&1 | tail -4; }
bad() { echo "ОШИБКА: $1"; exit 1; }
fresh ''; O=$(go $N); echo "$O"; grep -q ГОТОВО <<<"$O" || bad 'с нуля'; grep -q "^announce_wss_port = 9001" $C && grep -q "^hostname = '$N'" $C || bad настройки; [ "$(stat -c %U $C)" = wssnode ] || bad владелец; [ "$(sort $T/ufw | tr '\n' ' ')" = '22/tcp 80/tcp 9001/tcp ' ] || bad "порты: $(cat $T/ufw)"; grep -q 'access_log off' /etc/nginx/conf.d/rhenym-wss.conf || bad журнал
grep -q 'restart wssnode' $T/calls || bad перезапуск; >$T/calls; O=$(go ''); grep -q ГОТОВО <<<"$O" || bad повтор; grep -q restart $T/calls && bad 'лишний перезапуск'; echo 'повтор ок'
sed -i 's/^announce_wss_port.*/announce_wss_port = 0/' $C; touch $T/restart; sleep 1; O=$(go ''); grep -q ГОТОВО <<<"$O" && grep -q 9001 $C || bad 'nginx уже был'; echo 'nginx уже был ок'
fresh ''; touch $T/nocert; S=$(md5sum <$C); O=$(go $N); grep -q 'сертификат не выдан' <<<"$O" && [ "$S" = "$(md5sum <$C)" ] || bad 'без сертификата'; [ "$(cat $T/ufw)" = 22/tcp ] || bad 'порты остались открыты'; echo 'без сертификата ок'
fresh ''; touch $T/dead; S=$(md5sum <$C); sed -i 's/{1..45}/{1..2}/' $T/s.sh; O=$(go $N); grep -q 'прежние настройки возвращены' <<<"$O" && [ "$S" = "$(md5sum <$C)" ] || bad 'нода не встала'; echo 'откат ок'
fresh ''; O=$(go 'bad;rm'); grep -q 'ведёт на' <<<"$O" || bad домен; O=$(go example.com); grep -q 'ведёт на' <<<"$O" || bad чужой; [ "$(cat $T/ufw)" = 22/tcp ] || bad 'порты открыты до проверки'; echo 'домен ок'
fresh ''; O=$(go ''); grep -q 'не нашлось домена' <<<"$O" || bad 'нет домена'
touch $T/ptr; O=$(go ''); grep -q "ГОТОВО: wss://$N" <<<"$O" || bad 'домен по IP'; rm $T/ptr
fresh ''; printf '#!/bin/bash\ncase "$1" in -I) exec /bin/hostname -I;; -f) echo %s;; *) echo node;; esac\n' $N >$T/bin/hostname; chmod +x $T/bin/hostname; O=$(go ''); grep -q "ГОТОВО: wss://$N" <<<"$O" && grep -q "^hostname = '$N'" $C || bad 'домен по имени сервера'; echo 'домен найден сам'; echo ALL OK
