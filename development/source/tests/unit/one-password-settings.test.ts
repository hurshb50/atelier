import { describe, expect, it } from "bun:test";

import { mergeOnePasswordSettings } from "../../../../provisioning/source/modules/one-password-settings.ts";

describe("one-password-settings", () => {
    it("adds required settings when missing", () => {
        const result = mergeOnePasswordSettings(null);
        expect(result.changed).toBe(true);

        expect(result.settings).toMatchObject({
            "developers.cliSharedLockState.enabled": true,
            "developers.experience.enabled": true,
            "sshAgent.enabled": true,
            version: 1,
        });
    });

    it("preserves existing settings", () => {
        const current = {
            authTags: { "sshAgent.enabled": "tag" },
            "browsers.extension.enabled": true,
            "sshAgent.enabled": true,
            version: 1,
        };

        const result = mergeOnePasswordSettings(current);
        expect(result.changed).toBe(true);
        expect(result.settings["browsers.extension.enabled"]).toBe(true);
        expect(result.settings.authTags).toEqual({ "sshAgent.enabled": "tag" });
        expect(result.settings["developers.cliSharedLockState.enabled"]).toBe(true);
        expect(result.settings["developers.experience.enabled"]).toBe(true);
    });

    it("reports unchanged settings", () => {
        const current = {
            "developers.cliSharedLockState.enabled": true,
            "developers.experience.enabled": true,
            "sshAgent.enabled": true,
            version: 1,
        };

        const result = mergeOnePasswordSettings(current);
        expect(result.changed).toBe(false);
    });
});
