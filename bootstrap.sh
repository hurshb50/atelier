#!/usr/bin/env bash

set -euo pipefail

REPOSITORY_URL="${ATELIER_REPOSITORY_URL:-https://github.com/hurshb50/atelier.git}"
DOTFILES_DIRECTORY="${HOME}/.dotfiles"

function usage() {
    cat <<'EOF'
Usage: bootstrap.sh <desktop|server>

Bootstrap a fresh Ubuntu machine with an atelier profile.

Arguments:
  desktop  Provision a desktop machine.
  server   Provision a server machine.

Options:
  -h, --help  Show this help.
EOF
}

function fail() {
    printf '%s\n' "$1" >&2
    exit 1
}

function install_prerequisites() {
    if command -v git >/dev/null 2>&1 && command -v curl >/dev/null 2>&1; then
        return
    fi

    sudo apt-get update
    sudo apt-get install -y --no-install-recommends ca-certificates curl git tar
}

function install_mise() {
    export PATH="${HOME}/.local/bin:${PATH}"

    if command -v mise >/dev/null 2>&1; then
        return
    fi

    curl -fsSL https://mise.run | sh
    export PATH="${HOME}/.local/bin:${PATH}"
}

function print_next_steps() {
    local profile="$1"

    printf '\n'

    if [[ "$profile" == "desktop" ]]; then
        cat <<'EOF'
Next steps:
1. Start a new shell: exec "$SHELL" -l
2. Sign in to the 1Password app.
3. Enable system authentication in Settings -> Security.
4. In Settings -> Developer, enable command-line interface integration and SSH agent.
5. Keep 1Password in the system tray.
6. Run:
   cd ~/.dotfiles
   mise run setup-authentication
   mise run doctor
EOF
    else
        cat <<'EOF'
Next steps:
1. Start a new shell: exec "$SHELL" -l
2. Sign in to 1Password command-line interface:
   op account add --address my.1password.com --email you@example.com
   eval $(op signin)
   op vault list
3. Run:
   cd ~/.dotfiles
   mise run setup-authentication
   mise run doctor
EOF
    fi
}

function main() {
    local profile="${1:-}"

    if [[ "$profile" == "-h" || "$profile" == "--help" ]]; then
        usage
        return
    fi

    if [[ "$profile" != "desktop" && "$profile" != "server" ]]; then
        usage >&2
        fail "Unknown profile: ${profile:-missing}"
    fi

    install_prerequisites
    install_mise

    mise -E "$profile" bootstrap \
        --from "$REPOSITORY_URL" \
        --from-dir "$DOTFILES_DIRECTORY" \
        --force-dotfiles \
        --save-env \
        --yes

    print_next_steps "$profile"
}

main "$@"
