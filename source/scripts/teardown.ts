#!/usr/bin/env bun

import { readFile, readlink } from "node:fs/promises";
import { homedir } from "node:os";

import { readArgs } from "../modules/args.ts";
import { runCommand } from "../modules/command.ts";
import { isSymlink, pathExists } from "../modules/files.ts";
import { writeStderr, writeStdout } from "../modules/log.ts";

const EXIT_FAILURE = 1;
const LEGACY_APT_PACKAGES = ["google-chrome-stable", "zoxide"];
const LEGACY_SNAPS: Array<string> = [];
const LEGACY_FLATPAKS: Array<string> = [];

const LEGACY_SYSTEM_PATHS = [
    "/usr/share/keyrings/google-chrome.gpg",
    "/etc/apt/sources.list.d/google-chrome.list",
    "/etc/apt/sources.list.d/google-chrome.sources",
    "/etc/apt/trusted.gpg.d/google-chrome.gpg",
    "/etc/opt/chrome",
    "/opt/google/chrome",
];

let apply = false;
let dryRun = false;
let home = "";
let purge = false;

/**
 * Formats a command for dry-run output.
 *
 * @param args - Command arguments.
 *
 * @returns Quoted command text.
 *
 * @example
 * formatCommand(["rm", "-rf", "file.txt"]);
 */
function formatCommand(args: Array<string>): string {
    const quoted = args.map((argument) => JSON.stringify(argument));

    return quoted.join(" ");
}

/**
 * Runs the teardown command.
 *
 * @example
 * await main();
 */
async function main(): Promise<void> {
    home = homedir();
    const args = readArgs();
    parseArgs(args);
    writeStdout(`Teardown mode: ${apply ? "apply" : "dry run"}`);

    await removeNext({
        items: LEGACY_APT_PACKAGES,
        remove: removePackage,
    });

    await removeNext({
        items: LEGACY_SNAPS,
        remove: removeSnap,
    });

    await removeNext({
        items: LEGACY_FLATPAKS,
        remove: removeFlatpak,
    });

    await removeNext({
        items: LEGACY_SYSTEM_PATHS,
        remove: removeSystemPath,
    });

    await removeZedArtifacts();
    await removeLegacyTools();

    const dataPaths = [
        `${home}/.config/google-chrome`,
        `${home}/.cache/google-chrome`,
        `${home}/.config/zed`,
        `${home}/.local/share/zed`,
        `${home}/.cache/zed`,
        `${home}/.config/oh-my-posh`,
        `${home}/.cache/oh-my-posh`,
        `${home}/.cache/blesh`,
        `${home}/.local/state/blesh`,
        `${home}/.config/vite-plus`,
        `${home}/.local/share/vite-plus`,
    ];

    await removeNext({
        items: dataPaths,
        remove: removeDataPath,
    });

    const keepUserData = !purge;

    if (keepUserData) {
        writeStdout("User data was not removed. Add --purge-data.");
    }

    const preview = !apply;

    if (preview) {
        writeStdout("Dry run complete. Add --yes to apply.");
    }
}

/**
 * Parses command-line flags.
 *
 * @param args - Arguments to parse.
 *
 * @example
 * parseArgs(["--dry-run"]);
 */
function parseArgs(args: Array<string>): void {
    const known = new Set(["--dry-run", "--purge-data", "--yes"]);
    const unknown = args.find((argument) => !known.has(argument));
    const hasUnknown = unknown !== undefined;

    if (hasUnknown) {
        writeStderr(`Unknown argument: ${unknown}`);
        process.exit(EXIT_FAILURE);
    }

    dryRun = args.includes("--dry-run");
    apply = args.includes("--yes");
    purge = args.includes("--purge-data");

    if (dryRun) {
        apply = false;
    }
}

/**
 * Removes a user data path when purge mode is active.
 *
 * @param path - Path to remove.
 *
 * @example
 * await removeDataPath("cache");
 */
async function removeDataPath(path: string): Promise<void> {
    if (purge) {
        await removePath(path);
        return;
    }

    const exists = await pathExists(path);

    if (exists) {
        writeStdout(`skip (requires --purge-data): ${path}`);
    }
}

/**
 * Removes a legacy Flatpak.
 *
 * @param application - Flatpak application ID.
 *
 * @example
 * await removeFlatpak("org.example.App");
 */
async function removeFlatpak(application: string): Promise<void> {
    const result = await runCommand({
        args: ["flatpak", "info", application],
    });

    const missing = result.exitCode !== 0;

    if (missing) {
        writeStdout(`skip (flatpak missing): ${application}`);
        return;
    }

    await run(["flatpak", "uninstall", "-y", application]);
}

/**
 * Removes legacy install-script files.
 *
 * @example
 * await removeLegacyTools();
 */
async function removeLegacyTools(): Promise<void> {
    const ohMyPoshPaths = [`${home}/bin/oh-my-posh`, `${home}/.local/bin/oh-my-posh`];

    await removeNext({
        items: ohMyPoshPaths,
        remove: removePath,
    });

    const bleshDir = `${home}/.local/share/blesh`;
    const gitDir = `${bleshDir}/.git`;
    const isGit = await pathExists(gitDir);

    if (isGit) {
        writeStdout(`skip (git repo): ${bleshDir}`);
        return;
    }

    await removePath(bleshDir);
}

