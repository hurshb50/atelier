#!/usr/bin/env bash
set -euo pipefail

cat <<'EOF'
Bootstrap complete. Manual checklist:
1. Sign in to 1Password.
2. Enable CLI integration.
3. Enable SSH agent.
4. Enable system authentication.
5. Keep 1Password in the system tray.
6. Run `mise -E work run setup-auth` or `mise -E personal run setup-auth`.
7. Sign in to Brave Sync.
8. Open `brave://policy`; remove any policy errors.
9. Verify the new tab page is blank.
10. Re-pin Chrome Labs if wanted.
11. Clear saved Brave passwords once.
12. Confirm P3A is off.
13. Sign in to Dark Reader and Okta if needed.
14. Sign in to Zed.
15. Set up HydraPaper per monitor.
16. Add SSH keys to 1Password.
17. Add public keys to GitHub, personal and work.
18. Test `ssh -T git@github.com`.
19. Test `gh auth status`.
20. Log out and back in for the Docker group.
21. Verify Cloudflare, Blue Cross MA, and GitHub Work logins.
22. Sign in to 1Password browser extension.
23. Pick wallpapers if needed.
24. Run `mise -E work run setup-jira` to configure JiraCLI.
EOF
