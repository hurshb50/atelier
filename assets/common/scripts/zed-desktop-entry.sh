#!/usr/bin/env bash
set -euo pipefail

mise_bin="${MISE_BIN:-mise}"
zed_bin="$("$mise_bin" which zed 2>/dev/null || command -v zed || true)"

if [ -z "$zed_bin" ]; then
  echo "Zed is not installed; skipping desktop entry."
  exit 0
fi

if [ ! -x "$zed_bin" ]; then
  echo "Zed binary is not executable: $zed_bin" >&2
  exit 1
fi

app_dir="$(dirname "$(dirname "$zed_bin")")"
desktop_source="$app_dir/share/applications/dev.zed.Zed.desktop"
icon_source="$app_dir/share/icons/hicolor/512x512/apps/zed.png"

if [ ! -f "$desktop_source" ]; then
  echo "Zed desktop file not found: $desktop_source" >&2
  exit 1
fi

if [ ! -f "$icon_source" ]; then
  icon_source="$app_dir/share/icons/hicolor/1024x1024/apps/zed.png"
fi

destination="$HOME/.local/share/applications/dev.zed.Zed.desktop"
install -d "$HOME/.local/share/applications"

sed \
  -e "s|^TryExec=.*|TryExec=$zed_bin|" \
  -e "s|^Exec=zed|Exec=$zed_bin|" \
  -e "s|^Icon=.*|Icon=$icon_source|" \
  "$desktop_source" > "$destination"

chmod 0644 "$destination"
