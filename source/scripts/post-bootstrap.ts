#!/usr/bin/env bun

import { writeStdout } from "../modules/log.ts";

const MESSAGES = [
    "Bootstrap complete. Manual checklist:",
    "1. Sign in to 1Password.",
    "2. Enable CLI integration.",
    "3. Enable SSH agent.",
    "4. Enable system authentication.",
    "5. Keep 1Password in the system tray.",
    "6. Run setup-auth with the matching profile:",
    "   mise -E work-desktop run setup-auth",
    "   mise -E work-server run setup-auth",
    "   mise -E personal-desktop run setup-auth",
    "   mise -E personal-server run setup-auth",
    "7. Add SSH keys to 1Password.",
    "8. Add public keys to GitHub, personal and work.",
    "9. Test `ssh -T git@github.com`.",
    "10. Test `gh auth status`.",
    "11. Log out and back in for the Docker group.",
    "12. Verify Cloudflare, Blue Cross MA, and GitHub Work logins.",
    "",
    "Desktop profiles only:",
    "13. Sign in to Brave Sync.",
    "14. Open `brave://policy`; remove any policy errors.",
    "15. Verify the new tab page is blank.",
    "16. Re-pin Chrome Labs if wanted.",
    "17. Clear saved Brave passwords once.",
    "18. Confirm P3A is off.",
    "19. Sign in to Dark Reader; work also signs in to Okta.",
    "20. Sign in to Zed.",
    "21. Set up HydraPaper per monitor.",
    "22. Sign in to 1Password browser extension.",
    "23. Pick wallpapers if needed.",
    "",
    "Work profiles only:",
    "24. Run `mise -E work-desktop run setup-jira` or `mise -E work-server run setup-jira`.",
];

/**
 * Prints the post-bootstrap checklist.
 *
 * @example
 * main();
 */
function main(): void {
    for (const message of MESSAGES) {
        writeStdout(message);
    }
}

main();
