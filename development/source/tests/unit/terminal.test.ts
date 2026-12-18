import { describe, expect, it } from "bun:test";

import {
    detectCapabilities,
    formatErrorReport,
    formatReport,
    type Row,
    type Section,
} from "../../../../provisioning/source/modules/terminal.ts";

const PLAIN = {
    ansi: false,
    color: false,
    unicode: false,
};

const RICH = {
    ansi: true,
    color: true,
    unicode: true,
};

const AUTH_SECTIONS: Array<Section> = [
    {
        rows: [
            {
                label: "1Password",
                status: "pass",
                value: "Signed in",
            },
        ],
        title: "Session",
    },
    {
        rows: [
            {
                details: ["Add the public key to target hosts."],
                label: "Key",
                status: "pass",
                value: "Created `atelier-personal` in `Personal`",
            },
        ],
        title: "SSH key",
    },
    {
        rows: [
            {
                label: "Account",
                status: "pass",
                value: "Signed in",
            },
            {
                label: "Git signing",
                status: "pass",
                value: "Configured",
            },
        ],
        title: "GitHub",
    },
    {
        rows: [
            {
                label: "Agent",
                status: "pass",
                value: "Running",
            },
            {
                label: "Keys",
                status: "pass",
                value: "One key loaded",
            },
        ],
        title: "SSH agent",
    },
];

const DOCTOR_SECTIONS: Array<Section> = [
    {
        rows: [
            {
                label: "OS",
                status: "pass",
                value: "Ubuntu 24.04",
            } satisfies Row,
            {
                label: "Updates",
                status: "warn",
                value: "Three packages are available",
            },
        ],
        title: "System",
    },
    {
        rows: [
            {
                label: "1Password",
                status: "pass",
                value: "Signed in",
            },
            {
                details: ["Git over HTTPS cannot authenticate."],
                label: "GitHub",
                status: "fail",
                value: "Not signed in",
            },
        ],
        title: "Authentication",
    },
];

describe("detectCapabilities", () => {
    it("enables styling on a UTF-8 terminal", () => {
        const capabilities = detectCapabilities(
            { isTTY: true },
            {
                LANG: "en_US.UTF-8",
                TERM: "xterm-256color",
            },
        );

        expect(capabilities).toEqual({
            ansi: true,
            color: true,
            unicode: true,
        });
    });

    it("keeps color disabled for nonempty NO_COLOR", () => {
        const capabilities = detectCapabilities(
            { isTTY: true },
            {
                LANG: "en_US.UTF-8",
                NO_COLOR: "1",
                TERM: "xterm-256color",
            },
        );

        expect(capabilities.color).toBe(false);
        expect(capabilities.ansi).toBe(true);
        expect(capabilities.unicode).toBe(true);
    });

    it("ignores empty NO_COLOR", () => {
        const capabilities = detectCapabilities(
            { isTTY: true },
            {
                LANG: "en_US.UTF-8",
                NO_COLOR: "",
                TERM: "xterm-256color",
            },
        );

        expect(capabilities.color).toBe(true);
    });

    it("disables styling for non-TTY streams", () => {
        const capabilities = detectCapabilities({ isTTY: false }, {});

        expect(capabilities).toEqual({
            ansi: false,
            color: false,
            unicode: false,
        });
    });

    it("disables styling for TERM=dumb", () => {
        const capabilities = detectCapabilities(
            { isTTY: true },
            {
                LANG: "en_US.UTF-8",
                TERM: "dumb",
            },
        );

        expect(capabilities).toEqual({
            ansi: false,
            color: false,
            unicode: false,
        });
    });

    it("falls back to ASCII for non-UTF-8 locales", () => {
        const capabilities = detectCapabilities(
            { isTTY: true },
            {
                LANG: "C",
                TERM: "xterm-256color",
            },
        );

        expect(capabilities.ansi).toBe(true);
        expect(capabilities.color).toBe(true);
        expect(capabilities.unicode).toBe(false);
    });
});

