import { describe, expect, it } from "bun:test";

const ROOT = new URL("../../", import.meta.url);

describe("profile isolation", () => {
    it("keeps desktop-only files out of servers", async () => {
        expect(await Bun.file(new URL("assets/work-desktop/dotfiles/.config/zed/settings.json", ROOT)).exists()).toBe(
            true,
        );

        expect(await Bun.file(new URL("assets/work-server/dotfiles/.config/zed/settings.json", ROOT)).exists()).toBe(
            false,
        );

        expect(
            await Bun.file(
                new URL("assets/personal-desktop/dotfiles/.local/share/backgrounds/horizontal-wallpaper.jpeg", ROOT),
            ).exists(),
        ).toBe(true);

        expect(
            await Bun.file(
                new URL("assets/personal-server/dotfiles/.local/share/backgrounds/horizontal-wallpaper.jpeg", ROOT),
            ).exists(),
        ).toBe(false);
    });

    it("keeps Brave policy on desktops only", async () => {
        expect(await Bun.file(new URL("assets/work-desktop/policies/brave/extensions.json", ROOT)).exists()).toBe(true);
        expect(await Bun.file(new URL("assets/work-server/policies/brave/extensions.json", ROOT)).exists()).toBe(false);

        expect(await Bun.file(new URL("assets/personal-desktop/policies/brave/extensions.json", ROOT)).exists()).toBe(
            true,
        );

        expect(await Bun.file(new URL("assets/personal-server/policies/brave/extensions.json", ROOT)).exists()).toBe(
            false,
        );
    });

    it.each(["work-desktop", "work-server", "personal-desktop", "personal-server"])(
        "uses the %s dotfile group",
        async (profile) => {
            const text = await Bun.file(new URL(`.mise/config.${profile}.toml`, ROOT)).text();
            const config = Bun.TOML.parse(text);

            expect(config).toMatchObject({
                bootstrap: { dotfile_groups: [profile] },
            });
        },
    );

    it("keeps desktop packages and tools out of servers", async () => {
        const desktopText = await Bun.file(new URL(".mise/config.work-desktop.toml", ROOT)).text();
        const serverText = await Bun.file(new URL(".mise/config.work-server.toml", ROOT)).text();

        expect(Bun.TOML.parse(desktopText)).toMatchObject({
            bootstrap: { packages: { "apt:brave-browser": "latest" } },
            tools: { "github:zed-industries/zed": { version: "1.30.2" } },
        });

        expect(Bun.TOML.parse(serverText)).not.toMatchObject({
            bootstrap: { packages: { "apt:brave-browser": "latest" } },
        });

        expect(Bun.TOML.parse(serverText)).not.toMatchObject({
            tools: { "github:zed-industries/zed": { version: "1.30.2" } },
        });
    });

    it("keeps Jira on both work profiles", async () => {
        expect(await Bun.file(new URL("assets/work-desktop/dotfiles/.config/mise/config.toml", ROOT)).text()).toContain(
            "jira-cli",
        );

        expect(await Bun.file(new URL("assets/work-server/dotfiles/.config/mise/config.toml", ROOT)).text()).toContain(
            "jira-cli",
        );

        expect(
            await Bun.file(new URL("assets/personal-server/dotfiles/.config/mise/config.toml", ROOT)).text(),
        ).not.toContain("jira-cli");
    });

    it("keeps GCP SSH hosts on work desktop only", async () => {
        expect(await Bun.file(new URL("assets/work-desktop/dotfiles/.ssh/config", ROOT)).text()).toContain(
            "hpatel-dynamometer",
        );

        expect(await Bun.file(new URL("assets/work-server/dotfiles/.ssh/config", ROOT)).text()).not.toContain(
            "hpatel-dynamometer",
        );
    });
});