/**
 * Removes items one at a time.
 *
 * @param options - Items and remover.
 *
 * @example
 * await removeNext({ items: ["file.txt"], remove: removePath });
 *
 * @template T - Item type.
 */
async function removeNext<T>(options: RemoveNextOptions<T>): Promise<void> {
    const [item, ...remaining] = options.items;
    const exhausted = item === undefined;

    if (exhausted) {
        return;
    }

    await options.remove(item);

    await removeNext({
        items: remaining,
        remove: options.remove,
    });
}

/**
 * Removes an apt package.
 *
 * @param packageName - Package to remove.
 *
 * @example
 * await removePackage("zoxide");
 */
async function removePackage(packageName: string): Promise<void> {
    const result = await runCommand({
        args: ["dpkg-query", "-W", packageName],
    });

    const installed = result.exitCode === 0;
    const missingPackage = !installed;

    if (missingPackage) {
        writeStdout(`skip (not installed): ${packageName}`);
        return;
    }

    await run(["sudo", "apt-get", "purge", "-y", packageName]);
}

/**
 * Removes a user path.
 *
 * @param path - Path to remove.
 *
 * @example
 * await removePath("file.txt");
 */
async function removePath(path: string): Promise<void> {
    const exists = await pathExists(path);
    const missing = !exists;

    if (missing) {
        writeStdout(`skip (missing): ${path}`);
        return;
    }

    await run(["rm", "-rf", path]);
}

/**
 * Removes a legacy snap.
 *
 * @param packageName - Snap package name.
 *
 * @example
 * await removeSnap("example");
 */
async function removeSnap(packageName: string): Promise<void> {
    const result = await runCommand({
        args: ["snap", "list", packageName],
    });

    const missing = result.exitCode !== 0;

    if (missing) {
        writeStdout(`skip (snap missing): ${packageName}`);
        return;
    }

    await run(["sudo", "snap", "remove", packageName]);
}

/**
 * Removes a system path.
 *
 * @param path - Path to remove.
 *
 * @example
 * await removeSystemPath("file.txt");
 */
async function removeSystemPath(path: string): Promise<void> {
    const exists = await pathExists(path);
    const missing = !exists;

    if (missing) {
        writeStdout(`skip (missing): ${path}`);
        return;
    }

    await run(["sudo", "rm", "-rf", path]);
}

/**
 * Removes legacy Zed install-script artifacts.
 *
 * @example
 * await removeZedArtifacts();
 */
async function removeZedArtifacts(): Promise<void> {
    const app = `${home}/.local/zed.app`;
    const legacy = await pathExists(app);
    await removeZedDesktop(legacy);
    await removePath(app);
    await removeZedBin(legacy);
}

/**
 * Removes a legacy Zed binary.
 *
 * @param legacy - Whether the legacy Zed app exists.
 *
 * @example
 * await removeZedBin(true);
 */
async function removeZedBin(legacy: boolean): Promise<void> {
    const bin = `${home}/.local/bin/zed`;
    const exists = await pathExists(bin);
    const missing = !exists;

    if (missing) {
        return;
    }

    if (legacy) {
        await removePath(bin);
        return;
    }

    const symlink = await isSymlink(bin);
    const regularFile = !symlink;

    if (regularFile) {
        writeStdout(`skip (not legacy): ${bin}`);
        return;
    }

    const target = await readlink(bin);
    const managed = target.includes("zed.app");

    if (managed) {
        await removePath(bin);
        return;
    }

    writeStdout(`skip (not legacy): ${bin}`);
}

/**
 * Removes a legacy Zed desktop entry.
 *
 * @param legacy - Whether the legacy Zed app exists.
 *
 * @example
 * await removeZedDesktop(true);
 */
async function removeZedDesktop(legacy: boolean): Promise<void> {
    const desktop = `${home}/.local/share/applications/dev.zed.Zed.desktop`;
    const exists = await pathExists(desktop);
    const missing = !exists;

    if (missing) {
        return;
    }

    const notLegacy = !legacy;

    if (notLegacy) {
        writeStdout(`skip (not legacy): ${desktop}`);
        return;
    }

    const text = await readFile(desktop, "utf8");
    const managed = text.includes("mise/installs");

    if (managed) {
        writeStdout(`skip (managed): ${desktop}`);
        return;
    }

    await removePath(desktop);
}

/**
 * Runs a command or prints it during a dry run.
 *
 * @param args - Command arguments.
 *
 * @example
 * await run(["rm", "-rf", "file.txt"]);
 */
async function run(args: Array<string>): Promise<void> {
    if (apply) {
        await runCommand({ args });
        return;
    }

    const command = formatCommand(args);
    writeStdout(`[dry-run] ${command}`);
}

interface RemoveNextOptions<T> {
    /** Items to process. */
    items: Array<T>;
    /** Removes one item. */
    remove: (item: T) => Promise<void>;
}

const isMain = Bun.main === import.meta.path;

if (isMain) {
    await main();
}
