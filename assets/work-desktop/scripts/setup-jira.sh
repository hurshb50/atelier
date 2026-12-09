#!/usr/bin/env bash
set -euo pipefail

for command in op jira; do
    if ! command -v "$command" > /dev/null 2>&1; then
        printf 'Missing required command: %s\n' "$command" >&2
        exit 1
    fi
done

token_ref="${JIRA_TOKEN_REF:-}"

if [ -z "$token_ref" ]; then
    echo "JIRA_TOKEN_REF is required." >&2
    echo "Run with a work profile." >&2
    exit 1
fi

case "$token_ref" in
    op://*) ;;
    *)
        echo "JIRA_TOKEN_REF must start with op://." >&2
        exit 1
        ;;
esac

token="$(op read "$token_ref")"
JIRA_API_TOKEN="$token" jira init --force "$@"
