#!/usr/bin/env bash
set -euo pipefail

apply=false
dry_run=false
purge=false

for argument in "$@"; do
    case "$argument" in
        --dry-run)
            dry_run=true
            ;;
        --yes)
            apply=true
            ;;
        --purge-data)
            purge=true
            ;;
        *)
            printf 'Unknown argument: %s\n' "$argument" >&2
            exit 1
            ;;
    esac
done

if [ "$dry_run" = true ]; then
    apply=false
fi

if [ "$apply" = true ]; then
    echo "Teardown mode: apply"
else
    echo "Teardown mode: dry run"
fi

run() {
    if [ "$apply" = true ]; then
        "$@"
    else
        printf '[dry-run]'
        printf ' %q' "$@"
        printf '\n'
    fi
}

remove_path() {
    path=$1

    if [ -e "$path" ] || [ -L "$path" ]; then
        run rm -rf "$path"
    else
        printf 'skip (missing): %s\n' "$path"
    fi
}

remove_system_path() {
    path=$1

    if [ -e "$path" ] || [ -L "$path" ]; then
        run sudo rm -rf "$path"
    else
        printf 'skip (missing): %s\n' "$path"
    fi
}

remove_data_path() {
    path=$1

    if [ "$purge" = true ]; then
        remove_path "$path"
    elif [ -e "$path" ] || [ -L "$path" ]; then
        printf 'skip (requires --purge-data): %s\n' "$path"
    fi
}

remove_package() {
    package=$1

    if dpkg-query -W -f='${Status}' "$package" 2>/dev/null | grep -q "install ok installed"; then
        run sudo apt-get purge -y "$package"
    else
        printf 'skip (not installed): %s\n' "$package"
    fi
}

remove_snap() {
    package=$1

    if command -v snap > /dev/null 2>&1 && snap list "$package" > /dev/null 2>&1; then
        run sudo snap remove "$package"
    else
        printf 'skip (snap missing): %s\n' "$package"
    fi
}

remove_flatpak() {
    application=$1

    if command -v flatpak > /dev/null 2>&1 && flatpak info "$application" > /dev/null 2>&1; then
        run flatpak uninstall -y "$application"
    else
        printf 'skip (flatpak missing): %s\n' "$application"
    fi
}

# 2026-12-08: Chrome was replaced by Brave.
LEGACY_APT_PACKAGES=(google-chrome-stable zoxide)

# 2026-12-08: No legacy snaps yet.
LEGACY_SNAPS=()

# 2026-12-08: No legacy flatpaks yet.
LEGACY_FLATPAKS=()

# 2026-12-08: Chrome repository, keyring, and install paths.
LEGACY_SYSTEM_PATHS=(
    /usr/share/keyrings/google-chrome.gpg
    /etc/apt/sources.list.d/google-chrome.list
    /etc/apt/sources.list.d/google-chrome.sources
    /etc/apt/trusted.gpg.d/google-chrome.gpg
    /etc/opt/chrome
    /opt/google/chrome
)

for package in "${LEGACY_APT_PACKAGES[@]}"; do
    remove_package "$package"
done

for package in "${LEGACY_SNAPS[@]}"; do
    remove_snap "$package"
done

for application in "${LEGACY_FLATPAKS[@]}"; do
    remove_flatpak "$application"
done

for path in "${LEGACY_SYSTEM_PATHS[@]}"; do
    remove_system_path "$path"
done

zed_app="$HOME/.local/zed.app"
zed_bin="$HOME/.local/bin/zed"
zed_desktop="$HOME/.local/share/applications/dev.zed.Zed.desktop"

# 2026-12-08: Zed install-script files, replaced by mise.
if [ -e "$zed_app" ] || [ -L "$zed_app" ]; then
    legacy_zed=true
else
    legacy_zed=false
fi

if [ -f "$zed_desktop" ]; then
    if [ "$legacy_zed" = true ] && ! grep -q "mise/installs" "$zed_desktop" 2>/dev/null; then
        remove_path "$zed_desktop"
    else
        printf 'skip (not legacy): %s\n' "$zed_desktop"
    fi
fi

remove_path "$zed_app"

if [ -e "$zed_bin" ] || [ -L "$zed_bin" ]; then
    remove_zed_bin=false

    if [ "$legacy_zed" = true ]; then
        remove_zed_bin=true
    elif [ -L "$zed_bin" ] && readlink "$zed_bin" | grep -q "zed.app"; then
        remove_zed_bin=true
    fi

    if [ "$remove_zed_bin" = true ]; then
        remove_path "$zed_bin"
    else
        printf 'skip (not legacy): %s\n' "$zed_bin"
    fi
fi

# 2026-12-08: oh-my-posh install-script files, replaced by mise.
remove_path "$HOME/bin/oh-my-posh"
remove_path "$HOME/.local/bin/oh-my-posh"

# 2026-12-08: ble.sh nightly install, replaced by a Git clone.
blesh_dir="$HOME/.local/share/blesh"

if [ -d "$blesh_dir/.git" ]; then
    printf 'skip (git repo): %s\n' "$blesh_dir"
else
    remove_path "$blesh_dir"
fi

# User data is only removed with --purge-data.
remove_data_path "$HOME/.config/google-chrome"
remove_data_path "$HOME/.cache/google-chrome"

remove_data_path "$HOME/.config/zed"
remove_data_path "$HOME/.local/share/zed"
remove_data_path "$HOME/.cache/zed"

remove_data_path "$HOME/.config/oh-my-posh"
remove_data_path "$HOME/.cache/oh-my-posh"

remove_data_path "$HOME/.cache/blesh"
remove_data_path "$HOME/.local/state/blesh"

remove_data_path "$HOME/.config/vite-plus"
remove_data_path "$HOME/.local/share/vite-plus"

if [ "$purge" = false ]; then
    echo "User data was not removed. Add --purge-data."
fi

if [ "$apply" = false ]; then
    echo "Dry run complete. Add --yes to apply."
fi
