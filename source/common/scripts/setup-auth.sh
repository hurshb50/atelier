#!/usr/bin/env bash
set -euo pipefail

for command in op gh; do
    if ! command -v "$command" > /dev/null 2>&1; then
        printf 'Missing required command: %s\n' "$command" >&2
        exit 1
    fi
done

token_ref="${GITHUB_TOKEN_REF:-}"

if [ -z "$token_ref" ]; then
    echo "GITHUB_TOKEN_REF is required." >&2
    echo "Run with a personal or work profile." >&2
    exit 1
fi

case "$token_ref" in
    op://*) ;;
    *)
        echo "GITHUB_TOKEN_REF must start with op://." >&2
        exit 1
        ;;
esac

echo "Reading GitHub token from 1Password..."
op read "$token_ref" | gh auth login --with-token
gh auth setup-git

agent_socket="$HOME/.1password/agent.sock"

if [ -S "$agent_socket" ]; then
    echo "1Password SSH agent socket found."
else
    echo "1Password SSH agent socket missing."
    echo "Enable Settings -> Developer -> SSH agent."
fi

cat <<'EOF'
Remaining manual steps:
1. Sign in to 1Password.
2. Enable CLI integration.
3. Enable SSH agent.
4. Enable system authentication.
5. Keep 1Password in the system tray.
6. Add SSH keys to 1Password.
7. Add public keys to GitHub.
8. Test `ssh -T git@github.com`.
9. Test `gh auth status`.
10. Log out and back in for the Docker group.
EOF
