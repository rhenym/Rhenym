#!/bin/bash
# Собирает полный исходный код кошелька Rhenym: берёт открытую основу, накладывает изменения из этой папки и переносит чат.
# Запуск: ./wallet/apply.sh [папка]     нужны git, Node.js 24, npm
set -e; here="$(cd "$(dirname "$0")" && pwd)"; out="${1:-$here/work}"
base=${BASE:-https://github.com/kansensus2/nym-android-wallet}; tag=android-v1.2.24-r3; commit=8f7948d09d9345e4c0d7753e59b896fef1c4cdee
[ -e "$out" ] && { echo "Папка уже есть: $out"; exit 1; }
git -c core.autocrlf=false clone --depth 1 --branch "$tag" "$base" "$out"
[ "$(git -C "$out" rev-parse HEAD)" = "$commit" ] || { echo "Основа не та, ожидался коммит $commit"; exit 1; }
while read -r f; do [ -z "$f" ] || rm -f "$out/$f"; done < "$here/deleted.txt"
cp -R "$here/nym-wallet/." "$out/nym-wallet/"
cd "$here/../chat"; npm ci; node tools/models.mjs; node build.mjs; node tools/to-wallet.mjs "$out/nym-wallet"
echo "Готово: $out/nym-wallet. Дальше по разделу «Сборка» в ANDROID.md"
