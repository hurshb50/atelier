#!/usr/bin/env bun

import { constants } from "node:fs";
import { access, chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

import { readArgs } from "../../modules/args.ts";
import { runCommand } from "../../modules/command.ts";
import { pathExists } from "../../modules/files.ts";
import { writeStderr, writeStdout } from "../../modules/log.ts";

const EXIT_FAILURE = 1;
const FILE_MODE = 0o644;

/**
 * Finds the Zed binary through mise.
 *
 * @param profile - Profile used to resolve mise tools.
 *
 * @returns Binary path, or an empty string.
 *
 * @example
 * const path = await findMiseZed("work-desktop");
 */
async function findMiseZed(profile: string): Promise<string> {
    const miseBin = process.env.MISE_BIN ?? "mise";
    const hasMise = Bun.which(miseBin) !== null;
    const miseMissing = !hasMise;

    if (miseMissing) {
        return "";
    }

    const hasProfile = profile !== "";
    const args = hasProfile ? [miseBin, "-E", profile, "which", "zed"] : [miseBin, "which", "zed"];
    const result = await runCommand({ args });

    return result.stdout.trim();
}

/**
 * Finds the Zed binary through mise or the environment.
 *
 * @param profile - Profile used to resolve mise tools.
 *
 * @returns Absolute binary path, or an empty string.
 *
 * @example
 * const zedBin = await findZedBin("work-desktop");
 */
async function findZedBin(profile: string): Promise<string> {
    const misePath = await findMiseZed(profile);
    const hasMisePath = misePath !== "";

    if (hasMisePath) {
        return misePath;
    }

    return Bun.which("zed") ?? "";
}

/**
 * Checks whether a path is executable.
 *
 * @param path - Path to inspect.
 *
 * @returns True when the path is executable.
 *
 * @example
 * const executable = await isExecutable("/usr/bin/zed");
 */
async function isExecutable(path: string): Promise<boolean> {
    try {
        await access(path, constants.X_OK);

        return true;
    } catch {
        return false;
    }
}

/**
 * Installs the Zed desktop entry for the installed Zed binary.
 *
 * @example
 * await main();
 */
async function main(): Promise<void> {
    const args = readArgs();
    const [profile = ""] = args;
    const zedBin = await findZedBin(profile);
    const missing = zedBin === "";

    if (missing) {
        writeStdout("Zed is not installed; skipping desktop entry.");
        return;
    }

    const executable = await isExecutable(zedBin);
    const notExecutable = !executable;

    if (notExecutable) {
        writeStderr(`Zed binary is not executable: ${zedBin}`);
        process.exit(EXIT_FAILURE);
    }

    const binDir = dirname(zedBin);
    const appDir = dirname(binDir);
    const desktopSource = join(appDir, "share/applications/dev.zed.Zed.desktop");
    const sourceExists = await pathExists(desktopSource);
    const sourceMissing = !sourceExists;

    if (sourceMissing) {
        writeStderr(`Zed desktop file not found: ${desktopSource}`);
        process.exit(EXIT_FAILURE);
    }

    const iconSource = await resolveIcon(appDir);
    const home = homedir();
    const applicationsDir = join(home, ".local/share/applications");
    const destination = join(applicationsDir, "dev.zed.Zed.desktop");
    await mkdir(applicationsDir, { recursive: true });
    const source = await readFile(desktopSource, "utf8");

    const rewritten = rewriteDesktop(source, {
        iconSource,
        zedBin,
    });

    await writeFile(destination, rewritten);
    await chmod(destination, FILE_MODE);
}

/**
 * Resolves the Zed icon path.
 *
 * @param appDir - Zed application directory.
 *
 * @returns Icon path, preferring 512x512.
 *
 * @example
 * const icon = await resolveIcon("/home/user/.local/zed.app");
 */
async function resolveIcon(appDir: string): Promise<string> {
    const primary = join(appDir, "share/icons/hicolor/512x512/apps/zed.png");
    const exists = await pathExists(primary);

    if (exists) {
        return primary;
    }

    return join(appDir, "share/icons/hicolor/1024x1024/apps/zed.png");
}

/**
 * Rewrites desktop entry paths for the installed binary.
 *
 * @param source - Desktop entry contents.
 * @param options - Binary and icon paths.
 *
 * @returns Rewritten desktop entry.
 *
 * @example
 * const entry = rewriteDesktop(source, options);
 */
function rewriteDesktop(source: string, options: DesktopOptions): string {
    const lines = source.split("\n");
    const rewritten = lines.map((line) => rewriteLine(line, options));

    return rewritten.join("\n");
}

/**
 * Rewrites one desktop entry line.
 *
 * @param line - Desktop entry line.
 * @param options - Binary and icon paths.
 *
 * @returns Rewritten line.
 *
 * @example
 * const line = rewriteLine("Exec=zed %U", options);
 */
function rewriteLine(line: string, options: DesktopOptions): string {
    const isTryExec = line.startsWith("TryExec=");
    const isExec = line.startsWith("Exec=zed");
    const isIcon = line.startsWith("Icon=");

    if (isTryExec) {
        return `TryExec=${options.zedBin}`;
    }

    if (isExec) {
        const suffix = line.slice("Exec=zed".length);

        return `Exec=${options.zedBin}${suffix}`;
    }

    if (isIcon) {
        return `Icon=${options.iconSource}`;
    }

    return line;
}

interface DesktopOptions {
    /** Icon path to write. */
    iconSource: string;
    /** Zed binary path to write. */
    zedBin: string;
}

await main();
