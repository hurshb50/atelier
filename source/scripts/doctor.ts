#!/usr/bin/env bun

import { open, readlink } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

import { readArgs } from "../modules/args.ts";
import { runCommand } from "../modules/command.ts";
import { isSocket, isSymlink, pathExists } from "../modules/files.ts";
import { writeStderr, writeStdout } from "../modules/log.ts";
import { hasSession } from "../modules/session.ts";

const EXIT_FAILURE = 1;
const PREFIX_BYTES = 64;
const REPO_ROOT = resolve(import.meta.dir, "../..");
const PROFILES: Array<string> = ["personal-desktop", "personal-server", "work-desktop", "work-server"];
const COMMANDS = ["docker", "git", "mise", "op"];
const DESKTOP_PROFILES = new Set<string>(["personal-desktop", "work-desktop"]);
const WORK_PROFILES = new Set<string>(["work-desktop", "work-server"]);

/**
 * Lists paths that must be absent.
 *
 * @param context - Profile and home directory.
 *
 * @returns Paths that must not exist.
 *
 * @example
 * const paths = absentFor({ home: "/home/me", profile: "work-server" });
 */
function absentFor(context: ProfileContext): Array<string> {
    const isDesktop = DESKTOP_PROFILES.has(context.profile);

    if (isDesktop) {
        return [];
    }

    return [
        join(context.home, ".config/zed"),
        join(context.home, ".local/share/backgrounds"),
        "/etc/brave/policies/managed",
    ];
}

/**
 * Checks that a path is absent.
 *
 * @param path - Path to inspect.
 *
 * @returns Check result.
 *
 * @example
 * const result = await checkAbsent("/etc/brave");
 */
async function checkAbsent(path: string): Promise<CheckResult> {
    const exists = await pathExists(path);
    const missing = !exists;

    if (missing) {
        return {
            message: `absent: ${path}`,
            status: "pass",
        };
    }

    return {
        message: `unexpected: ${path}`,
        status: "warn",
    };
}

/**
 * Checks that the 1Password SSH agent socket exists.
 *
 * @param path - Agent socket path.
 *
 * @returns Check result.
 *
 * @example
 * const result = await checkAgentSocket("/home/me/.1password/agent.sock");
 */
async function checkAgentSocket(path: string): Promise<CheckResult> {
    const present = await isSocket(path);

    if (present) {
        return {
            message: "1Password agent socket",
            status: "pass",
        };
    }

    return {
        message: "1Password agent socket missing",
        status: "warn",
    };
}

/**
 * Checks that a command exists on `PATH`.
 *
 * @param command - Command name.
 *
 * @returns Check result.
 *
 * @example
 * const result = await checkCommand("git");
 */
function checkCommand(command: string): CheckResult {
    const path = Bun.which(command);
    const found = path !== null;

    if (found) {
        return {
            message: `command: ${command}`,
            status: "pass",
        };
    }

    return {
        message: `missing command: ${command}`,
        status: "fail",
    };
}

/**
 * Checks that the user belongs to the Docker group.
 *
 * @returns Check result.
 *
 * @example
 * const result = await checkDockerGroup();
 */
async function checkDockerGroup(): Promise<CheckResult> {
    const result = await runCommand({
        args: ["id", "-nG"],
    });

    const groups = result.stdout.trim().split(" ");
    const member = groups.includes("docker");

    if (member) {
        return {
            message: "docker group membership",
            status: "pass",
        };
    }

    return {
        message: "docker group missing; log out and back in",
        status: "warn",
    };
}

/**
 * Checks that the Docker service is active when systemd exists.
 *
 * @returns Check result.
 *
 * @example
 * const result = await checkDockerService();
 */
async function checkDockerService(): Promise<CheckResult> {
    const hasSystemctl = Bun.which("systemctl") !== null;
    const systemdMissing = !hasSystemctl;

    if (systemdMissing) {
        return {
            message: "systemd unavailable; docker service skipped",
            status: "warn",
        };
    }

    const result = await runCommand({
        args: ["systemctl", "is-active", "docker"],
    });

    const active = result.stdout.trim() === "active";

    if (active) {
        return {
            message: "docker service active",
            status: "pass",
        };
    }

    return {
        message: "docker service not active",
        status: "warn",
    };
}

/**
 * Checks that a file exists.
 *
 * @param path - Path to inspect.
 *
 * @returns Check result.
 *
 * @example
 * const result = await checkFile("/home/me/.ssh/config");
 */
