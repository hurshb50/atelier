import { describe, expect, it } from "bun:test";
import { lstat, readdir } from "node:fs/promises";

const ROOT = new URL("../../../", import.meta.url);
const PROFILES = ["work-desktop", "work-server", "personal-desktop", "personal-server"];
const DESKTOP_PROFILES = ["work-desktop", "personal-desktop"];
const SERVER_PROFILES = ["work-server", "personal-server"];
const WORK_PROFILES = ["work-desktop", "work-server"];
const PERSONAL_PROFILES = ["personal-desktop", "personal-server"];

const PROFILE_GROUPS: Record<string, Array<string>> = {
    "personal-desktop": ["desktop", "personal", "personal-desktop"],
    "personal-server": ["personal"],
    "work-desktop": ["desktop", "work", "work-desktop"],
    "work-server": ["work"],
};

async function configSourcesExist(): Promise<Array<boolean>> {
    const configs = await readMiseConfigs();
    const base = new URL("mise/", ROOT);

    const sources = configs.flatMap((config) => {
        const matches = config.text.matchAll(/source = "([^"]+)"/gu);
        const values = Array.from(matches, (match) => match[1]);

        return values.filter((value) => isString(value));
    });

    const external = sources.filter((source) => source.startsWith("../"));

    const tasks = external.map(async (source) => {
        const url = new URL(source, base);
        const exists = await pathExistsUrl(url);

        return exists;
    });

    const results = await Promise.all(tasks);

    return results;
}

async function fileExists(relativePath: string): Promise<boolean> {
    const url = new URL(relativePath, ROOT);
    const exists = await pathExistsUrl(url);

    return exists;
}

function isString(value: unknown): value is string {
    const string = typeof value === "string";

    return string;
}

async function missingScripts(): Promise<Array<string>> {
    const configs = await readMiseConfigs();
    const texts = configs.map((config) => config.text);
    const combined = texts.join("\n");
    const matches = combined.matchAll(/source\/scripts\/[A-Za-z0-9._/-]+\.ts/gu);
    const matchList = Array.from(matches, (match) => match[0]);
    const referenced = new Set(matchList);
    const directory = new URL("source/scripts/", ROOT);
    const entries = await readdir(directory, { recursive: true });

    const scripts = entries
        .filter((name) => name.endsWith(".ts"))
        .map((name) => `source/scripts/${name}`)
        .toSorted();

    const missingReferences = scripts.filter((script) => !referenced.has(script));
    const paths = [...referenced];

    const tasks = paths.map(async (script) => {
        const exists = await fileExists(script);

        return exists ? null : script;
    });

    const missingFiles = await Promise.all(tasks);
    const filteredFiles = missingFiles.filter((script) => script !== null);

    return [...missingReferences, ...filteredFiles];
}

async function pathExistsUrl(url: URL): Promise<boolean> {
    try {
        await lstat(url);

        return true;
    } catch {
        return false;
    }
}

function profileGroups(profile: string): Array<string> {
    const groups = PROFILE_GROUPS[profile];

    return groups ?? [];
}

async function readMiseConfigs(): Promise<Array<MiseConfig>> {
    const directory = new URL("mise/", ROOT);
    const entries = await readdir(directory);
    const names = entries.filter((name) => name.endsWith(".toml")).toSorted();

    const tasks = names.map(async (name) => {
        const text = await readText(`mise/${name}`);

        return {
            name,
            text,
        };
    });

    const configs = await Promise.all(tasks);

    return configs;
}

async function readText(relativePath: string): Promise<string> {
    const url = new URL(relativePath, ROOT);
    const file = Bun.file(url);
    const text = await file.text();

    return text;
}

interface MiseConfig {
    name: string;
    text: string;
}

