#!/usr/bin/env bun

import { open } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

import { readCommandArguments, wantsHelp } from "../../modules/arguments.ts";
import { runCommand } from "../../modules/command.ts";
import { isSocket, pathExists } from "../../modules/files.ts";
import { checkBootstrap, checkDotfiles, type CheckResult } from "../../modules/mise.ts";
import { hasSession } from "../../modules/session.ts";
import { writeError, writeInfo, writeStatus, writeUsage } from "../../modules/terminal.ts";

const EXIT_FAILURE = 1;
const PREFIX_BYTES = 64;
const REPOSITORY_ROOT = resolve(import.meta.dir, "../../..");
const PROFILES: Array<string> = ["personal-desktop", "personal-server", "work-desktop", "work-server"];
const COMMANDS = ["docker", "git", "mise", "op"];
const DESKTOP_PROFILES = new Set<string>(["personal-desktop", "work-desktop"]);

const USAGE = `Usage: doctor <profile>

Check machine state for a profile.

Arguments:
  profile  One of: ${PROFILES.join(", ")}

Options:
  -h, --help  Show this help.`;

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
 * const result = checkCommand("git");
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
        commandArguments: ["id", "-nG"],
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
        commandArguments: ["gsettings", "get", "org.gnome.desktop.interface", "color-scheme"],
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
    const isDesktop = DESKTOP_PROFILES.has(context.profile);

    if (isDesktop) {
        return [join(context.home, ".local/share/applications/dev.zed.Zed.desktop")];
    }

    return [];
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
    const commandArguments = readCommandArguments();
    const help = wantsHelp(commandArguments);

    if (help) {
        writeUsage(USAGE);
        return;
    }

    const profile = readProfile(commandArguments);

    const context = {
        home: homedir(),
        profile,
    };

    const options = {
        profile,
        repositoryRoot: REPOSITORY_ROOT,
    };

    const isDesktop = DESKTOP_PROFILES.has(profile);
    const results: Array<CheckResult> = [];

    const commandResults = await collect({
        check: checkCommand,
        items: COMMANDS,
    });

    results.push(...commandResults);
    const bootstrapResults = await checkBootstrap(options);
    results.push(...bootstrapResults);
    const dotfilesResult = await checkDotfiles(options);
    results.push(dotfilesResult);
    const groupResult = await checkDockerGroup();
    results.push(groupResult);
    const absent = absentFor(context);

    const absentResults = await collect({
        check: checkAbsent,
        items: absent,
    });

    results.push(...absentResults);
    const files = filesFor(context);

    const fileResults = await collect({
        check: checkFile,
        items: files,
    });

    results.push(...fileResults);
    const fonts = fontsFor(context);

    const fontResults = await collect({
        check: checkFont,
        items: fonts,
    });

    results.push(...fontResults);

    if (isDesktop) {
        const agentPath = join(context.home, ".1password/agent.sock");
        const agentResult = await checkAgentSocket(agentPath);
        const gnomeResult = await checkGnome();
        results.push(agentResult, gnomeResult);
    }

    report(results);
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
 * @param commandArguments - Command-line arguments.
 *
 * @returns Valid profile name.
 *
 * @example
 * const profile = readProfile(["work-server"]);
 */
function readProfile(commandArguments: Array<string>): string {
    const [profile = ""] = commandArguments;
    const valid = PROFILES.includes(profile);
    const invalid = !valid;

    if (invalid) {
        reportInvalidProfile(profile);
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
        writeStatus(result.status, result.message);
    }

    const counts = countStatuses(results);
    writeInfo(`Doctor summary: ${counts.pass} pass, ${counts.warn} warn, ${counts.fail} fail`);
    const failed = counts.fail > 0;

    if (failed) {
        process.exit(EXIT_FAILURE);
    }
}

/**
 * Reports an invalid profile and exits.
 *
 * @param profile - Invalid profile argument.
 *
 * @example
 * reportInvalidProfile("");
 */
function reportInvalidProfile(profile: string): never {
    const missing = profile === "";

    if (missing) {
        writeError("Missing profile.");
    } else {
        writeError(`Unknown profile: ${profile}`);
    }

    const expected = PROFILES.join(", ");
    writeError(`Expected one of: ${expected}`);
    writeError("Run doctor --help for usage.");
    process.exit(EXIT_FAILURE);
}

interface CollectOptions<T> {
    /** Check to run per item. */
    check: (item: T) => CheckResult | Promise<CheckResult>;
    /** Items to check. */
    items: Array<T>;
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

const isMain = Bun.main === import.meta.path;

if (isMain) {
    await main();
}
