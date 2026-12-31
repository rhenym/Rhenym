#!/bin/bash
# Собирает один файл установки dist/rhenym-anchor.sh
set -e; cd "$(dirname "$0")/.."; t=$(mktemp -d); cp dist/anchor.html server/anchor.py server/ctl.py server/rhenym-anchor.service "$t"
{ cat server/head.sh; tar -czf - --owner=0 --group=0 -C "$t" . | base64 -w 120; } > dist/rhenym-anchor.sh; rm -rf "$t"; bash -n server/head.sh; ls -la dist/rhenym-anchor.sh