describe("formatReport", () => {
    it("formats authentication output in plain mode", () => {
        const output = formatReport(
            {
                nextSteps: [
                    {
                        command: "mise run doctor",
                        kind: "command",
                    },
                ],
                sections: AUTH_SECTIONS,
                summary: {
                    status: "pass",
                    text: "Authentication is ready.",
                },
                title: "Authentication setup",
            },
            PLAIN,
        );

        const expected = [
            "Authentication setup",
            "",
            "Session ----",
            "  + 1Password           Signed in",
            "",
            "SSH key ----",
            "  + Key                 Created `atelier-personal` in `Personal`",
            "                        Add the public key to target hosts.",
            "",
            "GitHub ----",
            "  + Account             Signed in",
            "  + Git signing         Configured",
            "",
            "SSH agent ----",
            "  + Agent               Running",
            "  + Keys                One key loaded",
            "",
            "Summary ----",
            "  + Authentication is ready.",
            "",
            "Next steps ----",
            "  1. `mise run doctor`",
            "",
        ].join("\n");

        expect(output).toBe(expected);
    });

    it("formats doctor output in plain mode", () => {
        const output = formatReport(
            {
                nextSteps: [
                    {
                        command: "mise run setup-authentication",
                        kind: "command",
                    },
                    {
                        command: "mise run doctor",
                        kind: "command",
                    },
                ],
                sections: DOCTOR_SECTIONS,
                summary: {
                    status: "fail",
                    text: "Doctor found one failure and one warning.",
                },
                title: "Doctor",
            },
            PLAIN,
        );

        const expected = [
            "Doctor",
            "",
            "System ----",
            "  + OS                  Ubuntu 24.04",
            "  * Updates             Three packages are available",
            "",
            "Authentication ----",
            "  + 1Password           Signed in",
            "  x GitHub              Not signed in",
            "                        Git over HTTPS cannot authenticate.",
            "",
            "Summary ----",
            "  x Doctor found one failure and one warning.",
            "",
            "Next steps ----",
            "  1. `mise run setup-authentication`",
            "  2. `mise run doctor`",
            "",
        ].join("\n");

        expect(output).toBe(expected);
    });

    it("formats ordered lists with code blocks", () => {
        const output = formatReport(
            {
                nextSteps: [
                    {
                        kind: "text",
                        text: "Sign in to 1Password.",
                    },
                    {
                        kind: "text",
                        text: "Enable CLI integration.",
                    },
                    {
                        kind: "code",
                        lines: ['export PATH="$HOME/.local/bin:$PATH"', "cd ~/.dotfiles"],
                    },
                ],
                title: "Bootstrap",
            },
            PLAIN,
        );

        const expected = [
            "Bootstrap",
            "",
            "Next steps ----",
            "  1. Sign in to 1Password.",
            "  2. Enable CLI integration.",
            "  3. ```",
            '     export PATH="$HOME/.local/bin:$PATH"',
            "     cd ~/.dotfiles",
            "     ```",
            "",
        ].join("\n");

        expect(output).toBe(expected);
    });

    it("formats unordered lists", () => {
        const output = formatReport(
            {
                sections: [
                    {
                        lists: [
                            {
                                items: [
                                    {
                                        kind: "text",
                                        text: "First item.",
                                    },
                                    {
                                        kind: "text",
                                        text: "Second item.",
                                    },
                                ],
                            },
                        ],
                        title: "Notes",
                    },
                ],
                title: "Report",
            },
            PLAIN,
        );

        const expected = ["Report", "", "Notes ----", "  - First item.", "  - Second item.", ""].join("\n");
        expect(output).toBe(expected);
    });

    it("uses Unicode glyphs and ANSI styles in rich mode", () => {
        const output = formatReport(
            {
                summary: {
                    status: "pass",
                    text: "All checks passed.",
                },
                title: "Doctor",
            },
            RICH,
        );

        expect(output).toContain("\u001B[1mDoctor\u001B[0m");
        expect(output).toContain("\u001B[1mSummary\u001B[0m \u001B[2m────\u001B[0m");
        expect(output).toContain("\u001B[32m✓\u001B[0m");
        expect(output).toContain("\u001B[1mAll checks passed.\u001B[0m");
    });

    it("formats clean doctor output", () => {
        const output = formatReport(
            {
                summary: {
                    status: "pass",
                    text: "All 15 checks passed.",
                },
                title: "Doctor",
            },
            PLAIN,
        );

        const expected = ["Doctor", "", "Summary ----", "  + All 15 checks passed.", ""].join("\n");
        expect(output).toBe(expected);
    });
});

describe("formatErrorReport", () => {
    it("formats errors in plain mode", () => {
        const output = formatErrorReport(
            {
                detail: "Choose `desktop` or `server`.",
                message: "Unknown profile: `laptop`",
                nextSteps: [
                    {
                        command: "./bootstrap.sh desktop",
                        kind: "command",
                    },
                ],
            },
            PLAIN,
        );

        const expected = [
            "Error ----",
            "  x Unknown profile: `laptop`",
            "    Choose `desktop` or `server`.",
            "",
            "Next steps ----",
            "  1. `./bootstrap.sh desktop`",
            "",
        ].join("\n");

        expect(output).toBe(expected);
    });

    it("uses Unicode and color in rich mode", () => {
        const output = formatErrorReport(
            {
                message: "Unknown profile.",
            },
            RICH,
        );

        expect(output).toContain("\u001B[1mError\u001B[0m");
        expect(output).toContain("\u001B[31m×\u001B[0m");
    });
});
