function is_interactive() {
    [[ $- == *i* ]]
}

function check_command() {
    command -v "$1" &> /dev/null
}

function path_exists() {
    if [ -e "$1" ]; then
        return 0
    else
        return 1
    fi
}

function is_posix() {
    shopt -oq posix
}

function path() {
    export PATH="$HOME/.local/bin:$PATH"
}

function setup_history() {
    shopt -s histappend
    shopt -s checkwinsize
}

function completion() {
    if is_posix; then
        return
    fi

    USER_COMPLETION_PATH="/usr/share/bash-completion/bash_completion"

    if path_exists "${USER_COMPLETION_PATH}"; then
        . "${USER_COMPLETION_PATH}"
    fi
}

function mise_activation() {
    if ! check_command "mise"; then
        return
    fi

    eval "$(mise activate bash)"
}

function terminal_view() {
    if ! check_command "oh-my-posh"; then
        return
    fi

    eval "$(oh-my-posh init bash --config $HOME/.config/oh-my-posh/oh-my-posh.toml)"
}

function smart_change_directory() {
    if ! check_command "zoxide"; then
        return
    fi

    eval "$(zoxide init bash --cmd cd)"
}

function list_directory_alias() {
    alias ls="ls -lAh --color=auto"
}

function disable_legacy() {
    stty -ixon
}

function swap_capslock_and_esc() {
    gsettings set org.gnome.desktop.input-sources xkb-options "['caps:swapescape']"
}

function load_auto_suggestion() {
    BLE_PATH="$HOME/.local/share/blesh/out/ble.sh"

    if ! path_exists "$BLE_PATH"; then
        return
    fi

    source "$BLE_PATH" --attach=none
}

function start_auto_suggestion() {
    if ! check_command "ble-attach"; then
        return
    fi

    ble-attach
    clear
}

function fuzzy_finder() {
    if ! check_command "fzf"; then
        return
    fi

    eval "$(fzf --bash)"
}

function jira() {
    if ! check_command "op"; then
        echo "jira: 1Password command-line interface (op) is not installed." >&2
        return 1
    fi

    if ! type -P jira > /dev/null 2>&1; then
        echo "jira: jira-cli is not installed." >&2
        return 1
    fi

    if [ -z "${JIRA_TOKEN_REFERENCE:-}" ]; then
        echo "jira: JIRA_TOKEN_REFERENCE is not set." >&2
        return 1
    fi

    local token
    token="$(op read "$JIRA_TOKEN_REFERENCE")" || return 1
    JIRA_API_TOKEN="$token" command jira "$@"
}

function swap_keys() {
    if ! check_command "gsettings"; then
        return
    fi

    if ! path_exists "/run/user/$(id -u)/bus"; then
        return
    fi

    if ! gsettings list-schemas 2>/dev/null | grep -qx "org.gnome.desktop.input-sources"; then
        return
    fi

    gsettings set org.gnome.desktop.input-sources xkb-options "['caps:swapescape']"
}

function run() {
    if ! is_interactive; then
        return
    fi

    path
    mise_activation
    load_auto_suggestion
    setup_history
    completion
    terminal_view
    smart_change_directory
    list_directory_alias
    disable_legacy
    fuzzy_finder
    swap_keys
    start_auto_suggestion
}

run