describe("profile isolation", () => {
    it("has exactly four profile configs", async () => {
        const configs = await readMiseConfigs();
        const names = configs.map((config) => config.name);

        const expected = [
            ...PROFILES.map((profile) => `config.${profile}.toml`),
            "config.toml",
            "desktop.toml",
        ].toSorted();

        expect(names).toEqual(expected);
    });

    it.each(PROFILES)("composes dotfile groups for %s", async (profile) => {
        const text = await readText(`mise/config.${profile}.toml`);
        const groups = profileGroups(profile);
        const expectedGroups = groups.map((group) => `"${group}"`).join(", ");
        expect(text).toContain(`dotfile_groups = [${expectedGroups}]`);
        const rootConfig = await readText("mise/config.toml");
        const definitions = groups.map((group) => rootConfig.includes(`[dotfile_groups.${group}]`));
        const roots = groups.map((group) => rootConfig.includes(`root = "assets/dotfiles/${group}"`));

        const checks = groups.map(async (group) => {
            const exists = await fileExists(`assets/dotfiles/${group}`);

            return exists;
        });

        const results = await Promise.all(checks);
        expect(definitions).not.toContain(false);
        expect(roots).not.toContain(false);
        expect(results).not.toContain(false);
    });

    it.each(SERVER_PROFILES)("has no profile dotfile folder for %s", async (profile) => {
        const exists = await fileExists(`assets/dotfiles/${profile}`);
        expect(exists).toBe(false);
    });

    it.each(DESKTOP_PROFILES)("includes the shared desktop module in %s", async (profile) => {
        const text = await readText(`mise/config.${profile}.toml`);
        expect(text).toContain('include = ["./desktop.toml"]');
    });

    it("keeps shared desktop files in desktop layer", async () => {
        const paths = [
            "assets/dotfiles/desktop/.config/zed/AGENTS.md",
            "assets/dotfiles/desktop/.config/zed/keymap.json",
            "assets/dotfiles/desktop/.local/share/backgrounds/horizontal-wallpaper.jpeg",
            "assets/dotfiles/desktop/.local/share/fonts/nerd-fonts-symbols/symbols-nerd-font-regular.otf",
        ];

        const checks = paths.map(async (path) => {
            const exists = await fileExists(path);

            return exists;
        });

        const results = await Promise.all(checks);
        expect(results).not.toContain(false);
    });

    it.each(DESKTOP_PROFILES)("keeps desktop files on %s", async (profile) => {
        const zed = await fileExists(`assets/dotfiles/${profile}/.config/zed/settings.json`);

        const wallpaper = await fileExists(
            "assets/dotfiles/desktop/.local/share/backgrounds/horizontal-wallpaper.jpeg",
        );

        const extensions = await fileExists(`assets/policies/${profile}/brave/extensions.json`);
        expect(zed).toBe(true);
        expect(wallpaper).toBe(true);
        expect(extensions).toBe(true);
    });

    it.each(SERVER_PROFILES)("keeps desktop files off %s", async (profile) => {
        const zed = await fileExists(`assets/dotfiles/${profile}/.config/zed/settings.json`);

        const wallpaper = await fileExists(
            `assets/dotfiles/${profile}/.local/share/backgrounds/horizontal-wallpaper.jpeg`,
        );

        const extensions = await fileExists(`assets/policies/${profile}/brave/extensions.json`);
        expect(zed).toBe(false);
        expect(wallpaper).toBe(false);
        expect(extensions).toBe(false);
    });

    it("has desktop packages and tools", async () => {
        const text = await readText("mise/desktop.toml");
        expect(text).toContain("apt:brave-browser");
        expect(text).toContain("github:zed-industries/zed");
    });

    it.each(SERVER_PROFILES)("keeps desktop packages and tools off %s", async (profile) => {
        const text = await readText(`mise/config.${profile}.toml`);
        expect(text).not.toContain("brave-browser");
        expect(text).not.toContain("zed-industries/zed");
    });

    it.each(WORK_PROFILES)("keeps Jira on %s", async (profile) => {
        const profileConfig = await readText(`mise/config.${profile}.toml`);
        const globalConfig = await readText("assets/dotfiles/work/.config/mise/config.toml");
        expect(profileConfig).toContain("[tasks.setup-jira]");
        expect(globalConfig).toContain("jira-cli");
    });

    it.each(PERSONAL_PROFILES)("keeps Jira off %s", async (profile) => {
        const profileConfig = await readText(`mise/config.${profile}.toml`);
        const globalConfig = await readText("assets/dotfiles/personal/.config/mise/config.toml");
        expect(profileConfig).not.toContain("[tasks.setup-jira]");
        expect(globalConfig).not.toContain("jira-cli");
    });

    it.each(WORK_PROFILES)("keeps personal secrets off %s", async (profile) => {
        const profileConfig = await readText(`mise/config.${profile}.toml`);
        const globalConfig = await readText("assets/dotfiles/work/.config/mise/config.toml");
        expect(profileConfig).not.toContain("op://Personal");
        expect(globalConfig).not.toContain("op://Personal");
    });

    it.each(PERSONAL_PROFILES)("keeps work secrets off %s", async (profile) => {
        const profileConfig = await readText(`mise/config.${profile}.toml`);
        const globalConfig = await readText("assets/dotfiles/personal/.config/mise/config.toml");
        expect(profileConfig).toContain("op://Personal");
        expect(profileConfig).not.toContain("op://Work");
        expect(globalConfig).not.toContain("op://Work");
    });

    it("keeps GCP SSH hosts on work desktop only", async () => {
        const workDesktopSsh = await readText("assets/dotfiles/work-desktop/.ssh/config");
        const personalDesktopSsh = await readText("assets/dotfiles/personal-desktop/.ssh/config");
        expect(workDesktopSsh).toContain("hpatel-dynamometer");
        expect(personalDesktopSsh).not.toContain("hpatel-dynamometer");
    });

    it.each(DESKTOP_PROFILES)("keeps the 1Password SSH agent on %s", async (profile) => {
        const sshConfig = await readText(`assets/dotfiles/${profile}/.ssh/config`);
        expect(sshConfig).toContain("IdentityAgent");
    });

    it.each(SERVER_PROFILES)("has no desktop SSH config on %s", async (profile) => {
        const exists = await fileExists(`assets/dotfiles/${profile}/.ssh/config`);
        expect(exists).toBe(false);
    });
});

describe("repository configuration", () => {
    it("parses all mise configs", async () => {
        const configs = await readMiseConfigs();

        for (const config of configs) {
            expect(() => Bun.TOML.parse(config.text)).not.toThrow();
        }
    });

    it("references only existing scripts and uses every script", async () => {
        const missing = await missingScripts();
        expect(missing).toEqual([]);
    });

    it("references only existing config sources", async () => {
        const results = await configSourcesExist();
        expect(results).not.toContain(false);
    });

    it("has existing dotfile group roots", async () => {
        const exists = await fileExists("assets/dotfiles/common");
        expect(exists).toBe(true);
    });

    it("declares a Bun tool without bootstrap install", async () => {
        const text = await readText("mise/config.toml");
        expect(text).toContain('[tools."http:bun"]');
        expect(text).not.toContain("bun install");
    });
});
