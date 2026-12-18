#!/usr/bin/env bun

import { constants } from "node:fs";
import { access, chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

import { readCommandArguments } from "../modules/arguments.ts";
import { runCommand } from "../modules/command.ts";
import { pathExists } from "../modules/files.ts";
import { writeErrorReport } from "../modules/terminal.ts";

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
 * const path = await findMiseZed("desktop");
 */
async function findMiseZed(profile: string): Promise<string> {
    const miseBinary = process.env.MISE_BIN ?? "mise";
    const hasMise = Bun.which(miseBinary) !== null;
    const miseMissing = !hasMise;

    if (miseMissing) {
        return "";
    }

    const hasProfile = profile !== "";
    const commandArguments = hasProfile ? [miseBinary, "-E", profile, "which", "zed"] : [miseBinary, "which", "zed"];
    const result = await runCommand({ commandArguments });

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
 * const zedBinary = await findZedBinary("desktop");
 */
async function findZedBinary(profile: string): Promise<string> {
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
    const commandArguments = readCommandArguments();
    const [profile = ""] = commandArguments;
    const zedBinary = await findZedBinary(profile);
    const missing = zedBinary === "";

    if (missing) {
        return;
    }

    const executable = await isExecutable(zedBinary);
    const notExecutable = !executable;

    if (notExecutable) {
        writeErrorReport({
            detail: `Expected an executable at \`${zedBinary}\`.`,
            message: "Zed binary is not executable.",
        });

        process.exit(EXIT_FAILURE);
    }

    const binaryDirectory = dirname(zedBinary);
    const applicationDirectory = dirname(binaryDirectory);
    const desktopSource = join(applicationDirectory, "share/applications/dev.zed.Zed.desktop");
    const sourceExists = await pathExists(desktopSource);
    const sourceMissing = !sourceExists;

    if (sourceMissing) {
        writeErrorReport({
            detail: `Expected \`${desktopSource}\`.`,
            message: "Zed desktop file not found.",
        });

        process.exit(EXIT_FAILURE);
    }

    const iconSource = await resolveIcon(applicationDirectory);
    const home = homedir();
    const applicationsDirectory = join(home, ".local/share/applications");
    const destination = join(applicationsDirectory, "dev.zed.Zed.desktop");
    await mkdir(applicationsDirectory, { recursive: true });
    const source = await readFile(desktopSource, "utf8");

    const rewritten = rewriteDesktop(source, {
        iconSource,
        zedBinary,
    });

    await writeFile(destination, rewritten);
    await chmod(destination, FILE_MODE);
}

/**
 * Resolves the Zed icon path.
 *
 * @param applicationDirectory - Zed application directory.
 *
 * @returns Icon path, preferring 512x512.
 *
 * @example
 * const icon = await resolveIcon("/home/user/.local/zed.app");
 */
async function resolveIcon(applicationDirectory: string): Promise<string> {
    const primary = join(applicationDirectory, "share/icons/hicolor/512x512/apps/zed.png");
    const exists = await pathExists(primary);

    if (exists) {
        return primary;
    }

    return join(applicationDirectory, "share/icons/hicolor/1024x1024/apps/zed.png");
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
        return `TryExec=${options.zedBinary}`;
    }

    if (isExec) {
        const suffix = line.slice("Exec=zed".length);

        return `Exec=${options.zedBinary}${suffix}`;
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
    zedBinary: string;
}

await main();
