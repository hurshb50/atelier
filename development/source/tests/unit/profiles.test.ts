import { describe, expect, it } from "bun:test";
import { lstat, readdir } from "node:fs/promises";

const REPOSITORY_ROOT = new URL("../../../../", import.meta.url);
const PROFILES = ["work-desktop", "work-server", "personal-desktop", "personal-server"];
const DESKTOP_PROFILES = ["work-desktop", "personal-desktop"];
const SERVER_PROFILES = ["work-server", "personal-server"];
const WORK_PROFILES = ["work-desktop", "work-server"];
const PERSONAL_PROFILES = ["personal-desktop", "personal-server"];
const DEVELOPMENT_CONFIGURATION = "development/mise/config.toml";
const SCRIPT_DIRECTORIES = ["provisioning/source/scripts", "development/source/scripts"];

const PROFILE_GROUPS: Record<string, Array<string>> = {
    "personal-desktop": ["desktop", "personal", "personal-desktop"],
    "personal-server": ["personal"],
    "work-desktop": ["desktop", "work", "work-desktop"],
    "work-server": ["work"],
};

async function configurationSourcesExist(): Promise<Array<boolean>> {
    const configurations = await readMiseConfigurations();
    const base = new URL("mise/", REPOSITORY_ROOT);

    const sources = configurations.flatMap((configuration) => {
        const matches = configuration.text.matchAll(/source = "([^"]+)"/gu);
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
    const url = new URL(relativePath, REPOSITORY_ROOT);
    const exists = await pathExistsUrl(url);

    return exists;
}

function isString(value: unknown): value is string {
    const string = typeof value === "string";

    return string;
}

async function listScripts(): Promise<Array<string>> {
    const checks = SCRIPT_DIRECTORIES.map(async (directory) => {
        const url = new URL(`${directory}/`, REPOSITORY_ROOT);
        const entries = await readdir(url, { recursive: true });

        return entries.filter((name) => name.endsWith(".ts")).map((name) => `${directory}/${name}`);
    });

    const lists = await Promise.all(checks);

    return lists.flat().toSorted();
}

async function missingScripts(): Promise<Array<string>> {
    const configurations = await readMiseConfigurations();
    const developmentConfiguration = await readText(DEVELOPMENT_CONFIGURATION);
    const texts = configurations.map((configuration) => configuration.text);
    const combined = [...texts, developmentConfiguration].join("\n");

    const matches = combined.matchAll(
        /(?:provisioning\/source\/|development\/source\/|source\/)?scripts\/[A-Za-z0-9._/-]+\.ts/gu,
    );

    const matchList = Array.from(matches, (match) => {
        const value = match[0];
        const isDevelopmentScript = value.startsWith("scripts/");
        const isSourceScript = value.startsWith("source/");

        if (isDevelopmentScript) {
            return `development/source/${value}`;
        }

        if (isSourceScript) {
            return `development/${value}`;
        }

        return value;
    });

    const referenced = new Set(matchList);
    const scripts = await listScripts();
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

async function readMiseConfigurations(): Promise<Array<MiseConfiguration>> {
    const directory = new URL("mise/", REPOSITORY_ROOT);
    const entries = await readdir(directory);
    const names = entries.filter((name) => name.endsWith(".toml")).toSorted();

    const tasks = names.map(async (name) => {
        const text = await readText(`mise/${name}`);

        return {
            name,
            text,
        };
    });

    const configurations = await Promise.all(tasks);

    return configurations;
}

async function readText(relativePath: string): Promise<string> {
    const url = new URL(relativePath, REPOSITORY_ROOT);
    const file = Bun.file(url);
    const text = await file.text();

    return text;
}

interface MiseConfiguration {
    name: string;
    text: string;
}

describe("profile isolation", () => {
    it("has exactly four profile configurations", async () => {
        const configurations = await readMiseConfigurations();
        const names = configurations.map((configuration) => configuration.name);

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
        const rootConfiguration = await readText("mise/config.toml");
        const definitions = groups.map((group) => rootConfiguration.includes(`[dotfile_groups.${group}]`));
        const roots = groups.map((group) => rootConfiguration.includes(`root = "provisioning/dotfiles/${group}"`));

        const checks = groups.map(async (group) => {
            const exists = await fileExists(`provisioning/dotfiles/${group}`);

            return exists;
        });

        const results = await Promise.all(checks);
        expect(definitions).not.toContain(false);
        expect(roots).not.toContain(false);
        expect(results).not.toContain(false);
    });

    it.each(SERVER_PROFILES)("has no profile dotfile folder for %s", async (profile) => {
        const exists = await fileExists(`provisioning/dotfiles/${profile}`);
        expect(exists).toBe(false);
    });

    it.each(DESKTOP_PROFILES)("includes the shared desktop module in %s", async (profile) => {
        const text = await readText(`mise/config.${profile}.toml`);
        expect(text).toContain('include = ["./desktop.toml"]');
    });

    it("keeps shared desktop files in desktop layer", async () => {
        const paths = [
            "provisioning/dotfiles/desktop/.config/zed/AGENTS.md",
            "provisioning/dotfiles/desktop/.config/zed/keymap.json",
            "provisioning/dotfiles/desktop/.local/share/backgrounds/horizontal-wallpaper.jpeg",
            "provisioning/dotfiles/desktop/.local/share/fonts/nerd-fonts-symbols/symbols-nerd-font-regular.otf",
        ];

        const checks = paths.map(async (path) => {
            const exists = await fileExists(path);

            return exists;
        });

        const results = await Promise.all(checks);
        expect(results).not.toContain(false);
    });

    it.each(DESKTOP_PROFILES)("keeps desktop files on %s", async (profile) => {
        const zed = await fileExists(`provisioning/dotfiles/${profile}/.config/zed/settings.json`);

        const wallpaper = await fileExists(
            "provisioning/dotfiles/desktop/.local/share/backgrounds/horizontal-wallpaper.jpeg",
        );

        const extensions = await fileExists(`provisioning/policies/${profile}/brave/extensions.json`);
        expect(zed).toBe(true);
        expect(wallpaper).toBe(true);
        expect(extensions).toBe(true);
    });

    it.each(SERVER_PROFILES)("keeps desktop files off %s", async (profile) => {
        const zed = await fileExists(`provisioning/dotfiles/${profile}/.config/zed/settings.json`);

        const wallpaper = await fileExists(
            `provisioning/dotfiles/${profile}/.local/share/backgrounds/horizontal-wallpaper.jpeg`,
        );

        const extensions = await fileExists(`provisioning/policies/${profile}/brave/extensions.json`);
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
        const profileConfiguration = await readText(`mise/config.${profile}.toml`);
        const globalConfiguration = await readText("provisioning/dotfiles/work/.config/mise/config.toml");
        expect(profileConfiguration).toContain("[tasks.setup-jira]");
        expect(globalConfiguration).toContain("jira-cli");
    });

    it.each(PERSONAL_PROFILES)("keeps Jira off %s", async (profile) => {
        const profileConfiguration = await readText(`mise/config.${profile}.toml`);
        const globalConfiguration = await readText("provisioning/dotfiles/personal/.config/mise/config.toml");
        expect(profileConfiguration).not.toContain("[tasks.setup-jira]");
        expect(globalConfiguration).not.toContain("jira-cli");
    });

    it.each(WORK_PROFILES)("keeps personal secrets off %s", async (profile) => {
        const profileConfiguration = await readText(`mise/config.${profile}.toml`);
        const globalConfiguration = await readText("provisioning/dotfiles/work/.config/mise/config.toml");
        expect(profileConfiguration).not.toContain("op://Personal");
        expect(globalConfiguration).not.toContain("op://Personal");
    });

    it.each(PERSONAL_PROFILES)("keeps work secrets off %s", async (profile) => {
        const profileConfiguration = await readText(`mise/config.${profile}.toml`);
        const globalConfiguration = await readText("provisioning/dotfiles/personal/.config/mise/config.toml");
        expect(profileConfiguration).toContain("op://Personal");
        expect(profileConfiguration).not.toContain("op://Work");
        expect(globalConfiguration).not.toContain("op://Work");
    });

    it("keeps GCP SSH hosts on work desktop only", async () => {
        const workDesktopSsh = await readText("provisioning/dotfiles/work-desktop/.ssh/config");
        const personalDesktopSsh = await readText("provisioning/dotfiles/personal-desktop/.ssh/config");
        expect(workDesktopSsh).toContain("hpatel-dynamometer");
        expect(personalDesktopSsh).not.toContain("hpatel-dynamometer");
    });

    it.each(DESKTOP_PROFILES)("keeps the 1Password SSH agent on %s", async (profile) => {
        const sshConfiguration = await readText(`provisioning/dotfiles/${profile}/.ssh/config`);
        expect(sshConfiguration).toContain("IdentityAgent");
    });

    it.each(SERVER_PROFILES)("has no desktop SSH configuration on %s", async (profile) => {
        const exists = await fileExists(`provisioning/dotfiles/${profile}/.ssh/config`);
        expect(exists).toBe(false);
    });
});

describe("repository configuration", () => {
    it("parses all mise configurations", async () => {
        const configurations = await readMiseConfigurations();
        const developmentConfiguration = await readText(DEVELOPMENT_CONFIGURATION);
        const texts = [...configurations.map((configuration) => configuration.text), developmentConfiguration];

        for (const text of texts) {
            expect(() => Bun.TOML.parse(text)).not.toThrow();
        }
    });

    it("references only existing scripts and uses every script", async () => {
        const missing = await missingScripts();
        expect(missing).toEqual([]);
    });

    it("references only existing configuration sources", async () => {
        const results = await configurationSourcesExist();
        expect(results).not.toContain(false);
    });

    it("has existing dotfile group roots", async () => {
        const exists = await fileExists("provisioning/dotfiles/common");
        expect(exists).toBe(true);
    });

    it("declares a Bun tool without bootstrap install", async () => {
        const text = await readText("mise/config.toml");
        expect(text).toContain('[tools."http:bun"]');
        expect(text).not.toContain("bun install");
    });
});
