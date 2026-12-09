#!/usr/bin/env bash
set -euo pipefail

repo_root="${1:-$(cd "$(dirname "$0")/../../.." && pwd)}"

sudo install -d -m 0755 \
    /etc/debsig/policies/AC2D62742012EA22 \
    /usr/share/debsig/keyrings/AC2D62742012EA22
sudo install -m 0644 \
    "$repo_root/source/common/policies/one-password/1password.pol" \
    /etc/debsig/policies/AC2D62742012EA22/1password.pol
sudo install -m 0644 \
    "$repo_root/source/common/policies/one-password/debsig.gpg" \
    /usr/share/debsig/keyrings/AC2D62742012EA22/debsig.gpg