async function checkFile(path: string): Promise<CheckResult> {
    const exists = await pathExists(path);

    if (exists) {
        return {
            message: `file: ${path}`,
            status: "pass",
        };
    }

    return {
        message: `missing file: ${path}`,
        status: "fail",
    };
}

/**
 * Checks that a font file is not an LFS pointer.
 *
 * @param path - Font path.
 *
 * @returns Check result.
 *
 * @example
 * const result = await checkFont("/home/me/font.otf");
 */
async function checkFont(path: string): Promise<CheckResult> {
    const exists = await pathExists(path);
    const missing = !exists;

    if (missing) {
        return {
            message: `missing font: ${path}`,
            status: "fail",
        };
    }

    const prefix = await readPrefix(path);
    const pointer = prefix.startsWith("version https://git-lfs");

    if (pointer) {
        return {
            message: `LFS pointer font: ${path}`,
            status: "fail",
        };
    }

    return {
        message: `font: ${path}`,
        status: "pass",
    };
}

/**
 * Checks one GNOME setting when a session is available.
 *
 * @returns Check result.
 *
 * @example
 * const result = await checkGnome();
 */
async function checkGnome(): Promise<CheckResult> {
    const session = await hasSession();
    const missing = !session;

    if (missing) {
        return {
            message: "no D-Bus session; GNOME check skipped",
            status: "warn",
        };
    }

    const result = await runCommand({
        args: ["gsettings", "get", "org.gnome.desktop.interface", "color-scheme"],
    });

    const value = result.stdout.trim();
    const dark = value.includes("prefer-dark");

    if (dark) {
        return {
            message: "GNOME color scheme",
            status: "pass",
        };
    }

    return {
        message: "GNOME color scheme not set",
        status: "warn",
    };
}

/**
 * Checks a mise-managed tool for the profile.
 *
 * @param options - Tool and profile.
 *
 * @returns Check result.
 *
 * @example
 * const result = await checkMiseTool({ command: "gh", profile: "work-server" });
 */
async function checkMiseTool(options: MiseTool): Promise<CheckResult> {
    const miseBin = process.env.MISE_BIN ?? "mise";

    const result = await runCommand({
        args: [miseBin, "-C", REPO_ROOT, "-E", options.profile, "which", options.command],
    });

    const found = result.exitCode === 0;

    if (found) {
        return {
            message: `tool: ${options.command}`,
            status: "pass",
        };
    }

    return {
        message: `missing tool: ${options.command}`,
        status: "fail",
    };
}

/**
 * Checks that Bun dependencies are installed.
 *
 * @returns Check result.
 *
 * @example
 * const result = await checkNodeModules();
 */
async function checkNodeModules(): Promise<CheckResult> {
    const modulesPath = join(REPO_ROOT, "node_modules");
    const installed = await pathExists(modulesPath);
    const missing = !installed;

    if (missing) {
        return {
            message: "Bun dependencies missing; run bun install",
            status: "warn",
        };
    }

    return {
        message: "Bun dependencies",
        status: "pass",
    };
}

/**
 * Checks that an apt package is installed.
 *
 * @param packageName - Package name.
 *
 * @returns Check result.
 *
 * @example
 * const result = await checkPackage("docker-ce");
 */
async function checkPackage(packageName: string): Promise<CheckResult> {
    const result = await runCommand({
        args: ["dpkg-query", "-W", packageName],
    });

    const installed = result.exitCode === 0;

    if (installed) {
        return {
            message: `package: ${packageName}`,
            status: "pass",
        };
    }

    return {
        message: `missing package: ${packageName}`,
        status: "fail",
    };
}

/**
 * Checks that the deployed mise config matches the profile.
 *
 * @param context - Profile and home directory.
 *
 * @returns Check result.
 *
 * @example
 * const result = await checkProfileLink({ home: "/home/me", profile: "work-server" });
 */
async function checkProfileLink(context: ProfileContext): Promise<CheckResult> {
    const link = join(context.home, ".config/mise/config.toml");
    let target = "";
    let readable = true;

    try {
        target = await readlink(link);
    } catch {
        readable = false;
    }

    const missing = !readable;

    if (missing) {
        return {
            message: `missing profile link: ${link}`,
            status: "fail",
        };
    }

    const expected = `/assets/${context.profile}/dotfiles/`;
    const matches = target.includes(expected);

    if (matches) {
        return {
            message: `profile link: ${context.profile}`,
            status: "pass",
        };
    }

    return {
        message: `profile link mismatch: ${target}`,
        status: "fail",
    };
}

