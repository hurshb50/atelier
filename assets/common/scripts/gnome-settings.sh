#!/bin/sh
set -eu

if [ -z "${DBUS_SESSION_BUS_ADDRESS:-}" ] \
  && [ ! -S "${XDG_RUNTIME_DIR:-/run/user/$(id -u)}/bus" ]; then
  echo "No D-Bus session; skipping GNOME settings."
  exit 0
fi

set_key() {
  schema=$1
  key=$2
  value=$3
  if gsettings list-schemas | grep -qx "$schema" \
    && gsettings list-keys "$schema" 2>/dev/null | grep -qx "$key"; then
    gsettings set "$schema" "$key" "$value" || true
  fi
}

# Appearance
set_key org.gnome.desktop.interface accent-color "'slate'"
set_key org.gnome.desktop.interface clock-format "'24h'"
set_key org.gnome.desktop.interface clock-show-seconds false
set_key org.gnome.desktop.interface color-scheme "'prefer-dark'"
set_key org.gnome.desktop.interface cursor-theme "'Yaru'"
set_key org.gnome.desktop.interface font-name "'Ubuntu Sans 11'"
set_key org.gnome.desktop.interface monospace-font-name "'Ubuntu Sans Mono 11'"
set_key org.gnome.desktop.interface show-battery-percentage false

if [ -d /usr/share/themes/Yaru-sage-dark ]; then
  set_key org.gnome.desktop.interface gtk-theme "'Yaru-sage-dark'"
  set_key org.gnome.desktop.interface icon-theme "'Yaru-sage-dark'"
fi

# Wallpaper
WALLPAPER="file://$HOME/.local/share/backgrounds/horizontal-wallpaper.jpeg"
set_key org.gnome.desktop.background picture-options "'zoom'"
set_key org.gnome.desktop.background picture-uri "'$WALLPAPER'"
set_key org.gnome.desktop.background picture-uri-dark "'$WALLPAPER'"

# Keyboard
set_key org.gnome.desktop.input-sources xkb-options "['caps:swapescape']"

# Dock
set_key org.gnome.shell.extensions.dash-to-dock dock-position "'BOTTOM'"
set_key org.gnome.shell.extensions.dash-to-dock autohide true
set_key org.gnome.shell.extensions.dash-to-dock autohide-in-fullscreen false
set_key org.gnome.shell.extensions.dash-to-dock background-opacity 0.8
set_key org.gnome.shell.extensions.dash-to-dock click-action "'focus-or-appspread'"
set_key org.gnome.shell.extensions.dash-to-dock dash-max-icon-size 48
set_key org.gnome.shell.extensions.dash-to-dock dock-fixed false
set_key org.gnome.shell.extensions.dash-to-dock extend-height false
set_key org.gnome.shell.extensions.dash-to-dock hot-keys true
set_key org.gnome.shell.extensions.dash-to-dock icon-size-fixed true
set_key org.gnome.shell.extensions.dash-to-dock isolate-locations true
set_key org.gnome.shell.extensions.dash-to-dock isolate-monitors false
set_key org.gnome.shell.extensions.dash-to-dock isolate-workspaces false
set_key org.gnome.shell.extensions.dash-to-dock middle-click-action "'launch'"
set_key org.gnome.shell.extensions.dash-to-dock multi-monitor false
set_key org.gnome.shell.extensions.dash-to-dock preferred-monitor -2
set_key org.gnome.shell.extensions.dash-to-dock preferred-monitor-by-connector "'primary'"
set_key org.gnome.shell.extensions.dash-to-dock running-indicator-dominant-color false
set_key org.gnome.shell.extensions.dash-to-dock running-indicator-style "'DOTS'"
set_key org.gnome.shell.extensions.dash-to-dock scroll-action "'switch-workspace'"
set_key org.gnome.shell.extensions.dash-to-dock scroll-switch-workspace true
set_key org.gnome.shell.extensions.dash-to-dock shift-click-action "'launch'"
set_key org.gnome.shell.extensions.dash-to-dock shift-middle-click-action "'minimize'"
set_key org.gnome.shell.extensions.dash-to-dock show-mounts false
set_key org.gnome.shell.extensions.dash-to-dock show-mounts-network false
set_key org.gnome.shell.extensions.dash-to-dock show-mounts-only-mounted true
set_key org.gnome.shell.extensions.dash-to-dock show-trash false
set_key org.gnome.shell.extensions.dash-to-dock transparency-mode "'DEFAULT'"
set_key org.gnome.shell.extensions.dash-to-dock workspace-agnostic-urgent-windows true

# Touchpad and mouse
set_key org.gnome.desktop.peripherals.touchpad accel-profile "'default'"
set_key org.gnome.desktop.peripherals.touchpad disable-while-typing true
set_key org.gnome.desktop.peripherals.touchpad disable-while-typing-timeout 500
set_key org.gnome.desktop.peripherals.touchpad natural-scroll true
set_key org.gnome.desktop.peripherals.touchpad speed 0.0
set_key org.gnome.desktop.peripherals.touchpad tap-to-click true

set_key org.gnome.desktop.peripherals.mouse accel-profile "'default'"
set_key org.gnome.desktop.peripherals.mouse natural-scroll false
set_key org.gnome.desktop.peripherals.mouse speed 0.0

# Windows
set_key org.gnome.desktop.wm.preferences action-double-click-titlebar "'toggle-maximize'"
set_key org.gnome.desktop.wm.preferences action-middle-click-titlebar "'lower'"
set_key org.gnome.desktop.wm.preferences action-right-click-titlebar "'menu'"
set_key org.gnome.desktop.wm.preferences button-layout "':minimize,maximize,close'"
set_key org.gnome.desktop.wm.preferences focus-mode "'click'"

# Shell
set_key org.gnome.mutter dynamic-workspaces false
set_key org.gnome.mutter experimental-features "['scale-monitor-framebuffer', 'xwayland-native-scaling']"

# Session
set_key org.gnome.desktop.session idle-delay 300
set_key org.gnome.desktop.screensaver lock-delay 0
set_key org.gnome.desktop.calendar show-weekdate false
set_key org.gnome.desktop.notifications show-banners true
set_key org.gnome.desktop.sound event-sounds true
set_key org.gnome.desktop.sound input-feedback-sounds true

# Desktop icons
set_key org.gnome.shell.extensions.ding show-home false
set_key org.gnome.shell.extensions.ding show-trash false
set_key org.gnome.shell.extensions.ding start-corner "'bottom-right'"
