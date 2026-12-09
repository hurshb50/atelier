import { describe, expect, it } from "bun:test";

const ROOT = new URL("../../", import.meta.url);

async function fileExists(relativePath: string): Promise<boolean> {
    const file = Bun.file(new URL(relativePath, ROOT));

    return file.exists();
}

async function readText(relativePath: string): Promise<string> {
    const file = Bun.file(new URL(relativePath, ROOT));

    return file.text();
}

describe("profile isolation", () => {
    it("keeps desktop-only files out of servers", async () => {
        expect(await fileExists("assets/work-desktop/dotfiles/.config/zed/settings.json")).toBe(true);
        expect(await fileExists("assets/work-server/dotfiles/.config/zed/settings.json")).toBe(false);

        expect(
            await fileExists("assets/personal-desktop/dotfiles/.local/share/backgrounds/horizontal-wallpaper.jpeg"),
        ).toBe(true);

        expect(
            await fileExists("assets/personal-server/dotfiles/.local/share/backgrounds/horizontal-wallpaper.jpeg"),
        ).toBe(false);
    });

    it("keeps Brave policy on desktops only", async () => {
        expect(await fileExists("assets/work-desktop/policies/brave/extensions.json")).toBe(true);
        expect(await fileExists("assets/work-server/policies/brave/extensions.json")).toBe(false);
        expect(await fileExists("assets/personal-desktop/policies/brave/extensions.json")).toBe(true);
        expect(await fileExists("assets/personal-server/policies/brave/extensions.json")).toBe(false);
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

    it("keeps desktop packages and tools out of servers", async () => {
        const desktopText = await readText(".mise/config.work-desktop.toml");
        const serverText = await readText(".mise/config.work-server.toml");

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
        expect(await readText("assets/work-desktop/dotfiles/.config/mise/config.toml")).toContain("jira-cli");
        expect(await readText("assets/work-server/dotfiles/.config/mise/config.toml")).toContain("jira-cli");
        expect(await readText("assets/personal-server/dotfiles/.config/mise/config.toml")).not.toContain("jira-cli");
    });

    it("keeps GCP SSH hosts on work desktop only", async () => {
        expect(await readText("assets/work-desktop/dotfiles/.ssh/config")).toContain("hpatel-dynamometer");
        expect(await readText("assets/work-server/dotfiles/.ssh/config")).not.toContain("hpatel-dynamometer");
    });
});
