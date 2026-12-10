#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

UUID="magicbook-kbd@mfthesun"
DST="$HOME/.local/share/gnome-shell/extensions/$UUID"

if [ -d "$UUID/schemas" ] && command -v glib-compile-schemas >/dev/null 2>&1; then
  glib-compile-schemas "$UUID/schemas"
fi

mkdir -p "$(dirname "$DST")"
rm -rf "$DST"
cp -a "$UUID" "$DST"

if command -v gnome-extensions >/dev/null 2>&1; then
  gnome-extensions enable "$UUID" 2>/dev/null || true
fi

echo "Установлено в $DST"
echo "Если расширение только что добавлено в сеанс Wayland — выйдите из сеанса и войдите снова."