/**
 * Checks that a path is a symbolic link.
 *
 * @param path - Path to inspect.
 *
 * @returns Check result.
 *
 * @example
 * const result = await checkSymlink("/home/me/.bashrc");
 */
async function checkSymlink(path: string): Promise<CheckResult> {
    let linked = false;
    let present = true;

    try {
        linked = await isSymlink(path);
    } catch {
        present = false;
    }

    const missing = !present;

    if (missing) {
        return {
            message: `missing symlink: ${path}`,
            status: "fail",
        };
    }

    if (linked) {
        return {
            message: `symlink: ${path}`,
            status: "pass",
        };
    }

    return {
        message: `not a symlink: ${path}`,
        status: "fail",
    };
}

/**
 * Runs checks one item at a time.
 *
 * @param options - Items and check function.
 *
 * @returns Check results in order.
 *
 * @example
 * const results = await collect({ check: checkCommand, items: ["git"] });
 *
 * @template T - Item type.
 */
async function collect<T>(options: CollectOptions<T>): Promise<Array<CheckResult>> {
    const [item, ...remaining] = options.items;
    const exhausted = item === undefined;

    if (exhausted) {
        return [];
    }

    const result = await options.check(item);

    const rest = await collect({
        check: options.check,
        items: remaining,
    });

    return [result, ...rest];
}

/**
 * Counts results by status.
 *
 * @param results - Check results.
 *
 * @returns Counts per status.
 *
 * @example
 * const counts = countStatuses(results);
 */
function countStatuses(results: Array<CheckResult>): StatusCounts {
    const counts: StatusCounts = {
        fail: 0,
        pass: 0,
        warn: 0,
    };

    for (const result of results) {
        counts[result.status] += 1;
    }

    return counts;
}

/**
 * Lists files that must exist.
 *
 * @param context - Profile and home directory.
 *
 * @returns Required file paths.
 *
 * @example
 * const paths = filesFor({ home: "/home/me", profile: "work-desktop" });
 */
function filesFor(context: ProfileContext): Array<string> {
    const paths = [join(context.home, ".ssh/config")];
    const isDesktop = DESKTOP_PROFILES.has(context.profile);

    if (isDesktop) {
        const zedEntry = join(context.home, ".local/share/applications/dev.zed.Zed.desktop");

        paths.push(
            zedEntry,
            "/etc/brave/policies/managed/mise.json",
            "/etc/brave/policies/managed/mise-extensions.json",
        );
    }

    return paths;
}

/**
 * Lists font files that must exist on desktops.
 *
 * @param context - Profile and home directory.
 *
 * @returns Required font paths.
 *
 * @example
 * const paths = fontsFor({ home: "/home/me", profile: "work-desktop" });
 */
function fontsFor(context: ProfileContext): Array<string> {
    const isDesktop = DESKTOP_PROFILES.has(context.profile);

    if (isDesktop) {
        return [join(context.home, ".local/share/fonts/nerd-fonts-symbols/symbols-nerd-font-regular.otf")];
    }

    return [];
}

/**
 * Runs the machine doctor.
 *
 * @example
 * await main();
 */
async function main(): Promise<void> {
    const args = readArgs();
    const profile = readProfile(args);

    const context = {
        home: homedir(),
        profile,
    };

    const miseTools = miseToolsFor(profile);
    const packages = packagesFor(profile);
    const symlinks = symlinksFor(context);
    const files = filesFor(context);
    const absent = absentFor(context);
    const fonts = fontsFor(context);

    const commandResults = await collect({
        check: checkCommand,
        items: COMMANDS,
    });

    const miseResults = await collect({
        check: checkMiseTool,
        items: miseTools,
    });

    const packageResults = await collect({
        check: checkPackage,
        items: packages,
    });

    const symlinkResults = await collect({
        check: checkSymlink,
        items: symlinks,
    });

    const fileResults = await collect({
        check: checkFile,
        items: files,
    });

    const absentResults = await collect({
        check: checkAbsent,
        items: absent,
    });

    const fontResults = await collect({
        check: checkFont,
        items: fonts,
    });

    const agentPath = join(context.home, ".1password/agent.sock");
    const serviceResult = await checkDockerService();
    const groupResult = await checkDockerGroup();
    const agentResult = await checkAgentSocket(agentPath);
    const modulesResult = await checkNodeModules();
    const linkResult = await checkProfileLink(context);
    const gnomeResult = await checkGnome();

    const results = [
        ...commandResults,
        ...miseResults,
        ...packageResults,
        ...symlinkResults,
        ...fileResults,
        ...absentResults,
        ...fontResults,
        serviceResult,
        groupResult,
        agentResult,
        modulesResult,
        linkResult,
        gnomeResult,
    ];

    report(results);
}

