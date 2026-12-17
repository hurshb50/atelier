import { describe, expect, it } from "bun:test";

import { mergeBravePreferences } from "../../../../provisioning/source/modules/brave-settings.ts";

describe("brave-settings", () => {
    it("adds vertical tab preferences when missing", () => {
        const result = mergeBravePreferences(null);
        expect(result.changed).toBe(true);

        expect(result.settings).toMatchObject({
            brave: {
                tabs: {
                    vertical_tabs_enabled: true,
                    vertical_tabs_show_toggle_button: false,
                },
            },
            vertical_tabs: {
                collapsed_state: false,
                uncollapsed_width: 240,
            },
        });
    });

    it("preserves existing preferences", () => {
        const current = {
            brave: {
                other: true,
                tabs: {
                    other: "value",
                    vertical_tabs_enabled: false,
                },
            },
            other: "keep",
            vertical_tabs: {
                other: 1,
                uncollapsed_width: 300,
            },
        };

        const result = mergeBravePreferences(current);
        expect(result.changed).toBe(true);
        expect(result.settings.other).toBe("keep");

        expect(result.settings).toMatchObject({
            brave: {
                other: true,
                tabs: {
                    other: "value",
                    vertical_tabs_enabled: true,
                    vertical_tabs_show_toggle_button: false,
                },
            },
            vertical_tabs: {
                collapsed_state: false,
                other: 1,
                uncollapsed_width: 240,
            },
        });
    });

    it("reports unchanged preferences", () => {
        const current = {
            brave: {
                tabs: {
                    vertical_tabs_enabled: true,
                    vertical_tabs_show_toggle_button: false,
                },
            },
            vertical_tabs: {
                collapsed_state: false,
                uncollapsed_width: 240,
            },
        };

        const result = mergeBravePreferences(current);
        expect(result.changed).toBe(false);
    });
});
