import { describe, expect, it } from "bun:test";

const ROOT = new URL("../../", import.meta.url);

async function fileExists(relativePath: string): Promise<boolean> {
    const url = new URL(relativePath, ROOT);
    const file = Bun.file(url);
    const exists = await file.exists();

    return exists;
}

async function readText(relativePath: string): Promise<string> {
    const url = new URL(relativePath, ROOT);
    const file = Bun.file(url);
    const text = await file.text();

    return text;
}

describe("profile isolation", () => {
    it("keeps desktop-only files out of servers", async () => {
        const workDesktopZed = await fileExists("assets/work-desktop/dotfiles/.config/zed/settings.json");
        expect(workDesktopZed).toBe(true);
        const workServerZed = await fileExists("assets/work-server/dotfiles/.config/zed/settings.json");
        expect(workServerZed).toBe(false);

        const personalDesktopWallpaper = await fileExists(
            "assets/personal-desktop/dotfiles/.local/share/backgrounds/horizontal-wallpaper.jpeg",
        );

        expect(personalDesktopWallpaper).toBe(true);

        const personalServerWallpaper = await fileExists(
            "assets/personal-server/dotfiles/.local/share/backgrounds/horizontal-wallpaper.jpeg",
        );

        expect(personalServerWallpaper).toBe(false);
    });

    it("keeps Brave policy on desktops only", async () => {
        const workDesktopBrave = await fileExists("assets/work-desktop/policies/brave/extensions.json");
        expect(workDesktopBrave).toBe(true);
        const workServerBrave = await fileExists("assets/work-server/policies/brave/extensions.json");
        expect(workServerBrave).toBe(false);
        const personalDesktopBrave = await fileExists("assets/personal-desktop/policies/brave/extensions.json");
        expect(personalDesktopBrave).toBe(true);
        const personalServerBrave = await fileExists("assets/personal-server/policies/brave/extensions.json");
        expect(personalServerBrave).toBe(false);
    });

    it.each(["work-desktop", "work-server", "personal-desktop", "personal-server"])(
        "uses the %s dotfile group",
        async (profile) => {
            const text = await readText(`.mise/config.${profile}.toml`);
            const config = Bun.TOML.parse(text);

            expect(config).toMatchObject({
                bootstrap: { dotfile_groups: [profile] },
            });
        },
    );

    it.each(["work-desktop", "personal-desktop"])("includes the shared desktop module in %s", async (profile) => {
        const text = await readText(`.mise/config.${profile}.toml`);
        const config = Bun.TOML.parse(text);

        expect(config).toMatchObject({
            include: ["./desktop.toml"],
        });
    });

    it("keeps desktop packages and tools out of servers", async () => {
        const desktopText = await readText(".mise/desktop.toml");
        const serverText = await readText(".mise/config.work-server.toml");
        const desktopConfig = Bun.TOML.parse(desktopText);
        const serverConfig = Bun.TOML.parse(serverText);

        expect(desktopConfig).toMatchObject({
            bootstrap: { packages: { "apt:brave-browser": "latest" } },
            tools: { "github:zed-industries/zed": { version: "1.30.2" } },
        });

        expect(serverConfig).not.toMatchObject({
            bootstrap: { packages: { "apt:brave-browser": "latest" } },
        });

        expect(serverConfig).not.toMatchObject({
            tools: { "github:zed-industries/zed": { version: "1.30.2" } },
        });
    });

    it("keeps Jira on both work profiles", async () => {
        const workDesktop = await readText("assets/work-desktop/dotfiles/.config/mise/config.toml");
        expect(workDesktop).toContain("jira-cli");
        const workServer = await readText("assets/work-server/dotfiles/.config/mise/config.toml");
        expect(workServer).toContain("jira-cli");
        const personalServer = await readText("assets/personal-server/dotfiles/.config/mise/config.toml");
        expect(personalServer).not.toContain("jira-cli");
    });

    it("keeps GCP SSH hosts on work desktop only", async () => {
        const workDesktopSsh = await readText("assets/work-desktop/dotfiles/.ssh/config");
        expect(workDesktopSsh).toContain("hpatel-dynamometer");
        const workServerSsh = await readText("assets/work-server/dotfiles/.ssh/config");
        expect(workServerSsh).not.toContain("hpatel-dynamometer");
    });
});
