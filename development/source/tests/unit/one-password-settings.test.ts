import { describe, expect, it } from "bun:test";

import { mergeOnePasswordSettings } from "../../../../provisioning/source/modules/one-password-settings.ts";

const AUTH_TAGS_KEY = "authTags";

describe("one-password-settings", () => {
    it("adds required settings when missing", () => {
        const result = mergeOnePasswordSettings(null);
        const serializedTags = JSON.stringify(result.settings[AUTH_TAGS_KEY]);
        expect(result.changed).toBe(true);

        expect(result.settings).toMatchObject({
            "developers.cliSharedLockState.enabled": true,
            "developers.experience.enabled": true,
            "sshAgent.enabled": true,
            version: 1,
        });

        expect(serializedTags).toContain('"developers.cliSharedLockState.enabled"');
        expect(serializedTags).toContain('"developers.experience.enabled"');
        expect(serializedTags).toContain('"sshAgent.enabled"');
    });

    it("preserves existing settings", () => {
        const current = {
            authTags: {
                "browsers.extension.enabled": "tag",
                "sshAgent.enabled": "existing-tag",
            },
            "browsers.extension.enabled": true,
            "sshAgent.enabled": true,
            version: 1,
        };

        const result = mergeOnePasswordSettings(current);
        const tags = result.settings[AUTH_TAGS_KEY];
        expect(result.changed).toBe(true);
        expect(result.settings["browsers.extension.enabled"]).toBe(true);

        expect(tags).toMatchObject({
            "browsers.extension.enabled": "tag",
            "sshAgent.enabled": "existing-tag",
        });

        expect(result.settings["developers.cliSharedLockState.enabled"]).toBe(true);
        expect(result.settings["developers.experience.enabled"]).toBe(true);
    });

    it("reports unchanged settings", () => {
        const current = {
            authTags: {
                "developers.cliSharedLockState.enabled": "tag",
                "developers.experience.enabled": "tag",
                "sshAgent.enabled": "tag",
            },
            "developers.cliSharedLockState.enabled": true,
            "developers.experience.enabled": true,
            "sshAgent.enabled": true,
            version: 1,
        };

        const result = mergeOnePasswordSettings(current);
        expect(result.changed).toBe(false);
    });
});