/**
 * Lists mise tools that must exist.
 *
 * @param profile - Active profile.
 *
 * @returns Required mise tools.
 *
 * @example
 * const tools = miseToolsFor("work-server");
 */
function miseToolsFor(profile: string): Array<MiseTool> {
    const tools: Array<MiseTool> = [
        {
            command: "gh",
            profile,
        },
    ];

    const isWork = WORK_PROFILES.has(profile);

    if (isWork) {
        tools.push({
            command: "jira",
            profile,
        });
    }

    const isDesktop = DESKTOP_PROFILES.has(profile);

    if (isDesktop) {
        tools.push({
            command: "zed",
            profile,
        });
    }

    return tools;
}

/**
 * Lists apt packages that must exist.
 *
 * @param profile - Active profile.
 *
 * @returns Required package names.
 *
 * @example
 * const packages = packagesFor("work-desktop");
 */
function packagesFor(profile: string): Array<string> {
    const packages = ["1password-cli", "docker-ce"];
    const isDesktop = DESKTOP_PROFILES.has(profile);

    if (isDesktop) {
        packages.push("1password", "brave-browser");
    }

    return packages;
}

/**
 * Reads the start of a file.
 *
 * @param path - File path.
 *
 * @returns Initial file text.
 *
 * @example
 * const prefix = await readPrefix("/home/me/font.otf");
 */
async function readPrefix(path: string): Promise<string> {
    const handle = await open(path, "r");

    try {
        const buffer = Buffer.alloc(PREFIX_BYTES);
        const { bytesRead } = await handle.read(buffer, 0, PREFIX_BYTES, 0);

        return buffer.subarray(0, bytesRead).toString("utf8");
    } finally {
        await handle.close();
    }
}

/**
 * Reads and validates the profile argument.
 *
 * @param args - Command-line arguments.
 *
 * @returns Valid profile name.
 *
 * @example
 * const profile = readProfile(["work-server"]);
 */
function readProfile(args: Array<string>): string {
    const [profile = ""] = args;
    const valid = PROFILES.includes(profile);
    const invalid = !valid;

    if (invalid) {
        const expected = PROFILES.join(", ");
        writeStderr(`Unknown profile: ${profile}`);
        writeStderr(`Expected one of: ${expected}`);
        process.exit(EXIT_FAILURE);
    }

    return profile;
}

/**
 * Prints results and exits when a check failed.
 *
 * @param results - Check results.
 *
 * @example
 * report(results);
 */
function report(results: Array<CheckResult>): void {
    for (const result of results) {
        const label = result.status.toUpperCase();
        writeStdout(`${label}  ${result.message}`);
    }

    const counts = countStatuses(results);
    writeStdout(`Doctor summary: ${counts.pass} pass, ${counts.warn} warn, ${counts.fail} fail`);
    const failed = counts.fail > 0;

    if (failed) {
        process.exit(EXIT_FAILURE);
    }
}

/**
 * Lists dotfiles that must be symbolic links.
 *
 * @param context - Profile and home directory.
 *
 * @returns Required symlink paths.
 *
 * @example
 * const paths = symlinksFor({ home: "/home/me", profile: "work-server" });
 */
function symlinksFor(context: ProfileContext): Array<string> {
    const paths = [
        join(context.home, ".bashrc"),
        join(context.home, ".config/mise/config.toml"),
        join(context.home, ".gitconfig"),
    ];

    const isDesktop = DESKTOP_PROFILES.has(context.profile);

    if (isDesktop) {
        const zedSettings = join(context.home, ".config/zed/settings.json");
        paths.push(zedSettings);
    }

    return paths;
}

interface CheckResult {
    /** Human-readable result. */
    message: string;
    /** Result severity. */
    status: CheckStatus;
}

interface CollectOptions<T> {
    /** Check to run per item. */
    check: (item: T) => CheckResult | Promise<CheckResult>;
    /** Items to check. */
    items: Array<T>;
}

interface MiseTool {
    /** Tool command name. */
    command: string;
    /** Profile used to resolve tools. */
    profile: string;
}

interface ProfileContext {
    /** User home directory. */
    home: string;
    /** Active profile. */
    profile: string;
}

interface StatusCounts {
    /** Failure count. */
    fail: number;
    /** Passing count. */
    pass: number;
    /** Warning count. */
    warn: number;
}

type CheckStatus = "fail" | "pass" | "warn";

const isMain = Bun.main === import.meta.path;

if (isMain) {
    await main();
}
