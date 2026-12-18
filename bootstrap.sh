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

function ui_ansi_enabled() {
    local fd="$1"

    [[ -t "$fd" ]] || return 1
    [[ "${TERM-}" != "dumb" ]] || return 1

    return 0
}

function ui_color_enabled() {
    local fd="$1"

    ui_ansi_enabled "$fd" || return 1
    [[ -z "${NO_COLOR-}" ]] || return 1

    return 0
}

function ui_unicode_enabled() {
    local fd="$1"
    local locale

    ui_ansi_enabled "$fd" || return 1
    [[ "${TERM-}" != "linux" ]] || return 1
    locale="${LC_ALL:-${LC_CTYPE:-${LANG-}}}"
    [[ -z "$locale" || "$locale" == *[Uu][Tt][Ff]* ]]
}

function ui_style() {
    local fd="$1"
    local code="$2"
    local text="$3"

    if ui_ansi_enabled "$fd"; then
        printf '\033[%sm%s\033[0m' "$code" "$text"
    else
        printf '%s' "$text"
    fi
}

function ui_glyph() {
    local fd="$1"
    local name="$2"
    local glyph

    if ui_unicode_enabled "$fd"; then
        case "$name" in
            bullet) glyph="•" ;;
            fail) glyph="×" ;;
            pass) glyph="✓" ;;
            rule) glyph="────" ;;
            warn) glyph="*" ;;
        esac
    else
        case "$name" in
            bullet) glyph="-" ;;
            fail) glyph="x" ;;
            pass) glyph="+" ;;
            rule) glyph="----" ;;
            warn) glyph="*" ;;
        esac
    fi

    case "$name" in
        fail)
            if ui_color_enabled "$fd"; then
                ui_style "$fd" 31 "$glyph"
                return 0
            fi
            ;;
        pass)
            if ui_color_enabled "$fd"; then
                ui_style "$fd" 32 "$glyph"
                return 0
            fi
            ;;
        rule)
            if ui_ansi_enabled "$fd"; then
                ui_style "$fd" 2 "$glyph"
                return 0
            fi
            ;;
        warn)
            if ui_color_enabled "$fd"; then
                ui_style "$fd" 33 "$glyph"
                return 0
            fi
            ;;
    esac

    printf '%s' "$glyph"
}

function ui_title() {
    local text="$1"

    ui_style 1 1 "$text"
    printf '\n'
}

function ui_section() {
    local fd="$1"
    local title="$2"
    local heading
    local rule

    heading="$(ui_style "$fd" 1 "$title")"
    rule="$(ui_glyph "$fd" rule)"

    printf '%s %s\n' "$heading" "$rule" >&"$fd"
}

function ui_summary() {
    local status="$1"
    local text="$2"
    local glyph
    local styled

    glyph="$(ui_glyph 1 "$status")"
    styled="$(ui_style 1 1 "$text")"

    printf '  %s %s\n' "$glyph" "$styled"
}

function print_error() {
    local profile="$1"
    local glyph

    glyph="$(ui_glyph 2 fail)"
    ui_section 2 "Error"
    printf '  %s %s\n' "$glyph" "Unknown profile: \`${profile}\`" >&2
    printf '    %s\n' "Choose \`desktop\` or \`server\`." >&2
    printf '\n' >&2
    ui_section 2 "Next steps"
    printf '  1. %s\n' "\`./bootstrap.sh desktop\`" >&2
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

function print_summary() {
    local profile="$1"

    printf '\n'
    ui_section 1 "Summary"

    if [[ "$profile" == "desktop" ]]; then
        ui_summary pass "Desktop setup is complete."
    else
        ui_summary pass "Server setup is complete."
    fi
}

function print_next_steps() {
    local profile="$1"

    printf '\n'
    ui_section 1 "Next steps"

    if [[ "$profile" == "desktop" ]]; then
        cat <<'EOF'
  1. Sign in to 1Password.
  2. Enable CLI integration and the SSH agent.
  3. ```
     export PATH="$HOME/.local/bin:$PATH"
     cd ~/.dotfiles
     mise run setup-authentication
     mise run doctor
     ```
  4. Reboot the machine.
EOF
    else
        cat <<'EOF'
  1. ```
     eval $(op account add --signin)
     op vault list
     ```
  2. ```
     export PATH="$HOME/.local/bin:$PATH"
     cd ~/.dotfiles
     mise run setup-authentication
     mise run doctor
     ```
  3. Reboot the machine.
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
        print_error "${profile:-missing}"
    fi

    ui_title "Bootstrap"
    printf '\n'
    install_prerequisites
    install_mise

    mise -E "$profile" bootstrap \
        --from "$REPOSITORY_URL" \
        --from-dir "$DOTFILES_DIRECTORY" \
        --force-dotfiles \
        --save-env \
        --yes

    print_summary "$profile"
    print_next_steps "$profile"
}

main "$@"
